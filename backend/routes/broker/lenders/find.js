/**
 * @param {import("fastify").FastifyInstance} fastify
 */
const {
  requireLoMarketplaceView,
} = require("../../../services/broker/loanOfficerAccess");

/**
 * Marketplace Discover visibility:
 * - Visible profile (isVisible), OR
 * - Completed profile (profileStatus COMPLETED), OR
 * - At least one active assigned loan product (admin/lender product setup)
 *
 * This covers lenders like RED STAR that have assigned products / look
 * "complete" in admin but still have isVisible=false or incomplete profileStatus.
 */
function buildMarketplaceWhere({
  loanProduct,
  state,
  fundingMax,
  minAmount,
  maxAmount,
  industry,
  eligibleOnly,
  connectedLenderIds,
  searchFilter,
}) {
  const visibilityOr = eligibleOnly
    ? [{ lenderProfile: { is: { profileStatus: "COMPLETED" } } }]
    : [
        { lenderProfile: { is: { isVisible: true } } },
        { lenderProfile: { is: { profileStatus: "COMPLETED" } } },
        { lenderProducts: { some: { isActive: true } } },
      ];

  const criteriaAnd = [];

  if (loanProduct) {
    criteriaAnd.push({
      OR: [
        {
          lenderProfile: {
            is: { loanTypes: { has: loanProduct } },
          },
        },
        {
          lenderProducts: {
            some: {
              isActive: true,
              loanProductCode: loanProduct,
            },
          },
        },
      ],
    });
  }

  if (state) {
    criteriaAnd.push({
      OR: [
        {
          lenderProfile: {
            is: {
              statesSupported: {
                contains: state,
                mode: "insensitive",
              },
            },
          },
        },
        {
          lenderProducts: {
            some: {
              isActive: true,
              statesSupported: {
                contains: state,
                mode: "insensitive",
              },
            },
          },
        },
      ],
    });
  }

  if (Number.isFinite(fundingMax) && fundingMax > 0) {
    criteriaAnd.push({
      lenderProfile: {
        is: { fundingSpeedDays: { lte: fundingMax } },
      },
    });
  }

  if (Number.isFinite(minAmount) && minAmount > 0) {
    criteriaAnd.push({
      OR: [
        {
          lenderProfile: {
            is: { maxFunding: { gte: minAmount } },
          },
        },
        {
          lenderProducts: {
            some: {
              isActive: true,
              maxLoanAmount: { gte: minAmount },
            },
          },
        },
      ],
    });
  }

  if (Number.isFinite(maxAmount) && maxAmount > 0) {
    criteriaAnd.push({
      OR: [
        {
          lenderProfile: {
            is: { minFunding: { lte: maxAmount } },
          },
        },
        {
          lenderProducts: {
            some: {
              isActive: true,
              minLoanAmount: { lte: maxAmount },
            },
          },
        },
      ],
    });
  }

  if (industry) {
    criteriaAnd.push({
      lenderProfile: {
        is: {
          industries: {
            contains: industry,
            mode: "insensitive",
          },
        },
      },
    });
  }

  return {
    type: "LENDER",
    status: "ACTIVE",
    isDeleted: { not: true },
    ...(connectedLenderIds.length
      ? { id: { notIn: connectedLenderIds } }
      : {}),
    AND: [
      { OR: visibilityOr },
      ...criteriaAnd,
      ...(searchFilter?.OR ? [searchFilter] : []),
    ],
  };
}

function mergeLoanTypes(profileLoanTypes = [], productRows = []) {
  const codes = [
    ...(Array.isArray(profileLoanTypes) ? profileLoanTypes : []),
    ...productRows.map((row) => row.loanProductCode).filter(Boolean),
  ];
  return [...new Set(codes)];
}

function pickFundingRange(profile, productRows = []) {
  const productMins = productRows
    .map((row) =>
      row.minLoanAmount != null ? Number(row.minLoanAmount) : null,
    )
    .filter((n) => Number.isFinite(n));
  const productMaxs = productRows
    .map((row) =>
      row.maxLoanAmount != null ? Number(row.maxLoanAmount) : null,
    )
    .filter((n) => Number.isFinite(n));

  const minFromProfile =
    profile?.minFunding != null ? Number(profile.minFunding) : null;
  const maxFromProfile =
    profile?.maxFunding != null ? Number(profile.maxFunding) : null;

  const minFunding =
    minFromProfile != null && Number.isFinite(minFromProfile)
      ? minFromProfile
      : productMins.length
        ? Math.min(...productMins)
        : null;
  const maxFunding =
    maxFromProfile != null && Number.isFinite(maxFromProfile)
      ? maxFromProfile
      : productMaxs.length
        ? Math.max(...productMaxs)
        : null;

  return { minFunding, maxFunding };
}

function pickStatesSupported(profile, productRows = []) {
  if (profile?.statesSupported?.trim()) return profile.statesSupported;
  const fromProducts = productRows
    .map((row) => String(row.statesSupported || "").trim())
    .filter(Boolean);
  return fromProducts[0] || null;
}

