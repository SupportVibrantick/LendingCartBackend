/** Hover copy for plan feature rows on Pricing cards. */

export const FEATURE_DESCRIPTIONS = {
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

export function getFeatureDescription(label) {
  const key = String(label || "").trim();
  if (!key) return null;
  return FEATURE_DESCRIPTIONS[key] || null;
}
