

const { adminLogs } = require("../../../services/logger/contextLogger.js");
const {
  getRestoreUntil,
  getDeletedBrokerRetentionDays,
} = require("../../../services/brokers/deletedBrokerRetention");

function formatBrokerAdmin(user) {
  const roles = user.roles.map((entry) => entry.role.name);
  const profile = user.brokerProfile
    ? {
        company: user.brokerProfile.company,
        licenseNumber: user.brokerProfile.licenseNumber,
        address: user.brokerProfile.address,
        city: user.brokerProfile.city,
        state: user.brokerProfile.state,
        zipCode: user.brokerProfile.zipCode,
        website: user.brokerProfile.website,
      }
    : null;

  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    roles,
    role: roles[0] || null,
    profile,
  };
}

function pickPrimaryBrokerAdmin(users) {
  if (!users?.length) return null;

  const brokerAdmins = users.filter((user) =>
    user.roles.some((entry) => entry.role.name === "BROKER_ADMIN"),
  );

  if (brokerAdmins.length) {
    return brokerAdmins.sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    )[0];
  }

  return users[users.length - 1];
}

const brokerAdminProfileSchema = {
  type: ["object", "null"],
  properties: {
    company: { type: ["string", "null"] },
    licenseNumber: { type: ["string", "null"] },
    address: { type: ["string", "null"] },
    city: { type: ["string", "null"] },
    state: { type: ["string", "null"] },
    zipCode: { type: ["string", "null"] },
    website: { type: ["string", "null"] },
  },
};

const brokerAdminSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    email: { type: "string" },
    firstName: { type: ["string", "null"] },
    lastName: { type: ["string", "null"] },
    phone: { type: ["string", "null"] },
    status: { type: "string" },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
    role: { type: ["string", "null"] },
    roles: {
      type: "array",
      items: { type: "string" },
    },
    profile: brokerAdminProfileSchema,
  },
};

