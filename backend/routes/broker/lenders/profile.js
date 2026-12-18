/**
 * @param {import("fastify").FastifyInstance} fastify
 */
const {
  mapLenderDocumentRequirements,
} = require("../../../utils/lender/syncLenderProductDocuments");
const {
  normalizeEquipmentTypes,
  normalizeGroupedTypes,
} = require("../../../utils/lender/normalizeLenderProductResponse");

function formatTermRange(minTermMonths, maxTermMonths) {
  if (minTermMonths && maxTermMonths) {
    return minTermMonths === maxTermMonths
      ? `${minTermMonths} months`
      : `${minTermMonths}–${maxTermMonths} months`;
  }
  if (minTermMonths) return `${minTermMonths}+ months`;
  if (maxTermMonths) return `Up to ${maxTermMonths} months`;
  return null;
}

function groupedTypeLabels(value, keyField) {
  return normalizeGroupedTypes(value, keyField)
    .map((item) => item[keyField])
    .filter(Boolean);
}

async function lenderProfileRoutes(fastify) {
  fastify.get(
    "/:lenderOrgId/profile",
    {
      preHandler: fastify.authenticate,
      schema: {
        tags: ["Broker -> Lenders"],
        summary: "Get lender marketplace profile",
        params: {
          type: "object",
          required: ["lenderOrgId"],
          properties: {
            lenderOrgId: { type: "string", format: "uuid" },
          },
        },
      },
    },
    async (req, reply) => {
      const prisma = fastify.prisma;
      const { lenderOrgId } = req.params;

      if (!req.user?.organizationId) {
        return reply.code(403).send({
          success: false,
          message: "Unauthorized",
        });
      }

      const lender = await prisma.organization.findFirst({
        where: {
          id: lenderOrgId,
          type: "LENDER",
          status: "ACTIVE",
          isDeleted: { not: true },
          // Match Discover list visibility (profile visible/completed OR
          // at least one active assigned loan product).
          OR: [
            {
              lenderProfile: {
                is: {
                  OR: [{ isVisible: true }, { profileStatus: "COMPLETED" }],
                },
              },
            },
            { lenderProducts: { some: { isActive: true } } },
          ],
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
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
              lendingCriteria: true,
              lendingGuidelines: true,
              creditRequirements: true,
              propertyRequirements: true,
              website: true,
              nmls: true,
              address: true,
              city: true,
              state: true,
              zip: true,
              lenderType: true,
            },
          },
          lenderBrandingSettings: {
            select: {
              logoUrl: true,
              brandName: true,
            },
          },
          users: {
            select: { profileImage: true },
            take: 1,
          },
          lenderProducts: {
            where: { isActive: true },
            include: {
              loanProduct: {
                select: { name: true, description: true },
              },
              lenderDocumentRequirements: {
                include: {
                  documentType: {
                    select: {
                      id: true,
                      name: true,
                      code: true,
                      isCustom: true,
                    },
                  },
                },
                orderBy: { sortOrder: "asc" },
              },
            },
            orderBy: { createdAt: "desc" },
          },
        },
      });

      if (!lender) {
        return reply.code(404).send({
          success: false,
          message: "Lender profile not found",
        });
      }

      const p = lender.lenderProfile;
      const activeProducts = (lender.lenderProducts || []).map((product) => {
        const documents = mapLenderDocumentRequirements(
          product.lenderDocumentRequirements,
        );

        return {
          id: product.id,
          loanProductCode: product.loanProductCode,
          loanProductName: product.loanProduct?.name || product.loanProductCode,
          description: product.loanProduct?.description || null,
          minLoanAmount:
            product.minLoanAmount?.toString?.() ?? product.minLoanAmount,
          maxLoanAmount:
            product.maxLoanAmount?.toString?.() ?? product.maxLoanAmount,
          minCreditScore: product.minCreditScore ?? null,
          minDscr: product.minDscr?.toString?.() ?? product.minDscr ?? null,
          interestRateRange: product.interestRateRange ?? null,
          statesSupported: product.statesSupported ?? null,
          termRange: formatTermRange(
            product.minTermMonths,
            product.maxTermMonths,
          ),
          maxLtvPercent:
            product.maxLtvPercent?.toString?.() ?? product.maxLtvPercent,
          maxLtcPercent:
            product.maxLtcPercent?.toString?.() ?? product.maxLtcPercent,
          maxArvPercent:
            product.maxArvPercent?.toString?.() ?? product.maxArvPercent,
          originationPointsPercent:
            product.originationPointsPercent?.toString?.() ??
            product.originationPointsPercent,
          minExperience: product.minExperience ?? null,
          avgTurnaroundDays: product.avgTurnaroundDays ?? null,
          personalGuaranteeRequired: product.personalGuaranteeRequired ?? null,
          firstTimeBorrowersAllowed: product.firstTimeBorrowersAllowed ?? null,
          interestOnlyAvailable: product.interestOnlyAvailable ?? null,
          criteriaNotes: product.criteriaNotes ?? null,
          propertyTypes: groupedTypeLabels(product.propertyTypes, "type"),
          businessTypes: groupedTypeLabels(product.businessTypes, "name"),
          equipmentTypes: normalizeEquipmentTypes(product.equipmentTypes),
          documents: documents.map((doc) => ({
            id: doc.documentTypeId || doc.id,
            name: doc.documentName || doc.name,
            code: doc.documentCode,
            isRequired: doc.isRequired ?? true,
          })),
        };
      });

      return reply.send({
        success: true,
        data: {
          id: lender.id,
          name: lender.name,
          email: lender.email
            ? lender.email.replace(/(.{2}).+(@.+)/, "$1***$2")
            : null,
          phone: lender.phone,
          brandLogoUrl: lender.lenderBrandingSettings?.logoUrl || null,
          brandName: lender.lenderBrandingSettings?.brandName || null,
          profileImage: lender.users[0]?.profileImage || null,
          products: activeProducts,
          profile: {
            summary: p?.summary || null,
            loanTypes: [
              ...new Set([
                ...(Array.isArray(p?.loanTypes) ? p.loanTypes : []),
                ...activeProducts.map((row) => row.loanProductCode).filter(Boolean),
              ]),
            ],
            minFunding: p?.minFunding ?? null,
            maxFunding: p?.maxFunding ?? null,
            statesSupported: p?.statesSupported || null,
            industries: p?.industries || null,
            fundingSpeedDays: p?.fundingSpeedDays ?? null,
            profileStatus:
              p?.profileStatus === "COMPLETED"
                ? "COMPLETED"
                : activeProducts.length > 0
                  ? "COMPLETED"
                  : p?.profileStatus || null,
            lendingCriteria: p?.lendingCriteria || null,
            lendingGuidelines: p?.lendingGuidelines || null,
            creditRequirements: p?.creditRequirements || null,
            propertyRequirements: p?.propertyRequirements || null,
            website: p?.website || null,
            nmls: p?.nmls || null,
            address: p?.address || null,
            city: p?.city || null,
            state: p?.state || null,
            zip: p?.zip || null,
            lenderType: p?.lenderType || null,
          },
        },
      });
    }
  );
}

module.exports = lenderProfileRoutes;
