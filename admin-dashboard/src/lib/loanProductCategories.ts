export type LoanMarket = "US" | "CA";

export type LoanProductCategoryKey =
  | "RESIDENTIAL_1_4"
  | "CRE_MULTIFAMILY"
  | "SBA_USDA"
  | "ABL"
  | "CA_CRE"
  | "CA_BUSINESS"
  | "CA_CONSTRUCTION"
  | "CA_MULTIFAMILY_CMHC"
  | "CA_ABL"
  | "CA_EQUIPMENT"
  | "CA_ALTERNATIVE_PRIVATE"
  | "CA_ADDITIONAL_PROGRAMS"
  | "OTHER";

export type KnownLoanProductCategoryKey = Exclude<
  LoanProductCategoryKey,
  "OTHER"
>;

export type LoanProductCategory = {
  key: KnownLoanProductCategoryKey;
  label: string;
  market: LoanMarket;
};

/** Display order for loan-program pickers (US first, then Canada). */
export const LOAN_PRODUCT_CATEGORIES: LoanProductCategory[] = [
  // United States
  { key: "RESIDENTIAL_1_4", label: "1-4 Units Residential", market: "US" },
  { key: "CRE_MULTIFAMILY", label: "CRE & Multifamily", market: "US" },
  { key: "SBA_USDA", label: "SBA & USDA", market: "US" },
  { key: "ABL", label: "Asset Based Lending", market: "US" },

  // Canada (8 categories)
  { key: "CA_CRE", label: "Commercial Real Estate", market: "CA" },
  { key: "CA_BUSINESS", label: "Business Financing", market: "CA" },
  { key: "CA_CONSTRUCTION", label: "Construction & Development", market: "CA" },
  { key: "CA_MULTIFAMILY_CMHC", label: "Multifamily & CMHC", market: "CA" },
  { key: "CA_ABL", label: "Asset-Based Lending", market: "CA" },
  { key: "CA_EQUIPMENT", label: "Equipment Financing", market: "CA" },
  {
    key: "CA_ALTERNATIVE_PRIVATE",
    label: "Alternative & Private Lending",
    market: "CA",
  },
  {
    key: "CA_ADDITIONAL_PROGRAMS",
    label: "Additional & Government Programs",
    market: "CA",
  },
];

