const axios = require("axios");
const { commonLogs } = require("../logger/contextLogger");
const {
  normalizePackageCode,
} = require("./notifyBrokerPlanSuccessToGhl");

/**
 * Outbound: Loan AI payment failed → GHL Inbound Webhook
 * ("Payment Failed - LoanAI- Broker" / Failed Payment pipeline stage).
 *
 * Env (Inbound Webhook URL from the GHL workflow trigger):
 *   GHL_FAILED_PAYMENT_WEBHOOK_URL
 *
 * Comma-separated URLs allowed (live + copy workflows).
 * Fired from GHL PaymentFailed webhooks AND Stripe checkout expire /
 * invoice.payment_failed paths once the checkout is marked FAILED.
 */

const FAILURE_EVENT = "broker_payment_failed";

function splitWebhookUrls(raw) {
  return String(raw || "")
    .split(/[\s,]+/)
    .map((u) => u.trim())
    .filter(Boolean)
    .filter((u) => !u.includes("/hooks/.../"));
}

function getFailedPaymentWebhookUrls() {
  const urls = splitWebhookUrls(process.env.GHL_FAILED_PAYMENT_WEBHOOK_URL);
  const seen = new Set();
  return urls.filter((url) => {
    if (seen.has(url)) return false;
    seen.add(url);
    return true;
  });
}

function isBrokerPlanFailureWebhookConfigured() {
  return getFailedPaymentWebhookUrls().length > 0;
}

async function postPlanFailureWebhook(url, payload, log) {
  try {
    const res = await axios.post(url, payload, {
      timeout: 10000,
      headers: { "Content-Type": "application/json" },
      validateStatus: (s) => s >= 200 && s < 300,
    });
    log.info?.("GHL broker payment failed webhook ok", {
      event: payload.event,
      email: payload.email,
      packageCode: payload.package_code,
      status: res.status,
    }) ||
      console.log(
        "GHL broker payment failed webhook ok",
        payload.event,
        payload.email,
      );
    return { ok: true, status: res.status, url };
  } catch (err) {
    log.warn?.("GHL broker payment failed webhook failed", {
      event: payload.event,
      email: payload.email,
      packageCode: payload.package_code,
      status: err.response?.status || null,
      message: err.message,
    }) ||
      console.warn(
        "GHL broker payment failed webhook failed:",
        err.message,
        payload.email,
      );
    return {
      ok: false,
      failed: true,
      status: err.response?.status || null,
      error: err.message,
      url,
    };
  }
}

/**
 * @param {object} input
 * @param {string} [input.packageCode]
 * @param {string} input.email
 * @param {string} [input.firstName]
 * @param {string} [input.lastName]
 * @param {string} [input.phone]
 * @param {string} [input.company]
 * @param {string} [input.checkoutId]
 * @param {string} [input.billingCycle]
 * @param {string} [input.provider] stripe | ghl
 * @param {string} [input.ghlContactId]
 * @param {boolean} [input.isUpgrade]
 * @param {string} [input.fromPackageCode]
 * @param {string} [input.reason]
 */
