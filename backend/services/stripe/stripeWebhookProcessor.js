/**
 * Stripe webhook handlers — keep LendingCart org subscriptions in sync
 * when billing is cancelled/ended on Stripe (GHL Payments → Stripe).
 */

const { commonLogs } = require("../logger/contextLogger");
const {
  CLM_GHL_SOFT_TRIAL_NOTE,
  CLM_GHL_DISCONTINUED_NOTE,
  appendSubscriptionNote,
  isClmGhlSoftTrial,
} = require("../subscription/freeTrial");
const {
  cancelSubscription,
} = require("../subscription/subscriptionBilling");
const {
  fulfillStripeCheckoutSession,
} = require("./syncPaidCheckoutFromStripe.service");
const {
  mirrorStripeRenewalInvoice,
} = require("../ghl/syncStripePaymentToGhl.service");
const {
  applyCommissionAchWebhook,
} = require("./commissionAchPayout.service");
const {
  handleGhlPaymentFailure,
  handleGhlSubscriptionPastDue,
} = require("../ghl/ghlSubscriptionLifecycle");

async function findCheckoutFromStripeSession(prisma, session) {
  const checkoutId =
    session?.client_reference_id ||
    session?.metadata?.lendingCartCheckoutId ||
    session?.metadata?.checkoutId ||
    null;
  const sessionId = session?.id || null;

  if (checkoutId) {
    const byId = await prisma.loanAiGhlCheckout.findUnique({
      where: { id: String(checkoutId) },
      include: { loanAiUser: true, package: true },
    });
    if (byId) return byId;
  }

  if (!sessionId) return null;

  return prisma.loanAiGhlCheckout.findFirst({
    where: {
      OR: [
        { ghlInvoiceId: String(sessionId) },
        {
          metadata: {
            path: ["stripeSessionId"],
            equals: String(sessionId),
          },
        },
      ],
    },
    include: { loanAiUser: true, package: true },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * checkout.session.expired — user abandoned Stripe Checkout without paying.
 */
async function handleStripeCheckoutSessionExpired(prisma, session) {
  const checkout = await findCheckoutFromStripeSession(prisma, session);
  if (!checkout) {
    return {
      action: "stripe_checkout_expired_unmatched",
      sessionId: session?.id || null,
    };
  }

  if (
    checkout.paymentStatus === "PAID" ||
    checkout.status === "COMPLETED" ||
    checkout.status === "PAID"
  ) {
    return {
      action: "stripe_checkout_expired_skipped",
      reason: "already_paid",
      checkoutId: checkout.id,
    };
  }

  const result = await handleGhlPaymentFailure(
    prisma,
    checkout,
    `Stripe checkout session expired (${session?.id || "unknown"})`,
    { provider: "stripe" },
  );

  return {
    action: "stripe_checkout_expired",
    sessionId: session?.id || null,
    ...result,
  };
}

/**
 * invoice.payment_failed — renewal decline or first invoice fail after checkout.
 * Open Loan AI checkouts → FAILED + GHL notify.
 * Existing ACTIVE/TRIAL org subs → PAST_DUE (blocks access until paid).
 */
async function handleStripeInvoicePaymentFailed(prisma, invoice) {
  const stripeSubscriptionId =
    typeof invoice?.subscription === "string"
      ? invoice.subscription
      : invoice?.subscription?.id || null;
  const stripeInvoiceId = invoice?.id || null;

  let checkout = null;
  const checkoutId =
    invoice?.metadata?.lendingCartCheckoutId ||
    invoice?.metadata?.checkoutId ||
    null;
  if (checkoutId) {
    checkout = await prisma.loanAiGhlCheckout.findUnique({
      where: { id: String(checkoutId) },
      include: { loanAiUser: true, package: true },
    });
  }

  if (!checkout && stripeSubscriptionId) {
    const sub = await prisma.organizationSubscription.findFirst({
      where: { stripeSubscriptionId },
      include: { ghlCheckout: { include: { loanAiUser: true, package: true } } },
      orderBy: { createdAt: "desc" },
    });
    if (sub?.ghlCheckout) {
      checkout = sub.ghlCheckout;
    }

    // Renewal / mid-life decline: mark PAST_DUE when already entitled
    if (sub && ["ACTIVE", "TRIAL", "PAST_DUE"].includes(sub.status)) {
      const pastDue = await handleGhlSubscriptionPastDue(prisma, {
        checkout: checkout || null,
        ids: {
          ghlSubscriptionId: stripeSubscriptionId,
          ghlInvoiceId: stripeInvoiceId,
        },
      });
      return {
        action: "stripe_invoice_payment_failed_past_due",
        stripeInvoiceId,
        stripeSubscriptionId,
        ...pastDue,
      };
    }
  }

  if (checkout) {
    if (
      checkout.paymentStatus === "PAID" ||
      checkout.status === "COMPLETED" ||
      checkout.status === "PAID"
    ) {
      return {
        action: "stripe_invoice_payment_failed_skipped",
        reason: "checkout_already_paid",
        checkoutId: checkout.id,
        stripeInvoiceId,
      };
    }

    const result = await handleGhlPaymentFailure(
      prisma,
      checkout,
      `Stripe invoice payment failed (${stripeInvoiceId || "unknown"})`,
      { provider: "stripe" },
    );
    return {
      action: "stripe_invoice_payment_failed",
      stripeInvoiceId,
      stripeSubscriptionId,
      ...result,
    };
  }

  return {
    action: "stripe_invoice_payment_failed_unmatched",
    stripeInvoiceId,
    stripeSubscriptionId,
  };
}

async function findOrgSubByStripeIds(prisma, { stripeSubscriptionId, stripeCustomerId }) {
  if (stripeSubscriptionId) {
    const byStripe = await prisma.organizationSubscription.findFirst({
      where: { stripeSubscriptionId },
      orderBy: { createdAt: "desc" },
    });
    if (byStripe) return byStripe;

    // Legacy: Stripe sub id sometimes stored in ghlSubscriptionId
    const byGhl = await prisma.organizationSubscription.findFirst({
      where: { ghlSubscriptionId: stripeSubscriptionId },
      orderBy: { createdAt: "desc" },
    });
    if (byGhl) return byGhl;
  }

  if (stripeCustomerId) {
    return prisma.organizationSubscription.findFirst({
      where: {
        stripeCustomerId,
        notes: { contains: CLM_GHL_SOFT_TRIAL_NOTE },
        status: { in: ["TRIAL", "ACTIVE", "PAST_DUE"] },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  return null;
}

/**
 * customer.subscription.deleted / canceled → lock LC access for CLM brokers.
 */
async function handleStripeSubscriptionDeleted(prisma, stripeSubscription) {
  const stripeSubscriptionId = stripeSubscription?.id || null;
  const stripeCustomerId =
    typeof stripeSubscription?.customer === "string"
      ? stripeSubscription.customer
      : stripeSubscription?.customer?.id || null;

  const sub = await findOrgSubByStripeIds(prisma, {
    stripeSubscriptionId,
    stripeCustomerId,
  });

  if (!sub) {
    commonLogs.info("Stripe subscription deleted — no LC org sub matched", {
      event: "stripe.subscription.deleted.unmatched",
      stripeSubscriptionId,
      stripeCustomerId,
    });
    return {
      action: "stripe_subscription_deleted",
      found: false,
      stripeSubscriptionId,
    };
  }

  // Persist Stripe ids if we matched via ghlSubscriptionId
  if (
    stripeSubscriptionId &&
    sub.stripeSubscriptionId !== stripeSubscriptionId
  ) {
    await prisma.organizationSubscription.update({
      where: { id: sub.id },
      data: {
        stripeSubscriptionId,
        ...(stripeCustomerId ? { stripeCustomerId } : {}),
      },
    });
  }

  if (sub.status === "CANCELLED" || sub.status === "EXPIRED") {
    return {
      action: "stripe_subscription_deleted",
      found: true,
      skipped: true,
      reason: `already ${sub.status}`,
      organizationSubscriptionId: sub.id,
    };
  }

  // Only auto-lock CLM soft-trial funnels from Stripe deletes
  // (avoid cancelling unrelated LC-managed plans if ids collide).
  if (!isClmGhlSoftTrial(sub)) {
    return {
      action: "stripe_subscription_deleted",
      found: true,
      skipped: true,
      reason: "not_clm_soft_trial",
      organizationSubscriptionId: sub.id,
    };
  }

  const cancelled = await cancelSubscription(prisma, {
    organizationId: sub.organizationId,
    immediate: true,
  });

  await prisma.organizationSubscription.update({
    where: { id: cancelled.id },
    data: {
      stripeSubscriptionId: stripeSubscriptionId || cancelled.stripeSubscriptionId,
      stripeCustomerId: stripeCustomerId || cancelled.stripeCustomerId,
      notes: appendSubscriptionNote(
        appendSubscriptionNote(cancelled.notes, CLM_GHL_DISCONTINUED_NOTE),
        "source:STRIPE_WEBHOOK_DELETED",
      ),
    },
  });

  commonLogs.info("CLM org subscription cancelled from Stripe webhook", {
    event: "stripe.clm.subscription.cancelled",
    organizationSubscriptionId: cancelled.id,
    organizationId: cancelled.organizationId,
    stripeSubscriptionId,
  });

  return {
    action: "stripe_subscription_deleted",
    found: true,
    organizationSubscriptionId: cancelled.id,
    status: cancelled.status,
    stripeSubscriptionId,
  };
}

/**
 * Persist Stripe ids onto a CLM org subscription when we learn them.
 */
async function attachStripeIdsToClmSubscription(
  prisma,
  organizationSubscriptionId,
  { stripeSubscriptionId, stripeCustomerId } = {},
) {
  if (!organizationSubscriptionId) return null;
  const data = {};
  if (stripeSubscriptionId) data.stripeSubscriptionId = stripeSubscriptionId;
  if (stripeCustomerId) data.stripeCustomerId = stripeCustomerId;
  if (!Object.keys(data).length) return null;

  return prisma.organizationSubscription.update({
    where: { id: organizationSubscriptionId },
    data,
  });
}

/**
 * Handle `invoice.paid` for recurring subscription charges. Mirrors the
 * charge into GHL Payments and records it on the LC subscription invoice
 * (status PAID, stripeInvoiceId) so replays and retries dedupe cleanly.
 * CLM soft-trial subs are excluded — they are billed natively in GHL.
 */
async function mirrorStripeRenewal(prisma, invoice, stripeSubscriptionId, stripeInvoiceId) {
  const sub = await prisma.organizationSubscription.findFirst({
    where: { stripeSubscriptionId },
    include: { package: true, organization: true, loanAiUser: true },
    orderBy: { createdAt: "desc" },
  });
  if (!sub) {
    return {
      action: "stripe_invoice_paid_unmatched",
      stripeInvoiceId,
      stripeSubscriptionId,
    };
  }

  // CLM soft-trial brokers are billed natively in GHL — their invoices
  // already exist there; mirroring Stripe charges would duplicate them.
  if (isClmGhlSoftTrial(sub)) {
    return {
      action: "stripe_invoice_paid_skipped_clm",
      stripeInvoiceId,
      organizationSubscriptionId: sub.id,
    };
  }

  const amountTotal = invoice.amount_paid ?? invoice.amount_due;
  if (amountTotal == null || Number(amountTotal) <= 0) {
    return {
      action: "stripe_invoice_paid_zero_amount",
      stripeInvoiceId,
      stripeSubscriptionId,
    };
  }

  const result = await mirrorStripeRenewalInvoice(prisma, {
    subscription: { ...sub, stripeInvoiceId },
    amountTotal: Number(amountTotal),
    currency: invoice.currency || "usd",
  });

  return {
    action: result?.invoiceId
      ? "stripe_invoice_paid_mirrored"
      : "stripe_invoice_paid_mirror_skipped",
    stripeInvoiceId,
    stripeSubscriptionId,
    organizationSubscriptionId: sub.id,
    ...result,
  };
}

async function processStripeWebhookEvent(prisma, event, io = null) {
  const type = event?.type || "";
  const object = event?.data?.object || {};

  if (type === "checkout.session.completed") {
    return fulfillStripeCheckoutSession(prisma, io, object);
  }

  if (type === "checkout.session.expired") {
    return handleStripeCheckoutSessionExpired(prisma, object);
  }

  if (type === "invoice.payment_failed") {
    return handleStripeInvoicePaymentFailed(prisma, object);
  }

  if (
    type === "payout.paid"
    || type === "payout.failed"
    || type === "payout.canceled"
    || type === "payment_intent.succeeded"
    || type === "payment_intent.payment_failed"
    || type === "payment_intent.canceled"
  ) {
    const commissionResult = await applyCommissionAchWebhook(prisma, event);
    if (commissionResult) return commissionResult;
    return { action: "stripe_event_ignored", type };
  }

  if (
    type === "customer.subscription.deleted" ||
    (type === "customer.subscription.updated" &&
      (object.status === "canceled" || object.cancel_at_period_end === true))
  ) {
    // Only hard-cancel access on deleted (or already canceled status).
    if (
      type === "customer.subscription.updated" &&
      object.status !== "canceled" &&
      object.cancel_at_period_end
    ) {
      // User scheduled cancel at period end — keep access until deleted.
      return {
        action: "stripe_cancel_at_period_end_noted",
        stripeSubscriptionId: object.id,
        status: object.status,
      };
    }
    return handleStripeSubscriptionDeleted(prisma, object);
  }

  if (type === "invoice.paid") {
    // Recurring subscription payment — mirror into GHL Payments so every
    // monthly charge appears next to first-payment invoices (dedupe via LC
    // SubscriptionInvoice.stripeInvoiceId, so Stripe replays are safe).
    const stripeSubscriptionId =
      typeof object.subscription === "string"
        ? object.subscription
        : object.subscription?.id || null;
    const stripeInvoiceId = object.id || null;
    // Only recurring charges; first invoices (subscription_create) and plan
    // changes are already mirrored via the checkout.session.completed path.
    if (stripeSubscriptionId && stripeInvoiceId && object.billing_reason === "subscription_cycle") {
      return mirrorStripeRenewal(prisma, object, stripeSubscriptionId, stripeInvoiceId);
    }
    return {
      action: "stripe_invoice_paid_not_mirrored",
      stripeInvoiceId,
      stripeSubscriptionId,
      billingReason: object.billing_reason || null,
    };
  }

  if (
    type === "customer.subscription.created" ||
    type === "customer.subscription.updated"
  ) {
    // Best-effort: if we can match by customer/email later we attach ids in sync path.
    return {
      action: "stripe_event_ignored",
      type,
      stripeSubscriptionId: object.id || object.subscription || null,
    };
  }

  return { action: "stripe_event_ignored", type };
}

module.exports = {
  findOrgSubByStripeIds,
  findCheckoutFromStripeSession,
  handleStripeCheckoutSessionExpired,
  handleStripeInvoicePaymentFailed,
  handleStripeSubscriptionDeleted,
  attachStripeIdsToClmSubscription,
  processStripeWebhookEvent,
};
