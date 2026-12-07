const axios = require("axios");
const { isGhlEnabled } = require("../../config/env");
const { createGhlApiClient } = require("./ghl.client");

/**
 * Strip secrets from axios error / config before logging.
 */
function sanitizeAxiosError(err) {
  const status = err.response?.status || null;
  const data = err.response?.data ?? null;
  return {
    message: err.message,
    code: err.code || null,
    status,
    data,
  };
}

function formatGhlHttpError(err) {
  const status = err.response?.status;
  const apiMessage =
    err.response?.data?.message ||
    err.response?.data?.msg ||
    err.response?.data?.error ||
    (Array.isArray(err.response?.data?.errors)
      ? err.response.data.errors.map((e) => e.message || e).join("; ")
      : null) ||
    err.message;

  if (status === 401) {
    return new Error(`GHL unauthorized (401): check GHL_API_KEY — ${apiMessage}`);
  }
  if (status === 403) {
    return new Error(
      `GHL forbidden (403): API key lacks Contacts permission — ${apiMessage}`,
    );
  }
  if (status === 422) {
    return new Error(`GHL validation failed (422): ${apiMessage}`);
  }
  if (!err.response && (err.code === "ECONNABORTED" || err.code === "ETIMEDOUT")) {
    return new Error(`GHL network timeout: ${err.message}`);
  }
  if (!err.response && (err.code === "ENOTFOUND" || err.code === "ECONNREFUSED")) {
    return new Error(`GHL network error (${err.code}): ${err.message}`);
  }
  if (status) {
    return new Error(`GHL request failed (${status}): ${apiMessage}`);
  }
  return new Error(`GHL request failed: ${apiMessage}`);
}

function logGhlError(context, err) {
  console.error(`GHL ${context}:`, sanitizeAxiosError(err));
}

const triggerWebhook = async ({ email, name, message, subject }) => {
  if (!isGhlEnabled()) {
    console.log("GHL_ENABLED=false — webhook email skipped", {
      email,
      subject: subject || "Default Subject",
    });
    return { skipped: true, provider: "GHL" };
  }

  try {
    if (!email) {
      throw new Error("Email is required for GHL webhook");
    }

    const payload = {
      email,
      name: name || "User",
      message: message || "",
      subject: subject || "Default Subject",
    };

    const res = await axios.post(process.env.GHL_WEBHOOK_URL, payload, {
      timeout: 10000,
      headers: {
        "Content-Type": "application/json",
      },
    });

    console.log("GHL SUCCESS:", {
      email,
      subject: payload.subject,
      responseId: res.data?.id,
    });

    return res.data;
  } catch (err) {
    logGhlError("webhook", err);
    throw new Error("Failed to send email via GHL");
  }
};

function getLocationId() {
  const locationId = process.env.GHL_LOCATION_ID;
  if (!locationId || !String(locationId).trim()) {
    throw new Error("GHL_LOCATION_ID is required for contact sync");
  }
  return String(locationId).trim();
}

function requireContactApiCredentials() {
  if (!process.env.GHL_API_KEY || !String(process.env.GHL_API_KEY).trim()) {
    throw new Error("GHL_API_KEY is required for contact sync");
  }
  return getLocationId();
}

function canSyncContacts() {
  return Boolean(
    isGhlEnabled() &&
      process.env.GHL_API_KEY &&
      String(process.env.GHL_API_KEY).trim() &&
      process.env.GHL_LOCATION_ID &&
      String(process.env.GHL_LOCATION_ID).trim(),
  );
}

function buildPlanTag(planCode) {
  if (!planCode) return null;
  const normalized = String(planCode)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized ? `plan-${normalized}` : null;
}

function buildTags({ interestedPlanCode } = {}) {
  const tags = ["loanautomation-lead", "book-demo"];
  const planTag = buildPlanTag(interestedPlanCode);
  if (planTag) tags.push(planTag);
  return [...new Set(tags)];
}

/**
 * Build customFields array from env field IDs + explicit values.
 */
function buildCustomFieldsFromValues({
  leadSource,
  leadType,
  interestedPlan,
  lendingCartLeadId,
} = {}) {
  const fields = [];
  const map = [
    ["leadSource", process.env.GHL_CF_LEAD_SOURCE, leadSource],
    ["leadType", process.env.GHL_CF_LEAD_TYPE, leadType],
    ["interestedPlan", process.env.GHL_CF_INTERESTED_PLAN, interestedPlan],
    ["lendingCartLeadId", process.env.GHL_CF_LEAD_ID, lendingCartLeadId],
  ];

  for (const [, fieldId, value] of map) {
    if (!fieldId || !String(fieldId).trim()) continue;
    if (value === undefined || value === null) continue;
    fields.push({
      id: String(fieldId).trim(),
      field_value: String(value),
    });
  }

  return fields;
}

