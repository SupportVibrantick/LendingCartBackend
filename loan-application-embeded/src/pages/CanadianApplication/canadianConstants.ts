/**
 * Canadian lending catalog constants, formatters, and underwriting helpers
 * for the standalone Canadian Loan Application (CAD).
 */

export const CANADIAN_PROVINCES = [
  "Alberta",
  "British Columbia",
  "Manitoba",
  "New Brunswick",
  "Newfoundland and Labrador",
  "Nova Scotia",
  "Northwest Territories",
  "Nunavut",
  "Ontario",
  "Prince Edward Island",
  "Quebec",
  "Saskatchewan",
  "Yukon",
];

export const CANADIAN_LEGAL_STRUCTURES = [
  "Corporation",
  "Limited Partnership (LP)",
  "General Partnership",
  "Limited Liability Partnership (LLP)",
  "Sole Proprietorship",
  "Co-operative",
  "Trust",
  "Other Eligible Structure",
];

export const CANADIAN_CATEGORY_CODES = [
  "CA_CRE",
  "CA_BUSINESS",
  "CA_CONSTRUCTION",
  "CA_MULTIFAMILY_CMHC",
  "CA_ABL",
  "CA_EQUIPMENT",
  "CA_ALTERNATIVE_PRIVATE",
  "CA_ADDITIONAL_PROGRAMS",
] as const;

export type CanadianCategoryCode = (typeof CANADIAN_CATEGORY_CODES)[number];

export const CANADIAN_CATEGORY_LABELS: Record<CanadianCategoryCode, string> = {
  CA_CRE: "Commercial Real Estate",
  CA_BUSINESS: "Business Financing",
  CA_CONSTRUCTION: "Construction & Development",
  CA_MULTIFAMILY_CMHC: "Multifamily & CMHC",
  CA_ABL: "Asset-Based Lending",
  CA_EQUIPMENT: "Equipment Financing",
  CA_ALTERNATIVE_PRIVATE: "Alternative & Private Lending",
  CA_ADDITIONAL_PROGRAMS: "Additional & Government Programs",
};

export const CANADIAN_CATEGORY_LOAN_TYPES: Record<
  CanadianCategoryCode,
  string[]
