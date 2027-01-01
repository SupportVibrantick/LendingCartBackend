/**
 * Canonical Canadian lending catalog for unified US + Canada platform.
 * Seeded idempotently into countries, provinces_states,
 * loan_categories_master, and loan_products (market = "CA", currency = "CAD").
 */

const COUNTRIES = [
  {
    code: "US",
    name: "United States",
    currencyCode: "USD",
    currencySymbol: "$",
  },
  {
    code: "CA",
    name: "Canada",
    currencyCode: "CAD",
    currencySymbol: "CA$",
  },
];

const CANADIAN_PROVINCES_TERRITORIES = [
  { code: "AB", name: "Alberta", type: "PROVINCE" },
  { code: "BC", name: "British Columbia", type: "PROVINCE" },
  { code: "MB", name: "Manitoba", type: "PROVINCE" },
  { code: "NB", name: "New Brunswick", type: "PROVINCE" },
  { code: "NL", name: "Newfoundland and Labrador", type: "PROVINCE" },
  { code: "NS", name: "Nova Scotia", type: "PROVINCE" },
  { code: "NT", name: "Northwest Territories", type: "TERRITORY" },
  { code: "NU", name: "Nunavut", type: "TERRITORY" },
  { code: "ON", name: "Ontario", type: "PROVINCE" },
  { code: "PE", name: "Prince Edward Island", type: "PROVINCE" },
  { code: "QC", name: "Quebec", type: "PROVINCE" },
  { code: "SK", name: "Saskatchewan", type: "PROVINCE" },
  { code: "YT", name: "Yukon", type: "TERRITORY" },
];

const US_STATES = [
  { code: "AL", name: "Alabama", type: "STATE" },
  { code: "AK", name: "Alaska", type: "STATE" },
  { code: "AZ", name: "Arizona", type: "STATE" },
  { code: "AR", name: "Arkansas", type: "STATE" },
  { code: "CA", name: "California", type: "STATE" },
  { code: "CO", name: "Colorado", type: "STATE" },
  { code: "CT", name: "Connecticut", type: "STATE" },
  { code: "DE", name: "Delaware", type: "STATE" },
  { code: "DC", name: "District of Columbia", type: "DISTRICT" },
  { code: "FL", name: "Florida", type: "STATE" },
  { code: "GA", name: "Georgia", type: "STATE" },
  { code: "HI", name: "Hawaii", type: "STATE" },
  { code: "ID", name: "Idaho", type: "STATE" },
  { code: "IL", name: "Illinois", type: "STATE" },
  { code: "IN", name: "Indiana", type: "STATE" },
  { code: "IA", name: "Iowa", type: "STATE" },
  { code: "KS", name: "Kansas", type: "STATE" },
  { code: "KY", name: "Kentucky", type: "STATE" },
  { code: "LA", name: "Louisiana", type: "STATE" },
  { code: "ME", name: "Maine", type: "STATE" },
  { code: "MD", name: "Maryland", type: "STATE" },
  { code: "MA", name: "Massachusetts", type: "STATE" },
  { code: "MI", name: "Michigan", type: "STATE" },
  { code: "MN", name: "Minnesota", type: "STATE" },
  { code: "MS", name: "Mississippi", type: "STATE" },
  { code: "MO", name: "Missouri", type: "STATE" },
  { code: "MT", name: "Montana", type: "STATE" },
  { code: "NE", name: "Nebraska", type: "STATE" },
  { code: "NV", name: "Nevada", type: "STATE" },
  { code: "NH", name: "New Hampshire", type: "STATE" },
  { code: "NJ", name: "New Jersey", type: "STATE" },
  { code: "NM", name: "New Mexico", type: "STATE" },
  { code: "NY", name: "New York", type: "STATE" },
  { code: "NC", name: "North Carolina", type: "STATE" },
  { code: "ND", name: "North Dakota", type: "STATE" },
  { code: "OH", name: "Ohio", type: "STATE" },
  { code: "OK", name: "Oklahoma", type: "STATE" },
  { code: "OR", name: "Oregon", type: "STATE" },
  { code: "PA", name: "Pennsylvania", type: "STATE" },
  { code: "RI", name: "Rhode Island", type: "STATE" },
  { code: "SC", name: "South Carolina", type: "STATE" },
  { code: "SD", name: "South Dakota", type: "STATE" },
  { code: "TN", name: "Tennessee", type: "STATE" },
  { code: "TX", name: "Texas", type: "STATE" },
  { code: "UT", name: "Utah", type: "STATE" },
  { code: "VT", name: "Vermont", type: "STATE" },
  { code: "VA", name: "Virginia", type: "STATE" },
  { code: "WA", name: "Washington", type: "STATE" },
  { code: "WV", name: "West Virginia", type: "STATE" },
  { code: "WI", name: "Wisconsin", type: "STATE" },
  { code: "WY", name: "Wyoming", type: "STATE" },
];

