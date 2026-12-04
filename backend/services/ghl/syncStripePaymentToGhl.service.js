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
 * Mirror input builder — same shape regardless of trigger (webhook session,
 * sync poll, retry cron, renewal webhook). Checkout rows are fetched with
 * `package` + `loanAiUser` included.
 */
function buildMirrorPayloadFromCheckout(checkout, overrides = {}) {
  const user = checkout?.loanAiUser || {};
  const pkg = checkout?.package || {};
  const meta =
    checkout?.metadata && typeof checkout.metadata === "object"
      ? checkout.metadata
      : {};
  const addOnCodes = Array.isArray(meta.addOnCodes)
    ? meta.addOnCodes.map(String)
    : [];

  return {
    checkoutId: checkout?.id || null,
    email: user.email || meta.organizationEmail || null,
    firstName: user.firstName || meta.firstName || "",
    lastName: user.lastName || meta.lastName || "",
    phone: user.phone || meta.organizationPhone || null,
    companyName: user.companyName || meta.organizationName || null,
    packageCode: pkg.code || meta.packageCode || null,
    billingCycle: checkout?.billingCycle || meta.billingCycle || "MONTHLY",
    planName: pkg.name || meta.planName || null,
    addOnCodes,
    amountTotal:
      overrides.amountTotal ??
      (checkout.amount != null
        ? Math.round(Number(checkout.amount) * 100)
        : null),
    currency: overrides.currency || checkout.currency || "usd",
    stripeSessionId:
      overrides.stripeSessionId ?? meta.stripeSessionId ?? null,
    stripeSubscriptionId:
      overrides.stripeSubscriptionId ?? meta.stripeSubscriptionId ?? null,
  };
}

/** Skip reasons that will never succeed on retry — retry cron leaves them be. */
const PERMANENT_MIRROR_SKIP_REASONS = new Set([
  "missing_email",
  "already_mirrored",
  "zero_amount_trial",
]);

function checkoutMetaOf(row) {
  return row?.metadata && typeof row.metadata === "object"
    ? row.metadata
    : {};
}

/**
 * Record every mirror outcome on the checkout row so failures are visible in
 * the DB/admin (not only PM2 logs) and the retry cron can pick them up.
 * Never throws.
 */
async function persistMirrorOutcome(prisma, checkoutId, outcome) {
  if (!checkoutId || !prisma?.loanAiGhlCheckout || !outcome) return;
  try {
    const row = await prisma.loanAiGhlCheckout.findUnique({
      where: { id: checkoutId },
      select: { metadata: true },
    });
    if (!row) return;
    const meta = { ...checkoutMetaOf(row) };
    const mirrored = Boolean(outcome.invoiceId);
    meta.ghlMirrorStatus = mirrored ? "MIRRORED" : "SKIPPED";
    meta.ghlMirrorReason = mirrored ? null : outcome.reason || "unknown";
    meta.ghlMirrorAttempts = (Number(meta.ghlMirrorAttempts) || 0) + 1;
    meta.ghlMirrorLastAt = new Date().toISOString();
    if (mirrored) {
      meta.ghlMirrorInvoiceId = outcome.invoiceId;
      meta.ghlMirrorRecorded = outcome.recorded === true;
    }
    if (outcome.invoiceId) {
      meta.ghlMirrorAt = meta.ghlMirrorAt || new Date().toISOString();
    }
    await prisma.loanAiGhlCheckout.update({
      where: { id: checkoutId },
      data: { metadata: meta },
    });
  } catch {
    // non-fatal
  }
}

/**
 * @returns {Promise<{ skipped?: boolean, reason?: string, invoiceId?: string|null, recorded?: boolean }>}
 */
async function runMirrorStripePaidCheckoutToGhl(prisma, input = {}, { logger } = {}) {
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
    if (Number(amount) <= 0) {
      // Free-trial-with-card checkouts have a $0 Stripe session. There is no
      // payment to mirror — record it explicitly instead of failing on a
      // $0 GHL invoice (which GHL rejects).
      return { skipped: true, reason: "zero_amount_trial" };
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

    return { invoiceId, recorded };
  } catch (err) {
    log.warn?.(
      { err: err.message },
      "Stripe→GHL payment mirror unexpected error",
    ) || console.warn("Stripe→GHL payment mirror error:", err.message);
    return { skipped: true, reason: err.message || "unexpected_error" };
  }
}

