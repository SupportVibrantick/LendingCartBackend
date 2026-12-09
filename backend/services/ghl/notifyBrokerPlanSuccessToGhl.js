const axios = require("axios");
const { commonLogs } = require("../logger/contextLogger");

/**
 * Outbound: Loan AI paid plan → GHL Inbound Webhook (Starter / Pro / Elite success workflows).
 * Fired on first purchase AND mid-cycle plan upgrades (broker settings → Upgrade).
 *
 * Env (Inbound Webhook URL from each GHL workflow trigger):
 *   GHL_STARTER_SUCCESS_WEBHOOK_URL  — BASIC / Starter
 *   GHL_PRO_SUCCESS_WEBHOOK_URL      — PRO
 *   GHL_ELITE_SUCCESS_WEBHOOK_URL    — ELITE
 *
 * Comma-separated URLs allowed (live + copy workflows).
 * Payload includes is_upgrade + from_package_code when fulfillment is PLAN_UPGRADE.
 */

const PLAN_SUCCESS_EVENTS = Object.freeze({
  BASIC: "broker_starter_success",
  STARTER: "broker_starter_success",
  PRO: "broker_pro_success",
  ELITE: "broker_elite_success",
});

const PLAN_ENV_KEYS = Object.freeze({
  BASIC: "GHL_STARTER_SUCCESS_WEBHOOK_URL",
  STARTER: "GHL_STARTER_SUCCESS_WEBHOOK_URL",
  PRO: "GHL_PRO_SUCCESS_WEBHOOK_URL",
  ELITE: "GHL_ELITE_SUCCESS_WEBHOOK_URL",
});

function splitWebhookUrls(raw) {
  return String(raw || "")
    .split(/[\s,]+/)
    .map((u) => u.trim())
    .filter(Boolean)
    .filter((u) => !u.includes("/hooks/.../"));
}

function normalizePackageCode(packageCode) {
  const code = String(packageCode || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  if (code === "BASIC" || code === "STARTER") return "BASIC";
  if (code === "PRO") return "PRO";
  if (code === "ELITE") return "ELITE";
  return null;
}

function getPlanSuccessWebhookUrls(packageCode) {
  const normalized = normalizePackageCode(packageCode);
  if (!normalized) return [];
  const envKey = PLAN_ENV_KEYS[normalized];
  const urls = splitWebhookUrls(process.env[envKey]);
  const seen = new Set();
  return urls.filter((url) => {
    if (seen.has(url)) return false;
    seen.add(url);
    return true;
  });
}

function isBrokerPlanSuccessWebhookConfigured(packageCode) {
  return getPlanSuccessWebhookUrls(packageCode).length > 0;
}

async function postPlanSuccessWebhook(url, payload, log) {
  try {
    const res = await axios.post(url, payload, {
      timeout: 10000,
      headers: { "Content-Type": "application/json" },
      validateStatus: (s) => s >= 200 && s < 300,
    });
    log.info?.("GHL broker plan success webhook ok", {
      event: payload.event,
      email: payload.email,
      packageCode: payload.package_code,
      status: res.status,
    }) ||
      console.log("GHL broker plan success webhook ok", payload.event, payload.email);
    return { ok: true, status: res.status, url };
  } catch (err) {
    log.warn?.("GHL broker plan success webhook failed", {
      event: payload.event,
      email: payload.email,
      packageCode: payload.package_code,
      status: err.response?.status || null,
      message: err.message,
    }) ||
      console.warn(
        "GHL broker plan success webhook failed:",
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
 * @param {string} input.packageCode BASIC | PRO | ELITE | STARTER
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
 * @param {import("fastify").FastifyBaseLogger | Console} [logger]
 */
async function notifyBrokerPlanSuccessToGhl(input = {}, { logger } = {}) {
  const log = logger || commonLogs;
  const packageCode = normalizePackageCode(input.packageCode);
  const urls = getPlanSuccessWebhookUrls(packageCode);

  if (!packageCode) {
    return { skipped: true, reason: "UNKNOWN_PACKAGE" };
  }

  if (!urls.length) {
    log.info?.(
      "GHL broker plan success webhook skipped — URL unset",
      { packageCode, email: input.email },
    );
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
  const event = PLAN_SUCCESS_EVENTS[packageCode];
  const payload = {
    event,
    email,
    first_name: input.firstName ? String(input.firstName).trim() : "",
    last_name: input.lastName ? String(input.lastName).trim() : "",
    phone: input.phone ? String(input.phone).trim() : "",
    company: input.company ? String(input.company).trim() : "",
    package_code: packageCode,
    plan:
      packageCode === "BASIC"
        ? "starter"
        : packageCode === "PRO"
          ? "pro"
          : "elite",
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
    paid_at: new Date().toISOString(),
  };

  const results = await Promise.all(
    urls.map((url) => postPlanSuccessWebhook(url, payload, log)),
  );

  const anyOk = results.some((r) => r.ok);
  const anyFailed = results.some((r) => r.failed);

  return {
    skipped: false,
    packageCode,
    event,
    urlCount: urls.length,
    results,
    failed: anyFailed && !anyOk,
    partialFailure: anyOk && anyFailed,
  };
}

/**
 * Fire-and-forget — never throws to checkout fulfillment.
 */
function notifyBrokerPlanSuccessToGhlInBackground(input, opts) {
  setImmediate(() => {
    notifyBrokerPlanSuccessToGhl(input, opts).catch((err) => {
      (opts?.logger || commonLogs).warn?.(
        "GHL broker plan success notify unexpected error",
        { err: err?.message, email: input?.email },
      ) ||
        console.warn(
          "GHL broker plan success notify unexpected error:",
          err?.message,
        );
    });
  });
}

/**
 * Build notify input from a fulfilled LoanAiGhlCheckout row (+ includes).
 */
function buildPlanSuccessPayloadFromCheckout(checkout, overrides = {}) {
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
  };
}

module.exports = {
  PLAN_SUCCESS_EVENTS,
  PLAN_ENV_KEYS,
  normalizePackageCode,
  getPlanSuccessWebhookUrls,
  isBrokerPlanSuccessWebhookConfigured,
  notifyBrokerPlanSuccessToGhl,
  notifyBrokerPlanSuccessToGhlInBackground,
  buildPlanSuccessPayloadFromCheckout,
};