function pickEmailMatch(contacts, normalizedEmail) {
  const list = Array.isArray(contacts) ? contacts : [];
  return (
    list.find(
      (contact) =>
        String(contact.email || "")
          .trim()
          .toLowerCase() === normalizedEmail,
    ) || null
  );
}

async function findContactByEmail(client, email) {
  const locationId = getLocationId();
  const normalized = String(email).trim().toLowerCase();

  // 1) Preferred: advanced search with email equality filter
  try {
    const res = await client.post("/contacts/search", {
      locationId,
      page: 1,
      pageLimit: 20,
      filters: [
        {
          field: "email",
          operator: "eq",
          value: normalized,
        },
      ],
    });

    const match = pickEmailMatch(
      res.data?.contacts || res.data?.data?.contacts,
      normalized,
    );
    if (match) return match;
  } catch (err) {
    logGhlError("contact search (filters)", err);
  }

  // 2) Query search
  try {
    const res = await client.post("/contacts/search", {
      locationId,
      page: 1,
      pageLimit: 20,
      query: normalized,
    });

    const match = pickEmailMatch(
      res.data?.contacts || res.data?.data?.contacts,
      normalized,
    );
    if (match) return match;
  } catch (err) {
    logGhlError("contact search (query)", err);
  }

  // 3) Deprecated list endpoint
  try {
    const res = await client.get("/contacts/", {
      params: {
        locationId,
        query: normalized,
        limit: 20,
      },
    });
    return pickEmailMatch(
      res.data?.contacts || res.data?.data?.contacts,
      normalized,
    );
  } catch (err) {
    logGhlError("contact list fallback", err);
    throw formatGhlHttpError(err);
  }
}

/**
 * Public lookup for lead gates / conflict checks. Returns null when GHL sync
 * is disabled or the contact is missing.
 */
async function lookupContactByEmail(email) {
  if (!canSyncContacts()) return null;
  const normalized = String(email || "")
    .trim()
    .toLowerCase();
  if (!normalized) return null;

  requireContactApiCredentials();
  const client = createGhlApiClient();
  return findContactByEmail(client, normalized);
}

/**
 * If create fails with duplicate, GHL often returns the existing contactId.
/**
 * If create fails with duplicate, GHL often returns the existing contactId.
 * Auto-update when the conflict is on email (our upsert key) or phone
 * (location setting "do not allow duplicated contacts" matches on phone too —
 * e.g. same person resubmitting with a different email).
 */
function extractDuplicateContactId(err) {
  const meta = err.response?.data?.meta;
  if (!meta?.contactId) return null;
  const field = String(meta.matchingField || "").toLowerCase();
  if (field !== "email" && field !== "phone") return null;
  return String(meta.contactId);
}

async function addTagsToContact(client, contactId, tags) {
  if (!contactId || !tags?.length) return;

  try {
    await client.post(`/contacts/${contactId}/tags`, { tags });
  } catch (err) {
    console.warn("GHL add tags warning:", sanitizeAxiosError(err));
  }
}

/**
 * Resolve the GHL pipeline/stage for auto-created lead opportunities.
 * Explicit env IDs win; otherwise the pipeline/stage are discovered by name
 * Resolve the GHL pipeline/stage for auto-created lead opportunities.
 * Pipeline is role-based: broker leads -> "LoanAI-Broker (Sakshi)",
 * lender leads -> "Lenders Pipeline (Preety)". Explicit env IDs win;
 * otherwise the pipeline/stage are discovered by name (per-role env names
 * GHL_BROKER_PIPELINE_NAME / GHL_LENDER_PIPELINE_NAME override the generic
 * GHL_LEAD_PIPELINE_NAME; stage via GHL_LEAD_PIPELINE_STAGE_NAME, falling
 * back to the pipeline's first stage).
 */
const LEAD_PIPELINE_DEFAULTS = {
  BROKER: "LoanAI-Broker (Sakshi)",
  LENDER: "Lenders Pipeline (Preety)",
};