/**
 * Mirror + persist outcome (status/reason/attempts) on the checkout row so
 * failures are visible and retryable. The credit-risk-free path is
 * `already_mirrored` — no persist needed (already recorded).
 */
async function mirrorStripePaidCheckoutToGhl(prisma, input = {}, options = {}) {
  const result = await runMirrorStripePaidCheckoutToGhl(prisma, input, options);
  const checkoutId = input?.checkoutId || null;
  if (checkoutId && result?.reason !== "already_mirrored") {
    await persistMirrorOutcome(prisma, checkoutId, {
      invoiceId: result?.invoiceId,
      recorded: result?.recorded,
      reason: result?.skipped ? result.reason : null,
    });
  }
  return result;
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

/**
 * Fire mirror for a checkout by id (used by sync already-paid paths where the
 * first webhook mirror may have been lost). Idempotent: the mirror itself
 * checks `ghlMirrorInvoiceId` before creating anything.
 */
function mirrorCheckoutByIdInBackground(prisma, checkoutId, options = {}) {
  if (!checkoutId) return;
  setImmediate(async () => {
    try {
      const row = await prisma.loanAiGhlCheckout.findUnique({
        where: { id: checkoutId },
        include: { package: true, loanAiUser: true },
      });
      if (!row || row.status !== "PAID") return;
      await mirrorStripePaidCheckoutToGhl(
        prisma,
        buildMirrorPayloadFromCheckout(row),
        options,
      );
    } catch (err) {
      console.warn(
        "Background mirrorCheckoutById failed:",
        err.message,
      );
    }
  });
}

/**
 * Retry cron sweep: re-run mirror for PAID Stripe checkouts that never got a
 * GHL invoice, plus re-record payment on mirrored invoices whose record call
 * previously failed (they stay "Draft" in GHL). Permanent skips
 * (missing_email / zero_amount_trial) and exhausted attempts are left alone.
 */
async function retryMissingGhlMirrors(
  prisma,
  { logger, limit = 25, maxAttempts = 10, minAgeMinutes = 5 } = {},
) {
  const log = logger || console;
  const summary = {
    candidates: 0,
    mirrored: 0,
    recordRetried: 0,
    stillSkipped: 0,
    permanent: 0,
    exhausted: 0,
  };
  if (!prisma?.loanAiGhlCheckout) return summary;

  const olderThan = new Date(Date.now() - minAgeMinutes * 60 * 1000);
  const candidates = await prisma.loanAiGhlCheckout.findMany({
    where: {
      status: "PAID",
      metadata: { path: ["provider"], equals: "stripe" },
      completedAt: { lt: olderThan },
    },
    include: { package: true, loanAiUser: true },
    orderBy: { completedAt: "asc" },
    take: 200,
  });

  let processed = 0;
  for (const row of candidates) {
    if (processed >= limit) break;
    const meta = checkoutMetaOf(row);
    const attempts = Number(meta.ghlMirrorAttempts) || 0;

    if (meta.ghlMirrorInvoiceId && meta.ghlMirrorRecorded === false) {
      // Invoice exists in GHL but the recorded payment failed — invoice stays
      // Draft. Retry only the record-payment call.
      if (attempts >= maxAttempts) {
        summary.exhausted += 1;
        continue;
      }
      processed += 1;
      try {
        await recordGhlInvoicePayment(meta.ghlMirrorInvoiceId, {
          amount: Number(row.amount),
          mode: "other",
          notes: "Mirrored from Stripe Checkout (not charged in GHL)",
          liveMode: resolveCheckoutLiveMode(),
        });
        await persistMirrorOutcome(prisma, row.id, {
          invoiceId: meta.ghlMirrorInvoiceId,
          recorded: true,
        });
        summary.recordRetried += 1;
      } catch (err) {
        log.warn?.(
          { err: err.message, checkoutId: row.id },
          "GHL mirror record-payment retry failed",
        );
        await persistMirrorOutcome(prisma, row.id, {
          invoiceId: meta.ghlMirrorInvoiceId,
          recorded: false,
          reason: "ghl_record_payment_failed",
        });
        summary.stillSkipped += 1;
      }
      continue;
    }

    if (meta.ghlMirrorInvoiceId) continue;
    if (PERMANENT_MIRROR_SKIP_REASONS.has(String(meta.ghlMirrorReason || ""))) {
      summary.permanent += 1;
      continue;
    }
    if (attempts >= maxAttempts) {
      summary.exhausted += 1;
      continue;
    }

    processed += 1;
    summary.candidates += 1;
    const result = await mirrorStripePaidCheckoutToGhl(
      prisma,
      buildMirrorPayloadFromCheckout(row),
      { logger: log },
    );
    if (result?.invoiceId) {
      summary.mirrored += 1;
    } else {
      summary.stillSkipped += 1;
    }
  }

  log.info?.(
    { event: "ghl.mirror_retry", ...summary },
    "GHL mirror retry sweep done",
  );
  return summary;
}

/**
 * Mirror a Stripe renewal (`invoice.paid`, subscription_cycle) into GHL
 * Payments using the LC SubscriptionInvoice as the idempotency anchor.
 * Returns the mirror result plus the LC invoice row id.
 */
async function mirrorStripeRenewalInvoice(
  prisma,
  { subscription, amountTotal, currency, logger } = {},
) {
  const log = logger || console;
  try {
    if (!subscription?.id || !amountTotal) {
      return { skipped: true, reason: "missing_inputs" };
    }

    const existing = await prisma.subscriptionInvoice.findFirst({
      where: {
        organizationSubscriptionId: subscription.id,
        stripeInvoiceId: subscription.stripeInvoiceId,
      },
      orderBy: { createdAt: "desc" },
    });
    if (existing?.ghlInvoiceId) {
      return { skipped: true, reason: "already_mirrored", invoiceId: existing.ghlInvoiceId };
    }

    let lcInvoice = existing;
    if (!lcInvoice) {
      const { createSubscriptionInvoice } = require("../subscription/subscriptionBilling");
      lcInvoice = await prisma.$transaction((tx) =>
        createSubscriptionInvoice(tx, subscription, {
          amount: Number(amountTotal) / 100,
          status: "PAID",
          notes: "Stripe renewal",
          idempotencyKey: `stripe-invoice:${subscription.stripeInvoiceId}`,
          externalPaymentRef: subscription.stripeInvoiceId,
        }),
      );
      await prisma.subscriptionInvoice.update({
        where: { id: lcInvoice.id },
        data: { stripeInvoiceId: subscription.stripeInvoiceId, paidAt: new Date() },
      }).catch(() => {});
    }

    const user = subscription.loanAiUser || {};
    const org = subscription.organization || {};
    const pkg = subscription.package || {};
    const result = await mirrorStripePaidCheckoutToGhl(
      prisma,
      {
        checkoutId: null,
        email: user.email || org.email || null,
        firstName: user.firstName || org.name || "",
        lastName: user.lastName || "",
        phone: user.phone || org.phone || null,
        companyName: org.name || null,
        packageCode: pkg.code || null,
        billingCycle: subscription.billingCycle || "MONTHLY",
        planName: pkg.name || null,
        addOnCodes: [],
        amountTotal,
        currency: (currency || "USD").toUpperCase(),
        stripeSubscriptionId: subscription.stripeSubscriptionId || null,
      },
      { logger: log },
    );

    if (result?.invoiceId && lcInvoice?.id) {
      await prisma.subscriptionInvoice
        .update({
          where: { id: lcInvoice.id },
          data: { ghlInvoiceId: result.invoiceId },
        })
        .catch(() => {});
    }
    return { ...result, lcInvoiceId: lcInvoice?.id || null };
  } catch (err) {
    log.warn?.(
      { err: err.message },
      "Stripe renewal mirror failed",
    ) || console.warn("Stripe renewal mirror failed:", err.message);
    return { skipped: true, reason: err.message || "renewal_mirror_failed" };
  }
}

module.exports = {
  mirrorStripePaidCheckoutToGhl,
  mirrorStripePaidCheckoutToGhlInBackground,
  mirrorCheckoutByIdInBackground,
  retryMissingGhlMirrors,
  mirrorStripeRenewalInvoice,
  buildMirrorPayloadFromCheckout,
  dollarsFromStripeAmount,
};
