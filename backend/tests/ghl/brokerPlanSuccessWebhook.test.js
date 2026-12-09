const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");

describe("notifyBrokerPlanSuccessToGhl", () => {
  const envKeys = [
    "GHL_STARTER_SUCCESS_WEBHOOK_URL",
    "GHL_PRO_SUCCESS_WEBHOOK_URL",
    "GHL_ELITE_SUCCESS_WEBHOOK_URL",
  ];
  let saved = {};

  beforeEach(() => {
    saved = {};
    for (const key of envKeys) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
    delete require.cache[
      require.resolve("../../services/ghl/notifyBrokerPlanSuccessToGhl")
    ];
  });

  afterEach(() => {
    for (const key of envKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    delete require.cache[
      require.resolve("../../services/ghl/notifyBrokerPlanSuccessToGhl")
    ];
  });

  it("maps BASIC/STARTER/PRO/ELITE package codes", () => {
    const {
      normalizePackageCode,
      PLAN_SUCCESS_EVENTS,
    } = require("../../services/ghl/notifyBrokerPlanSuccessToGhl");
    assert.equal(normalizePackageCode("basic"), "BASIC");
    assert.equal(normalizePackageCode("Starter"), "BASIC");
    assert.equal(normalizePackageCode("PRO"), "PRO");
    assert.equal(normalizePackageCode("elite"), "ELITE");
    assert.equal(normalizePackageCode("other"), null);
    assert.equal(PLAN_SUCCESS_EVENTS.BASIC, "broker_starter_success");
    assert.equal(PLAN_SUCCESS_EVENTS.PRO, "broker_pro_success");
    assert.equal(PLAN_SUCCESS_EVENTS.ELITE, "broker_elite_success");
  });

  it("resolves plan-specific webhook URLs and ignores placeholders", () => {
    process.env.GHL_STARTER_SUCCESS_WEBHOOK_URL =
      "https://services.leadconnectorhq.com/hooks/abc/webhook-trigger/starter";
    process.env.GHL_PRO_SUCCESS_WEBHOOK_URL =
      "https://services.leadconnectorhq.com/hooks/.../pro";
    const {
      getPlanSuccessWebhookUrls,
      isBrokerPlanSuccessWebhookConfigured,
    } = require("../../services/ghl/notifyBrokerPlanSuccessToGhl");

    assert.deepEqual(getPlanSuccessWebhookUrls("BASIC"), [
      "https://services.leadconnectorhq.com/hooks/abc/webhook-trigger/starter",
    ]);
    assert.equal(isBrokerPlanSuccessWebhookConfigured("PRO"), false);
    assert.equal(isBrokerPlanSuccessWebhookConfigured("ELITE"), false);
  });

  it("builds payload from checkout row", () => {
    const {
      buildPlanSuccessPayloadFromCheckout,
    } = require("../../services/ghl/notifyBrokerPlanSuccessToGhl");
    const payload = buildPlanSuccessPayloadFromCheckout(
      {
        id: "chk_1",
        billingCycle: "MONTHLY",
        ghlContactId: "ghl_1",
        package: { code: "PRO", name: "Pro" },
        loanAiUser: {
          email: "buyer@example.com",
          firstName: "Ada",
          lastName: "Lovelace",
          phone: "+15551212",
          companyName: "LC",
        },
        metadata: { provider: "stripe" },
      },
      { provider: "stripe" },
    );
    assert.equal(payload.packageCode, "PRO");
    assert.equal(payload.email, "buyer@example.com");
    assert.equal(payload.checkoutId, "chk_1");
    assert.equal(payload.provider, "stripe");
    assert.equal(payload.isUpgrade, false);
  });

  it("builds upgrade payload from PLAN_UPGRADE checkout metadata", () => {
    const {
      buildPlanSuccessPayloadFromCheckout,
    } = require("../../services/ghl/notifyBrokerPlanSuccessToGhl");
    const payload = buildPlanSuccessPayloadFromCheckout({
      id: "chk_upg",
      billingCycle: "YEARLY",
      package: { code: "ELITE" },
      loanAiUser: { email: "broker@example.com", firstName: "Bo" },
      metadata: {
        type: "PLAN_UPGRADE",
        fromPackageCode: "PRO",
        toPackageCode: "ELITE",
        provider: "stripe",
      },
    });
    assert.equal(payload.isUpgrade, true);
    assert.equal(payload.packageCode, "ELITE");
    assert.equal(payload.fromPackageCode, "PRO");
    assert.equal(payload.email, "broker@example.com");
  });

  it("skips notify when URL unset", async () => {
    const {
      notifyBrokerPlanSuccessToGhl,
    } = require("../../services/ghl/notifyBrokerPlanSuccessToGhl");
    const result = await notifyBrokerPlanSuccessToGhl({
      packageCode: "ELITE",
      email: "a@b.com",
    });
    assert.equal(result.skipped, true);
    assert.equal(result.reason, "WEBHOOK_URL_UNSET");
  });
});
