const prisma = require("../client");
const {
  COUNTRIES,
  CANADIAN_PROVINCES_TERRITORIES,
  US_STATES,
  CANADIAN_LOAN_CATEGORIES,
  CANADIAN_LOAN_PRODUCTS,
} = require("../canadianLoanCatalog");

async function seedCanadianCatalog() {
  console.log("🇨🇦 Seeding countries, provinces/states, and Canadian lending catalog...");

  // 1. Seed Countries (US + CA)
  const countryMap = new Map();
  for (const country of COUNTRIES) {
    const saved = await prisma.country.upsert({
      where: { code: country.code },
      update: {
        name: country.name,
        currencyCode: country.currencyCode,
        currencySymbol: country.currencySymbol,
        isActive: true,
      },
      create: {
        code: country.code,
        name: country.name,
        currencyCode: country.currencyCode,
        currencySymbol: country.currencySymbol,
        isActive: true,
      },
    });
    countryMap.set(country.code, saved);
  }

  // 2. Seed US States & Canadian Provinces/Territories
  const caCountry = countryMap.get("CA");
  const usCountry = countryMap.get("US");

  for (const prov of CANADIAN_PROVINCES_TERRITORIES) {
    await prisma.provinceState.upsert({
      where: {
        countryId_code: {
          countryId: caCountry.id,
          code: prov.code,
        },
      },
      update: {
        name: prov.name,
        type: prov.type,
        isActive: true,
      },
      create: {
        countryId: caCountry.id,
        code: prov.code,
        name: prov.name,
        type: prov.type,
        isActive: true,
      },
    });
  }

  for (const state of US_STATES) {
    await prisma.provinceState.upsert({
      where: {
        countryId_code: {
          countryId: usCountry.id,
          code: state.code,
        },
      },
      update: {
        name: state.name,
        type: state.type,
        isActive: true,
      },
      create: {
        countryId: usCountry.id,
        code: state.code,
        name: state.name,
        type: state.type,
        isActive: true,
      },
    });
  }

  // 3. Seed Canadian Loan Categories (7 categories)
  for (const category of CANADIAN_LOAN_CATEGORIES) {
    await prisma.loanCategoryMaster.upsert({
      where: { code: category.code },
      update: {
        countryId: caCountry.id,
        name: category.name,
        description: category.description,
        sortOrder: category.sortOrder,
        isActive: true,
      },
      create: {
        countryId: caCountry.id,
        code: category.code,
        name: category.name,
        description: category.description,
        sortOrder: category.sortOrder,
        isActive: true,
      },
    });
  }

  // 4. Seed Canadian Loan Products (non-destructive; never touches US rows)
  let createdCount = 0;
  let updatedCount = 0;
  for (const product of CANADIAN_LOAN_PRODUCTS) {
    const existing = await prisma.loanProduct.findFirst({
      where: { code: product.code },
    });

    if (!existing) {
      await prisma.loanProduct.create({
        data: {
          code: product.code,
          name: product.name,
          description: product.description || "",
          market: "CA",
          currency: "CAD",
          categoryCode: product.categoryCode,
          isActive: true,
        },
      });
      createdCount += 1;
    } else {
      await prisma.loanProduct.update({
        where: { id: existing.id },
        data: {
          name: product.name,
          description: product.description || "",
          market: "CA",
          currency: "CAD",
          categoryCode: product.categoryCode,
          isActive: true,
        },
      });
      updatedCount += 1;
    }
  }

  console.log(
    `✅ Canadian catalog seeded (${CANADIAN_LOAN_CATEGORIES.length} categories, ${createdCount} products created, ${updatedCount} updated, ${CANADIAN_PROVINCES_TERRITORIES.length} provinces/territories, ${US_STATES.length} US states/DC)`,
  );
}

module.exports = {
  seedCanadianCatalog,
};

if (require.main === module) {
  seedCanadianCatalog()
    .catch((err) => {
      console.error("❌ Canadian catalog seed failed:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
