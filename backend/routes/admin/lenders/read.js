// routes/admin/lenders/list.js

const { adminLogs } = require("../../../services/logger/contextLogger.js");
const { findLenderAdminUser } = require("../../../utils/lender/findLenderAdminUser.js");
const {
  getPurgeAt,
  getDeletedLenderRetentionDays,
} = require("../../../services/lenders/purgeExpiredDeletedLenders");
const {
  syncLenderProfileFromProducts,
  syncLenderProfilesFromProducts,
} = require("../../../utils/lender/syncLenderProfileFromProducts");

const PROFILE_STATUS_FILTERS = new Set(["DRAFT", "INCOMPLETE", "COMPLETED"]);

const LENDER_LIST_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  status: true,
  createdAt: true,
  deletedAt: true,
  isDeleted: true,
  brokerLenderAccessAsLender: {
    where: { isActive: true },
    select: {
      brokerOrgId: true,
      broker: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    take: 1,
  },
  lenderProfile: {
    select: {
      profileStatus: true,
    },
  },
};

/**
 * @param {import("fastify").FastifyInstance} fastify
 */

async function listLendersRoutes(fastify) {
  fastify.get(
    "/",
    {
      schema: {
        tags: ["Admin -> Lenders"],
        summary: "List lenders",
        description:
          "Returns paginated list of lender organizations with admin and broker details.",
        querystring: {
          type: "object",
          properties: {
            page: { type: "integer", minimum: 1, default: 1 },
            limit: { type: "integer", minimum: 1, maximum: 100, default: 20 },
            search: { type: "string" },
            archived: {
              type: "boolean",
              default: false,
              description:
                "If true, list soft-deleted (archived) lenders only.",
            },
            profileStatus: {
              type: "string",
              enum: ["DRAFT", "INCOMPLETE", "COMPLETED"],
              description:
                "Filter lenders by profile status after product sync.",
            },
          },
        },
      },
    },

    async (request, reply) => {
      const prisma = fastify.prisma;

      try {
        const page = Math.max(1, Number(request.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(request.query.limit) || 20));
        const skip = (page - 1) * limit;

        const search = (request.query.search || "").trim();
        const archived =
          request.query.archived === true ||
          request.query.archived === "true" ||
          request.query.archived === "1";
        const profileStatus = String(request.query.profileStatus || "")
          .trim()
          .toUpperCase();
        const profileStatusFilter = PROFILE_STATUS_FILTERS.has(profileStatus)
          ? profileStatus
          : null;

        if (profileStatus && !profileStatusFilter) {
          return reply.status(400).send({
            success: false,
            message: "profileStatus must be DRAFT, INCOMPLETE, or COMPLETED.",
          });
        }

        // -----------------------------
        // UUID DETECTION
        // -----------------------------

        const isUUID =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            search
          );

        // -----------------------------
        // WHERE FILTER
        // -----------------------------

        const where = {
          type: "LENDER",
          ...(archived
            ? { isDeleted: true }
            : { isDeleted: { not: true } }),

          ...(search && {
            OR: [
              ...(isUUID ? [{ id: search }] : []),

              { name: { contains: search, mode: "insensitive" } },

              { email: { contains: search, mode: "insensitive" } },

              { phone: { contains: search, mode: "insensitive" } },
            ],
          }),
        };

        // -----------------------------
        // FETCH DATA
        // -----------------------------

        const orderBy = archived
          ? { deletedAt: "desc" }
          : { createdAt: "desc" };

        let total = 0;
        let lenders = [];
        let syncedProfiles = new Map();

        if (profileStatusFilter) {
          const candidates = await prisma.organization.findMany({
            where,
            orderBy,
            select: { id: true },
          });

          syncedProfiles = await syncLenderProfilesFromProducts(
            prisma,
            candidates.map((org) => org.id),
          );

          const filteredIds = candidates
            .filter((org) => {
              const status =
                syncedProfiles.get(org.id)?.profileStatus || "DRAFT";
              return status === profileStatusFilter;
            })
            .map((org) => org.id);

          total = filteredIds.length;
          const pageIds = filteredIds.slice(skip, skip + limit);
          const pageRows = pageIds.length
            ? await prisma.organization.findMany({
                where: { id: { in: pageIds } },
                select: LENDER_LIST_SELECT,
              })
            : [];
          const pageMap = new Map(pageRows.map((org) => [org.id, org]));
          lenders = pageIds.map((id) => pageMap.get(id)).filter(Boolean);
        } else {
          [total, lenders] = await Promise.all([
            prisma.organization.count({ where }),
            prisma.organization.findMany({
              where,
              orderBy,
              skip,
              take: limit,
              select: LENDER_LIST_SELECT,
            }),
          ]);
        }

        // Bulk fetch admin users to avoid N+1 query
        const lenderOrgIds = lenders.map((org) => org.id);
        const adminRoles = await prisma.userRole.findMany({
          where: {
            role: { name: "LENDER_ADMIN" },
            user: {
              organizationId: { in: lenderOrgIds },
              isDeleted: { not: true },
              ...(archived
                ? { status: { in: ["ACTIVE", "INVITED", "DISABLED"] } }
                : { status: { in: ["ACTIVE", "INVITED"] } }),
            },
          },
          include: { user: true },
          orderBy: { user: { createdAt: "asc" } },
        });

        const adminMap = {};
        adminRoles.forEach((role) => {
          const orgId = role.user.organizationId;
          if (!adminMap[orgId]) {
            adminMap[orgId] = role.user;
          }
        });

        // -----------------------------
        // FORMAT RESPONSE
        // -----------------------------

        const retentionDays = getDeletedLenderRetentionDays();
        const now = new Date();

        if (!profileStatusFilter) {
          syncedProfiles = await syncLenderProfilesFromProducts(
            prisma,
            lenders.map((org) => org.id),
          );
        }

        const results = lenders.map((org) => {
            const adminUser = adminMap[org.id] || null;
            const brokerAccess = org.brokerLenderAccessAsLender?.[0];
            const purgeInfo =
              archived && org.deletedAt
                ? getPurgeAt(org.deletedAt, now)
                : null;
            const syncedProfile = syncedProfiles.get(org.id);

            return {
              id: org.id,

              organizationName: org.name,
              organizationEmail: org.email,
              organizationPhone: org.phone,
              organizationStatus: org.status,
              isDeleted: org.isDeleted === true,
              deletedAt: org.deletedAt || null,
              purgeAt: purgeInfo?.purgeAt?.toISOString?.() || null,
              daysUntilPurge: purgeInfo?.daysUntilPurge ?? null,
              retentionDays: archived ? retentionDays : null,

              adminFirstName: adminUser?.firstName || null,
              adminLastName: adminUser?.lastName || null,
              adminEmail: adminUser?.email || null,
              adminPhone: adminUser?.phone || null,
              adminStatus: adminUser?.status || null,

              brokerOrgId: brokerAccess?.brokerOrgId || null,
              brokerName: brokerAccess?.broker?.name || null,
              profileStatus:
                syncedProfile?.profileStatus ||
                org.lenderProfile?.profileStatus ||
                "DRAFT",

              createdAt: org.createdAt,
            };
        });

        return reply.send({
          success: true,
          data: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            archived,
            retentionDays: archived ? retentionDays : undefined,
            results,
          },
        });
      } catch (error) {
        adminLogs.error("Failed to fetch lenders list", error);

        return reply.status(500).send({
          success: false,
          message: "Server error occurred while fetching lenders.",
          details:
            process.env.NODE_ENV === "development"
              ? error.message
              : undefined,
        });
      }
    }
  );

  // ---------------------------------------------------------------------------
  // GET /admin/lenders/read/:id — complete lender profile for admin detail page
  // ---------------------------------------------------------------------------
  fastify.get(
    "/:id",
    {
      schema: {
        tags: ["Admin -> Lenders"],
        summary: "Get complete lender details",
        params: {
          type: "object",
          properties: { id: { type: "string", format: "uuid" } },
          required: ["id"],
        },
      },
    },
    async (request, reply) => {
      const prisma = fastify.prisma;
      const { id } = request.params;

      try {
        const org = await prisma.organization.findFirst({
          where: { id, type: "LENDER" },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            isDeleted: true,
            deletedAt: true,
            lenderProfile: true,
            lenderBrandingSettings: {
              select: { brandName: true, logoUrl: true },
            },
            brokerLenderAccessAsLender: {
              orderBy: { createdAt: "desc" },
              select: {
                brokerOrgId: true,
                source: true,
                isActive: true,
                createdAt: true,
                broker: { select: { id: true, name: true, email: true } },
              },
            },
          },
        });

        if (!org) {
          return reply
            .status(404)
            .send({ success: false, message: "Lender not found" });
        }

        const syncedProfile = await syncLenderProfileFromProducts(prisma, id);
        if (syncedProfile) {
          org.lenderProfile = syncedProfile;
        }

        const [users, totalProducts, activeProducts, statusGroups, recent] =
          await Promise.all([
            prisma.userAccount.findMany({
              where: { organizationId: id, isDeleted: { not: true } },
              orderBy: { createdAt: "asc" },
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
                status: true,
                lastLoginAt: true,
                createdAt: true,
                roles: { select: { role: { select: { name: true } } } },
              },
            }),
            prisma.lenderProduct.count({ where: { lenderOrgId: id } }),
            prisma.lenderProduct.count({
              where: { lenderOrgId: id, isActive: true },
            }),
            prisma.applicationLender.groupBy({
              by: ["status"],
              where: { lenderOrgId: id },
              _count: { _all: true },
            }),
            prisma.applicationLender.findMany({
              where: { lenderOrgId: id },
              orderBy: { sentAt: "desc" },
              take: 8,
              select: {
                id: true,
                status: true,
                sentAt: true,
                loanApplication: {
                  select: {
                    id: true,
                    applicationNumber: true,
                    loanProductCode: true,
                    amountRequested: true,
                    status: true,
                  },
                },
              },
            }),
          ]);

        const mappedUsers = users.map((u) => ({
          id: u.id,
          firstName: u.firstName,
          lastName: u.lastName,
          email: u.email,
          phone: u.phone,
          status: u.status,
          lastLoginAt: u.lastLoginAt,
          createdAt: u.createdAt,
          roles: (u.roles || []).map((r) => r.role?.name).filter(Boolean),
        }));

        const adminUser =
          mappedUsers.find((u) => u.roles.includes("LENDER_ADMIN")) ||
          mappedUsers[0] ||
          null;

        const byStatus = {};
        let applicationsReceived = 0;
        statusGroups.forEach((g) => {
          byStatus[g.status] = g._count._all;
          applicationsReceived += g._count._all;
        });

        const {
          lenderProfile,
          lenderBrandingSettings,
          brokerLenderAccessAsLender,
          ...organization
        } = org;

        return reply.send({
          success: true,
          data: {
            organization: { ...organization, users: mappedUsers },
            adminUser,
            users: mappedUsers,
            profile: lenderProfile
              ? {
                  ...lenderProfile,
                  minFunding:
                    lenderProfile.minFunding != null
                      ? Number(lenderProfile.minFunding)
                      : null,
                  maxFunding:
                    lenderProfile.maxFunding != null
                      ? Number(lenderProfile.maxFunding)
                      : null,
                }
              : null,
            branding: lenderBrandingSettings || null,
            brokerAccess: brokerLenderAccessAsLender.map((a) => ({
              brokerOrgId: a.brokerOrgId,
              brokerName: a.broker?.name || null,
              brokerEmail: a.broker?.email || null,
              source: a.source,
              isActive: a.isActive,
              createdAt: a.createdAt,
            })),
            stats: {
              totalProducts,
              activeProducts,
              applicationsReceived,
              applicationsByStatus: byStatus,
            },
            recentApplications: recent.map((r) => ({
              id: r.id,
              lenderStatus: r.status,
              sentAt: r.sentAt,
              applicationId: r.loanApplication?.id || null,
              applicationNumber: r.loanApplication?.applicationNumber || null,
              loanProductCode: r.loanApplication?.loanProductCode || null,
              amountRequested:
                r.loanApplication?.amountRequested != null
                  ? Number(r.loanApplication.amountRequested)
                  : null,
              loanStatus: r.loanApplication?.status || null,
            })),
          },
        });
      } catch (error) {
        adminLogs.error("Failed to fetch lender detail", error);
        return reply.status(500).send({
          success: false,
          message: "Server error occurred while fetching lender details.",
          details:
            process.env.NODE_ENV === "development" ? error.message : undefined,
        });
      }
    }
  );
}

module.exports = listLendersRoutes;