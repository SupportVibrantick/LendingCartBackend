const {
  provisionBrokerFromLoanAi,
  ensureBrokerAdminAccess,
} = require("../broker/provisionBrokerFromLoanAi");
const {
  assignPlanToOrganization,
  markInvoicePaid,
  changePlan,
  applyAddOnUpgrade,
} = require("../subscription/subscriptionBilling");
const {
  LOAN_AI_FREE_TRIAL_NOTE,
  LOAN_AI_CARD_TRIAL_NOTE,
  getFreeTrialDays,
  isLoanAiFreeTrial: isLoanAiFreeTrialNote,
  isLoanAiCardTrial: isLoanAiCardTrialNote,
} = require("../subscription/freeTrial");
const {
  logPaymentStatusChanged,
} = require("./ghlPaymentLogger");
const {
  syncAgencyLocationForSubscription,
} = require("./organizationGhlAgencyLocation.service");
const {
  resolvePurchasedAddOns,
} = require("../../utils/subscription/addOnCatalog");
const {
  syncSubscriptionLeadToGhlInBackground,
} = require("./syncSubscriptionLeadToGhl");
const {
  notifyBrokerPlanSuccessToGhlInBackground,
  buildPlanSuccessPayloadFromCheckout,
} = require("./notifyBrokerPlanSuccessToGhl");
const {
  sendLoanAiPurchaseConfirmationEmail,
} = require("../emails/loanAiPurchaseConfirmationEmail");

/**
 * Best-effort purchase confirmation to the buyer email after paid checkout.
 * Never throws — fulfillment must not fail because of mail errors.
 */
async function sendPurchaseConfirmationEmail(prisma, checkout, extras = {}) {
  try {
    const user = checkout?.loanAiUser;
    const email = String(
      extras.email ||
        checkout?.metadata?.organizationEmail ||
        user?.email ||
        "",
    )
      .trim()
      .toLowerCase();
    if (!email || !checkout?.id) return null;

    const meta =
      checkout.metadata && typeof checkout.metadata === "object"
        ? checkout.metadata
        : {};
    const addOnCodes = Array.isArray(extras.addOnCodes)
      ? extras.addOnCodes
      : Array.isArray(meta.addOnCodes)
        ? meta.addOnCodes
        : [];

    const queued = await sendLoanAiPurchaseConfirmationEmail({
      prisma,
      email,
      firstName:
        extras.firstName ||
        meta.firstName ||
        user?.firstName ||
        String(email).split("@")[0],
      organizationName:
        extras.organizationName ||
        meta.organizationName ||
        deriveOrgName(user || { email }),
      packageName:
        extras.packageName ||
        checkout.package?.name ||
        checkout.package?.code ||
        "Selected Plan",
      billingCycle: checkout.billingCycle || "MONTHLY",
      amount: checkout.amount,
      currency: checkout.currency || "USD",
      addOnCodes,
      isAddOnUpgrade: Boolean(extras.isAddOnUpgrade),
      checkoutId: checkout.id,
    });

    // Best-effort immediate flush so confirmation is not stuck if the
    // dedicated email worker is not running (common in local/dev).
    try {
      const { processEmailOutbox } = require("../email");
      await processEmailOutbox(prisma);
    } catch (flushErr) {
      console.error(
        "Loan AI purchase confirmation outbox flush failed:",
        flushErr.message || flushErr,
      );
    }

    return queued;
  } catch (err) {
    console.error(
      "Loan AI purchase confirmation email failed:",
      err.message || err,
    );
    return null;
  }
}

function deriveOrgName(user) {
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  if (name) return `${name} Brokerage`;
  const local = String(user.email || "").split("@")[0] || "LoanAI";
  return `${local} Brokerage`;
}

function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "");
}

