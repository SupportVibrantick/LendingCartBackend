/** Display helpers mirrored from loan-ai Pricing (marketing site). */

export const YEARLY_SAVE_PERCENT = 20;

export const LOAN_CATEGORY_CHILDREN: Record<string, string[]> = {
  "1-4 unit Residential": [
    "Bridge Loans",
    "Fix & Flip Loans",
    "DSCR Loans",
    "Construction Loans",
    "Rental portfolio Loans",
  ],
  "CRE & Multifamily": [
    "Bridge Loans",
    "Value Add Property Loans",
    "Construction Loans",
    "CRE Permanent Loans",
    "Conventional Loans",
    "CMBS Loans",
    "Agency Loans for Multifamily",
    "C-Pace Loans",
    "Mezzanine & Preferred Equity",
  ],
  "SBA & USDA Loans": [
    "SBA 7(a) Express",
    "SBA 7(a) Business Acquisition",
    "SBA 7(a) Equipment Finance",
    "SBA 7(a) Working Capital",
    "SBA 7(a) Real Estate + Construction",
    "SBA 504 Real Estate + Business",
    "SBA 504 Real Estate Construction",
    "USDA Business & Industry",
  ],
  "Asset-Based Lending": [
    "Equipment Finance",
    "Accounts Receivable Finance",
    "Accounts Payable Finance",
    "Purchase Order Finance",
  ],
};

export type DisplayBilling = "MONTHLY" | "YEARLY";

export type PricingPackage = {
  id: string;
  name: string;
  code: string;
  priceMonthly: number;
  priceYearly?: number | null;
  priceYearlyMonthly?: number | null;
  isPopular?: boolean;
  badge?: string | null;
  features?: unknown;
  featureGroups?: Array<{
    heading?: string | null;
    variant?: string;
    items?: unknown[];
  }>;
  includedUsers?: number;
  maxUsers?: number;
  extraUserPrice?: number;
};

export type PricingAddOn = {
  code: string;
  name: string;
  priceMonthly?: number;
  priceYearlyMonthly?: number | null;
  quantityBased?: boolean;
  isPurchasable?: boolean;
  includedInPackageCodes?: string[];
  availableForPackageCodes?: string[];
  priceByPackage?: Record<
    string,
    | number
    | {
        monthly?: number;
        yearly?: number;
        MONTHLY?: number;
        YEARLY?: number;
      }
  >;
  note?: string | null;
};

export type FeatureItem = {
  label: string;
  children: string[];
  description?: string | null;
};

export type FeatureGroup = {
  heading: string | null;
  variant: "highlight" | "default" | string;
  items: FeatureItem[];
};

