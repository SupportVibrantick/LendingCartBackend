/**
 * Push a Loan AI subscription buyer into GHL as a contact (lead).
 *
 * Stages:
 *  - checkout_started : user opened Stripe/GHL checkout for a plan
 *  - paid             : payment confirmed + subscription fulfilled
 *  - failed           : payment declined / checkout expired without pay
 *
 * Independent of GHL invoice mirroring (needs no GHL price/product mapping),
 * so the lead reaches GHL even when invoice mirroring is skipped.
 * Never throws to callers — checkout / fulfillment must not depend on GHL.
 */

const { isGhlEnabled } = require("../../config/env");
const ghlService = require("../../modules/ghl/ghl.service");

const STAGES = {
  checkout_started: {
    leadType: "Subscription Checkout",
    tags: ["checkout-started"],
  },
  paid: {
    leadType: "Subscription Paid",
    tags: ["subscription-paid", "loan-ai-customer"],
  },
  failed: {
    leadType: "Subscription Payment Failed",
    tags: [
      "subscription-payment-failed",
      "loan-automation-discontinue",
    ],
  },
};

function slug(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "");
}

function pickRealPhone(...candidates) {
  for (const c of candidates) {
    const digits = digitsOnly(c);
    if (digits.length >= 10) return String(c).trim();
  }
  return undefined;
}

function buildSubscriptionLeadPayload(checkout, stage) {
  const user = checkout?.loanAiUser || {};
  const pkg = checkout?.package || {};
  const meta =
    checkout?.metadata && typeof checkout.metadata === "object"
      ? checkout.metadata
      : {};

  const email = String(meta.organizationEmail || user.email || "")
    .trim()
    .toLowerCase();
  const packageCode = pkg.code || meta.packageCode || "";
  const packageName = pkg.name || meta.packageName || packageCode;
  const billingCycle = checkout?.billingCycle || meta.billingCycle || "MONTHLY";
  const provider = slug(meta.provider || "");
  const stageCfg = STAGES[stage] || STAGES.paid;

  const tags = [
    "loanautomation-lead",
    "loan-ai-subscription",
    ...stageCfg.tags,
    packageCode ? `plan-${slug(packageCode)}` : null,
    billingCycle ? `cycle-${slug(billingCycle)}` : null,
    provider ? `pay-${provider}` : null,
  ];
  if (Array.isArray(meta.addOnCodes) && meta.addOnCodes.length) {
    tags.push("has-addons");
  }

  return {
    email,
    firstName: String(meta.firstName || user.firstName || "").trim(),
    lastName: String(meta.lastName || user.lastName || "").trim(),
    phone: pickRealPhone(meta.organizationPhone, meta.phone, user.phone),
    companyName:
      String(meta.organizationName || user.companyName || "").trim() ||
      undefined,
    leadSource: "LendingCart Website",
    leadType: stageCfg.leadType,
    interestedPlan: [packageName, billingCycle === "YEARLY" ? "Yearly" : "Monthly"]
      .filter(Boolean)
      .join(" "),
    lendingCartLeadId: checkout?.id || user.id || "",
    tags: [...new Set(tags.filter(Boolean))],
  };
}

/**
 * @param {object} prisma
 * @param {object} checkout LoanAiGhlCheckout with `loanAiUser` and `package` included
 * @param {{ stage?: "checkout_started"|"paid"|"failed", logger?: any }} [options]
 */
async function syncSubscriptionLeadToGhl(prisma, checkout, options = {}) {
  const { stage = "paid", logger } = options;
  const log = logger || console;

  try {
    if (!isGhlEnabled()) return { skipped: true, reason: "GHL_ENABLED=false" };
    if (!ghlService.canSyncContacts()) {
      return { skipped: true, reason: "ghl_contact_sync_not_configured" };
    }

    const payload = buildSubscriptionLeadPayload(checkout, stage);
    if (!payload.email) return { skipped: true, reason: "missing_email" };

    const result = await ghlService.upsertGhlContact(payload);

    if (stage === "paid" && result?.ghlContactId && checkout?.id && !checkout.ghlContactId) {
      try {
        await prisma.loanAiGhlCheckout.update({
          where: { id: checkout.id },
          data: { ghlContactId: result.ghlContactId },
        });
      } catch {
        // non-fatal
      }
    }

    return { ghlContactId: result?.ghlContactId || null, stage };
  } catch (err) {
    const message = err?.message || "GHL subscription lead sync failed";
    if (log.warn) {
      log.warn(
        { err: message, checkoutId: checkout?.id, stage },
        "GHL subscription lead sync failed",
      );
    } else {
      console.warn("GHL subscription lead sync failed:", message);
    }
    return { skipped: true, reason: message };
  }
}

function syncSubscriptionLeadToGhlInBackground(prisma, checkout, options = {}) {
  setImmediate(() => {
    syncSubscriptionLeadToGhl(prisma, checkout, options).catch((err) => {
      console.warn("Background GHL subscription lead sync error:", err.message);
    });
  });
}

module.exports = {
  syncSubscriptionLeadToGhl,
  syncSubscriptionLeadToGhlInBackground,
  buildSubscriptionLeadPayload,
};
