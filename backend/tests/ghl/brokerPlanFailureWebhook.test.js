const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");

describe("notifyBrokerPlanFailureToGhl", () => {
  const envKeys = ["GHL_FAILED_PAYMENT_WEBHOOK_URL"];
  let saved = {};

  beforeEach(() => {
    saved = {};
    for (const key of envKeys) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
    delete require.cache[
      require.resolve("../../services/ghl/notifyBrokerPlanFailureToGhl")
    ];
  });

  afterEach(() => {
    for (const key of envKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    delete require.cache[
      require.resolve("../../services/ghl/notifyBrokerPlanFailureToGhl")
    ];
  });

  it("skips when webhook URL unset", async () => {
    const {
      notifyBrokerPlanFailureToGhl,
      isBrokerPlanFailureWebhookConfigured,
    } = require("../../services/ghl/notifyBrokerPlanFailureToGhl");

    assert.equal(isBrokerPlanFailureWebhookConfigured(), false);
    const result = await notifyBrokerPlanFailureToGhl({
      email: "buyer@example.com",
      packageCode: "PRO",
    });
    assert.equal(result.skipped, true);
    assert.equal(result.reason, "WEBHOOK_URL_UNSET");
  });

  it("ignores placeholder URLs", () => {
    process.env.GHL_FAILED_PAYMENT_WEBHOOK_URL =
      "https://services.leadconnectorhq.com/hooks/.../webhook-trigger/fail";
    const {
      getFailedPaymentWebhookUrls,
      isBrokerPlanFailureWebhookConfigured,
    } = require("../../services/ghl/notifyBrokerPlanFailureToGhl");

    assert.deepEqual(getFailedPaymentWebhookUrls(), []);
    assert.equal(isBrokerPlanFailureWebhookConfigured(), false);
  });

  it("builds payload from checkout row", () => {
    const {
      buildPlanFailurePayloadFromCheckout,
      FAILURE_EVENT,
    } = require("../../services/ghl/notifyBrokerPlanFailureToGhl");

    assert.equal(FAILURE_EVENT, "broker_payment_failed");

    const payload = buildPlanFailurePayloadFromCheckout(
      {
        id: "chk_fail_1",
        billingCycle: "YEARLY",
        ghlContactId: "ghl_fail",
        lastError: "card declined",
        package: { code: "BASIC", name: "Starter" },
        loanAiUser: {
          email: "fail@example.com",
          firstName: "Fail",
          lastName: "Case",
          phone: "+15550001111",
          companyName: "Fail Co",
        },
        metadata: {
          provider: "stripe",
          type: "PLAN_UPGRADE",
          fromPackageCode: "BASIC",
          toPackageCode: "PRO",
        },
      },
      { reason: "Stripe checkout session expired" },
    );

    assert.equal(payload.email, "fail@example.com");
    assert.equal(payload.packageCode, "PRO");
    assert.equal(payload.isUpgrade, true);
    assert.equal(payload.fromPackageCode, "BASIC");
    assert.equal(payload.provider, "stripe");
    assert.equal(payload.reason, "Stripe checkout session expired");
    assert.equal(payload.checkoutId, "chk_fail_1");
  });
});