const CANADIAN_LOAN_CATEGORIES = [
  {
    code: "CA_CRE",
    name: "Commercial Real Estate",
    description:
      "Commercial property purchases, refinances, owner-occupied, investment, mixed-use, industrial, retail, office, hospitality, land, and bridge loans.",
    sortOrder: 1,
  },
  {
    code: "CA_BUSINESS",
    name: "Business Financing",
    description:
      "Business acquisitions, expansions, working capital, lines of credit, CSBFP, BDC, conventional bank, and credit union financing.",
    sortOrder: 2,
  },
  {
    code: "CA_CONSTRUCTION",
    name: "Construction & Development",
    description:
      "Commercial and residential construction, multifamily development, land acquisition/servicing, condo development, and construction-to-permanent loans.",
    sortOrder: 3,
  },
  {
    code: "CA_MULTIFAMILY_CMHC",
    name: "Multifamily & CMHC",
    description:
      "CMHC Standard Rental, MLI Select, multi-unit mortgage insurance, CMHC construction, and multifamily acquisition/refinance.",
    sortOrder: 4,
  },
  {
    code: "CA_ABL",
    name: "Asset-Based Lending",
    description:
      "Accounts receivable, inventory, purchase order financing, factoring, equipment-backed loans, and secured operating lines.",
    sortOrder: 5,
  },
  {
    code: "CA_EQUIPMENT",
    name: "Equipment Financing",
    description:
      "Heavy machinery, manufacturing, commercial vehicles & fleet, agricultural, medical, restaurant, technology, and renewable energy equipment.",
    sortOrder: 6,
  },
  {
    code: "CA_ALTERNATIVE_PRIVATE",
    name: "Alternative & Private Lending",
    description:
      "Private commercial mortgages, private business loans, equity-based, mezzanine, second mortgages, distressed CRE, and short-term financing.",
    sortOrder: 7,
  },
  {
    code: "CA_ADDITIONAL_PROGRAMS",
    name: "Additional & Government Programs",
    description:
      "CALA, provincial business financing, Indigenous business financing, renewable energy, specialized government-backed programs, and C-PACE where available and applicable.",
    sortOrder: 8,
  },
];