async function findBrokerLendersRoutes(fastify) {
  fastify.get(
    "/",
    {
      preHandler: [
        fastify.authenticate,
        async (req, reply) => {
          await requireLoMarketplaceView(req, reply, fastify);
        },
      ],
      schema: {
        tags: ["Broker -> Lenders"],
        summary: "Find lenders",
        description:
          "Search lenders to invite (excludes already assigned lenders)",
      },
    },
    async (req, reply) => {
      const prisma = fastify.prisma;

      try {
        if (!req.user || !req.user.organizationId) {
          return reply.status(403).send({
            success: false,
            message: "Unauthorized",
          });
        }

        const brokerOrg = await prisma.organization.findFirst({
          where: {
            id: req.user.organizationId,
            type: "BROKER",
            isDeleted: { not: true },
          },
          select: { id: true },
        });

        if (!brokerOrg) {
          return reply.status(403).send({
            success: false,
            message: "Broker access only",
          });
        }

        const brokerOrgId = brokerOrg.id;

        const q = req.query.q || "";
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const loanProduct = (req.query.loanProduct || "").trim();
        const state = (req.query.state || "").trim().toUpperCase();
        const fundingMax = req.query.fundingMax
          ? Number(req.query.fundingMax)
          : null;
        const minAmount = req.query.minAmount
          ? Number(req.query.minAmount)
          : null;
        const maxAmount = req.query.maxAmount
          ? Number(req.query.maxAmount)
          : null;
        const industry = (req.query.industry || "").trim();
        const eligibleOnly = req.query.eligible === "true";

        const connected = await prisma.brokerLenderAccess.findMany({
          where: {
            brokerOrgId,
            isActive: true,
          },
          select: {
            lenderOrgId: true,
          },
        });

        const connectedLenderIds = connected.map((c) => c.lenderOrgId);

        // Heal legacy COMPLETED profiles that never got isVisible flipped.
        await prisma.lenderProfile.updateMany({
          where: {
            profileStatus: "COMPLETED",
            isVisible: false,
          },
          data: { isVisible: true },
        });

        const searchFilter = q.trim()
          ? {
              OR: [
                {
                  name: {
                    contains: q.trim(),
                    mode: "insensitive",
                  },
                },
                {
                  lenderProfile: {
                    is: {
                      summary: {
                        contains: q.trim(),
                        mode: "insensitive",
                      },
                    },
                  },
                },
                {
                  lenderProfile: {
                    is: {
                      statesSupported: {
                        contains: q.trim(),
                        mode: "insensitive",
                      },
                    },
                  },
                },
                {
                  lenderProfile: {
                    is: {
                      industries: {
                        contains: q.trim(),
                        mode: "insensitive",
                      },
                    },
                  },
                },
              ],
            }
          : {};

        const where = buildMarketplaceWhere({
          loanProduct,
          state,
          fundingMax,
          minAmount,
          maxAmount,
          industry,
          eligibleOnly,
          connectedLenderIds,
          searchFilter,
        });

        const [lenders, total] = await Promise.all([
          prisma.organization.findMany({
            where,
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              createdAt: true,
              lenderProfile: {
                select: {
                  summary: true,
                  loanTypes: true,
                  minFunding: true,
                  maxFunding: true,
                  statesSupported: true,
                  industries: true,
                  fundingSpeedDays: true,
                  profileStatus: true,
                  isVisible: true,
                },
              },
              lenderProducts: {
                where: { isActive: true },
                select: {
                  loanProductCode: true,
                  minLoanAmount: true,
                  maxLoanAmount: true,
                  statesSupported: true,
                },
              },
              lenderBrandingSettings: {
                select: {
                  logoUrl: true,
                  brandName: true,
                },
              },
              users: {
                select: {
                  profileImage: true,
                },
                take: 1,
              },
            },
            orderBy: { createdAt: "desc" },
            skip,
            take: limit,
          }),
          prisma.organization.count({ where }),
        ]);

        return reply.send({
          success: true,
          meta: { page, limit, total },
          data: lenders.map((l) => {
            const products = l.lenderProducts || [];
            const loanTypes = mergeLoanTypes(
              l.lenderProfile?.loanTypes,
              products,
            );
            const funding = pickFundingRange(l.lenderProfile, products);
            const statesSupported = pickStatesSupported(
              l.lenderProfile,
              products,
            );
            const profileStatus = l.lenderProfile?.profileStatus || null;
            const isEligible =
              profileStatus === "COMPLETED" ||
              Boolean(l.lenderProfile?.isVisible) ||
              products.length > 0;

            return {
              id: l.id,
              name: l.name,
              email: l.email
                ? l.email.replace(/(.{2}).+(@.+)/, "$1***$2")
                : null,
              phone: l.phone,
              brandLogoUrl: l.lenderBrandingSettings?.logoUrl || null,
              brandName: l.lenderBrandingSettings?.brandName || null,
              profileImage: l.users[0]?.profileImage || null,
              lenderProfile: {
                summary: l.lenderProfile?.summary || null,
                loanTypes,
                minFunding: funding.minFunding,
                maxFunding: funding.maxFunding,
                statesSupported,
                industries: l.lenderProfile?.industries || null,
                fundingSpeedDays: l.lenderProfile?.fundingSpeedDays ?? null,
                // Keep COMPLETED for fully complete profiles; otherwise expose
                // a marketplace-ready status when products are configured.
                profileStatus:
                  profileStatus === "COMPLETED"
                    ? "COMPLETED"
                    : isEligible
                      ? "COMPLETED"
                      : profileStatus,
              },
              status: "NOT_CONNECTED",
            };
          }),
        });
      } catch (error) {
        req.log.error(error);
        return reply.status(500).send({
          success: false,
          message: "Server error while searching lenders",
        });
      }
    },
  );
}

module.exports = findBrokerLendersRoutes;