async function readBrokerRoutes(fastify) {
  // ----------------------------- //
  // GET / → List brokers
  // ----------------------------- //
  fastify.get(
    "/",
    {
      schema: {
        tags: ["Admin -> Brokers"], // groups under Brokers in Swagger
        summary: "List brokers",
        description:
          "Paginated list of broker organizations with optional filters and sorting.",
        querystring: {
          type: "object",
          properties: {
            page: { type: "integer", minimum: 1, default: 1 },
            limit: { type: "integer", minimum: 1, maximum: 100, default: 20 },
            search: { type: "string" },
            name: { type: "string" },
            email: { type: "string" },
            phone: { type: "string" },
            status: { type: "string" },
            archived: {
              type: "boolean",
              default: false,
              description:
                "If true, list soft-deleted (archived) brokers only.",
            },
            sortBy: {
              type: "string",
              enum: ["createdAt", "updatedAt", "name", "email"],
            },
            sortOrder: { type: "string", enum: ["asc", "desc"] },
          },
        },
      },
    },
    async (request, reply) => {
      const prisma = fastify.prisma;
      try {
        const q = request.query || {};

        const page = Math.max(parseInt(q.page || "1", 10), 1);
        const limit = Math.min(Math.max(parseInt(q.limit || "20", 10), 1), 100);
        const skip = (page - 1) * limit;

        const archived =
          q.archived === true ||
          q.archived === "true" ||
          q.archived === "1";

        const where = {
          type: "BROKER",
          ...(archived
            ? { isDeleted: true }
            : { isDeleted: { not: true } }),
        };
        const and = [];

        const searchTerm = String(q.search || "").trim();
        if (searchTerm) {
          const or = [
            { name: { contains: searchTerm, mode: "insensitive" } },
            { email: { contains: searchTerm, mode: "insensitive" } },
            { phone: { contains: searchTerm, mode: "insensitive" } },
          ];

          const statusMatch = searchTerm.toUpperCase();
          if (["ACTIVE", "INACTIVE"].includes(statusMatch)) {
            or.push({ status: statusMatch });
          } else if (
            "ACTIVE".startsWith(statusMatch) ||
            "INACTIVE".startsWith(statusMatch)
          ) {
            const statusOptions = ["ACTIVE", "INACTIVE"].filter((s) =>
              s.startsWith(statusMatch),
            );
            if (statusOptions.length === 1) {
              or.push({ status: statusOptions[0] });
            } else if (statusOptions.length > 1) {
              or.push({ status: { in: statusOptions } });
            }
          }

          and.push({ OR: or });
        }

        if (q.name) {
          and.push({ name: { contains: String(q.name), mode: "insensitive" } });
        }
        if (q.email) {
          and.push({
            email: { contains: String(q.email), mode: "insensitive" },
          });
        }
        if (q.phone) {
          and.push({
            phone: { contains: String(q.phone), mode: "insensitive" },
          });
        }
        if (q.status) {
          and.push({
            status: { equals: String(q.status).trim().toUpperCase() },
          });
        }

        if (and.length) where.AND = and;

        const allowedSortFields = new Set([
          "createdAt",
          "updatedAt",
          "name",
          "email",
        ]);
        const sortBy = allowedSortFields.has(q.sortBy) ? q.sortBy : "createdAt";
        const sortOrder = q.sortOrder === "asc" ? "asc" : "desc";

        const [total, brokers, totalBrokers, activeBrokers] = await Promise.all([
          prisma.organization.count({ where }),
          prisma.organization.findMany({
            where,
            skip,
            take: limit,
            orderBy: archived
              ? { deletedAt: "desc" }
              : { [sortBy]: sortOrder },
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              status: true,
              createdAt: true,
              updatedAt: true,
              deletedAt: true,
              isDeleted: true,
              _count: {
                select: {
                  users: true,
                  brokerLenderAccessAsBroker: true,
                  affiliateLinks: true,
                },
              },
            },
          }),
          prisma.organization.count({
            where: { type: "BROKER", isDeleted: { not: true } },
          }),
          prisma.organization.count({
            where: {
              type: "BROKER",
              status: "ACTIVE",
              isDeleted: { not: true },
            },
          }),
        ]);

        const retentionDays = getDeletedBrokerRetentionDays();
        const now = new Date();

        // ---- Transform backend naming → frontend naming ----
        const cleaned = brokers.map((b) => {
          const restoreInfo =
            archived && b.deletedAt ? getRestoreUntil(b.deletedAt, now) : null;
          return {
            id: b.id,
            name: b.name,
            organizationName: b.name,
            email: b.email,
            phone: b.phone,
            status: b.status,
            createdAt: b.createdAt,
            updatedAt: b.updatedAt,
            isDeleted: b.isDeleted === true,
            deletedAt: b.deletedAt || null,
            restoreUntil: restoreInfo?.restoreUntil?.toISOString?.() || null,
            daysUntilRestoreEnds: restoreInfo?.daysUntilRestoreEnds ?? null,
            retentionDays: archived ? retentionDays : null,
            adminCount: b._count.users,
          };
        });

        const totalPages = Math.max(1, Math.ceil(total / limit) || 1);

        return reply.status(200).send({
          success: true,
          message: "Brokers retrieved successfully",
          data: cleaned,
          meta: {
            total,
            page,
            limit,
            totalPages,
            totals: {
              all: totalBrokers,
              active: activeBrokers,
            },
            archived,
            retentionDays: archived ? retentionDays : undefined,
          },
        });
      } catch (error) {
        adminLogs.error("Failed to list brokers", { error });
        return reply.status(500).send({
          success: false,
          message: "Server error while fetching brokers",
          details:
            process.env.NODE_ENV === "development" ? error.message : undefined,
        });
      }
    }
  );

  // ----------------------------- //
  // GET /:id → Single broker with admins
  // ----------------------------- //
  fastify.get(
    "/:id",
    {
      schema: {
        tags: ["Admin -> Brokers"],
        summary: "Get broker by id",
        description:
          "Return broker details including admins, white-label, affiliate links and lender access.",
        params: {
          type: "object",
          properties: {
            id: { type: "string" },
          },
          required: ["id"],
        },
        response: {
          200: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              message: { type: "string" },
              data: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  name: { type: "string" },
                  email: { type: ["string", "null"] },
                  phone: { type: ["string", "null"] },
                  status: { type: "string" },
                  createdAt: { type: "string" },
                  updatedAt: { type: "string" },

                  admins: {
                    type: "array",
                    items: brokerAdminSchema,
                  },

                  primaryAdmin: brokerAdminSchema,

                  affiliateLinks: { type: "array", items: { type: "object" } },

                  lenderAccess: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        id: { type: "string" },
                        lenderOrgId: { type: "string" },
                        source: { type: "string" },
                        isActive: { type: "boolean" },
                        lender: {
                          type: "object",
                          properties: {
                            id: { type: "string" },
                            name: { type: "string" },
                            email: { type: ["string", "null"] },
                            phone: { type: ["string", "null"] },
                            status: { type: "string" },
                            createdAt: { type: "string" },
                          },
                        },
                      },
                    },
                  },

                  whiteLabel: { type: ["object", "null"] },

                  counts: {
                    type: "object",
                    properties: {
                      admins: { type: "number" },
                      affiliateLinks: { type: "number" },
                      lenderAccess: { type: "number" },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const prisma = fastify.prisma;
      try {
        const { id } = request.params;

        const broker = await prisma.organization.findUnique({
          where: { id },
          include: {
            users: {
              where: { isDeleted: false },
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                phone: true,
                status: true,
                createdAt: true,
                updatedAt: true,
                roles: {
                  select: {
                    role: { select: { name: true } },
                  },
                },
                brokerProfile: {
                  select: {
                    company: true,
                    licenseNumber: true,
                    address: true,
                    city: true,
                    state: true,
                    zipCode: true,
                    website: true,
                  },
                },
              },
              orderBy: { createdAt: "desc" },
            },

            brokerWhiteLabelSettings: true,
            affiliateLinks: true,

            brokerLenderAccessAsBroker: {
              where: { isActive: true },
              include: {
                lender: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                    phone: true,
                    status: true,
                    createdAt: true,
                  },
                },
              },
            },

            _count: {
              select: {
                users: true,
                affiliateLinks: true,
                brokerLenderAccessAsBroker: true,
              },
            },
          },
        });

        if (!broker || broker.type !== "BROKER" || broker.isDeleted === true) {
          return reply.status(404).send({
            success: false,
            message: "Broker organization not found",
          });
        }

        const primaryAdminUser = pickPrimaryBrokerAdmin(broker.users);
        const admins = broker.users.map(formatBrokerAdmin);

        const cleaned = {
          id: broker.id,
          name: broker.name,
          organizationName: broker.name,
          email: broker.email,
          phone: broker.phone,
          status: broker.status,
          createdAt: broker.createdAt,
          updatedAt: broker.updatedAt,

          admins,
          primaryAdmin: primaryAdminUser ? formatBrokerAdmin(primaryAdminUser) : null,
          affiliateLinks: broker.affiliateLinks,
          lenderAccess: broker.brokerLenderAccessAsBroker,
          whiteLabel: broker.brokerWhiteLabelSettings,

          counts: {
            admins: broker._count.users,
            affiliateLinks: broker._count.affiliateLinks,
            lenderAccess: broker._count.brokerLenderAccessAsBroker,
          },
        };

        return reply.status(200).send({
          success: true,
          message: "Broker retrieved successfully",
          data: cleaned,
        });
      } catch (error) {
        adminLogs.error("Failed to fetch broker by id", {
          error,
          id: request.params?.id,
        });

        return reply.status(500).send({
          success: false,
          message: "Server error while fetching broker",
          details:
            process.env.NODE_ENV === "development" ? error.message : undefined,
        });
      }
    }
  );
}

module.exports = readBrokerRoutes;
