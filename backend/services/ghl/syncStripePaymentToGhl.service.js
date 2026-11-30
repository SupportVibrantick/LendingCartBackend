/**
 * Mirror a paid Stripe Checkout into GHL Payments (invoice + recorded payment).
 * Non-blocking by design — never throws to callers; Stripe / LC fulfill stay unaffected.
 */

const { isGhlEnabled } = require("../../config/env");
const ghlService = require("../../modules/ghl/ghl.service");
const {
  createGhlInvoice,
  recordGhlInvoicePayment,
  extractInvoiceId,
  resolveGhlPriceId,
  getGhlProductId,
  getGhlPriceDetails,
  resolveCheckoutLiveMode,
} = require("./ghl.payment.service");

function dollarsFromStripeAmount(amountTotal, currency = "usd") {
  if (amountTotal == null || Number.isNaN(Number(amountTotal))) return null;
  // Stripe zero-decimal currencies are rare for us; treat as cents → dollars.
  const zeroDecimal = ["jpy", "krw"].includes(String(currency).toLowerCase());
  return zeroDecimal ? Number(amountTotal) : Number(amountTotal) / 100;
}

function buildInvoiceName({ packageCode, planName, billingCycle, addOnCodes }) {
  const plan =
    planName ||
    [packageCode, billingCycle === "YEARLY" ? "Yearly" : "Monthly"]
      .filter(Boolean)
      .join(" ");
  const addOns = Array.isArray(addOnCodes) && addOnCodes.length
    ? " + add-ons"
    : "";
  return `LoanAutomation — ${plan || "Subscription"}${addOns} (Stripe)`;
}

/**
 * @returns {Promise<{ skipped?: boolean, reason?: string, invoiceId?: string|null, recorded?: boolean }>}
 */