> = {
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

export const CANADIAN_PRODUCT_LABELS: Record<string, string> = {
  // Commercial Real Estate
  CA_CRE_PURCHASE: "Commercial Property Purchase",
  CA_CRE_REFINANCE: "Commercial Mortgage Refinance",
  CA_CRE_OWNER_OCCUPIED: "Owner-Occupied Commercial Property",
  CA_CRE_INVESTMENT: "Investment Commercial Property",
  CA_CRE_MIXED_USE: "Mixed-Use Property",
  CA_CRE_INDUSTRIAL: "Industrial & Warehouse",
  CA_CRE_RETAIL: "Retail Property",
  CA_CRE_OFFICE: "Office Building",
  CA_CRE_HOTEL: "Hotel & Hospitality",
  CA_CRE_LAND_ACQUISITION: "Commercial Land Acquisition",
  CA_CRE_BRIDGE: "Commercial Bridge Loan",
  CA_CRE_MULTIFAMILY_5_PLUS: "Multifamily Properties (5+ Units)",

  // Business Financing
  CA_BUS_ACQUISITION: "Business Acquisition Financing",
  CA_BUS_EXPANSION: "Business Expansion Loan",
  CA_BUS_WORKING_CAPITAL: "Working Capital Loan",
  CA_BUS_LINE_OF_CREDIT: "Business Line of Credit",
  CA_BUS_STARTUP: "Startup Financing",
  CA_BUS_FRANCHISE: "Franchise Financing",
  CA_BUS_DEBT_CONSOLIDATION: "Business Debt Consolidation",
  CA_BUS_OPERATING_LOAN: "Commercial Operating Loan",
  CA_BUS_REFINANCING: "Business Refinancing",
  CA_BUS_PARTNER_BUYOUT: "Business Partner Buyout",
  CA_BUS_SUCCESSION: "Business Purchase & Succession Financing",
  CA_BUS_CSBFP: "CSBFP (Small Business Financing)",
  CA_BUS_BDC: "BDC Business Financing",
  CA_BUS_BDC_ACCELERATOR: "BDC Business Accelerator",
  CA_BUS_CONVENTIONAL: "Conventional Bank Business Loan",
  CA_BUS_CREDIT_UNION: "Credit Union Business Financing",

  // Construction & Development
  CA_CON_COMMERCIAL: "Commercial Construction",
  CA_CON_RESIDENTIAL_DEV: "Residential Development",
  CA_CON_MULTIFAMILY: "Multifamily Construction",
  CA_CON_LAND_DEV: "Land Acquisition & Development",
  CA_CON_LAND_SERVICING: "Land Servicing",
  CA_CON_CONDO_DEV: "Condominium Development",
  CA_CON_TO_PERM: "Construction-to-Permanent",
  CA_CON_COMPLETION: "Construction Completion",
  CA_CON_INVENTORY_PROJECT: "Inventory & Project Financing",

  // Multifamily & CMHC
  CA_CMHC_STANDARD_RENTAL: "CMHC Standard Rental Housing",
  CA_CMHC_MLI_SELECT: "CMHC MLI Select",
  CA_CMHC_MULTI_UNIT_INSURANCE: "CMHC Multi-Unit Insurance",
  CA_CMHC_CONSTRUCTION: "CMHC Construction Financing",
  CA_MF_ACQUISITION: "Multifamily Acquisition",
  CA_MF_REFINANCE: "Multifamily Refinance",
  CA_MF_AFFORDABLE: "Affordable Housing Financing",
  CA_MF_SUPPORTIVE: "Supportive Housing Financing",
  CA_MF_RETIREMENT: "Retirement Housing Financing",

  // Asset-Based Lending
  CA_ABL_ACCOUNTS_RECEIVABLE: "Accounts Receivable Financing",
  CA_ABL_INVENTORY: "Inventory Financing",
  CA_ABL_PURCHASE_ORDER: "Purchase Order Financing",
  CA_ABL_EQUIPMENT_BACKED: "Equipment-Backed Business Loan",
  CA_ABL_FACTORING: "Factoring",
  CA_ABL_BUSINESS_ASSET_BACKED: "Business Asset-Backed Loan",
  CA_ABL_SECURED_OPERATING_LINE: "Secured Operating Line",
  CA_ABL_RECEIVABLES_BACKED: "Receivables-Backed Financing",

  // Equipment Financing
  CA_EQ_HEAVY_MACHINERY: "Heavy Machinery",
  CA_EQ_MANUFACTURING: "Manufacturing Equipment",
  CA_EQ_COMMERCIAL_VEHICLES: "Commercial Vehicles",
  CA_EQ_TRANSPORTATION_FLEET: "Transportation & Fleet Financing",
  CA_EQ_AGRICULTURAL: "Agricultural Equipment",
  CA_EQ_MEDICAL: "Medical Equipment",
  CA_EQ_RESTAURANT: "Restaurant Equipment",
  CA_EQ_TECHNOLOGY: "Technology Equipment",
  CA_EQ_RENEWABLE_ENERGY: "Renewable Energy Equipment",

  // Alternative & Private Lending
  CA_ALT_PRIVATE_CRE_MORTGAGE: "Private Commercial Mortgage",
  CA_ALT_PRIVATE_BUSINESS_LOAN: "Private Business Loan",
  CA_ALT_EQUITY_BASED: "Equity-Based Financing",
  CA_ALT_MEZZANINE: "Mezzanine Financing",
  CA_ALT_SECOND_MORTGAGE: "Second Mortgage",
  CA_ALT_DISTRESSED_CRE: "Distressed Commercial Property",
  CA_ALT_SHORT_TERM_BUSINESS: "Short-Term Business Financing",

  // Additional & Government Programs (verify province/territory applicability)
  CA_ADD_CALA: "Canadian Agricultural Loans Act (CALA)",
  CA_ADD_PROVINCIAL_BUSINESS: "Provincial Business Financing Programs",
  CA_ADD_INDIGENOUS_BUSINESS: "Indigenous Business Financing Programs",
  CA_ADD_RENEWABLE_ENERGY: "Renewable Energy Financing",
  CA_ADD_SPECIALIZED_GOV: "Specialized Government-Backed Financing",
  CA_ADD_CPACE: "C-PACE (Where Available & Applicable)",
};

export const CANADIAN_LOAN_PURPOSES = [
  "Commercial Property Purchase",
  "Commercial Mortgage Refinance",
  "Equity Take-Out Refinance",
  "Owner-Occupied Acquisition",
  "Investment Property Purchase",
  "Business Acquisition",
  "Business Expansion",
  "Partner Buyout",
  "Franchise Financing",
  "Working Capital",
  "Operating Line of Credit",
  "Debt Consolidation",
  "Ground-Up Construction",
  "Construction Completion",
  "Land Acquisition & Servicing",
  "CMHC Insured Acquisition",
  "CMHC MLI Select Refinance",
  "CMHC Construction Financing",
  "Equipment Purchase (New)",
  "Equipment Purchase (Used)",
  "Fleet / Vehicle Financing",
  "Invoice Factoring",
  "Inventory Financing",
  "Purchase Order Funding",
  "Bridge / Transitional Financing",
  "Second Mortgage",
  "Mezzanine / Equity Financing",
];

/** Format a Canadian postal code as "A1A 1A1" while typing. */
export function formatCanadianPostalCode(raw: string): string {
  const cleaned = String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
  if (cleaned.length <= 3) return cleaned;
  return `${cleaned.slice(0, 3)} ${cleaned.slice(3)}`;
}

/** Validate Canadian postal code (A1A 1A1 format). */
export function isValidCanadianPostalCode(raw: string): boolean {
  return /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][ -]?\d[ABCEGHJ-NPRSTV-Z]\d$/i.test(
    String(raw || "").trim(),
  );
}

/** Format CAD currency cleanly (e.g. CA$1,250,000). */
export function formatCAD(value: number, maximumFractionDigits = 0): string {
  if (!Number.isFinite(value)) return "CA$0";
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits,
  }).format(value);
}

/**
 * Canadian mortgage monthly payment calculation using nominal annual rate
 * compounded semi-annually (standard Canadian fixed-rate convention).
 */
export function calculateCanadianMonthlyPayment(
  principal: number,
  nominalAnnualRatePercent: number,
  amortizationMonths: number,
): number {
  if (
    !Number.isFinite(principal) ||
    principal <= 0 ||
    !Number.isFinite(amortizationMonths) ||
    amortizationMonths <= 0
  ) {
    return 0;
  }
  if (!Number.isFinite(nominalAnnualRatePercent) || nominalAnnualRatePercent <= 0) {
    return principal / amortizationMonths;
  }
  const semiAnnualRate = nominalAnnualRatePercent / 100 / 2;
  const effectiveMonthlyRate = Math.pow(1 + semiAnnualRate, 1 / 6) - 1;
  const factor = Math.pow(1 + effectiveMonthlyRate, amortizationMonths);
  return (principal * (effectiveMonthlyRate * factor)) / (factor - 1);
}
