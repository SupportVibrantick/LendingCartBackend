const { getClientIp } = require("../../utils/security/rateLimit");

/**
 * Bump when the agreement text in the frontends changes.
 * Frontends send the version the user actually saw (`portalAgreementVersion`).
 */
const PORTAL_AGREEMENT_VERSION = "2026-12-03";

const PORTAL_AGREEMENT_REQUIRED_CODE = "PORTAL_AGREEMENT_REQUIRED";
const PORTAL_AGREEMENT_REQUIRED_MESSAGE =
  "You must accept the Portal User Agreement, Legal Disclaimer & Release of Liability to continue.";

const SUBJECT_TYPES = Object.freeze({
  USER_ACCOUNT: "USER_ACCOUNT",
  LOAN_AI_USER: "LOAN_AI_USER",
  CLIENT_PORTAL_USER: "CLIENT_PORTAL_USER",
});

/**
 * Read acceptance flags from a request body.
 * @param {Record<string, unknown> | null | undefined} body
 * @returns {{ accepted: boolean, version: string }}
 */
function getPortalAgreementFromBody(body) {
  const accepted = body?.acceptedPortalAgreement === true;
  const rawVersion = String(body?.portalAgreementVersion || "").trim();
  const version = /^[\w.-]{1,40}$/.test(rawVersion)
    ? rawVersion
    : PORTAL_AGREEMENT_VERSION;
  return { accepted, version };
}

/** Standard 400 payload when the agreement was not accepted. */
function portalAgreementRequiredResponse() {
  return {
    success: false,
    code: PORTAL_AGREEMENT_REQUIRED_CODE,
    message: PORTAL_AGREEMENT_REQUIRED_MESSAGE,
  };
}

/**
 * Persist an acceptance record. Pass a Prisma client or a transaction client.
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db
 */
async function recordPortalAgreementAcceptance(
  db,
  { subjectType, subjectId, email, portal, version, req },
) {
  return db.portalAgreementAcceptance.create({
    data: {
      subjectType,
      subjectId,
      email: String(email || "").trim().toLowerCase(),
      portal,
      version: version || PORTAL_AGREEMENT_VERSION,
      ipAddress: req ? String(getClientIp(req) || "").slice(0, 64) || null : null,
      userAgent: req?.headers?.["user-agent"]
        ? String(req.headers["user-agent"]).slice(0, 512)
        : null,
    },
  });
}

module.exports = {
  PORTAL_AGREEMENT_VERSION,
  PORTAL_AGREEMENT_REQUIRED_CODE,
  PORTAL_AGREEMENT_REQUIRED_MESSAGE,
  SUBJECT_TYPES,
  getPortalAgreementFromBody,
  portalAgreementRequiredResponse,
  recordPortalAgreementAcceptance,
};
