const {
  loanAiCheckoutSchema,
} = require("../../../../schemas/public/loanAi/auth.schema");
const {
  canProcessGhlPayments,
  createSubscriptionCheckout,
  getGhlPriceDetails,
  resolveGhlPriceId,
  resolveGhlAddOnPriceId,
  getGhlProductId,
  appendRedirectParams,
} = require("../../../../services/ghl/ghl.payment.service");
const {
  getPaymentProvider,
  canProcessLoanAiPayments,
} = require("../../../../services/stripe/paymentProvider");
const {
  createStripeSubscriptionCheckout,
  canProcessStripePayments,
} = require("../../../../services/stripe/stripeCheckout.service");
const {
  resolveStripePriceId,
  resolveStripeAddOnPriceId,
} = require("../../../../services/stripe/stripePriceMap");
const {
  syncPaidCheckoutFromStripe,
} = require("../../../../services/stripe/syncPaidCheckoutFromStripe.service");
const {
  syncSubscriptionLeadToGhlInBackground,
} = require("../../../../services/ghl/syncSubscriptionLeadToGhl");
const {
  resolvePurchasedAddOns,
} = require("../../../../utils/subscription/addOnCatalog");
const {
  getFreeTrialDays,
} = require("../../../../services/subscription/freeTrial");
const {
  rejectTrustedClientPriceFields,
  assertSafeRedirectUrl,
  toPublicCheckoutPayload,
} = require("../../../../services/ghl/ghlCheckoutSecurity");
const {
  CHECKOUT_ERROR_CODES,
  checkoutError,
  toCheckoutErrorResponse,
} = require("../../../../services/ghl/ghlCheckoutErrors");
const {
  checkRateLimit,
  getClientIp,
} = require("../../../../utils/security/rateLimit");
const {
  logCheckoutInitiated,
  logCheckoutCreated,
  logCheckoutReused,
  logCheckoutFailed,
  logPaymentStatusChanged,
} = require("../../../../services/ghl/ghlPaymentLogger");
const {
  syncPaidCheckoutFromGhl,
} = require("../../../../services/ghl/syncPaidCheckoutFromGhl.service");
const { z } = require("zod");

const DUPLICATE_WINDOW_MS = 15 * 60 * 1000;

const checkoutSyncSchema = z
  .object({
    checkoutId: z.string().uuid().optional(),
    sessionId: z.string().min(1).max(255).optional(),
  })
  .strict();

function packageAmount(pkg, billingCycle) {
  if (billingCycle === "YEARLY") {
    if (pkg.priceYearly == null) {
      return null;
    }
    return Number(pkg.priceYearly);
  }
  return Number(pkg.priceMonthly);
}

function normalizeAddOnCodesKey(codes) {
  const counts = new Map();
  for (const raw of Array.isArray(codes) ? codes : []) {
    const code = String(raw || "").trim().toUpperCase();
    if (!code) continue;
    counts.set(code, (counts.get(code) || 0) + 1);
  }
  return [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, qty]) => (qty > 1 ? `${code}x${qty}` : code))
    .join(",");
}

function sameAddOnCodes(metadata, codes) {
  const meta =
    metadata && typeof metadata === "object" ? metadata.addOnCodes : [];
  return normalizeAddOnCodesKey(meta) === normalizeAddOnCodesKey(codes);
}

function assertGhlPriceActive(priceDetails) {
  if (!priceDetails) {
    throw checkoutError(CHECKOUT_ERROR_CODES.MISSING_GHL_PRICE, 502);
  }
  if (priceDetails.raw?.deleted === true || priceDetails.deleted === true) {
    throw checkoutError(CHECKOUT_ERROR_CODES.MISSING_GHL_PRICE, 400);
  }
  if (
    priceDetails.raw?.active === false ||
    priceDetails.active === false ||
    priceDetails.raw?.isActive === false
  ) {
    throw checkoutError(CHECKOUT_ERROR_CODES.MISSING_GHL_PRICE, 400);
  }
  return true;
}

function sendCheckoutError(reply, err) {
  const { statusCode, body } = toCheckoutErrorResponse(err);
  return reply.status(statusCode).send(body);
}