async function notifyBrokerPlanFailureToGhl(input = {}, { logger } = {}) {
  const log = logger || commonLogs;
  const urls = getFailedPaymentWebhookUrls();
  const packageCode = normalizePackageCode(input.packageCode);

  if (!urls.length) {
    log.info?.("GHL broker payment failed webhook skipped — URL unset", {
      packageCode,
      email: input.email,
    });
    return { skipped: true, reason: "WEBHOOK_URL_UNSET", packageCode };
  }

  const email = String(input.email || "")
    .trim()
    .toLowerCase();
  if (!email) {
    return { skipped: true, reason: "MISSING_EMAIL", packageCode };
  }

  const fromPackageCode = normalizePackageCode(input.fromPackageCode);
  const isUpgrade = Boolean(input.isUpgrade) || Boolean(fromPackageCode);
  const plan =
    packageCode === "BASIC"
      ? "starter"
      : packageCode === "PRO"
        ? "pro"
        : packageCode === "ELITE"
          ? "elite"
          : null;

  const payload = {
    event: FAILURE_EVENT,
    email,
    first_name: input.firstName ? String(input.firstName).trim() : "",
    last_name: input.lastName ? String(input.lastName).trim() : "",
    phone: input.phone ? String(input.phone).trim() : "",
    company: input.company ? String(input.company).trim() : "",
    package_code: packageCode,
    plan,
    billing_cycle: String(input.billingCycle || "")
      .trim()
      .toUpperCase() || null,
    provider: String(input.provider || "")
      .trim()
      .toLowerCase() || null,
    checkout_id: input.checkoutId ? String(input.checkoutId) : null,
    ghl_contact_id: input.ghlContactId ? String(input.ghlContactId) : null,
    is_upgrade: isUpgrade,
    from_package_code: fromPackageCode,
    from_plan: fromPackageCode
      ? fromPackageCode === "BASIC"
        ? "starter"
        : fromPackageCode === "PRO"
          ? "pro"
          : "elite"
      : null,
    reason: input.reason ? String(input.reason).slice(0, 500) : null,
    failed_at: new Date().toISOString(),
    // Convenience for GHL workflows that add discontinue-style tags
    tag_hint: "loan-automation-discontinue",
  };

  const results = await Promise.all(
    urls.map((url) => postPlanFailureWebhook(url, payload, log)),
  );

  const anyOk = results.some((r) => r.ok);
  const anyFailed = results.some((r) => r.failed);

  return {
    skipped: false,
    packageCode,
    event: FAILURE_EVENT,
    urlCount: urls.length,
    results,
    failed: anyFailed && !anyOk,
    partialFailure: anyOk && anyFailed,
  };
}

function notifyBrokerPlanFailureToGhlInBackground(input, opts) {
  setImmediate(() => {
    notifyBrokerPlanFailureToGhl(input, opts).catch((err) => {
      (opts?.logger || commonLogs).warn?.(
        "GHL broker payment failed notify unexpected error",
        { err: err?.message, email: input?.email },
      ) ||
        console.warn(
          "GHL broker payment failed notify unexpected error:",
          err?.message,
        );
    });
  });
}

function buildPlanFailurePayloadFromCheckout(checkout, overrides = {}) {
  const user = checkout?.loanAiUser || {};
  const pkg = checkout?.package || {};
  const meta =
    checkout?.metadata && typeof checkout.metadata === "object"
      ? checkout.metadata
      : {};

  const isUpgrade =
    overrides.isUpgrade === true ||
    String(meta.type || "").toUpperCase() === "PLAN_UPGRADE";

  return {
    packageCode:
      overrides.packageCode ||
      meta.toPackageCode ||
      pkg.code ||
      meta.packageCode,
    email: meta.organizationEmail || user.email || overrides.email,
    firstName: meta.firstName || user.firstName || "",
    lastName: meta.lastName || user.lastName || "",
    phone: meta.organizationPhone || meta.phone || user.phone || "",
    company: meta.organizationName || user.companyName || "",
    checkoutId: checkout?.id || null,
    billingCycle: checkout?.billingCycle || meta.billingCycle || null,
    provider: overrides.provider || meta.provider || null,
    ghlContactId: checkout?.ghlContactId || overrides.ghlContactId || null,
    isUpgrade,
    fromPackageCode:
      overrides.fromPackageCode || meta.fromPackageCode || null,
    reason: overrides.reason || checkout?.lastError || "payment_failed",
  };
}

module.exports = {
  FAILURE_EVENT,
  getFailedPaymentWebhookUrls,
  isBrokerPlanFailureWebhookConfigured,
  notifyBrokerPlanFailureToGhl,
  notifyBrokerPlanFailureToGhlInBackground,
  buildPlanFailurePayloadFromCheckout,
};
