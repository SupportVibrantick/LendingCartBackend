/**
 * Public API: List loan products & Canadian catalog
 * Sort order: Bridge → Fix & Flip → DSCR → Construction → CRE → SBA → ABL (see sortLoanProductsByPriority).
 */
const {
  sortLoanProductsByPriority,
} = require("../../../utils/loanProducts/sortLoanProductsByPriority");

async function listLoanProducts(fastify) {
  fastify.get(
    "/loan-product-code",
    {
      schema: {
        tags: ["Common → Loan Products"],
        summary: "Public list of loan products (optional ?market=US|CA)",
      },
    },
    async (req, reply) => {
      const prisma = fastify.prisma;
      const marketParam =
        typeof req.query?.market === "string"
          ? req.query.market.trim().toUpperCase()
          : "";

      const where = {
        isActive: true,
        ...(marketParam === "US" || marketParam === "CA"
          ? { market: marketParam }
          : {}),
      };

      const products = await prisma.loanProduct.findMany({
        where,
        select: {
          id: true,
          code: true,
          name: true,
          description: true,
          market: true,
          currency: true,
          categoryCode: true,
        },
      });

      reply.send({
        success: true,
        data:
          marketParam === "CA"
            ? products
            : sortLoanProductsByPriority(products),
      });
    },
  );

  fastify.get(
    "/canadian-catalog",
    {
      schema: {
        tags: ["Common → Loan Products"],
        summary:
          "Public Canadian lending catalog (country, provinces/territories, categories, products)",
      },
    },
    async (_, reply) => {
      const prisma = fastify.prisma;

      const country = await prisma.country.findUnique({
        where: { code: "CA" },
        select: {
          id: true,
          code: true,
          name: true,
          currencyCode: true,
          currencySymbol: true,
        },
      });

      const [provinces, categories, products] = await Promise.all([
        country
          ? prisma.provinceState.findMany({
              where: { countryId: country.id, isActive: true },
              orderBy: { name: "asc" },
              select: {
                id: true,
                code: true,
                name: true,
                type: true,
              },
            })
          : [],
        country
          ? prisma.loanCategoryMaster.findMany({
              where: { countryId: country.id, isActive: true },
              orderBy: { sortOrder: "asc" },
              select: {
                id: true,
                code: true,
                name: true,
                description: true,
                sortOrder: true,
              },
            })
          : [],
        prisma.loanProduct.findMany({
          where: { market: "CA", isActive: true },
          orderBy: { name: "asc" },
          select: {
            id: true,
            code: true,
            name: true,
            description: true,
            market: true,
            currency: true,
            categoryCode: true,
          },
        }),
      ]);

      reply.send({
        success: true,
        data: {
          country,
          provinces,
          categories,
          products,
        },
      });
    },
  );
}

module.exports = listLoanProducts;