function resolveOrganizationDetailsFromCheckout(checkout, user, paymentMeta = {}) {
  const meta =
    checkout?.metadata && typeof checkout.metadata === "object"
      ? checkout.metadata
      : {};

  const organizationName =
    String(meta.organizationName || "").trim() || deriveOrgName(user);

  const organizationEmail =
    String(meta.organizationEmail || "").trim().toLowerCase() || user.email;

  const phoneDigits = digitsOnly(
    meta.organizationPhone || meta.phone || paymentMeta.phone,
  );
  const organizationPhone =
    phoneDigits.length >= 10
      ? phoneDigits.slice(0, 15)
      : `1555${String(Date.now()).slice(-7)}`;

  const firstName =
    String(meta.firstName || "").trim() || user.firstName || "Loan";
  const lastName =
    String(meta.lastName || "").trim() || user.lastName || "AI";

  const addOnCodes = Array.isArray(meta.addOnCodes)
    ? meta.addOnCodes.filter(Boolean)
    : [];

  return {
    organizationName,
    organizationEmail,
    organizationPhone,
    firstName,
    lastName,
    addOnCodes,
  };
}

/**
 * Best-effort org → Agency Pro/Elite location mapping.
 * Never throws — subscription activation must not fail because of mapping errors.
 */
async function syncAgencyLocationAfterFulfillment(
  prisma,
  { organizationId, organizationSubscriptionId, packageCode },
) {
  return syncAgencyLocationForSubscription(prisma, {
    organizationId,
    organizationSubscriptionId,
    packageCode,
  });
}

/**
 * Activate LendingCart subscription after a verified GHL payment.
 * Idempotent: safe if checkout already PAID / already provisioned.
 */