const CANADIAN_LOAN_PRODUCTS = [
  // A. Commercial Real Estate
  {
    code: "CA_CRE_PURCHASE",
    name: "Commercial Property Purchase (Canada)",
    categoryCode: "CA_CRE",
    description: "Acquisition financing for commercial real estate properties in Canada.",
  },
  {
    code: "CA_CRE_REFINANCE",
    name: "Commercial Mortgage Refinance (Canada)",
    categoryCode: "CA_CRE",
    description: "Rate-and-term or equity take-out refinance of existing Canadian commercial mortgages.",
  },
  {
    code: "CA_CRE_OWNER_OCCUPIED",
    name: "Owner-Occupied Commercial Property (Canada)",
    categoryCode: "CA_CRE",
    description: "Financing for businesses occupying 51%+ of their Canadian commercial premises.",
  },
  {
    code: "CA_CRE_INVESTMENT",
    name: "Investment Commercial Property (Canada)",
    categoryCode: "CA_CRE",
    description: "Income-producing commercial real estate investment mortgages.",
  },
  {
    code: "CA_CRE_MIXED_USE",
    name: "Mixed-Use Property (Canada)",
    categoryCode: "CA_CRE",
    description: "Combined commercial and residential mixed-use property financing.",
  },
  {
    code: "CA_CRE_INDUSTRIAL",
    name: "Industrial & Warehouse (Canada)",
    categoryCode: "CA_CRE",
    description: "Financing for industrial, logistics, manufacturing, and warehouse assets.",
  },
  {
    code: "CA_CRE_RETAIL",
    name: "Retail Property (Canada)",
    categoryCode: "CA_CRE",
    description: "Single-tenant, strip plaza, and shopping centre commercial mortgages.",
  },
  {
    code: "CA_CRE_OFFICE",
    name: "Office Building (Canada)",
    categoryCode: "CA_CRE",
    description: "Financing for Class A/B/C and suburban/urban office properties.",
  },
  {
    code: "CA_CRE_HOTEL",
    name: "Hotel & Hospitality (Canada)",
    categoryCode: "CA_CRE",
    description: "Flagged and independent hotel, motel, and hospitality financing.",
  },
  {
    code: "CA_CRE_LAND_ACQUISITION",
    name: "Commercial Land Acquisition (Canada)",
    categoryCode: "CA_CRE",
    description: "Acquisition loans for zoned or unzoned commercial land parcels.",
  },
  {
    code: "CA_CRE_BRIDGE",
    name: "Commercial Bridge Loan (Canada)",
    categoryCode: "CA_CRE",
    description: "Short-term transitional commercial real estate bridge financing.",
  },
  {
    code: "CA_CRE_MULTIFAMILY_5_PLUS",
    name: "Multifamily Properties (5+ Units) (Canada)",
    categoryCode: "CA_CRE",
    description: "Commercial mortgage financing for 5+ unit multifamily residential properties.",
  },

  // B. Business Financing
  {
    code: "CA_BUS_ACQUISITION",
    name: "Business Acquisition Financing (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "Financing for purchasing an existing Canadian business or partner buyout.",
  },
  {
    code: "CA_BUS_EXPANSION",
    name: "Business Expansion Loan (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "Growth capital for expanding operations, locations, or capacity.",
  },
  {
    code: "CA_BUS_WORKING_CAPITAL",
    name: "Working Capital Loan (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "Short- to medium-term funding for day-to-day operational expenses.",
  },
  {
    code: "CA_BUS_LINE_OF_CREDIT",
    name: "Business Line of Credit (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "Revolving credit facility for ongoing Canadian business cash flow.",
  },
  {
    code: "CA_BUS_STARTUP",
    name: "Startup Financing (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "Early-stage business financing subject to lender eligibility.",
  },
  {
    code: "CA_BUS_FRANCHISE",
    name: "Franchise Financing (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "New franchise build-out or existing franchise unit acquisition loans.",
  },
  {
    code: "CA_BUS_DEBT_CONSOLIDATION",
    name: "Business Debt Consolidation (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "Refinance multiple business debts into a single structured facility.",
  },
  {
    code: "CA_BUS_OPERATING_LOAN",
    name: "Commercial Operating Loan (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "Short-term commercial operating financing for day-to-day Canadian business cycles.",
  },
  {
    code: "CA_BUS_REFINANCING",
    name: "Business Refinancing (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "Refinance existing Canadian business loans to improve terms or access capital.",
  },
  {
    code: "CA_BUS_PARTNER_BUYOUT",
    name: "Business Partner Buyout (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "Financing to buy out an exiting shareholder or business partner.",
  },
  {
    code: "CA_BUS_SUCCESSION",
    name: "Business Purchase & Succession Financing (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "Structured acquisition and succession financing for transitioning Canadian businesses.",
  },
  {
    code: "CA_BUS_CSBFP",
    name: "Canada Small Business Financing Program (CSBFP)",
    categoryCode: "CA_BUSINESS",
    description: "Government-backed CSBFP financing for eligible small businesses across Canada.",
  },
  {
    code: "CA_BUS_BDC",
    name: "BDC Business Financing",
    categoryCode: "CA_BUSINESS",
    description: "Business Development Bank of Canada term and growth financing.",
  },
  {
    code: "CA_BUS_BDC_ACCELERATOR",
    name: "BDC Business Accelerator Loan Program",
    categoryCode: "CA_BUSINESS",
    description: "BDC accelerator financing tailored for scaling Canadian companies.",
  },
  {
    code: "CA_BUS_CONVENTIONAL",
    name: "Conventional Bank Business Loan (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "Standard Schedule I / II bank term loans for Canadian businesses.",
  },
  {
    code: "CA_BUS_CREDIT_UNION",
    name: "Credit Union Business Financing (Canada)",
    categoryCode: "CA_BUSINESS",
    description: "Commercial and business financing through Canadian credit unions.",
  },

  // C. Construction & Development
  {
    code: "CA_CON_COMMERCIAL",
    name: "Commercial Construction Financing (Canada)",
    categoryCode: "CA_CONSTRUCTION",
    description: "Ground-up commercial construction draw financing.",
  },
  {
    code: "CA_CON_RESIDENTIAL_DEV",
    name: "Residential Development Financing (Canada)",
    categoryCode: "CA_CONSTRUCTION",
    description: "Low-rise, townhouse, and residential subdivision construction financing.",
  },
  {
    code: "CA_CON_MULTIFAMILY",
    name: "Multifamily Construction (Canada)",
    categoryCode: "CA_CONSTRUCTION",
    description: "Purpose-built rental and multifamily construction financing.",
  },
  {
    code: "CA_CON_LAND_DEV",
    name: "Land Acquisition & Development (Canada)",
    categoryCode: "CA_CONSTRUCTION",
    description: "Combined land acquisition and pre-development/entitlement financing.",
  },
  {
    code: "CA_CON_LAND_SERVICING",
    name: "Land Servicing (Canada)",
    categoryCode: "CA_CONSTRUCTION",
    description: "Municipal servicing, utilities, and site-work development loans.",
  },
  {
    code: "CA_CON_CONDO_DEV",
    name: "Condominium Development (Canada)",
    categoryCode: "CA_CONSTRUCTION",
    description: "High-rise and mid-rise condominium construction financing with pre-sales.",
  },
  {
    code: "CA_CON_TO_PERM",
    name: "Construction-to-Permanent Financing (Canada)",
    categoryCode: "CA_CONSTRUCTION",
    description: "Single-close construction loan converting to long-term permanent mortgage.",
  },
  {
    code: "CA_CON_COMPLETION",
    name: "Construction Completion Financing (Canada)",
    categoryCode: "CA_CONSTRUCTION",
    description: "Funding to complete in-progress Canadian construction projects.",
  },
  {
    code: "CA_CON_INVENTORY_PROJECT",
    name: "Inventory & Project Financing (Canada)",
    categoryCode: "CA_CONSTRUCTION",
    description: "Construction inventory, completed-unit, and project-based development financing.",
  },

  // D. Multifamily & CMHC
  {
    code: "CA_CMHC_STANDARD_RENTAL",
    name: "CMHC Standard Rental Housing",
    categoryCode: "CA_MULTIFAMILY_CMHC",
    description: "CMHC-insured standard multi-unit rental housing financing (5+ units).",
  },
  {
    code: "CA_CMHC_MLI_SELECT",
    name: "CMHC MLI Select",
    categoryCode: "CA_MULTIFAMILY_CMHC",
    description: "CMHC MLI Select financing incentivizing affordability, accessibility, and energy efficiency.",
  },
  {
    code: "CA_CMHC_MULTI_UNIT_INSURANCE",
    name: "CMHC Multi-Unit Mortgage Loan Insurance",
    categoryCode: "CA_MULTIFAMILY_CMHC",
    description: "CMHC mortgage loan insurance program for multi-unit residential properties.",
  },
  {
    code: "CA_CMHC_CONSTRUCTION",
    name: "CMHC Construction Financing",
    categoryCode: "CA_MULTIFAMILY_CMHC",
    description: "CMHC-backed construction financing for purpose-built rental housing.",
  },
  {
    code: "CA_MF_ACQUISITION",
    name: "Multifamily Acquisition Financing (Canada)",
    categoryCode: "CA_MULTIFAMILY_CMHC",
    description: "Conventional or insured acquisition mortgages for 5+ unit apartment buildings.",
  },
  {
    code: "CA_MF_REFINANCE",
    name: "Multifamily Refinance (Canada)",
    categoryCode: "CA_MULTIFAMILY_CMHC",
    description: "Refinancing for stabilized Canadian multifamily properties.",
  },
  {
    code: "CA_MF_AFFORDABLE",
    name: "Affordable Housing Financing (Canada)",
    categoryCode: "CA_MULTIFAMILY_CMHC",
    description: "Dedicated financing for income-restricted affordable housing developments.",
  },
  {
    code: "CA_MF_SUPPORTIVE",
    name: "Supportive Housing Financing (Canada)",
    categoryCode: "CA_MULTIFAMILY_CMHC",
    description: "Financing for supportive and transitional multi-unit housing projects.",
  },
  {
    code: "CA_MF_RETIREMENT",
    name: "Retirement Housing Financing (Canada)",
    categoryCode: "CA_MULTIFAMILY_CMHC",
    description: "Seniors and retirement residence financing where eligible.",
  },

  // E. Asset-Based Lending
  {
    code: "CA_ABL_ACCOUNTS_RECEIVABLE",
    name: "Accounts Receivable Financing (Canada)",
    categoryCode: "CA_ABL",
    description: "Revolving credit backed by eligible Canadian commercial receivables.",
  },
  {
    code: "CA_ABL_INVENTORY",
    name: "Inventory Financing (Canada)",
    categoryCode: "CA_ABL",
    description: "Working capital secured by raw materials or finished goods inventory.",
  },
  {
    code: "CA_ABL_PURCHASE_ORDER",
    name: "Purchase Order Financing (Canada)",
    categoryCode: "CA_ABL",
    description: "Supplier funding against verified commercial purchase orders.",
  },
  {
    code: "CA_ABL_EQUIPMENT_BACKED",
    name: "Equipment-Backed Business Loan (Canada)",
    categoryCode: "CA_ABL",
    description: "Term loan collateralized by owned commercial machinery and equipment.",
  },
  {
    code: "CA_ABL_FACTORING",
    name: "Factoring (Canada)",
    categoryCode: "CA_ABL",
    description: "Invoice factoring providing immediate liquidity on outstanding B2B invoices.",
  },
  {
    code: "CA_ABL_BUSINESS_ASSET_BACKED",
    name: "Business Asset-Backed Loan (Canada)",
    categoryCode: "CA_ABL",
    description: "Term or revolving facility secured by tangible business assets.",
  },
  {
    code: "CA_ABL_SECURED_OPERATING_LINE",
    name: "Secured Operating Line (Canada)",
    categoryCode: "CA_ABL",
    description: "Operating credit line secured by accounts receivable, inventory, and hard assets.",
  },
  {
    code: "CA_ABL_RECEIVABLES_BACKED",
    name: "Receivables-Backed Financing (Canada)",
    categoryCode: "CA_ABL",
    description: "Financing collateralized directly by recurring or commercial accounts receivable.",
  },

  // F. Equipment Financing
  {
    code: "CA_EQ_HEAVY_MACHINERY",
    name: "Heavy Machinery Financing (Canada)",
    categoryCode: "CA_EQUIPMENT",
    description: "Financing for excavation, mining, forestry, and heavy industrial machinery.",
  },
  {
    code: "CA_EQ_MANUFACTURING",
    name: "Manufacturing Equipment (Canada)",
    categoryCode: "CA_EQUIPMENT",
    description: "CNC, robotics, assembly line, and production equipment loans/leases.",
  },
  {
    code: "CA_EQ_COMMERCIAL_VEHICLES",
    name: "Commercial Vehicles (Canada)",
    categoryCode: "CA_EQUIPMENT",
    description: "Trucks, vans, trailers, and commercial vehicle financing.",
  },
  {
    code: "CA_EQ_TRANSPORTATION_FLEET",
    name: "Transportation & Fleet Financing (Canada)",
    categoryCode: "CA_EQUIPMENT",
    description: "Multi-unit transportation, logistics, and commercial fleet financing.",
  },
  {
    code: "CA_EQ_AGRICULTURAL",
    name: "Agricultural Equipment (Canada)",
    categoryCode: "CA_EQUIPMENT",
    description: "Tractors, combines, and specialized farming equipment financing.",
  },
  {
    code: "CA_EQ_MEDICAL",
    name: "Medical Equipment (Canada)",
    categoryCode: "CA_EQUIPMENT",
    description: "Diagnostic, dental, imaging, and clinical equipment financing.",
  },
  {
    code: "CA_EQ_RESTAURANT",
    name: "Restaurant Equipment (Canada)",
    categoryCode: "CA_EQUIPMENT",
    description: "Commercial kitchen, refrigeration, and hospitality equipment financing.",
  },
  {
    code: "CA_EQ_TECHNOLOGY",
    name: "Technology Equipment (Canada)",
    categoryCode: "CA_EQUIPMENT",
    description: "IT infrastructure, servers, software, and commercial tech hardware financing.",
  },
  {
    code: "CA_EQ_RENEWABLE_ENERGY",
    name: "Renewable Energy Equipment (Canada)",
    categoryCode: "CA_EQUIPMENT",
    description: "Solar, battery storage, EV charging, and clean-energy equipment financing.",
  },

  // G. Alternative & Private Lending
  {
    code: "CA_ALT_PRIVATE_CRE_MORTGAGE",
    name: "Private Commercial Mortgage (Canada)",
    categoryCode: "CA_ALTERNATIVE_PRIVATE",
    description: "Asset-driven private first mortgages on Canadian commercial real estate.",
  },
  {
    code: "CA_ALT_PRIVATE_BUSINESS_LOAN",
    name: "Private Business Loan (Canada)",
    categoryCode: "CA_ALTERNATIVE_PRIVATE",
    description: "Flexible non-bank private debt for Canadian operating businesses.",
  },
  {
    code: "CA_ALT_EQUITY_BASED",
    name: "Equity-Based Financing (Canada)",
    categoryCode: "CA_ALTERNATIVE_PRIVATE",
    description: "Lending structured primarily around property or business equity.",
  },
  {
    code: "CA_ALT_MEZZANINE",
    name: "Mezzanine Financing (Canada)",
    categoryCode: "CA_ALTERNATIVE_PRIVATE",
    description: "Subordinated debt or preferred equity layer above senior commercial debt.",
  },
  {
    code: "CA_ALT_SECOND_MORTGAGE",
    name: "Second Mortgage (Canada)",
    categoryCode: "CA_ALTERNATIVE_PRIVATE",
    description: "Subordinate second-position commercial real estate mortgages.",
  },
  {
    code: "CA_ALT_DISTRESSED_CRE",
    name: "Distressed Commercial Property Financing (Canada)",
    categoryCode: "CA_ALTERNATIVE_PRIVATE",
    description: "Turnaround, power-of-sale, or special-situation CRE financing.",
  },
  {
    code: "CA_ALT_SHORT_TERM_BUSINESS",
    name: "Short-Term Business Financing (Canada)",
    categoryCode: "CA_ALTERNATIVE_PRIVATE",
    description: "Rapid-close short-term bridge or gap funding for Canadian businesses.",
  },

  // H. Additional & Government Canadian Financing Programs
  {
    code: "CA_ADD_CALA",
    name: "Canadian Agricultural Loans Act (CALA)",
    categoryCode: "CA_ADDITIONAL_PROGRAMS",
    description:
      "Federal government-backed agricultural loan program. Confirm current effective dates and provincial/lender eligibility before submission.",
  },
  {
    code: "CA_ADD_PROVINCIAL_BUSINESS",
    name: "Provincial Business Financing Programs (Canada)",
    categoryCode: "CA_ADDITIONAL_PROGRAMS",
    description:
      "Province- and territory-specific business financing programs. Availability varies by province/territory; confirm regional applicability.",
  },
  {
    code: "CA_ADD_INDIGENOUS_BUSINESS",
    name: "Indigenous Business Financing Programs (Canada)",
    categoryCode: "CA_ADDITIONAL_PROGRAMS",
    description:
      "Dedicated financing programs supporting Indigenous entrepreneurs and businesses. Confirm program eligibility and regional applicability.",
  },
  {
    code: "CA_ADD_RENEWABLE_ENERGY",
    name: "Renewable Energy Financing (Canada)",
    categoryCode: "CA_ADDITIONAL_PROGRAMS",
    description:
      "Clean and renewable energy project financing. Availability and incentives vary by province/territory and effective date.",
  },
  {
    code: "CA_ADD_SPECIALIZED_GOV",
    name: "Specialized Government-Backed Financing (Canada)",
    categoryCode: "CA_ADDITIONAL_PROGRAMS",
    description:
      "Specialized federal and regional government-backed loan programs. Confirm active effective dates and geographic eligibility.",
  },
  {
    code: "CA_ADD_CPACE",
    name: "C-PACE (Where Available & Applicable)",
    categoryCode: "CA_ADDITIONAL_PROGRAMS",
    description:
      "Commercial Property Assessed Clean Energy financing where enabled by local province/municipality. Not available in all provinces or territories.",
  },
];

const CANADIAN_LOAN_PRODUCT_CODES = CANADIAN_LOAN_PRODUCTS.map((p) => p.code);

module.exports = {
  COUNTRIES,
  CANADIAN_PROVINCES_TERRITORIES,
  US_STATES,
  CANADIAN_LOAN_CATEGORIES,
  CANADIAN_LOAN_PRODUCTS,
  CANADIAN_LOAN_PRODUCT_CODES,
};