async function loanAiCheckoutRoutes(fastify) {
  fastify.post(
    "/",
    {
      preHandler: [fastify.verifyLoanAi],
      schema: {
        tags: ["Public -> Loan AI Subscriptions"],
        summary: "Start subscription checkout (Stripe or GHL) and return checkout URL",
      },
    },
    async (req, reply) => {
      const prisma = fastify.prisma;

      try {
        if (!canProcessLoanAiPayments()) {
          throw checkoutError(CHECKOUT_ERROR_CODES.PAYMENTS_UNAVAILABLE, 503);
        }

        const paymentProvider = getPaymentProvider();
        if (!paymentProvider) {
          throw checkoutError(CHECKOUT_ERROR_CODES.PAYMENTS_UNAVAILABLE, 503);
        }

        rejectTrustedClientPriceFields(req.body || {});

        const user = req.loanAiUser;
        const ip = getClientIp(req);

        const userLimit = await checkRateLimit(`loan-ai-checkout:user:${user.id}`, {
          windowMs: DUPLICATE_WINDOW_MS,
          max: 5,
        });
        if (!userLimit.allowed) {
          return reply.status(429).send({
            success: false,
            code: CHECKOUT_ERROR_CODES.RATE_LIMITED,
            message: checkoutError(CHECKOUT_ERROR_CODES.RATE_LIMITED).message,
            retryAfterSec: userLimit.retryAfterSec,
          });
        }

        const ipLimit = await checkRateLimit(`loan-ai-checkout:ip:${ip}`, {
          windowMs: DUPLICATE_WINDOW_MS,
          max: 20,
        });
        if (!ipLimit.allowed) {
          return reply.status(429).send({
            success: false,
            code: CHECKOUT_ERROR_CODES.RATE_LIMITED,
            message: checkoutError(CHECKOUT_ERROR_CODES.RATE_LIMITED).message,
            retryAfterSec: ipLimit.retryAfterSec,
          });
        }

        const parsed = loanAiCheckoutSchema.safeParse(req.body || {});
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          const path = issue?.path?.[0];
          if (path === "billingCycle" || path === "billingPeriod") {
            throw checkoutError(
              CHECKOUT_ERROR_CODES.INVALID_BILLING_PERIOD,
              400,
            );
          }
          if (path === "packageId") {
            throw checkoutError(CHECKOUT_ERROR_CODES.INVALID_PACKAGE, 400);
          }
          throw checkoutError(CHECKOUT_ERROR_CODES.VALIDATION_FAILED, 400);
        }

        let successUrl;
        let cancelUrl;
        try {
          successUrl = assertSafeRedirectUrl(
            parsed.data.successUrl,
            "successUrl",
          );
          cancelUrl = assertSafeRedirectUrl(parsed.data.cancelUrl, "cancelUrl");
        } catch (err) {
          throw checkoutError(CHECKOUT_ERROR_CODES.VALIDATION_FAILED, 400);
        }

        const {
          packageId,
          billingCycle,
          phone,
          organizationName,
          organizationEmail,
          organizationPhone,
          firstName,
          lastName,
          addOnCodes,
          withFreeTrial,
        } = parsed.data;

        const trialPeriodDays = withFreeTrial ? getFreeTrialDays() : 0;

        if (withFreeTrial) {
          if (getPaymentProvider() !== "stripe" || !canProcessStripePayments()) {
            throw checkoutError(CHECKOUT_ERROR_CODES.PAYMENTS_UNAVAILABLE, 503);
          }
        }

        const organizationDetails = {
          organizationName,
          organizationEmail,
          organizationPhone: organizationPhone || phone,
          firstName,
          lastName,
          addOnCodes: Array.isArray(addOnCodes) ? addOnCodes : [],
          withFreeTrial: Boolean(withFreeTrial),
          trialPeriodDays,
        };

        if (user.brokerOrganizationId) {
          const latestSub = await prisma.organizationSubscription.findFirst({
            where: { organizationId: user.brokerOrganizationId },
            orderBy: { createdAt: "desc" },
            select: { id: true, status: true },
          });

          // Allow TRIAL → paid conversion checkout. Block paid/active subs.
          if (
            latestSub &&
            ["ACTIVE", "PAST_DUE"].includes(latestSub.status)
          ) {
            throw checkoutError(CHECKOUT_ERROR_CODES.SUBSCRIPTION_ACTIVE, 409);
          }
          // TRIAL / CANCELLED / EXPIRED: allow checkout
        }

        const pkg = await prisma.subscriptionPackage.findFirst({
          where: { id: packageId, isActive: true },
        });

        if (!pkg) {
          throw checkoutError(CHECKOUT_ERROR_CODES.INVALID_PACKAGE, 404);
        }

        const amount = packageAmount(pkg, billingCycle);
        if (amount == null || Number.isNaN(amount)) {
          throw checkoutError(
            CHECKOUT_ERROR_CODES.INVALID_BILLING_PERIOD,
            400,
          );
        }

        let purchasedAddOns = [];
        try {
          purchasedAddOns = resolvePurchasedAddOns(
            organizationDetails.addOnCodes,
            pkg.code,
            billingCycle,
          );
        } catch (err) {
          throw checkoutError(CHECKOUT_ERROR_CODES.INVALID_ADDON, 400);
        }

        const addOnCodesNormalized = purchasedAddOns.flatMap((a) =>
          Array(Math.max(1, Number(a.quantity) || 1)).fill(a.code),
        );

        const existingOpen = await prisma.loanAiGhlCheckout.findFirst({
          where: {
            loanAiUserId: user.id,
            packageId: pkg.id,
            billingCycle,
            status: "CHECKOUT_CREATED",
            paymentStatus: "PENDING",
            checkoutUrl: { not: null },
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            createdAt: { gte: new Date(Date.now() - DUPLICATE_WINDOW_MS) },
          },
          orderBy: { createdAt: "desc" },
        });

        if (
          existingOpen?.checkoutUrl &&
          sameAddOnCodes(existingOpen.metadata, addOnCodesNormalized) &&
          String(existingOpen.metadata?.provider || "ghl") === paymentProvider &&
          Boolean(existingOpen.metadata?.withFreeTrial) === Boolean(withFreeTrial) &&
          // Don't reuse older trial sessions created before Stripe optional add-ons.
          (!withFreeTrial ||
            existingOpen.metadata?.stripeOptionalAddOns === true ||
            existingOpen.metadata?.stripeOptionalAddOns === "true")
        ) {
          const reusedMeta = {
            ...(existingOpen.metadata && typeof existingOpen.metadata === "object"
              ? existingOpen.metadata
              : {}),
            packageCode: pkg.code,
            packageName: pkg.name,
            provider: paymentProvider,
            ...organizationDetails,
            addOnCodes: addOnCodesNormalized,
          };
          const reused = await prisma.loanAiGhlCheckout.update({
            where: { id: existingOpen.id },
            data: {
              successUrl: successUrl || existingOpen.successUrl,
              cancelUrl: cancelUrl || existingOpen.cancelUrl,
              metadata: reusedMeta,
            },
          });
          logCheckoutReused({
            checkoutId: reused.id,
            loanAiUserId: user.id,
            packageId: pkg.id,
            packageCode: pkg.code,
            billingPeriod: billingCycle,
            ghlContactId: reused.ghlContactId,
            ghlPriceId: reused.ghlPriceId,
            paymentStatus: reused.paymentStatus,
            status: reused.status,
            reused: true,
          });
          const checkoutUrl =
            paymentProvider === "stripe"
              ? reused.checkoutUrl
              : appendRedirectParams(reused.checkoutUrl, {
                  successUrl,
                  cancelUrl,
                });
          return reply.send({
            success: true,
            provider: paymentProvider,
            checkoutUrl,
            reused: true,
            checkoutId: reused.id,
            data: {
              ...toPublicCheckoutPayload({ ...reused, checkoutUrl }, pkg),
              provider: paymentProvider,
            },
          });
        }

        if (paymentProvider === "stripe") {
          let resolvedStripe;
          try {
            resolvedStripe = resolveStripePriceId(pkg.code, billingCycle);
          } catch (err) {
            return sendCheckoutError(reply, err);
          }

          const stripeAddOnLineItems = [];
          for (const addon of purchasedAddOns) {
            let resolvedAddon;
            try {
              resolvedAddon = resolveStripeAddOnPriceId(
                addon.code,
                billingCycle,
                pkg.code,
              );
            } catch (err) {
              return sendCheckoutError(reply, err);
            }
            const quantity = Math.max(1, Number(addon.quantity) || 1);
            const unitAmount =
              billingCycle === "YEARLY"
                ? Number(addon.priceMonthly) * 12
                : Number(addon.priceMonthly);
            stripeAddOnLineItems.push({
              code: addon.code,
              name:
                quantity > 1 ? `${addon.name} × ${quantity}` : addon.name,
              priceId: resolvedAddon.priceId,
              amount: Number.isFinite(unitAmount) ? unitAmount : 0,
              qty: quantity,
            });
          }

          const addOnsAmount = stripeAddOnLineItems.reduce(
            (sum, item) => sum + Number(item.amount) * (Number(item.qty) || 1),
            0,
          );
          const totalAmount = Number(amount) + addOnsAmount;
          const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

          logCheckoutInitiated({
            loanAiUserId: user.id,
            packageId: pkg.id,
            packageCode: pkg.code,
            billingPeriod: billingCycle,
            ghlPriceId: resolvedStripe.priceId,
            amount: totalAmount,
            currency: "USD",
            addOnCodes: addOnCodesNormalized,
            provider: "stripe",
          });

          const checkout = await prisma.loanAiGhlCheckout.create({
            data: {
              loanAiUserId: user.id,
              packageId: pkg.id,
              billingCycle,
              status: "PENDING",
              paymentStatus: "PENDING",
              amount: totalAmount,
              currency: "USD",
              ghlProductId: "stripe",
              ghlPriceId: resolvedStripe.priceId,
              successUrl: successUrl || null,
              cancelUrl: cancelUrl || null,
              expiresAt,
              metadata: {
                provider: "stripe",
                packageCode: pkg.code,
                packageName: pkg.name,
                planAmount: amount,
                addOnsAmount,
                addOnCodes: addOnCodesNormalized,
                addOnLineItems: stripeAddOnLineItems,
                clientIp: ip,
                withFreeTrial: Boolean(withFreeTrial),
                trialPeriodDays,
                ...organizationDetails,
              },
            },
          });

          // Lead → GHL as soon as the buyer starts checkout (non-blocking).
          syncSubscriptionLeadToGhlInBackground(
            prisma,
            { ...checkout, loanAiUser: user, package: pkg },
            { stage: "checkout_started", logger: req.log },
          );

          try {
            const session = await createStripeSubscriptionCheckout({
              email: user.email,
              customerName:
                [
                  organizationDetails.firstName || user.firstName,
                  organizationDetails.lastName || user.lastName,
                ]
                  .filter(Boolean)
                  .join(" ") || undefined,
              packageCode: pkg.code,
              billingCycle,
              purchasedAddOns,
              successUrl,
              cancelUrl,
              checkoutId: checkout.id,
              trialPeriodDays,
              offerOptionalAddOns: Boolean(withFreeTrial),
              metadata: {
                loanAiUserId: user.id,
                packageId: pkg.id,
                organizationName: organizationDetails.organizationName,
                withFreeTrial: withFreeTrial ? "true" : "false",
                trialPeriodDays: trialPeriodDays
                  ? String(trialPeriodDays)
                  : "0",
              },
            });

            const updated = await prisma.loanAiGhlCheckout.update({
              where: { id: checkout.id },
              data: {
                status: "CHECKOUT_CREATED",
                paymentStatus: "PENDING",
                ghlInvoiceId: session.sessionId,
                checkoutUrl: session.checkoutUrl,
                lastError: null,
                metadata: {
                  ...(checkout.metadata && typeof checkout.metadata === "object"
                    ? checkout.metadata
                    : {}),
                  provider: "stripe",
                  stripeSessionId: session.sessionId,
                  ...(session.optionalItemCount > 0
                    ? { stripeOptionalAddOns: true }
                    : {}),
                },
              },
            });

            logCheckoutCreated({
              checkoutId: updated.id,
              loanAiUserId: user.id,
              packageId: pkg.id,
              packageCode: pkg.code,
              billingPeriod: billingCycle,
              ghlPriceId: resolvedStripe.priceId,
              ghlInvoiceId: session.sessionId,
              paymentStatus: updated.paymentStatus,
              status: updated.status,
              provider: "stripe",
            });

            return reply.send({
              success: true,
              provider: "stripe",
              checkoutUrl: session.checkoutUrl,
              checkoutId: updated.id,
              data: {
                ...toPublicCheckoutPayload(
                  { ...updated, checkoutUrl: session.checkoutUrl },
                  pkg,
                ),
                provider: "stripe",
              },
            });
          } catch (err) {
            await prisma.loanAiGhlCheckout.update({
              where: { id: checkout.id },
              data: {
                status: "FAILED",
                paymentStatus: "FAILED",
                lastError: String(err?.message || "stripe_checkout_failed"),
              },
            });
            logCheckoutFailed({
              checkoutId: checkout.id,
              loanAiUserId: user.id,
              packageId: pkg.id,
              billingPeriod: billingCycle,
              ghlPriceId: resolvedStripe.priceId,
              previousStatus: "PENDING",
              paymentStatus: "FAILED",
              status: "FAILED",
              reason: err.code || "stripe_checkout_create_failed",
            });
            throw err;
          }
        }

        if (!canProcessGhlPayments()) {
          throw checkoutError(CHECKOUT_ERROR_CODES.PAYMENTS_UNAVAILABLE, 503);
        }

        let resolved;
        try {
          resolved = resolveGhlPriceId(pkg.code, billingCycle);
        } catch (err) {
          return sendCheckoutError(reply, err);
        }

        const productId = getGhlProductId();
        let priceDetails;
        try {
          priceDetails = await getGhlPriceDetails(resolved.priceId, productId);
          assertGhlPriceActive(priceDetails);
        } catch (err) {
          logCheckoutFailed({
            loanAiUserId: user.id,
            packageId: pkg.id,
            packageCode: pkg.code,
            billingPeriod: billingCycle,
            ghlPriceId: resolved.priceId,
            code: err.code,
            message: err.message,
            reason: "ghl_price_verification_failed",
          });
          return sendCheckoutError(
            reply,
            err.code
              ? err
              : checkoutError(CHECKOUT_ERROR_CODES.GHL_API_FAILED, 502),
          );
        }

        const addOnLineItems = [];
        for (const addon of purchasedAddOns) {
          let resolvedAddon;
          try {
            resolvedAddon = resolveGhlAddOnPriceId(
              addon.code,
              billingCycle,
              pkg.code,
            );
          } catch (err) {
            return sendCheckoutError(reply, err);
          }

          let addonPriceDetails = null;
          try {
            addonPriceDetails = await getGhlPriceDetails(
              resolvedAddon.priceId,
              productId,
            );
            assertGhlPriceActive(addonPriceDetails);
          } catch (err) {
            logCheckoutFailed({
              loanAiUserId: user.id,
              packageId: pkg.id,
              packageCode: pkg.code,
              billingPeriod: billingCycle,
              ghlPriceId: resolvedAddon.priceId,
              code: err.code || CHECKOUT_ERROR_CODES.MISSING_GHL_ADDON_PRICE,
              message: err.message,
              reason: "ghl_addon_price_verification_failed",
            });
            return sendCheckoutError(
              reply,
              err.code
                ? err
                : checkoutError(CHECKOUT_ERROR_CODES.MISSING_GHL_ADDON_PRICE, 502),
            );
          }

          const unitAmount =
            addonPriceDetails?.amount != null
              ? Number(addonPriceDetails.amount)
              : billingCycle === "YEARLY"
                ? Number(addon.priceMonthly) * 12
                : Number(addon.priceMonthly);
          const quantity = Math.max(1, Number(addon.quantity) || 1);

          if (!Number.isFinite(unitAmount)) {
            return sendCheckoutError(
              reply,
              checkoutError(CHECKOUT_ERROR_CODES.MISSING_GHL_ADDON_PRICE, 503),
            );
          }

          addOnLineItems.push({
            code: addon.code,
            name:
              quantity > 1
                ? `${addon.name} × ${quantity}`
                : addon.name,
            priceId: resolvedAddon.priceId,
            amount: unitAmount,
            qty: quantity,
            itemType:
              addonPriceDetails?.type === "one_time" ? "one_time" : "recurring",
          });
        }

        const addOnsAmount = addOnLineItems.reduce(
          (sum, item) => sum + Number(item.amount) * (Number(item.qty) || 1),
          0,
        );
        const totalAmount = Number(amount) + addOnsAmount;

        logCheckoutInitiated({
          loanAiUserId: user.id,
          packageId: pkg.id,
          packageCode: pkg.code,
          billingPeriod: billingCycle,
          ghlPriceId: resolved.priceId,
          ghlProductId: productId,
          amount: totalAmount,
          currency: priceDetails.currency || "USD",
          addOnCodes: addOnCodesNormalized,
        });

        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

        const checkout = await prisma.loanAiGhlCheckout.create({
          data: {
            loanAiUserId: user.id,
            packageId: pkg.id,
            billingCycle,
            status: "PENDING",
            paymentStatus: "PENDING",
            amount: totalAmount,
            currency: priceDetails.currency || "USD",
            ghlProductId: productId,
            ghlPriceId: resolved.priceId,
            successUrl: successUrl || null,
            cancelUrl: cancelUrl || null,
            expiresAt,
            metadata: {
              provider: "ghl",
              packageCode: pkg.code,
              packageName: pkg.name,
              ghlPriceName: priceDetails.name || null,
              ghlPriceType: priceDetails.type || null,
              planAmount: amount,
              addOnsAmount,
              addOnCodes: addOnCodesNormalized,
              addOnLineItems: addOnLineItems.map((item) => ({
                code: item.code,
                name: item.name,
                priceId: item.priceId,
                amount: item.amount,
                qty: item.qty || 1,
              })),
              clientIp: ip,
              ...organizationDetails,
            },
          },
        });

        // Lead → GHL as soon as the buyer starts checkout (non-blocking).
        syncSubscriptionLeadToGhlInBackground(
          prisma,
          { ...checkout, loanAiUser: user, package: pkg },
          { stage: "checkout_started", logger: req.log },
        );

        try {
          const session = await createSubscriptionCheckout({
            email: user.email,
            firstName: organizationDetails.firstName || user.firstName || "",
            lastName: organizationDetails.lastName || user.lastName || "",
            phone: organizationDetails.organizationPhone || phone || undefined,
            companyName: organizationDetails.organizationName,
            packageCode: pkg.code,
            billingCycle,
            amount,
            currency: priceDetails.currency || "USD",
            planName: pkg.name,
            successUrl,
            cancelUrl,
            addOnLineItems,
            metadata: {
              lendingCartCheckoutId: checkout.id,
              loanAiUserId: user.id,
              packageId: pkg.id,
              ...organizationDetails,
              addOnCodes: addOnCodesNormalized,
            },
          });

          const updated = await prisma.loanAiGhlCheckout.update({
            where: { id: checkout.id },
            data: {
              status: "CHECKOUT_CREATED",
              paymentStatus: "PENDING",
              ghlContactId: session.ghlContactId || null,
              ghlInvoiceId: session.invoiceId || null,
              ghlProductId: session.productId || productId,
              ghlPriceId: resolved.priceId,
              checkoutUrl: session.checkoutUrl,
              lastError: null,
              metadata: {
                ...(checkout.metadata && typeof checkout.metadata === "object"
                  ? checkout.metadata
                  : {}),
                provider: "ghl",
              },
            },
          });

          logCheckoutCreated({
            checkoutId: updated.id,
            loanAiUserId: user.id,
            packageId: pkg.id,
            packageCode: pkg.code,
            billingPeriod: billingCycle,
            ghlContactId: updated.ghlContactId,
            ghlPriceId: updated.ghlPriceId,
            ghlProductId: updated.ghlProductId,
            ghlInvoiceId: updated.ghlInvoiceId,
            paymentStatus: updated.paymentStatus,
            status: updated.status,
            amount: updated.amount,
            currency: updated.currency,
            provider: "ghl",
          });

          return reply.send({
            success: true,
            provider: "ghl",
            checkoutUrl: updated.checkoutUrl,
            checkoutId: updated.id,
            data: {
              ...toPublicCheckoutPayload(updated, pkg),
              provider: "ghl",
            },
          });
        } catch (err) {
          await prisma.loanAiGhlCheckout.update({
            where: { id: checkout.id },
            data: {
              status: "FAILED",
              paymentStatus: "FAILED",
              lastError: String(err.message || "GHL checkout failed").slice(
                0,
                1000,
              ),
            },
          });
          logCheckoutFailed({
            checkoutId: checkout.id,
            loanAiUserId: user.id,
            packageId: pkg.id,
            packageCode: pkg.code,
            billingPeriod: billingCycle,
            ghlPriceId: resolved.priceId,
            paymentStatus: "FAILED",
            status: "FAILED",
            code: err.code,
            message: err.message,
          });
          logPaymentStatusChanged({
            checkoutId: checkout.id,
            loanAiUserId: user.id,
            packageId: pkg.id,
            billingPeriod: billingCycle,
            ghlPriceId: resolved.priceId,
            previousStatus: "PENDING",
            paymentStatus: "FAILED",
            status: "FAILED",
            reason: err.code || "checkout_create_failed",
          });
          throw err;
        }
      } catch (error) {
        if (
          error?.statusCode === 401 ||
          /authentication required|unauthorized/i.test(
            String(error?.message || ""),
          )
        ) {
          return sendCheckoutError(
            reply,
            checkoutError(CHECKOUT_ERROR_CODES.UNAUTHORIZED, 401),
          );
        }

        if (!error?.code) {
          logCheckoutFailed({
            message: error.message,
            code: error.code,
          });
        }

        return sendCheckoutError(reply, error);
      }
    },
  );

  /**
   * Poll GHL invoice and fulfill when paid (local/dev when webhooks cannot reach us).
   * POST /public/loan-ai/subscriptions/checkout/sync
   * POST /public/payments/checkout/sync
   */
  fastify.post(
    "/sync",
    {
      preHandler: [fastify.verifyLoanAi],
      schema: {
        tags: ["Public -> Loan AI Subscriptions"],
        summary: "Sync checkout payment status from Stripe/GHL and fulfill if paid",
      },
    },
    async (req, reply) => {
      try {
        const parsed = checkoutSyncSchema.safeParse(req.body || {});
        if (!parsed.success) {
          throw checkoutError(CHECKOUT_ERROR_CODES.VALIDATION_FAILED, 400);
        }

        const ip = getClientIp(req);
        const userLimit = await checkRateLimit(
          `loan-ai-checkout-sync:user:${req.loanAiUser.id}`,
          { windowMs: 60 * 1000, max: 10 },
        );
        if (!userLimit.allowed) {
          return reply.status(429).send({
            success: false,
            code: CHECKOUT_ERROR_CODES.RATE_LIMITED,
            message: checkoutError(CHECKOUT_ERROR_CODES.RATE_LIMITED).message,
            retryAfterSec: userLimit.retryAfterSec,
          });
        }
        const ipLimit = await checkRateLimit(`loan-ai-checkout-sync:ip:${ip}`, {
          windowMs: 60 * 1000,
          max: 30,
        });
        if (!ipLimit.allowed) {
          return reply.status(429).send({
            success: false,
            code: CHECKOUT_ERROR_CODES.RATE_LIMITED,
            message: checkoutError(CHECKOUT_ERROR_CODES.RATE_LIMITED).message,
            retryAfterSec: ipLimit.retryAfterSec,
          });
        }

        if (!canProcessLoanAiPayments()) {
          throw checkoutError(CHECKOUT_ERROR_CODES.PAYMENTS_UNAVAILABLE, 503);
        }

        // Prefer Stripe sync when sessionId present or checkout is Stripe-backed.
        let useStripe = getPaymentProvider() === "stripe";
        if (parsed.data.sessionId) {
          useStripe = true;
        } else if (parsed.data.checkoutId) {
          const row = await fastify.prisma.loanAiGhlCheckout.findFirst({
            where: {
              id: parsed.data.checkoutId,
              loanAiUserId: req.loanAiUser.id,
            },
            select: { metadata: true },
          });
          if (row?.metadata?.provider === "stripe") useStripe = true;
          if (row?.metadata?.provider === "ghl") useStripe = false;
        }

        const result = useStripe
          ? await syncPaidCheckoutFromStripe(
              fastify.prisma,
              fastify.io,
              req.loanAiUser,
              {
                checkoutId: parsed.data.checkoutId,
                sessionId: parsed.data.sessionId,
              },
            )
          : await syncPaidCheckoutFromGhl(
              fastify.prisma,
              fastify.io,
              req.loanAiUser,
              { checkoutId: parsed.data.checkoutId },
            );

        return reply.send({
          success: true,
          ...result,
        });
      } catch (error) {
        if (
          error?.statusCode === 401 ||
          /authentication required|unauthorized/i.test(
            String(error?.message || ""),
          )
        ) {
          return sendCheckoutError(
            reply,
            checkoutError(CHECKOUT_ERROR_CODES.UNAUTHORIZED, 401),
          );
        }
        return sendCheckoutError(reply, error);
      }
    },
  );
}

module.exports = loanAiCheckoutRoutes;
