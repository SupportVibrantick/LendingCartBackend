const ghlService = require("../../modules/ghl/ghl.service");
const { isGhlEnabled } = require("../../config/env");

/** Exact GHL workflow tags — do not rename. */
const GHL_TAG_BROKER_LEAD = "la-lead-captured broker (Sakshi)";
const GHL_TAG_LENDER_LEAD = "newlead- loanai- lender (Preety)";

const PRICING_LEAD_ROLES = {
  BROKER: "Broker",
  LENDER: "Lender",
};

function normalizePricingLeadRole(role) {
  const raw = String(role || "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  if (raw === "BROKER" || raw === "MORTGAGE_BROKER") return "BROKER";
  if (raw === "LENDER") return "LENDER";
  return null;
}

function pricingLeadRoleLabel(role) {
  const normalized = normalizePricingLeadRole(role);
  return normalized ? PRICING_LEAD_ROLES[normalized] : null;
}

function pricingLeadGhlTag(role) {
  const normalized = normalizePricingLeadRole(role);
  if (normalized === "BROKER") return GHL_TAG_BROKER_LEAD;
  if (normalized === "LENDER") return GHL_TAG_LENDER_LEAD;
  return null;
}

function resolvePricingLeadRole(lead) {
  if (lead?.role) return normalizePricingLeadRole(lead.role);
  const fromCompany = normalizePricingLeadRole(lead?.company);
  if (fromCompany) return fromCompany;
  const msg = String(lead?.message || "");
  const match = msg.match(/Role:\s*(.+)/i);
  if (match?.[1]) return normalizePricingLeadRole(match[1]);
  return null;
}

function toBookDemoGhlPayload(lead) {
  return {
    firstName: lead.firstName || "",
    lastName: lead.lastName || "",
    email: lead.email,
    phone: lead.phone || undefined,
    companyName: lead.company || undefined,
    leadSource: "LendingCart Website",
    leadType: "Book Demo",
    interestedPlan:
      lead.interestedPlanName || lead.interestedPlanCode || "",
    lendingCartLeadId: lead.id || "",
    tags: ghlService.buildTags({
      interestedPlanCode: lead.interestedPlanCode,
    }),
  };
}

function toPricingLeadGhlPayload(lead) {
  const role = resolvePricingLeadRole(lead);
  const roleLabel = pricingLeadRoleLabel(role) || lead.company || "";
  // Only the role tag (no generic tags) so GHL workflows trigger precisely.
  const roleTag = pricingLeadGhlTag(role);
  const tags = roleTag ? [roleTag] : [];

  return {
    firstName: lead.firstName || "",
    lastName: lead.lastName || "",
    email: lead.email,
    phone: lead.phone || undefined,
    companyName: lead.company || roleLabel || undefined,
    leadSource: "LendingCart Website",
    leadType: role === "LENDER" ? "Lender Lead" : "Broker Lead",
    interestedPlan:
      lead.interestedPlanName || lead.interestedPlanCode || "",
    lendingCartLeadId: lead.id || "",
    tags: [...new Set(tags)],
  };
}

function toAdminManualGhlPayload(lead) {
  return {
    firstName: lead.firstName || "",
    lastName: lead.lastName || "",
    email: lead.email,
    phone: lead.phone || undefined,
    companyName: undefined,
    leadSource: "LendingCart Admin",
    leadType: lead.source || "Admin",
    interestedPlan: lead.campaign || "",
    lendingCartLeadId: lead.id || "",
    tags: [
      "loanautomation-lead",
      "admin-contact",
      String(lead.source || "admin")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "admin",
    ].filter(Boolean),
  };
}

async function syncLeadModelToGhl(
  prisma,
  modelName,
  lead,
  buildPayload,
  { logger, createGhlOpportunity } = {},
) {
  if (!lead?.id) throw new Error("Lead is required");

  const model = prisma[modelName];
  if (!model) throw new Error(`Unknown model: ${modelName}`);

  if (!isGhlEnabled()) {
    return model.update({
      where: { id: lead.id },
      data: {
        ghlSyncStatus: "SKIPPED",
        ghlLastError: "GHL_ENABLED=false",
        ghlSyncedAt: null,
      },
    });
  }

  if (!ghlService.canSyncContacts()) {
    return model.update({
      where: { id: lead.id },
      data: {
        ghlSyncStatus: "FAILED",
        ghlLastError:
          "GHL contact sync requires GHL_API_KEY + GHL_LOCATION_ID",
        ghlSyncedAt: null,
      },
    });
  }

  await model.update({
    where: { id: lead.id },
    data: {
      ghlSyncStatus: "PENDING",
      ghlLastError: null,
    },
  });

  try {
    const result = await ghlService.upsertGhlContact(buildPayload(lead));

    // Best-effort: create a GHL opportunity for pricing leads so
    // "Opportunity Created" workflows fire and the lead lands in the pipeline.
    // Never fails the contact sync.
    if (createGhlOpportunity && result.ghlContactId) {
      try {
        const fullName = [lead.firstName, lead.lastName]
          .filter(Boolean)
          .join(" ")
          .trim();
        const opportunityName = lead.email
          ? `${fullName || "Website Lead"} - ${lead.email}`
          : fullName || "Website Lead";
        const opp = await ghlService.createLeadOpportunity({
          contactId: result.ghlContactId,
          name: opportunityName,
          role: resolvePricingLeadRole(lead),
        });
        if (logger?.info) {
          logger.info(
            { leadId: lead.id, opportunityId: opp.opportunityId, skipped: opp.skipped },
            "GHL lead opportunity created",
          );
        }
      } catch (oppErr) {
        const msg = oppErr.message || "GHL opportunity failed";
        if (logger?.error) {
          logger.error({ leadId: lead.id, message: msg }, "GHL lead opportunity failed");
        } else {
          console.error("GHL lead opportunity failed:", msg);
        }
      }
    }

    return model.update({
      where: { id: lead.id },
      data: {
        ghlSyncStatus: "SYNCED",
        ghlContactId: result.ghlContactId || lead.ghlContactId || null,
        ghlSyncedAt: new Date(),
        ghlLastError: null,
      },
    });
  } catch (err) {
    const message = err.message || "GHL sync failed";
    if (logger?.error) {
      logger.error(
        { leadId: lead.id, message, modelName },
        "GHL lead sync failed",
      );
    } else {
      console.error("GHL lead sync failed:", message);
    }
    return model.update({
      where: { id: lead.id },
      data: {
        ghlSyncStatus: "FAILED",
        ghlLastError: String(message).slice(0, 1000),
      },
    });
  }
}

async function syncBookDemoLeadToGhl(prisma, lead, options = {}) {
  return syncLeadModelToGhl(
    prisma,
    "loanAiBookDemoLead",
    lead,
    toBookDemoGhlPayload,
    options,
  );
}

async function syncPricingLeadToGhl(prisma, lead, options = {}) {
  return syncLeadModelToGhl(
    prisma,
    "loanAiBookDemoLead",
    lead,
    toPricingLeadGhlPayload,
    { ...options, createGhlOpportunity: true },
  );
}

async function syncAdminManualLeadToGhl(prisma, lead, options = {}) {
  return syncLeadModelToGhl(
    prisma,
    "adminManualLead",
    lead,
    toAdminManualGhlPayload,
    options,
  );
}

function syncBookDemoLeadToGhlInBackground(prisma, lead, options = {}) {
  setImmediate(() => {
    syncBookDemoLeadToGhl(prisma, lead, options).catch((err) => {
      console.error("Background GHL sync error:", err.message);
    });
  });
}

function syncPricingLeadToGhlInBackground(prisma, lead, options = {}) {
  setImmediate(() => {
    syncPricingLeadToGhl(prisma, lead, options).catch((err) => {
      console.error("Background pricing lead GHL sync error:", err.message);
    });
  });
}

function syncAdminManualLeadToGhlInBackground(prisma, lead, options = {}) {
  setImmediate(() => {
    syncAdminManualLeadToGhl(prisma, lead, options).catch((err) => {
      console.error("Background admin GHL sync error:", err.message);
    });
  });
}

/**
 * Upsert a Loan AI signup contact in GHL (no lead-table status fields).
 * Fire-and-forget — never blocks registration.
 */
function toSignupGhlPayload({
  id,
  firstName,
  lastName,
  email,
  interestedPlanCode,
  interestedPlanName,
  signupMode,
} = {}) {
  const planTag = interestedPlanCode
    ? String(interestedPlanCode)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    : "";
  const tags = ["loanautomation-lead", "loan-ai-signup"];
  if (signupMode === "trial") tags.push("loan-ai-trial");
  if (planTag) tags.push(`plan-${planTag}`);

  return {
    firstName: firstName || "",
    lastName: lastName || "",
    email,
    leadSource: "LendingCart Website",
    leadType: signupMode === "trial" ? "Signup Trial" : "Signup",
    interestedPlan: interestedPlanName || interestedPlanCode || "",
    lendingCartLeadId: id || "",
    tags: [...new Set(tags.filter(Boolean))],
  };
}

async function syncSignupLeadToGhl(user, options = {}) {
  const { logger } = options;
  if (!user?.email) return { skipped: true, reason: "missing_email" };

  if (!isGhlEnabled()) {
    return { skipped: true, reason: "GHL_ENABLED=false" };
  }

  if (!ghlService.canSyncContacts()) {
    throw new Error(
      "GHL contact sync requires GHL_API_KEY + GHL_LOCATION_ID",
    );
  }

  return ghlService.upsertGhlContact(toSignupGhlPayload(user));
}

function syncSignupLeadToGhlInBackground(user, options = {}) {
  setImmediate(() => {
    syncSignupLeadToGhl(user, options).catch((err) => {
      if (options.logger?.warn) {
        options.logger.warn(
          { err: err.message, userId: user?.id },
          "Background Loan AI signup GHL sync failed",
        );
      } else {
        console.error("Background Loan AI signup GHL sync failed:", err.message);
      }
    });
  });
}

module.exports = {
  syncBookDemoLeadToGhl,
  syncBookDemoLeadToGhlInBackground,
  syncPricingLeadToGhl,
  syncPricingLeadToGhlInBackground,
  syncAdminManualLeadToGhl,
  syncAdminManualLeadToGhlInBackground,
  syncSignupLeadToGhl,
  syncSignupLeadToGhlInBackground,
  normalizePricingLeadRole,
  pricingLeadRoleLabel,
  pricingLeadGhlTag,
  toBookDemoGhlPayload,
  toPricingLeadGhlPayload,
  toAdminManualGhlPayload,
  toSignupGhlPayload,
  toGhlContactPayload: toBookDemoGhlPayload,
  GHL_TAG_BROKER_LEAD,
  GHL_TAG_LENDER_LEAD,
};