async function mirrorStripePaidCheckoutToGhl(prisma, input = {}, { logger } = {}) {
  const log = logger || console;
  try {
    if (!isGhlEnabled()) {
      return { skipped: true, reason: "GHL_ENABLED=false" };
    }
    if (!ghlService.canSyncContacts()) {
      return {
        skipped: true,
        reason: "GHL contact sync requires GHL_API_KEY + GHL_LOCATION_ID",
      };
    }

    const {
      checkoutId,
      email,
      firstName,
      lastName,
      phone,
      companyName,
      packageCode,
      billingCycle,
      planName,
      addOnCodes,
      amountTotal,
      currency,
      stripeSessionId,
      stripeSubscriptionId,
    } = input;

    if (!email?.trim()) {
      return { skipped: true, reason: "missing_email" };
    }

    // Idempotency: already mirrored for this checkout
    if (checkoutId && prisma?.loanAiGhlCheckout) {
      try {
        const existing = await prisma.loanAiGhlCheckout.findUnique({
          where: { id: checkoutId },
          select: { metadata: true },
        });
        const meta =
          existing?.metadata && typeof existing.metadata === "object"
            ? existing.metadata
            : {};
        if (meta.ghlMirrorInvoiceId) {
          return {
            skipped: true,
            reason: "already_mirrored",
            invoiceId: meta.ghlMirrorInvoiceId,
          };
        }
      } catch {
        // continue
      }
    }

    let resolved;
    try {
      resolved = resolveGhlPriceId(packageCode, billingCycle || "MONTHLY");
    } catch (err) {
      return {
        skipped: true,
        reason: err?.message || "missing_ghl_price_mapping",
      };
    }

    const productId = resolved.productId || getGhlProductId();
    if (!resolved.priceId || !productId) {
      return { skipped: true, reason: "missing_ghl_price_or_product" };
    }

    let catalogAmount = null;
    try {
      const details = await getGhlPriceDetails(resolved.priceId, productId);
      if (details?.amount != null) catalogAmount = Number(details.amount);
    } catch {
      // optional
    }

    const stripeAmount = dollarsFromStripeAmount(
      amountTotal,
      currency || "usd",
    );
    const amount =
      stripeAmount != null && Number.isFinite(stripeAmount)
        ? stripeAmount
        : catalogAmount;

    if (amount == null || Number.isNaN(amount)) {
      return { skipped: true, reason: "missing_amount" };
    }

    const interestedPlan =
      planName ||
      `${resolved.packageCode} ${resolved.billingCycle}`.trim();

    let contactResult;
    try {
      contactResult = await ghlService.upsertGhlContact({
        email: email.trim().toLowerCase(),
        firstName: firstName || "",
        lastName: lastName || "",
        phone: phone || undefined,
        companyName: companyName || undefined,
        leadSource: "LoanAutomation Stripe",
        leadType: "Stripe Paid",
        interestedPlan,
        lendingCartLeadId: checkoutId || stripeSessionId || "",
        tags: [
          "loanautomation-lead",
          "stripe-paid",
          `plan-${String(resolved.packageCode || "plan").toLowerCase()}`,
          `cycle-${String(resolved.billingCycle || "monthly").toLowerCase()}`,
        ],
      });
    } catch (err) {
      log.warn?.(
        { err: err.message },
        "GHL contact upsert failed for Stripe payment mirror",
      ) || console.warn("GHL contact upsert failed for Stripe mirror:", err.message);
      return { skipped: true, reason: "ghl_contact_failed" };
    }

    const ghlContactId = contactResult?.ghlContactId;
    if (!ghlContactId) {
      return { skipped: true, reason: "ghl_contact_id_missing" };
    }

    const liveMode = resolveCheckoutLiveMode();
    const invoiceName = buildInvoiceName({
      packageCode: resolved.packageCode,
      planName,
      billingCycle: resolved.billingCycle,
      addOnCodes,
    });

    let invoicePayload;
    try {
      invoicePayload = await createGhlInvoice({
        contact: {
          ghlContactId,
          email: email.trim().toLowerCase(),
          firstName,
          lastName,
          phone,
          companyName,
        },
        productId,
        priceId: resolved.priceId,
        amount,
        currency: (currency || "USD").toUpperCase(),
        itemName: interestedPlan,
        itemDescription: [
          "Paid via Stripe",
          stripeSessionId ? `session ${stripeSessionId}` : null,
          checkoutId ? `checkout ${checkoutId}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        itemType: "one_time",
        invoiceName,
        liveMode,
      });
    } catch (err) {
      log.warn?.(
        { err: err.message },
        "GHL invoice create failed for Stripe payment mirror",
      ) || console.warn("GHL invoice create failed for Stripe mirror:", err.message);
      return { skipped: true, reason: "ghl_invoice_create_failed" };
    }

    const invoiceId = extractInvoiceId(invoicePayload);
    if (!invoiceId) {
      return { skipped: true, reason: "ghl_invoice_id_missing" };
    }

    let recorded = false;
    try {
      await recordGhlInvoicePayment(invoiceId, {
        amount,
        mode: "other",
        notes: [
          "Mirrored from Stripe Checkout (not charged in GHL)",
          stripeSessionId ? `Stripe session: ${stripeSessionId}` : null,
          stripeSubscriptionId
            ? `Stripe subscription: ${stripeSubscriptionId}`
            : null,
          checkoutId ? `LC checkout: ${checkoutId}` : null,
        ]
          .filter(Boolean)
          .join(" | "),
        liveMode,
      });
      recorded = true;
    } catch (err) {
      log.warn?.(
        { err: err.message, invoiceId },
        "GHL record-payment failed for Stripe mirror (invoice may remain unpaid/draft)",
      ) ||
        console.warn(
          "GHL record-payment failed for Stripe mirror:",
          err.message,
        );
    }

    if (checkoutId && prisma?.loanAiGhlCheckout) {
      try {
        const row = await prisma.loanAiGhlCheckout.findUnique({
          where: { id: checkoutId },
          select: { metadata: true },
        });
        const meta =
          row?.metadata && typeof row.metadata === "object"
            ? { ...row.metadata }
            : {};
        meta.ghlMirrorInvoiceId = invoiceId;
        meta.ghlMirrorRecorded = recorded;
        meta.ghlMirrorAt = new Date().toISOString();
        await prisma.loanAiGhlCheckout.update({
          where: { id: checkoutId },
          data: { metadata: meta },
        });
      } catch {
        // non-fatal
      }
    }

    return { invoiceId, recorded };
  } catch (err) {
    log.warn?.(
      { err: err.message },
      "Stripe→GHL payment mirror unexpected error",
    ) || console.warn("Stripe→GHL payment mirror error:", err.message);
    return { skipped: true, reason: err.message || "unexpected_error" };
  }
}

function mirrorStripePaidCheckoutToGhlInBackground(prisma, input, options = {}) {
  setImmediate(() => {
    mirrorStripePaidCheckoutToGhl(prisma, input, options).catch((err) => {
      console.warn(
        "Background Stripe→GHL payment mirror failed:",
        err.message,
      );
    });
  });
}

module.exports = {
  mirrorStripePaidCheckoutToGhl,
  mirrorStripePaidCheckoutToGhlInBackground,
  dollarsFromStripeAmount,
};