const CATEGORY_PRODUCT_CODES: Record<KnownLoanProductCategoryKey, string[]> = {
  // United States
  RESIDENTIAL_1_4: [
    "BRIDGE_LOAN_1_TO_4_UNITS",
    "FIX_AND_FLIP_LOAN_1_TO_4_UNITS",
    "DSCR_LOAN_1_TO_4_UNITS",
    "CONSTRUCTION_LOAN_1_TO_4_UNITS",
    "RENTAL_PORTFOLIO",
  ],
  CRE_MULTIFAMILY: [
    "BRIDGE_LOAN",
    "CONSTRUCTION_LOAN",
    "RENTAL_PORTFOLIO_CRE",
    "CRE_PERMANENT_LOAN",
    "AGENCY_LOAN_MULTIFAMILY",
    "CMBS",
    "MEZZANINE_FINANCE",
    "PREFERRED_EQUITY",
    "VALUE_ADDED_PROPERTY",
    "C_PACE",
  ],
  SBA_USDA: [
    "SBA_7A_BUSINESS_ACQUISITION",
    "SBA_7A_WORKING_CAPITAL",
    "SBA_7A_EQUIPMENT_PURCHASE",
    "SBA_7A_REAL_ESTATE",
    "SBA_504_REAL_ESTATE_AND_EQUIPMENT",
    "SBA_EXPRESS",
    "USDA_BI",
  ],
  ABL: [
    "EQUIPMENT_FINANCE",
    "PURCHASE_ORDER_FINANCE",
    "ACCOUNTS_RECEIVABLE",
    "ACCOUNTS_RECEIVABLE_FINANCE",
    "ACCOUNTS_PAYABLE_FINANCE",
    "ASSET_BASED_LENDING",
    "INVOICE_FACTORING",
  ],

  // Canada
  CA_CRE: [
    "CA_CRE_PURCHASE",
    "CA_CRE_REFINANCE",
    "CA_CRE_OWNER_OCCUPIED",
    "CA_CRE_INVESTMENT",
    "CA_CRE_MULTIFAMILY_5_PLUS",
    "CA_CRE_MIXED_USE",
    "CA_CRE_INDUSTRIAL",
    "CA_CRE_RETAIL",
    "CA_CRE_OFFICE",
    "CA_CRE_HOTEL",
    "CA_CRE_LAND_ACQUISITION",
    "CA_CRE_BRIDGE",
    "CA_ALT_SECOND_MORTGAGE",
    "CA_ALT_PRIVATE_CRE_MORTGAGE",
  ],
  CA_BUSINESS: [
    "CA_BUS_ACQUISITION",
    "CA_BUS_EXPANSION",
    "CA_BUS_WORKING_CAPITAL",
    "CA_BUS_LINE_OF_CREDIT",
    "CA_BUS_STARTUP",
    "CA_BUS_FRANCHISE",
    "CA_BUS_DEBT_CONSOLIDATION",
    "CA_BUS_OPERATING_LOAN",
    "CA_BUS_REFINANCING",
    "CA_BUS_PARTNER_BUYOUT",
    "CA_BUS_SUCCESSION",
    "CA_BUS_CSBFP",
    "CA_BUS_BDC",
    "CA_BUS_BDC_ACCELERATOR",
    "CA_BUS_CONVENTIONAL",
    "CA_BUS_CREDIT_UNION",
    "CA_ALT_PRIVATE_BUSINESS_LOAN",
  ],
  CA_CONSTRUCTION: [
    "CA_CON_COMMERCIAL",
    "CA_CON_RESIDENTIAL_DEV",
    "CA_CON_MULTIFAMILY",
    "CA_CON_LAND_DEV",
    "CA_CON_LAND_SERVICING",
    "CA_CON_CONDO_DEV",
    "CA_CON_TO_PERM",
    "CA_CON_COMPLETION",
    "CA_CON_INVENTORY_PROJECT",
  ],
  CA_MULTIFAMILY_CMHC: [
    "CA_CMHC_STANDARD_RENTAL",
    "CA_CMHC_MLI_SELECT",
    "CA_CMHC_MULTI_UNIT_INSURANCE",
    "CA_CMHC_CONSTRUCTION",
    "CA_MF_ACQUISITION",
    "CA_MF_REFINANCE",
    "CA_MF_AFFORDABLE",
    "CA_MF_SUPPORTIVE",
    "CA_MF_RETIREMENT",
  ],
  CA_ABL: [
    "CA_ABL_ACCOUNTS_RECEIVABLE",
    "CA_ABL_INVENTORY",
    "CA_ABL_PURCHASE_ORDER",
    "CA_ABL_EQUIPMENT_BACKED",
    "CA_ABL_FACTORING",
    "CA_ABL_BUSINESS_ASSET_BACKED",
    "CA_ABL_SECURED_OPERATING_LINE",
    "CA_ABL_RECEIVABLES_BACKED",
  ],
  CA_EQUIPMENT: [
    "CA_EQ_HEAVY_MACHINERY",
    "CA_EQ_MANUFACTURING",
    "CA_EQ_COMMERCIAL_VEHICLES",
    "CA_EQ_TRANSPORTATION_FLEET",
    "CA_EQ_AGRICULTURAL",
    "CA_EQ_MEDICAL",
    "CA_EQ_RESTAURANT",
    "CA_EQ_TECHNOLOGY",
    "CA_EQ_RENEWABLE_ENERGY",
  ],
  CA_ALTERNATIVE_PRIVATE: [
    "CA_ALT_PRIVATE_CRE_MORTGAGE",
    "CA_ALT_PRIVATE_BUSINESS_LOAN",
    "CA_CRE_BRIDGE",
    "CA_ALT_EQUITY_BASED",
    "CA_ALT_MEZZANINE",
    "CA_ALT_SECOND_MORTGAGE",
    "CA_ALT_DISTRESSED_CRE",
    "CA_ALT_SHORT_TERM_BUSINESS",
  ],
  CA_ADDITIONAL_PROGRAMS: [
    "CA_ADD_CALA",
    "CA_ADD_PROVINCIAL_BUSINESS",
    "CA_ADD_INDIGENOUS_BUSINESS",
    "CA_ADD_RENEWABLE_ENERGY",
    "CA_ADD_SPECIALIZED_GOV",
    "CA_ADD_CPACE",
  ],
};

const CODE_TO_CATEGORY = new Map<string, KnownLoanProductCategoryKey>();
const CODE_TO_CATEGORIES = new Map<string, KnownLoanProductCategoryKey[]>();
for (const category of LOAN_PRODUCT_CATEGORIES) {
  for (const code of CATEGORY_PRODUCT_CODES[category.key]) {
    if (!CODE_TO_CATEGORY.has(code)) {
      CODE_TO_CATEGORY.set(code, category.key);
    }
    const existing = CODE_TO_CATEGORIES.get(code) || [];
    if (!existing.includes(category.key)) {
      existing.push(category.key);
    }
    CODE_TO_CATEGORIES.set(code, existing);
  }
}

export function isCanadianLoanProductCode(code?: string | null): boolean {
  if (!code) return false;
  return String(code).trim().toUpperCase().startsWith("CA_");
}