/** Hover copy for plan feature rows on Plan & Add-ons / Pricing cards. */
export const FEATURE_DESCRIPTIONS: Record<string, string> = {
  "Broker Portal":
    "Run your brokerage from one dashboard — pipeline, clients, docs, and team tools.",
  "Unlimited Borrowers":
    "Add as many borrowers as you need with no per-borrower seat limits.",
  "Unlimited Client Portals":
    "Give each borrower a branded portal to upload docs and track status.",
  "Web-Based Loan Application":
    "Collect complete loan applications online with guided, web-based forms.",
  "Loan Pipeline & Dashboard":
    "Track every deal from intake to funding with a clear pipeline view.",
  "Performance Dashboard":
    "Monitor volume, conversion, and team performance at a glance.",
  "Loan Status & Doc Upload Portal":
    "Borrowers see live loan status and can upload required documents anytime.",
  "1-4 unit Residential":
    "Originate bridge, fix & flip, DSCR, construction, and rental portfolio loans.",
  "Lender Matching Tool":
    "Match deals to lenders based on product fit, terms, and your network.",
  "Custom Document Types":
    "Define the exact document checklist your brokerage needs per product.",
  "Document Activity Timeline":
    "See every upload, request, and send in a clear activity history.",
  "Co-Broker Portals":
    "Invite co-brokers to submit and collaborate on deals in your workspace.",
  "Loan Officer Portals":
    "Give loan officers a focused portal for their assigned pipeline and tasks.",
  "CRE & Multifamily":
    "Unlock commercial real estate and multifamily loan products for your team.",
  "Commission Tracking":
    "Track deal commissions and payouts across officers and co-brokers.",
  "Internal Chat (Lenders/Clients)":
    "Message clients, lenders, and your team in-context on each loan.",
  "Pre-Underwriting Checklist":
    "Standardize deal readiness with a pre-underwriting checklist before send-out.",
  "Auto Deal Summary (PDF for lenders)":
    "Generate a lender-ready deal summary PDF automatically from application data.",
  "Fee Agreement & Term Sheet":
    "Create and send fee agreements and term sheets from the deal workspace.",
  "Advanced CRM Integration":
    "Sync contacts, pipelines, and deal activity with GoHighLevel CRM.",
  "Advanced Calendar Sync":
    "Keep appointments and follow-ups aligned with your GHL calendar.",
  "Websites & Funnels Builder":
    "Build broker websites and lead funnels without leaving your GHL stack.",
  "Email & SMS Marketing Campaigns":
    "Run email and SMS campaigns to nurture leads and past clients.",
  "Priority Support":
    "Get faster response times and priority help from the support team.",
  "SBA & USDA Loans":
    "Originate SBA 7(a), SBA 504, and USDA Business & Industry loan products.",
  "Asset-Based Lending":
    "Offer equipment, AR/AP, and purchase-order financing products.",
  "Lender Marketplace":
    "Discover and connect with lenders beyond your existing network.",
  "Add Your Own Lenders":
    "Bring your preferred lenders into the platform and manage connections.",
  "Auto-Forward Docs (Client/Lenders)":
    "Automatically route documents between clients and lenders as deals progress.",
  "White Label":
    "Brand the broker portal and client experience with your company identity.",
  "Auto Follow-up (Clients/Lenders)":
    "Automate reminders and follow-ups so deals keep moving without manual chasing.",
  "Advanced CRM & Calendar Integration":
    "Full GHL CRM + calendar sync for high-volume brokerages.",
  "Social Media Integration & Campaigns":
    "Publish and manage social campaigns from your GHL growth suite.",
  "Email & SMS (Pre-Built Campaigns)":
    "Launch ready-made email and SMS sequences for common brokerage workflows.",
  "Advanced Workflow Automation":
    "Automate multi-step workflows across CRM, messaging, and deal stages.",
  "Unlimited Websites & Funnels":
    "Create unlimited marketing sites and funnels for campaigns and partners.",
  "Unlimited Webinars + Funnels":
    "Host webinars and connect them to conversion funnels without limits.",
  "Unlimited Sub-Domains":
    "Use unlimited sub-domains for branded landing pages and campaigns.",
  "AI Appointment Setup Agent":
    "Let AI help schedule and confirm appointments with prospects.",
  "Voice AI Agents (Inbound & Outbound)":
    "Deploy voice AI agents for inbound and outbound borrower or lead calls.",
  "Onboarding Assistance":
    "Get hands-on help configuring your Elite workspace and GHL growth tools.",
  "Bridge Loans": "Short-term financing to bridge acquisition or rehab needs.",
  "Fix & Flip Loans": "Financing tailored for purchase-rehab-resale strategies.",
  "DSCR Loans": "Qualify investment properties using debt-service coverage ratios.",
  "Construction Loans": "Fund ground-up or renovation construction projects.",
  "Rental portfolio Loans": "Finance or refinance multi-property rental portfolios.",
  "Value Add Property Loans":
    "Capital for properties being improved to increase NOI and value.",
  "CRE Permanent Loans": "Long-term permanent financing for stabilized CRE assets.",
  "Conventional Loans": "Standard conventional CRE financing options.",
  "CMBS Loans": "Commercial mortgage-backed securities financing for larger assets.",
  "Agency Loans for Multifamily":
    "Agency multifamily financing options for qualifying properties.",
  "C-Pace Loans": "Property assessed clean energy financing for eligible improvements.",
  "Mezzanine & Preferred Equity":
    "Structured capital solutions between senior debt and common equity.",
  "SBA 7(a) Express": "Faster SBA 7(a) Express financing for eligible small businesses.",
  "SBA 7(a) Business Acquisition":
    "SBA 7(a) financing to acquire an existing business.",
  "SBA 7(a) Equipment Finance": "SBA 7(a) funding for business equipment purchases.",
  "SBA 7(a) Working Capital": "SBA 7(a) working capital for operations and growth.",
  "SBA 7(a) Real Estate + Construction":
    "SBA 7(a) for owner-occupied real estate and construction needs.",
  "SBA 504 Real Estate + Business":
    "SBA 504 structure for major fixed assets and expansion.",
  "SBA 504 Real Estate Construction":
    "SBA 504 financing focused on real estate construction projects.",
  "USDA Business & Industry":
    "USDA B&I loans for eligible rural business financing.",
  "Equipment Finance": "Finance machinery and equipment against asset value.",
  "Accounts Receivable Finance":
    "Unlock working capital from outstanding customer invoices.",
  "Accounts Payable Finance":
    "Optimize supplier payments and cash flow with AP financing.",
  "Purchase Order Finance":
    "Fund purchase orders so you can fulfill large customer orders.",
};

