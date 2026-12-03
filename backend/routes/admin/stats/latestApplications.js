const { adminLogs } = require("../../../services/logger/contextLogger.js");
const { parsePagination } = require("../../../utils/pagination");
const {
  buildApplicationSearchWhere,
} = require("../../../services/applications/loanApplicationSearch");
const {
  resolveBrokerPipelineDisplayStatus,
} = require("../../../utils/applications/resolveApplicationStatus");

function submissionFieldValue(fields, ...keys) {
  for (const field of fields || []) {
    const key = field.builderField?.fieldKey;
    const ownKey = field.fieldKey;
    if (!keys.includes(key) && !keys.includes(ownKey)) continue;

    const raw = field.value;
    if (raw == null || raw === "") continue;

    if (typeof raw === "string") return raw.trim();
    if (typeof raw === "number") return String(raw);
    if (typeof raw === "object" && raw !== null) {
      if (typeof raw.value === "string" || typeof raw.value === "number") {
        return String(raw.value).trim();
      }
      return String(raw).trim();
    }

    return String(raw).trim();
  }

  return null;
}

function resolveLatestAppBorrower(app, fields) {
  const contact =
    app.client?.contacts?.find((row) => row.isPrimary) ||
    app.client?.contacts?.[0];

  const contactName = [contact?.firstName, contact?.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();

  const submissionName = [
    submissionFieldValue(fields, "borrowerFirstName", "firstName", "first_name"),
    submissionFieldValue(fields, "borrowerLastName", "lastName", "last_name"),
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  const legalName = app.client?.legalName?.trim();

  return (
    contactName ||
    (legalName && legalName !== "Applicant" ? legalName : null) ||
    submissionName ||
    submissionFieldValue(
      fields,
      "borrowerName",
      "applicantName",
      "fullName",
      "name",
    ) ||
    "N/A"
  );
}

/** Same order as broker submissions: form amount, then application column. */
function resolveLatestAppAmount(app, fields) {
  const fromSubmission = submissionFieldValue(
    fields,
    "amountRequested",
    "loan_amount",
    "loanAmount",
    "requestedAmount",
  );

  const raw = fromSubmission || app.amountRequested || 0;
  const parsed = Number(String(raw).replace(/[$,]/g, "").trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

function resolveLatestAppLenders(app) {
  const lenders = (app.applicationLenders || [])
    .map((row) => ({
      name: row.lender?.name || "",
      status: row.status || "",
    }))
    .filter((row) => row.name);

  const primary =
    lenders.find((row) => row.status === "APPROVED") || lenders[0] || null;
  const names = primary
    ? [primary.name, ...lenders.map((row) => row.name).filter((name) => name !== primary.name)]
    : [];

  return {
    lenderCount: lenders.length,
    lenderNames: names,
  };
}

/**
 * @param {import("fastify").FastifyInstance} fastify
 */
async function latestApplicationsRoutes(fastify) {
  fastify.get(
    "/latest-applications",
    {
      schema: {
        tags: ["Admin -> Dashboard Stats"],
        summary: "Paginated latest loan applications for dashboard",
        querystring: {
          type: "object",
          properties: {
            page: { type: "integer", minimum: 1, default: 1 },
            limit: { type: "integer", minimum: 1, maximum: 50, default: 5 },
            search: { type: "string" },
          },
        },
      },
    },
    async (request, reply) => {
      const prisma = fastify.prisma;

      try {
        const { skip, take, page, limit } = parsePagination(request.query, 5, 50);
        const search = String(request.query.search || "").trim();

        const applicationSearch = search
          ? {
              OR: [
                ...buildApplicationSearchWhere(search, { includeBorrower: true }),
                {
                  brokerOrg: {
                    name: { contains: search, mode: "insensitive" },
                  },
                },
              ],
            }
          : {};

        const where = {
          status: { not: "SUPERSEDED" },
          ...(search ? { application: applicationSearch } : {}),
        };

        const [total, submissions] = await Promise.all([
          prisma.applicationSubmission.count({ where }),
          prisma.applicationSubmission.findMany({
            where,
            skip,
            take,
            orderBy: { createdAt: "desc" },
            include: {
              fields: {
                include: {
                  builderField: { select: { fieldKey: true } },
                },
              },
              application: {
                select: {
                  id: true,
                  applicationNumber: true,
                  status: true,
                  loanProductCode: true,
                  amountRequested: true,
                  brokerOrg: { select: { name: true } },
                  client: {
                    select: {
                      legalName: true,
                      contacts: {
                        orderBy: [{ isPrimary: "desc" }, { id: "asc" }],
                        select: {
                          firstName: true,
                          lastName: true,
                          isPrimary: true,
                        },
                      },
                    },
                  },
                  applicationLenders: {
                    select: {
                      status: true,
                      lender: { select: { name: true } },
                    },
                  },
                },
              },
            },
          }),
        ]);

        const data = submissions
          .filter((submission) => submission.application)
          .map((submission) => {
            const app = submission.application;
            const fields = submission.fields || [];
            const lenders = resolveLatestAppLenders(app);

            return {
              id: app.id,
              applicationNumber: app.applicationNumber,
              status: resolveBrokerPipelineDisplayStatus(app),
              product: app.loanProductCode,
              amount: resolveLatestAppAmount(app, fields),
              brokerName: app.brokerOrg?.name || null,
              clientName: resolveLatestAppBorrower(app, fields),
              lenderCount: lenders.lenderCount,
              lenderNames: lenders.lenderNames,
              createdAt: submission.createdAt,
            };
          });

        return reply.send({
          success: true,
          data,
          pagination: {
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / limit) || 1),
          },
        });
      } catch (error) {
        adminLogs.error("Fetching latest applications failed", error);

        return reply.status(500).send({
          success: false,
          message: "Server error while retrieving latest applications",
          details:
            process.env.NODE_ENV === "development"
              ? error.message
              : undefined,
        });
      }
    },
  );
}

module.exports = latestApplicationsRoutes;