async function fulfillPaidGhlCheckout(prisma, io, checkout, paymentMeta = {}) {
  if (!checkout?.id) {
    throw Object.assign(new Error("Checkout is required"), { statusCode: 400 });
  }

  const fresh = await prisma.loanAiGhlCheckout.findUnique({
    where: { id: checkout.id },
    include: {
      loanAiUser: true,
      package: true,
      organizationSubscription: true,
    },
  });

  if (!fresh) {
    throw Object.assign(new Error("Checkout not found"), { statusCode: 404 });
  }

  // Webhook replay: subscription already active — still retry Agency location sync.
  if (fresh.status === "PAID" && fresh.organizationSubscriptionId) {
    const agencyLocation = await syncAgencyLocationAfterFulfillment(prisma, {
      organizationId:
        fresh.organizationSubscription?.organizationId ||
        fresh.loanAiUser?.brokerOrganizationId ||
        null,
      organizationSubscriptionId: fresh.organizationSubscriptionId,
      packageCode: fresh.package?.code || null,
    });

    return {
      alreadyProcessed: true,
      checkoutId: fresh.id,
      organizationSubscriptionId: fresh.organizationSubscriptionId,
      loanAiUserId: fresh.loanAiUserId,
      agencyLocation,
    };
  }

  const user = fresh.loanAiUser;
  if (!user) {
    throw Object.assign(new Error("Checkout user missing"), { statusCode: 404 });
  }

  const ghlContactId = paymentMeta.ghlContactId || fresh.ghlContactId;
  const ghlInvoiceId = paymentMeta.ghlInvoiceId || fresh.ghlInvoiceId;
  const ghlSubscriptionId =
    paymentMeta.ghlSubscriptionId || fresh.ghlSubscriptionId;
  const ghlPriceId = paymentMeta.ghlPriceId || fresh.ghlPriceId;
  const ghlProductId = paymentMeta.ghlProductId || fresh.ghlProductId;
  const ghlTransactionId = paymentMeta.ghlTransactionId || null;
  const stripeSubscriptionId =
    paymentMeta.stripeSubscriptionId || null;
  const stripeCustomerId = paymentMeta.stripeCustomerId || null;
  const stripeBillingFields = {
    ...(stripeSubscriptionId ? { stripeSubscriptionId } : {}),
    ...(stripeCustomerId ? { stripeCustomerId } : {}),
  };

  const periodStart = paymentMeta.currentPeriodStart
    ? new Date(paymentMeta.currentPeriodStart)
    : new Date();
  const periodEnd = paymentMeta.currentPeriodEnd
    ? new Date(paymentMeta.currentPeriodEnd)
    : null;

  let organizationSubscriptionId = fresh.organizationSubscriptionId;
  let organizationId = user.brokerOrganizationId || null;
  let provisioned = false;

  if (user.brokerOrganizationId) {
    const existingSub = await prisma.organizationSubscription.findFirst({
      where: {
        organizationId: user.brokerOrganizationId,
        status: { in: ["TRIAL", "ACTIVE", "PAST_DUE", "PENDING"] },
      },
    });

    if (existingSub) {
      const orgDetails = resolveOrganizationDetailsFromCheckout(
        fresh,
        user,
        paymentMeta,
      );

      const checkoutMeta =
        fresh.metadata && typeof fresh.metadata === "object"
          ? fresh.metadata
          : {};
      const isAddOnUpgrade = checkoutMeta.type === "ADDON_UPGRADE";
      const isPlanUpgrade = checkoutMeta.type === "PLAN_UPGRADE";

      if (isPlanUpgrade) {
        const targetSubId =
          checkoutMeta.organizationSubscriptionId || existingSub.id;
        const extraUserTotal = Math.max(
          0,
          Math.floor(Number(checkoutMeta.extraUserTotal) || 0),
        );
        const featureAddOnCodes = Array.isArray(checkoutMeta.featureAddOnCodes)
          ? checkoutMeta.featureAddOnCodes.map((c) => String(c).toUpperCase())
          : String(checkoutMeta.featureAddOnCodes || "")
              .split(",")
              .map((c) => c.trim().toUpperCase())
              .filter(Boolean);
        const metaAddOnCodes = Array.isArray(checkoutMeta.addOnCodes)
          ? checkoutMeta.addOnCodes.map((c) => String(c).toUpperCase())
          : [];
        const selectedFeatureCodes = [
          ...new Set(
            [
              ...featureAddOnCodes,
              ...metaAddOnCodes.filter((c) => c && c !== "EXTRA_USER"),
            ].filter(Boolean),
          ),
        ];

        await changePlan(prisma, {
          organizationId: user.brokerOrganizationId,
          packageId: fresh.packageId,
          billingCycle: fresh.billingCycle,
          notes: `Plan upgraded via payment (${checkoutMeta.fromPackageCode || "prior"} → ${checkoutMeta.toPackageCode || fresh.package?.code || "new"})`,
          generateInvoice: true,
        });

        if (extraUserTotal > 0 || selectedFeatureCodes.length > 0) {
          const {
            flattenPurchasedAddOnCodes,
            resolvePurchasedAddOns,
          } = require("../../utils/subscription/addOnCatalog");
          const currentSub = await prisma.organizationSubscription.findUnique({
            where: { id: targetSubId },
            include: { package: true },
          });
          const existingCodes = flattenPurchasedAddOnCodes(
            currentSub?.purchasedAddOns,
          ).filter((c) => String(c).toUpperCase() !== "EXTRA_USER");
          const existingSet = new Set(
            existingCodes.map((c) => String(c).toUpperCase()),
          );
          const newFeatureCodes = selectedFeatureCodes.filter(
            (code) => !existingSet.has(code),
          );
          const mergedCodes = [
            ...existingCodes,
            ...newFeatureCodes,
            ...Array.from({ length: extraUserTotal }, () => "EXTRA_USER"),
          ];
          const mergedPurchased = resolvePurchasedAddOns(
            mergedCodes,
            currentSub?.package?.code || fresh.package?.code,
            fresh.billingCycle || currentSub?.billingCycle || "MONTHLY",
            { allowIncludedOwned: true },
          );
          const deltaCodes = [
            ...newFeatureCodes,
            ...Array.from({ length: extraUserTotal }, () => "EXTRA_USER"),
          ];
          await applyAddOnUpgrade(prisma, {
            organizationSubscriptionId: targetSubId,
            mergedPurchased,
            deltaCodes,
            notes: "Add-ons / seats unlocked with plan upgrade",
            ghlContactId,
            ghlInvoiceId,
            ghlSubscriptionId,
            ghlTransactionId,
            markPaid: true,
          });
        }

        organizationSubscriptionId = targetSubId;
        organizationId = user.brokerOrganizationId;

        const updatedCheckoutEarly = await prisma.loanAiGhlCheckout.update({
          where: { id: fresh.id },
          data: {
            status: "PAID",
            paymentStatus: "PAID",
            completedAt: new Date(),
            ghlContactId: ghlContactId || fresh.ghlContactId,
            ghlInvoiceId: ghlInvoiceId || fresh.ghlInvoiceId,
            ghlSubscriptionId: ghlSubscriptionId || fresh.ghlSubscriptionId,
            ghlPriceId: ghlPriceId || fresh.ghlPriceId,
            ghlProductId: ghlProductId || fresh.ghlProductId,
            currentPeriodStart: periodStart,
            ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
          },
        });

        logPaymentStatusChanged({
          checkoutId: updatedCheckoutEarly.id,
          loanAiUserId: user.id,
          packageId: fresh.packageId,
          billingPeriod: fresh.billingCycle,
          ghlContactId: updatedCheckoutEarly.ghlContactId,
          ghlPriceId: updatedCheckoutEarly.ghlPriceId,
          ghlInvoiceId: updatedCheckoutEarly.ghlInvoiceId,
          ghlSubscriptionId: updatedCheckoutEarly.ghlSubscriptionId,
          organizationSubscriptionId,
          previousStatus: fresh.paymentStatus,
          paymentStatus: "PAID",
          status: "PAID",
          amount: fresh.amount,
          currency: fresh.currency,
          reason: "plan_upgrade_fulfilled",
        });

        await sendPurchaseConfirmationEmail(prisma, fresh, {
          ...orgDetails,
          isPlanUpgrade: true,
        });

        // Same Starter/Pro/Elite GHL inbound webhooks as first purchase (destination plan).
        syncSubscriptionLeadToGhlInBackground(prisma, fresh, {
          stage: "paid",
        });
        notifyBrokerPlanSuccessToGhlInBackground(
          buildPlanSuccessPayloadFromCheckout(fresh, {
            provider:
              paymentMeta.provider || fresh.metadata?.provider || null,
            ghlContactId:
              updatedCheckoutEarly.ghlContactId || ghlContactId || null,
            isUpgrade: true,
            fromPackageCode: checkoutMeta.fromPackageCode || null,
            packageCode:
              checkoutMeta.toPackageCode || fresh.package?.code || null,
          }),
        );

        return {
          alreadyProcessed: false,
          planUpgrade: true,
          checkoutId: fresh.id,
          organizationSubscriptionId,
          loanAiUserId: user.id,
          organizationId,
          provisioned: false,
        };
      }

      if (isAddOnUpgrade) {
        const deltaCodes = Array.isArray(checkoutMeta.addOnCodes)
          ? checkoutMeta.addOnCodes
          : orgDetails.addOnCodes;
        const targetSubId =
          checkoutMeta.organizationSubscriptionId || existingSub.id;

        const upgrade = await applyAddOnUpgrade(prisma, {
          organizationSubscriptionId: targetSubId,
          deltaCodes,
          notes: "Add-ons unlocked via GHL payment",
          ghlContactId,
          ghlInvoiceId,
          ghlSubscriptionId,
          ghlTransactionId,
          markPaid: true,
        });

        organizationSubscriptionId = upgrade.subscription.id;
        organizationId = user.brokerOrganizationId;

        const updatedCheckoutEarly = await prisma.loanAiGhlCheckout.update({
          where: { id: fresh.id },
          data: {
            status: "PAID",
            paymentStatus: "PAID",
            completedAt: new Date(),
            ghlContactId: ghlContactId || fresh.ghlContactId,
            ghlInvoiceId: ghlInvoiceId || fresh.ghlInvoiceId,
            ghlSubscriptionId: ghlSubscriptionId || fresh.ghlSubscriptionId,
            ghlPriceId: ghlPriceId || fresh.ghlPriceId,
            ghlProductId: ghlProductId || fresh.ghlProductId,
            currentPeriodStart: periodStart,
            ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
          },
        });

        logPaymentStatusChanged({
          checkoutId: updatedCheckoutEarly.id,
          loanAiUserId: user.id,
          packageId: fresh.packageId,
          billingPeriod: fresh.billingCycle,
          ghlContactId: updatedCheckoutEarly.ghlContactId,
          ghlPriceId: updatedCheckoutEarly.ghlPriceId,
          ghlInvoiceId: updatedCheckoutEarly.ghlInvoiceId,
          ghlSubscriptionId: updatedCheckoutEarly.ghlSubscriptionId,
          organizationSubscriptionId,
          previousStatus: fresh.paymentStatus,
          paymentStatus: "PAID",
          status: "PAID",
          amount: fresh.amount,
          currency: fresh.currency,
          reason: "addon_upgrade_fulfilled",
        });

        await sendPurchaseConfirmationEmail(prisma, fresh, {
          ...orgDetails,
          addOnCodes: deltaCodes,
          isAddOnUpgrade: true,
        });

        return {
          alreadyProcessed: false,
          addOnUpgrade: true,
          checkoutId: fresh.id,
          organizationSubscriptionId,
          loanAiUserId: user.id,
          organizationId,
          provisioned: false,
          agencyLocation: upgrade.agencyLocation || null,
        };
      }

      if (
        existingSub.packageId !== fresh.packageId ||
        existingSub.billingCycle !== fresh.billingCycle
      ) {
        await changePlan(prisma, {
          organizationId: user.brokerOrganizationId,
          packageId: fresh.packageId,
          billingCycle: fresh.billingCycle,
          notes: isPlanUpgrade
            ? `Plan upgraded via payment (${checkoutMeta.fromPackageCode || "prior"} → ${checkoutMeta.toPackageCode || fresh.package?.code || "new"})`
            : "Updated via GHL payment webhook",
          generateInvoice: true,
        });
      }

      let purchasedAddOns = null;
      try {
        // Initial conversion / plan checkout: replace with checkout add-ons.
        // If checkout had no add-ons, keep existing seats/add-ons (don't wipe).
        if (orgDetails.addOnCodes.length > 0) {
          const resolved = resolvePurchasedAddOns(
            orgDetails.addOnCodes,
            fresh.package?.code,
            fresh.billingCycle || "MONTHLY",
          );
          purchasedAddOns = resolved.length > 0 ? resolved : null;
        } else {
          purchasedAddOns = undefined;
        }
      } catch {
        purchasedAddOns = undefined;
      }

      const updated = await prisma.organizationSubscription.update({
        where: { id: existingSub.id },
        data: {
          status: "ACTIVE",
          trialEndsAt: null,
          notes: isLoanAiFreeTrialNote(existingSub.notes)
            ? `${LOAN_AI_FREE_TRIAL_NOTE}; converted via payment`
            : isLoanAiCardTrialNote(existingSub.notes)
              ? `${LOAN_AI_CARD_TRIAL_NOTE}; converted via payment`
              : "Converted from trial via payment",
          ghlContactId: ghlContactId || undefined,
          ghlPriceId: ghlPriceId || undefined,
          ghlProductId: ghlProductId || undefined,
          ghlSubscriptionId: ghlSubscriptionId || undefined,
          ghlInvoiceId: ghlInvoiceId || undefined,
          ...stripeBillingFields,
          loanAiUserId: user.id,
          ...(purchasedAddOns !== undefined ? { purchasedAddOns } : {}),
          ...(periodEnd
            ? {
                currentPeriodStart: periodStart,
                currentPeriodEnd: periodEnd,
              }
            : {}),
        },
      });

      organizationSubscriptionId = updated.id;
      organizationId = user.brokerOrganizationId;

      const pendingInvoice = await prisma.subscriptionInvoice.findFirst({
        where: {
          organizationSubscriptionId: updated.id,
          status: { in: ["PENDING", "DRAFT", "FAILED"] },
        },
        orderBy: { createdAt: "desc" },
      });

      if (pendingInvoice) {
        await markInvoicePaid(prisma, pendingInvoice.id);
        await prisma.subscriptionInvoice.update({
          where: { id: pendingInvoice.id },
          data: {
            ghlInvoiceId: ghlInvoiceId || pendingInvoice.ghlInvoiceId,
            ghlSubscriptionId:
              ghlSubscriptionId || pendingInvoice.ghlSubscriptionId,
            ghlTransactionId:
              ghlTransactionId || pendingInvoice.ghlTransactionId,
            externalPaymentRef: ghlInvoiceId || pendingInvoice.externalPaymentRef,
          },
        });
      }
    } else {
      const { subscription, invoice } = await assignPlanToOrganization(prisma, {
        organizationId: user.brokerOrganizationId,
        packageId: fresh.packageId,
        billingCycle: fresh.billingCycle,
        trialDays: 0,
        notes: "Activated via payment webhook",
        generateInvoice: true,
        status: "ACTIVE",
        ghlContactId,
        ghlPriceId,
        ghlProductId,
        ghlSubscriptionId,
        ghlInvoiceId,
        ...stripeBillingFields,
        loanAiUserId: user.id,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd || undefined,
      });
      organizationSubscriptionId = subscription.id;
      organizationId = user.brokerOrganizationId;
      if (invoice) {
        await markInvoicePaid(prisma, invoice.id);
        await prisma.subscriptionInvoice.update({
          where: { id: invoice.id },
          data: {
            ghlInvoiceId: ghlInvoiceId || null,
            ghlSubscriptionId: ghlSubscriptionId || null,
            ghlTransactionId: ghlTransactionId || null,
            externalPaymentRef: ghlInvoiceId || null,
          },
        });
      }
    }
  } else {
    const orgDetails = resolveOrganizationDetailsFromCheckout(
      fresh,
      user,
      paymentMeta,
    );

    const checkoutMeta =
      fresh.metadata && typeof fresh.metadata === "object"
        ? fresh.metadata
        : {};
    const withFreeTrial =
      checkoutMeta.withFreeTrial === true ||
      checkoutMeta.withFreeTrial === "true" ||
      String(checkoutMeta.withFreeTrial || "").toLowerCase() === "true";
    const trialDays = withFreeTrial
      ? Number(checkoutMeta.trialPeriodDays) > 0
        ? Number(checkoutMeta.trialPeriodDays)
        : getFreeTrialDays()
      : 0;

    const result = await provisionBrokerFromLoanAi(prisma, io, user, {
      packageId: fresh.packageId,
      billingCycle: fresh.billingCycle,
      ...orgDetails,
      // Card trial: no LC invoice — Stripe bills plan + add-ons after trial_period_days.
      addOnCodes: orgDetails.addOnCodes,
      trialDays,
      generateInvoice: !withFreeTrial,
      notes: withFreeTrial ? LOAN_AI_CARD_TRIAL_NOTE : undefined,
      notificationSource: withFreeTrial
        ? "LOAN_AI_CARD_TRIAL"
        : "LOAN_AI_CHECKOUT",
    });

    provisioned = true;
    organizationSubscriptionId = result.subscriptionId;
    organizationId = result.organizationId;

    if (organizationSubscriptionId) {
      await prisma.organizationSubscription.update({
        where: { id: organizationSubscriptionId },
        data: {
          ghlContactId: ghlContactId || null,
          ghlPriceId: ghlPriceId || null,
          ghlProductId: ghlProductId || null,
          ghlSubscriptionId: ghlSubscriptionId || null,
          ghlInvoiceId: ghlInvoiceId || null,
          ...stripeBillingFields,
          loanAiUserId: user.id,
        },
      });
    }

    if (result.invoiceId) {
      await prisma.subscriptionInvoice.update({
        where: { id: result.invoiceId },
        data: {
          ghlInvoiceId: ghlInvoiceId || null,
          ghlSubscriptionId: ghlSubscriptionId || null,
          ghlTransactionId: ghlTransactionId || null,
          externalPaymentRef: ghlInvoiceId || null,
        },
      });
    }
  }

  const updatedCheckout = await prisma.loanAiGhlCheckout.update({
    where: { id: fresh.id },
    data: {
      status: "PAID",
      paymentStatus: "PAID",
      ghlContactId: ghlContactId || fresh.ghlContactId,
      ghlInvoiceId: ghlInvoiceId || fresh.ghlInvoiceId,
      ghlSubscriptionId: ghlSubscriptionId || fresh.ghlSubscriptionId,
      ghlProductId: ghlProductId || fresh.ghlProductId,
      ghlPriceId: ghlPriceId || fresh.ghlPriceId,
      organizationSubscriptionId: organizationSubscriptionId || null,
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      completedAt: new Date(),
      lastError: null,
    },
  });

  // Existing-org renew / partial provision can leave ACTIVE sub with no UserAccount.
  // Always ensure broker login. Skip email when provision already emailed credentials/welcome.
  if (organizationId && user) {
    const orgDetails = resolveOrganizationDetailsFromCheckout(
      fresh,
      user,
      paymentMeta,
    );
    try {
      await ensureBrokerAdminAccess(prisma, {
        organizationId,
        loanAiUser: user,
        firstName: orgDetails.firstName,
        lastName: orgDetails.lastName,
        packageName: fresh.package?.name || fresh.package?.code || "Selected Plan",
        sendWelcome: !provisioned,
        welcomeIdempotencyKey: `broker-login:${String(user.email)
          .trim()
          .toLowerCase()}`,
      });
    } catch (accessErr) {
      console.error(
        "ensureBrokerAdminAccess after checkout fulfill failed:",
        accessErr.message || accessErr,
      );
    }
  }

  // After subscription is ACTIVE / checkout PAID — map Agency location (non-fatal).
  const agencyLocation = await syncAgencyLocationAfterFulfillment(prisma, {
    organizationId,
    organizationSubscriptionId,
    packageCode: fresh.package?.code || null,
  });

  logPaymentStatusChanged({
    checkoutId: updatedCheckout.id,
    loanAiUserId: user.id,
    packageId: fresh.packageId,
    billingPeriod: fresh.billingCycle,
    ghlContactId: updatedCheckout.ghlContactId,
    ghlPriceId: updatedCheckout.ghlPriceId,
    ghlInvoiceId: updatedCheckout.ghlInvoiceId,
    ghlSubscriptionId: updatedCheckout.ghlSubscriptionId,
    organizationSubscriptionId,
    previousStatus: fresh.paymentStatus,
    paymentStatus: "PAID",
    status: "PAID",
    amount: fresh.amount,
    currency: fresh.currency,
    reason: "checkout_fulfilled",
  });

  // Always notify the buyer that payment succeeded (in addition to
  // credentials/welcome emails sent during first-time provision).
  {
    const orgDetails = resolveOrganizationDetailsFromCheckout(
      fresh,
      user,
      paymentMeta,
    );
    await sendPurchaseConfirmationEmail(prisma, fresh, orgDetails);
  }

  // Paid subscriber → GHL contact (lead) with plan tags. Non-blocking.
  syncSubscriptionLeadToGhlInBackground(prisma, fresh, { stage: "paid" });

  // Fire Starter / Pro / Elite GHL inbound webhooks (workflow triggers). Non-blocking.
  notifyBrokerPlanSuccessToGhlInBackground(
    buildPlanSuccessPayloadFromCheckout(fresh, {
      provider: paymentMeta.provider || fresh.metadata?.provider || null,
      ghlContactId: updatedCheckout.ghlContactId || ghlContactId || null,
    }),
  );

  return {
    alreadyProcessed: false,
    checkoutId: updatedCheckout.id,
    organizationSubscriptionId,
    organizationId,
    loanAiUserId: user.id,
    provisioned,
    agencyLocation,
  };
}

/**
 * Mark checkout failed from webhook without activating access.
 */
async function markCheckoutPaymentFailed(prisma, checkout, reason) {
  if (!checkout?.id) return null;
  return prisma.loanAiGhlCheckout.update({
    where: { id: checkout.id },
    data: {
      status: "FAILED",
      paymentStatus: "FAILED",
      lastError: String(reason || "Payment failed").slice(0, 1000),
    },
  });
}

module.exports = {
  fulfillPaidGhlCheckout,
  markCheckoutPaymentFailed,
  deriveOrgName,
  syncAgencyLocationAfterFulfillment,
};