export function getFeatureDescription(label?: string | null): string | null {
  const key = String(label || "").trim();
  if (!key) return null;
  return FEATURE_DESCRIPTIONS[key] || FEATURE_DESCRIPTIONS[key.replace(/\s+/g, " ")] || null;
}

export function formatPrice(value: number | null | undefined) {
  const num = Number(value);
  if (Number.isNaN(num)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function getAccent(code?: string | null) {
  const key = String(code || "").toUpperCase();
  const map: Record<
    string,
    { ring: string; badge: string; price: string; cta: string; primary: string }
  > = {
    BASIC: {
      ring: "border-slate-200",
      badge: "bg-slate-100 text-slate-600",
      price: "text-slate-900",
      cta: "border border-slate-900 bg-white text-slate-900 hover:bg-slate-50",
      primary:
        "bg-gradient-to-r from-[#4B83FF] to-blue-600 text-white shadow-[0_8px_28px_rgba(75,131,255,0.35)] hover:shadow-[0_10px_36px_rgba(75,131,255,0.45)]",
    },
    STARTER: {
      ring: "border-slate-200",
      badge: "bg-slate-100 text-slate-600",
      price: "text-slate-900",
      cta: "border border-slate-900 bg-white text-slate-900 hover:bg-slate-50",
      primary:
        "bg-gradient-to-r from-[#4B83FF] to-blue-600 text-white shadow-[0_8px_28px_rgba(75,131,255,0.35)] hover:shadow-[0_10px_36px_rgba(75,131,255,0.45)]",
    },
    PRO: {
      ring: "border-[#4B83FF]/50 shadow-[0_0_40px_rgba(75,131,255,0.15)]",
      badge: "bg-[#4B83FF] text-white",
      price: "text-slate-900",
      cta: "bg-[#4B83FF] text-white hover:bg-[#3a6fe0]",
      primary:
        "bg-gradient-to-r from-[#4B83FF] to-indigo-500 text-white shadow-[0_8px_28px_rgba(75,131,255,0.4)] hover:shadow-[0_12px_40px_rgba(75,131,255,0.55)]",
    },
    ELITE: {
      ring: "border-emerald-400/40 shadow-[0_0_40px_rgba(16,185,129,0.12)]",
      badge: "bg-emerald-500 text-white",
      price: "text-slate-900",
      cta: "bg-emerald-500 text-white hover:bg-emerald-600",
      primary:
        "bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-900 shadow-[0_8px_28px_rgba(251,191,36,0.35)] hover:shadow-[0_12px_40px_rgba(251,191,36,0.5)]",
    },
  };
  return map[key] || map.BASIC;
}

function normalizeFeatureItem(item: unknown): FeatureItem | null {
  if (item == null) return null;
  if (typeof item === "string") {
    const label = item.trim();
    if (!label) return null;
    const baseLabel = label.replace(/\s*\([^)]*\)\s*$/, "").trim();
    const children =
      LOAN_CATEGORY_CHILDREN[baseLabel] || LOAN_CATEGORY_CHILDREN[label] || [];
    const resolvedLabel = children.length ? baseLabel : label;
    return {
      label: resolvedLabel,
      children,
      description: getFeatureDescription(resolvedLabel),
    };
  }
  if (typeof item === "object") {
    const obj = item as Record<string, unknown>;
    const label = String(obj.label || obj.name || obj.title || "").trim();
    if (!label) return null;
    const rawChildren = obj.children || obj.items || obj.subItems || [];
    let children = Array.isArray(rawChildren)
      ? rawChildren.map((child) => String(child).trim()).filter(Boolean)
      : [];
    if (!children.length) children = LOAN_CATEGORY_CHILDREN[label] || [];
    const explicit =
      typeof obj.description === "string" ? obj.description.trim() : "";
    return {
      label,
      children,
      description: explicit || getFeatureDescription(label),
    };
  }
  return null;
}

export function normalizeFeatureGroups(pkg: PricingPackage): FeatureGroup[] {
  const notNull = (
    item: FeatureItem | null,
  ): item is FeatureItem => item != null;

  if (Array.isArray(pkg?.featureGroups) && pkg.featureGroups.length > 0) {
    return pkg.featureGroups
      .map((group) => ({
        heading: group?.heading ? String(group.heading).trim() : null,
        variant: group?.variant === "highlight" ? "highlight" : "default",
        items: Array.isArray(group?.items)
          ? group.items.map(normalizeFeatureItem).filter(notNull)
          : [],
      }))
      .filter((group) => group.items.length > 0);
  }

  const features = Array.isArray(pkg?.features)
    ? pkg.features.filter(Boolean)
    : typeof pkg?.features === "string" && pkg.features.trim()
      ? pkg.features.includes("\n")
        ? pkg.features
            .split("\n")
            .map((item) => item.trim())
            .filter(Boolean)
        : pkg.features
            .split(/[,;|]/)
            .map((item) => item.trim())
            .filter(Boolean)
      : [];

  if (!features.length) return [];
  return [
    {
      heading: null,
      variant: "default",
      items: features.map(normalizeFeatureItem).filter(notNull),
    },
  ];
}

export function getDisplayPrice(
  pkg: PricingPackage,
  billingCycle: DisplayBilling,
) {
  if (billingCycle === "YEARLY" && pkg.priceYearly != null) {
    const yearlyTotal = Number(pkg.priceYearly);
    const monthlyEquivalent =
      pkg.priceYearlyMonthly != null &&
      Number.isFinite(Number(pkg.priceYearlyMonthly))
        ? Number(pkg.priceYearlyMonthly)
        : Math.round(yearlyTotal / 12);
    return {
      amount: monthlyEquivalent,
      suffix: "/ month",
      billingLabel: "Billed yearly",
      billedToday: yearlyTotal,
    };
  }

  return {
    amount: Number(pkg.priceMonthly) || 0,
    suffix: "/ month",
    billingLabel: "Billed monthly",
    billedToday: null as number | null,
  };
}

export function isQuantityAddOn(addOnOrCode: PricingAddOn | string | undefined) {
  if (!addOnOrCode) return false;
  if (typeof addOnOrCode === "string") {
    return String(addOnOrCode).toUpperCase() === "EXTRA_USER";
  }
  if (addOnOrCode.quantityBased) return true;
  return String(addOnOrCode.code || "").toUpperCase() === "EXTRA_USER";
}

export function resolveAddOnPriceForPackage(
  addOn: PricingAddOn,
  packageCode: string | null | undefined,
  billingCycle: DisplayBilling = "MONTHLY",
) {
  const pkgCode = String(packageCode || "").toUpperCase();
  const isYearly = billingCycle === "YEARLY";
  const byPkg = addOn?.priceByPackage;

  if (byPkg && typeof byPkg === "object" && pkgCode && byPkg[pkgCode] != null) {
    const entry = byPkg[pkgCode];
    if (entry != null && typeof entry === "object" && !Array.isArray(entry)) {
      const priced = isYearly
        ? entry.yearly ?? (entry as { YEARLY?: number }).YEARLY
        : entry.monthly ?? (entry as { MONTHLY?: number }).MONTHLY;
      if (priced != null && Number.isFinite(Number(priced))) {
        return Number(priced);
      }
    }
    const legacy = Number(entry);
    if (Number.isFinite(legacy)) return legacy;
  }

  if (isYearly) {
    const yearly = Number(addOn?.priceYearlyMonthly);
    if (Number.isFinite(yearly)) return yearly;
  }
  return Number(addOn?.priceMonthly || 0);
}

const PACKAGE_RANK: Record<string, number> = {
  BASIC: 1,
  STARTER: 1,
  PRO: 2,
  ELITE: 3,
};

export function packageRank(code?: string | null) {
  return PACKAGE_RANK[String(code || "").trim().toUpperCase()] || 0;
}

/** Starter/BASIC → Pro/Elite, Pro → Elite */
export function canUpgradePackage(
  fromCode?: string | null,
  toCode?: string | null,
) {
  return packageRank(toCode) > packageRank(fromCode);
}

export function filterAddOnsForPackage(
  addOns: PricingAddOn[],
  packageCode: string | null | undefined,
  billingCycle: DisplayBilling = "MONTHLY",
) {
  const pkgCode = String(packageCode || "").toUpperCase();
  return (addOns || [])
    .filter((addOn) => {
      if (addOn.isPurchasable === false) return false;
      const included = addOn.includedInPackageCodes || [];
      if (included.some((code) => String(code).toUpperCase() === pkgCode)) {
        return false;
      }
      const availableFor = addOn.availableForPackageCodes || [];
      if (availableFor.length > 0) {
        return availableFor.some(
          (code) => String(code).toUpperCase() === pkgCode,
        );
      }
      return true;
    })
    .map((addOn) => ({
      ...addOn,
      priceMonthly: resolveAddOnPriceForPackage(
        addOn,
        packageCode,
        billingCycle,
      ),
    }));
}