export function getLoanProductMarket(code?: string | null): LoanMarket {
  return isCanadianLoanProductCode(code) ? "CA" : "US";
}

export function getLoanProductCategoryKey(
  code?: string | null,
): LoanProductCategoryKey {
  if (!code) return "OTHER";
  const normalized = String(code).trim().toUpperCase();
  const direct = CODE_TO_CATEGORY.get(normalized);
  if (direct) return direct;

  // Fallback by Canadian prefix so future DB-added CA_* products never land in "Other".
  if (normalized.startsWith("CA_CRE_")) return "CA_CRE";
  if (normalized.startsWith("CA_BUS_")) return "CA_BUSINESS";
  if (normalized.startsWith("CA_CON_")) return "CA_CONSTRUCTION";
  if (normalized.startsWith("CA_CMHC_") || normalized.startsWith("CA_MF_")) {
    return "CA_MULTIFAMILY_CMHC";
  }
  if (normalized.startsWith("CA_ABL_")) return "CA_ABL";
  if (normalized.startsWith("CA_EQ_")) return "CA_EQUIPMENT";
  if (normalized.startsWith("CA_ALT_")) return "CA_ALTERNATIVE_PRIVATE";
  if (normalized.startsWith("CA_ADD_")) return "CA_ADDITIONAL_PROGRAMS";

  return "OTHER";
}

export function getLoanProductCategoryLabel(
  key: LoanProductCategoryKey,
): string {
  if (key === "OTHER") return "Other";
  return (
    LOAN_PRODUCT_CATEGORIES.find((category) => category.key === key)?.label ||
    "Other"
  );
}

type CategorizedProduct<T extends { code: string }> = {
  key: LoanProductCategoryKey;
  label: string;
  products: T[];
};

const CATEGORY_RANK: Record<LoanProductCategoryKey, number> = {
  RESIDENTIAL_1_4: 0,
  CRE_MULTIFAMILY: 1,
  SBA_USDA: 2,
  ABL: 3,
  CA_CRE: 4,
  CA_BUSINESS: 5,
  CA_CONSTRUCTION: 6,
  CA_MULTIFAMILY_CMHC: 7,
  CA_ABL: 8,
  CA_EQUIPMENT: 9,
  CA_ALTERNATIVE_PRIVATE: 10,
  CA_ADDITIONAL_PROGRAMS: 11,
  OTHER: 12,
};

/** Stable sort: category order, then catalog order within category. */
export function sortLoanProductsByCategory<T extends { code: string }>(
  products: T[],
): T[] {
  return [...products].sort((a, b) => {
    const aKey = getLoanProductCategoryKey(a.code);
    const bKey = getLoanProductCategoryKey(b.code);
    const rankDiff = CATEGORY_RANK[aKey] - CATEGORY_RANK[bKey];
    if (rankDiff !== 0) return rankDiff;

    if (aKey === "OTHER" || bKey === "OTHER") {
      return String(a.code).localeCompare(String(b.code));
    }

    const order = CATEGORY_PRODUCT_CODES[aKey];
    const ai = order.indexOf(a.code);
    const bi = order.indexOf(b.code);
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
  });
}

export function getLoanProductCategoryKeys(
  code?: string | null,
): LoanProductCategoryKey[] {
  if (!code) return ["OTHER"];
  const normalized = String(code).trim().toUpperCase();
  const mapped = CODE_TO_CATEGORIES.get(normalized);
  if (mapped?.length) return mapped;
  return [getLoanProductCategoryKey(normalized)];
}

/** Group products into category sections in the required UI order (supports cross-listed codes). */
export function groupLoanProductsByCategory<T extends { code: string }>(
  products: T[],
): CategorizedProduct<T>[] {
  const buckets = new Map<LoanProductCategoryKey, T[]>();

  for (const product of products) {
    const keys = getLoanProductCategoryKeys(product.code);
    for (const key of keys) {
      const list = buckets.get(key) || [];
      if (!list.includes(product)) {
        list.push(product);
      }
      buckets.set(key, list);
    }
  }

  const ordered: CategorizedProduct<T>[] = [];

  for (const category of LOAN_PRODUCT_CATEGORIES) {
    const productsInCategory = buckets.get(category.key);
    if (!productsInCategory?.length) continue;

    const order = CATEGORY_PRODUCT_CODES[category.key];
    productsInCategory.sort((a, b) => {
      const ai = order.indexOf(a.code);
      const bi = order.indexOf(b.code);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });

    ordered.push({
      key: category.key,
      label: category.label,
      products: productsInCategory,
    });
  }

  const other = buckets.get("OTHER");
  if (other?.length) {
    ordered.push({ key: "OTHER", label: "Other", products: other });
  }

  return ordered;
}
