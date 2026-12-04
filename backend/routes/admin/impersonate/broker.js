// routes/admin/impersonate/broker.js

const { adminLogs } = require("../../../services/logger/contextLogger");

/**
 * @param {import("fastify").FastifyInstance} fastify
 */
async function listBrokersRoute(fastify) {
  fastify.get(
    "/brokers",
    {
      schema: {
        tags: ["Admin -> Organizations"],
        summary: "List brokers for impersonation view",
        querystring: {
          type: "object",
          properties: {
            page: { type: "string" },
            limit: { type: "string" },
            search: { type: "string" },
          },
        },
      },
      preHandler: [fastify.authenticate],
    },
    async (request, reply) => {
      const prisma = fastify.prisma;

      try {
        const platformAdmin = await prisma.userRole.findFirst({
          where: {
            userId: request.user.userId,
            role: {
              name: "PLATFORM_ADMIN",
            },
          },
        });

        if (!platformAdmin) {
          return reply.status(403).send({
            success: false,
            message: "Access denied",
          });
        }

        const q = request.query || {};
        const page = Math.max(parseInt(q.page || "1", 10) || 1, 1);
        const limit = Math.min(
          Math.max(parseInt(q.limit || "10", 10) || 10, 1),
          100,
        );
        const skip = (page - 1) * limit;
        const search = String(q.search || "").trim();

        const brokerAdminUserFilter = {
          status: "ACTIVE",
          email: { not: "" },
          roles: {
            some: {
              role: {
                name: "BROKER_ADMIN",
              },
            },
          },
        };

        const where = {
          type: "BROKER",
          isDeleted: false,
          // Only brokers that can be impersonated (have an admin with email)
          users: {
            some: brokerAdminUserFilter,
          },
          ...(search
            ? {
                AND: [
                  {
                    OR: [
                      { name: { contains: search, mode: "insensitive" } },
                      {
                        users: {
                          some: {
                            ...brokerAdminUserFilter,
                            email: {
                              contains: search,
                              mode: "insensitive",
                            },
                          },
                        },
                      },
                    ],
                  },
                ],
              }
            : {}),
        };

        const [brokers, total] = await prisma.$transaction([
          prisma.organization.findMany({
            where,
            skip,
            take: limit,
            select: {
              id: true,
              name: true,
              status: true,
              phone: true,
              createdAt: true,
              users: {
                where: brokerAdminUserFilter,
                select: {
                  email: true,
                  firstName: true,
                  lastName: true,
                  phone: true,
                  lastLoginAt: true,
                },
                orderBy: { createdAt: "asc" },
                take: 1,
              },
              organizationSubscriptions: {
                orderBy: { createdAt: "desc" },
                take: 1,
                select: {
                  status: true,
                  billingCycle: true,
                  package: { select: { name: true } },
                },
              },
            },
            orderBy: {
              createdAt: "desc",
            },
          }),
          prisma.organization.count({ where }),
        ]);

        const formatted = brokers.map((org) => {
          const admin = org.users?.[0] || null;
          const sub = org.organizationSubscriptions?.[0] || null;
          const adminName = [admin?.firstName, admin?.lastName]
            .filter(Boolean)
            .join(" ")
            .trim();
          return {
            organizationId: org.id,
            name: org.name,
            profileImage: null,
            status: org.status || null,
            createdAt: org.createdAt || null,
            adminEmail: admin?.email || null,
            adminName: adminName || null,
            phone: admin?.phone || org.phone || null,
            lastLoginAt: admin?.lastLoginAt || null,
            planName: sub?.package?.name || null,
            subscriptionStatus: sub?.status || null,
            billingCycle: sub?.billingCycle || null,
          };
        });

        const totalPages = Math.max(1, Math.ceil(total / limit) || 1);

        return reply.send({
          success: true,
          data: formatted,
          meta: {
            page,
            limit,
            total,
            totalPages,
          },
        });
      } catch (error) {
        adminLogs.error("Failed to fetch brokers", error);

        return reply.status(500).send({
          success: false,
          message: error.message,
        });
      }
    },
  );
}

module.exports = listBrokersRoute;