function normalizeGhlName(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function findGhlEntityByName(list, name) {
  const target = normalizeGhlName(name);
  if (!target) return null;
  return (
    (Array.isArray(list) ? list : []).find(
      (entry) => normalizeGhlName(entry?.name) === target,
    ) || null
  );
}

async function resolveLeadOpportunityTarget(client, locationId, role) {
  const envPipelineId = process.env.GHL_LEAD_PIPELINE_ID?.trim();
  const envStageId = process.env.GHL_LEAD_PIPELINE_STAGE_ID?.trim();
  if (envPipelineId && envStageId) {
    return { pipelineId: envPipelineId, stageId: envStageId };
  }

  const normalizedRole = String(role || "").trim().toUpperCase();
  const rolePipelineEnv =
    normalizedRole === "BROKER"
      ? process.env.GHL_BROKER_PIPELINE_NAME?.trim()
      : normalizedRole === "LENDER"
        ? process.env.GHL_LENDER_PIPELINE_NAME?.trim()
        : "";
  const pipelineName = (
    rolePipelineEnv ||
    process.env.GHL_LEAD_PIPELINE_NAME ||
    LEAD_PIPELINE_DEFAULTS[normalizedRole] ||
    "ACOM Capital"
  ).trim();
  const stageName = (
    process.env.GHL_LEAD_PIPELINE_STAGE_NAME || "New Lead"
  ).trim();

  // Note: location-scoped token — GHL rejects `location_id` query param
  // on the pipelines/stages endpoints ("property location_id should not exist").
  let res;
  try {
    res = await client.get("/opportunities/pipelines");
  } catch (err) {
    logGhlError("opportunity pipelines list", err);
    throw formatGhlHttpError(err);
  }
  const pipelines = res.data?.pipelines || res.data?.data?.pipelines || [];
  const pipeline = findGhlEntityByName(pipelines, pipelineName);
  if (!pipeline?.id) {
    throw new Error(`GHL pipeline not found: ${pipelineName}`);
  }

  let stages = Array.isArray(pipeline.stages) ? pipeline.stages : [];
  if (!stages.length) {
    let stageRes;
    try {
      stageRes = await client.get(
        `/opportunities/pipelines/${pipeline.id}/stages`,
      );
    } catch (err) {
      logGhlError("opportunity stages list", err);
      throw formatGhlHttpError(err);
    }
    stages = stageRes.data?.stages || stageRes.data?.data?.stages || [];
  }

  const stage = findGhlEntityByName(stages, stageName) || stages[0] || null;
  if (!stage?.id) {
    throw new Error(
      `GHL pipeline stage not found: ${stageName} in ${pipelineName}`,
    );
  }

  return { pipelineId: String(pipeline.id), stageId: String(stage.id) };
}

async function hasOpenOpportunityForContact(client, locationId, contactId, pipelineId) {
  try {
    // GHL search wants snake_case singular params:
    // location_id (required) + contact_id + pipeline_id.
    const res = await client.get("/opportunities/search", {
      params: {
        location_id: locationId,
        contact_id: contactId,
        pipeline_id: pipelineId,
      },
    });
    const opportunities =
      res.data?.opportunities || res.data?.data?.opportunities || [];
    return opportunities.some(
      (opp) => String(opp?.status || "").toLowerCase() === "open",
    );
  } catch (err) {
    // Dedupe is best-effort — if search is unavailable, still try to create.
    logGhlError("opportunity dedupe search", err);
    return false;
  }
}

/**
 * Create a GHL opportunity for a synced lead contact so that
 * "Opportunity Created" workflows fire and the lead shows in the pipeline.
 * Skips when the contact already has an open opportunity in the pipeline.
 */
async function createLeadOpportunity({ contactId, name, monetaryValue, role } = {}) {
  requireContactApiCredentials();
  if (!contactId) return { skipped: true, reason: "missing_contact_id" };

  const locationId = getLocationId();
  const client = createGhlApiClient();
  const { pipelineId } = await resolveLeadOpportunityTarget(
    client,
    locationId,
    role,
  );

  if (
    await hasOpenOpportunityForContact(client, locationId, contactId, pipelineId)
  ) {
    return { skipped: true, reason: "open_opportunity_exists", pipelineId };
  }

  // NOTE: GHL opportunities API (location token) wants camelCase body on
  // POST /opportunities/ (trailing slash) and rejects stageId/stage_id —
  // the opportunity lands in the pipeline's first stage by default.
  const body = {
    locationId,
    pipelineId,
    contactId,
    name: name || "Website Lead",
    // GHL requires monetaryValue on opportunity create — 0 for form leads.
    monetaryValue: Number.isFinite(monetaryValue) ? monetaryValue : 0,
    status: "open",
  };

  let res;
  try {
    res = await client.post("/opportunities/", body);
  } catch (err) {
    logGhlError("opportunity create", err);
    throw formatGhlHttpError(err);
  }
  return {
    opportunityId: res.data?.opportunity?.id || res.data?.id || null,
    pipelineId,
    response: res.data,
  };
}

/**
 * Reusable GHL contact upsert (Contacts API).
 * Does not touch landing-lead routes — call this from callers when ready.
 *
 * @param {object} data
 * @param {string} data.email
 * @param {string} [data.firstName]
 * @param {string} [data.lastName]
 * @param {string} [data.phone]
 * @param {string} [data.companyName]
 * @param {string} [data.leadSource]
 * @param {string} [data.leadType]
 * @param {string} [data.interestedPlan]
 * @param {string} [data.lendingCartLeadId]
 * @param {string[]} [data.tags]
 * @returns {Promise<{ ghlContactId: string|null, created: boolean, updated: boolean }>}
 */
async function upsertGhlContact(data = {}) {
  requireContactApiCredentials();

  const email = data.email?.trim()?.toLowerCase();
  if (!email) {
    throw new Error("email is required for upsertGhlContact");
  }

  const locationId = getLocationId();
  const customFields = buildCustomFieldsFromValues({
    leadSource: data.leadSource,
    leadType: data.leadType,
    interestedPlan: data.interestedPlan,
    lendingCartLeadId: data.lendingCartLeadId,
  });

  const payload = {
    locationId,
    firstName: data.firstName || "",
    lastName: data.lastName || "",
    email,
    phone: data.phone || undefined,
    companyName: data.companyName || undefined,
  };

  if (customFields.length) {
    payload.customFields = customFields;
  }

  if (Array.isArray(data.tags) && data.tags.length) {
    payload.tags = [...new Set(data.tags.filter(Boolean))];
  }

  const client = createGhlApiClient();

  let existing;
  try {
    existing = await findContactByEmail(client, email);
  } catch (err) {
    throw err instanceof Error && err.message.startsWith("GHL")
      ? err
      : formatGhlHttpError(err);
  }

  async function updateExisting(contactId) {
    const { locationId: _loc, tags, ...updateBody } = payload;
    const res = await client.put(`/contacts/${contactId}`, updateBody);

    if (tags?.length) {
      await addTagsToContact(client, contactId, tags);
    }

    return {
      ghlContactId: contactId,
      created: false,
      updated: true,
      response: res.data,
    };
  }

  try {
    if (existing?.id) {
      return await updateExisting(existing.id);
    }

    try {
      const res = await client.post("/contacts/", payload);
      const ghlContactId =
        res.data?.contact?.id || res.data?.id || res.data?.contactId || null;

      if (ghlContactId && payload.tags?.length) {
        await addTagsToContact(client, ghlContactId, payload.tags);
      }

      return {
        ghlContactId,
        created: true,
        updated: false,
        response: res.data,
      };
    } catch (createErr) {
      const duplicateId = extractDuplicateContactId(createErr);
      if (duplicateId) {
        return await updateExisting(duplicateId);
      }
      throw createErr;
    }
  } catch (err) {
    logGhlError("contact upsert", err);
    throw formatGhlHttpError(err);
  }
}

/**
 * Thin book-demo wrapper around upsertGhlContact (kept for compatibility).
 */
async function upsertBookDemoContact(lead) {
  if (!isGhlEnabled()) {
    return { skipped: true, reason: "GHL_ENABLED=false" };
  }

  if (!canSyncContacts()) {
    throw new Error(
      "GHL contact sync requires GHL_API_KEY + GHL_LOCATION_ID",
    );
  }

  if (!lead?.email) {
    throw new Error("Email is required for GHL contact sync");
  }

  const result = await upsertGhlContact({
    firstName: lead.firstName,
    lastName: lead.lastName,
    email: lead.email,
    phone: lead.phone,
    companyName: lead.company,
    leadSource: "LendingCart Website",
    leadType: "Book Demo",
    interestedPlan: lead.interestedPlanName || lead.interestedPlanCode || "",
    lendingCartLeadId: lead.id || "",
    tags: buildTags(lead),
  });

  return {
    contactId: result.ghlContactId,
    ghlContactId: result.ghlContactId,
    created: result.created,
    updated: result.updated,
    response: result.response,
  };
}

module.exports = {
  triggerWebhook,
  upsertGhlContact,
  upsertBookDemoContact,
  createLeadOpportunity,
  resolveLeadOpportunityTarget,
  canSyncContacts,
  buildTags,
  buildCustomFieldsFromValues,
  formatGhlHttpError,
  sanitizeAxiosError,
  getLocationId,
  requireContactApiCredentials,
  addTagsToContact,
  lookupContactByEmail,
};
