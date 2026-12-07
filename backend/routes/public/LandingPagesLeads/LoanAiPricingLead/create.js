const {
  notifyPlatform,
  PLATFORM_NOTIFICATION_EVENTS,
} = require("../../../../services/notifications/platformNotifications");
const {
  checkRateLimit,
  getClientIp,
} = require("../../../../utils/security/rateLimit");
const { isGhlEnabled } = require("../../../../config/env");
const {
  syncPricingLeadToGhlInBackground,
  normalizePricingLeadRole,
  pricingLeadRoleLabel,
  findPricingLeadRoleConflict,
} = require("../../../../services/ghl/bookDemoLeadSync");

module.exports = async function (fastify) {
  fastify.post("/", async (req, reply) => {
    const prisma = fastify.prisma;

    try {
      const ip = getClientIp(req);
      const limit = await checkRateLimit(`loan-ai-pricing-lead:${ip}`, {
        windowMs: 15 * 60 * 1000,
        max: 12,
      });

      if (!limit.allowed) {
        return reply.status(429).send({
          success: false,
          message: "Too many requests. Please try again later.",
          retryAfterSec: limit.retryAfterSec,
        });
      }

      const {
        email,
        role,
        firstName,
        lastName,
        phone,
        company,
        interestedPlanCode,
        interestedPlanName,
        planCode,
        planName,
        source,
      } = req.body || {};

      const normalizedRole = normalizePricingLeadRole(role);
      if (!normalizedRole) {
        return reply.status(400).send({
          success: false,
          message: "Role is required (BROKER or LENDER)",
        });
      }

      const trimmedEmail = email?.trim()?.toLowerCase();
      if (!trimmedEmail) {
        return reply.status(400).send({
          success: false,
          message: "Email is required",
        });
      }

      const trimmedFirst = firstName?.trim() || null;
      const trimmedLast = lastName?.trim() || null;
      if (!trimmedFirst) {
        return reply.status(400).send({
          success: false,
          message: "First name is required",
        });
      }

      const conflict = await findPricingLeadRoleConflict(
        prisma,
        trimmedEmail,
        normalizedRole,
        { logger: req.log },
      );
      if (conflict) {
        return reply.status(conflict.statusCode || 409).send({
          success: false,
          message: conflict.message,
          field: conflict.field || "email",
          existingRole: conflict.existingRole || null,
        });
      }

      const roleLabel = pricingLeadRoleLabel(normalizedRole);
      const resolvedPlanCode =
        interestedPlanCode?.trim() || planCode?.trim() || null;
      const resolvedPlanName =
        interestedPlanName?.trim() || planName?.trim() || null;
      const resolvedSource =
        typeof source === "string" && source.trim()
          ? source.trim().slice(0, 80)
          : "loan-ai-pricing-lead";

      const lead = await prisma.loanAiBookDemoLead.create({
        data: {
          firstName: trimmedFirst,
          lastName: trimmedLast,
          email: trimmedEmail,
          phone: phone?.trim() || null,
          company: company?.trim() || roleLabel,
          message: `Role: ${roleLabel}`,
          interestedPlanCode: resolvedPlanCode,
          interestedPlanName: resolvedPlanName,
          source: resolvedSource,
          ghlSyncStatus: isGhlEnabled() ? "PENDING" : "SKIPPED",
          ghlLastError: isGhlEnabled() ? null : "GHL_ENABLED=false",
        },
      });

      try {
        const leadName = [trimmedFirst, trimmedLast].filter(Boolean).join(" ");
        await notifyPlatform(prisma, fastify.io, {
          eventType: PLATFORM_NOTIFICATION_EVENTS.LANDING_PAGE_LEAD,
          category: "LEAD",
          subject: `New Loan AI ${roleLabel} lead`,
          body: `${roleLabel} lead: ${leadName} (${lead.email})`,
          metadata: {
            leadId: lead.id,
            email: lead.email,
            role: normalizedRole,
            roleLabel,
            firstName: trimmedFirst,
            lastName: trimmedLast,
            phone: lead.phone,
            company: lead.company,
            interestedPlanCode: lead.interestedPlanCode,
            interestedPlanName: lead.interestedPlanName,
            source: lead.source,
          },
        });
      } catch (notifyErr) {
        req.log.error({ err: notifyErr }, "Pricing lead notification failed");
      }

      syncPricingLeadToGhlInBackground(
        prisma,
        { ...lead, role: normalizedRole },
        { logger: req.log },
      );

      return reply.status(201).send({
        success: true,
        message: "Lead submitted successfully",
        data: {
          id: lead.id,
          ghlSyncStatus: lead.ghlSyncStatus,
        },
      });
    } catch (error) {
      req.log.error(error);
      return reply.status(500).send({
        success: false,
        message: "Internal server error",
      });
    }
  });
};
