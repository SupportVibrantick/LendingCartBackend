// Type definitions for the LoanApplication page.
// These types are exported and consumed by sibling modules in this folder
// as well as by the main LoanApplication.tsx orchestrator.

import type { ReactNode } from "react";
import type { ResidentialBorrowerFields, RealEstateOwnedEntry, RecentlySoldPropertyEntry } from "../../lib/residentialBorrower";
import type {
  EntityAnnualFinancials,
  ResidentialFinancials,
} from "../../lib/residentialFinancials";

export interface Borrower extends ResidentialBorrowerFields {
  name: string;
  entityName: string;
  phone: string;
  email: string;
  employer: string;
  dob: string;
  ssn: string;
  creditScore: string;
  address: string;
  city: string;
  state: string;
  mailingAddress: string;
}

export interface CoBorrower extends Borrower {
  id: number;

  // Financial
  currentMarketValue: string;
  purchasePrice: string;
  interestRate: string;
  noi: string;
  totalAssets: string;
  totalLiabilities: string;
}

export interface FormDataType {
  borrower: Borrower;
  coBorrowers: CoBorrower[];
  loanRequest: {
    purpose: string;
    subPurpose: string;
    amount: string;
    interestRate: string;
    sellerFinancing: string;
    sellerNoteAmount: string;
    estimatedClosingDate: string;
    rateType: string;
    brokerPoints: string;
    amortization: string;
    currentMarketValue: string;
    currentLoanBalance: string;
    purchasePrice: string;
    purchaseDate: string;
    totalAssets: string;
    totalLiabilities: string;
    afterRepairValue: string;
    rehabCost: string;
    constructionCost: string;

    propertyType: string;
    subPropertyType: string;
    collateralType: string;
    additionalCollateral: string[];
    privateSale: boolean;
    vendorName: string;
    vendorPhone: string;
    recourse: string;
    businessAddress: string;
    city: string;
    state: string;
    zip: string;
    numberOfUnits: string;
    downPayment: string;
    useOfFunds: string;
    exitStrategy: string;
    buildToRentOrSell: "" | "BUILD_TO_RENT" | "BUILD_TO_SELL";
  };
  loanTermIncome: {
    loanTerm: string;
    monthlyRent: string;
    grossRevenueActual: string;
    grossRevenueProforma: string;
    noiActual: string;
    noiProforma: string;
    annualTaxes: string;
    floodZone: string;
    insurancePremium: string;
    hoaDues: string;
  };
  entity: {
    legalName: string;
    entityType: string;
    dba: string;
    formationDate: string;
    yearsInBusiness: string;
    ebitdaWithNoi: string;
    naicsCode: string;
    goodwillAmount: string;
    inventoryIncluded: boolean;
    inventoryValue: string;
    equipmentIncluded: boolean;
    equipmentValue: string;
  };
  financials: ResidentialFinancials;
  entityAnnualFinancials: EntityAnnualFinancials;
  workingWithMortgageBroker: "" | "yes" | "no";
  referringBroker: {
    email: string;
    firstName: string;
    lastName: string;
    companyName: string;
    phone: string;
  };
}

export type LoanCategory =
  | "CA_CRE"
  | "CA_BUSINESS"
  | "CA_CONSTRUCTION"
  | "CA_MULTIFAMILY_CMHC"
  | "CA_ABL"
  | "CA_EQUIPMENT"
  | "CA_ALTERNATIVE_PRIVATE"
  | "CA_ADDITIONAL_PROGRAMS"
  | "";

export type LoanApplicationMode = "create" | "update";

export type LoanApplicationPortal = "broker" | "loanOfficer";

/**
 * Step label inserted when the public-embed flow surfaces the
 * "Are you a broker or working with one?" tab. Broker dashboard never
 * uses this step; only the embedded / public-embed form does.
 */
export const CO_BROKER_BORROWER_INFO_STEP = "Broker / Co-Broker Information";

export type LoanApplicationProps = {
  mode?: LoanApplicationMode;
  portal?: LoanApplicationPortal;
  embedded?: boolean;
  publicEmbed?: boolean;
  editApplicationId?: string;
  initialFormData?: FormDataType;
  initialSelectedProduct?: string;
  initialSelectedCategory?: LoanCategory;
  initialDynamicFormData?: Record<string, any>;
  initialCreditAuthorizationConsent?: boolean;
  onUpdateSuccess?: (submissionId?: string) => void;
  onPublicSubmitSuccess?: (submissionId?: string) => void;
  /** Embedded-only — called with the error message when a public submit fails. */
  onPublicSubmitError?: (message: string) => void;
  /** Embedded-only — broker org id (used to route the public-embed submit). */
  brokerOrgId?: string | null;
  /** Embedded-only — ref code from a public share link. */
  publicLinkRef?: string | null;
  /** Embedded-only — portal hint for share links ("BROKER" or "LOAN_OFFICER"). */
  publicSourcePortal?: "BROKER" | "LOAN_OFFICER" | null;
  /** Embedded-only — if true, surface the "are you a broker?" step. */
  showCoBrokerBorrowerInformationTab?: boolean;
  /** Broker plan loan categories (RESIDENTIAL_1_4, …). Empty = show all. */
  allowedLoanCategories?: string[];
  /** Broker plan loan product codes. Empty = no extra type filter. */
  allowedLoanTypes?: string[];
  /** Pro+ / fee-agreement pack: show optional Fee Agreement step. */
  feeAgreementEnabled?: boolean;
  reviewCaptchaSlot?: ReactNode;
  recaptchaToken?: string | null;
};

// Re-export so consumers can grab the underlying borrower types from this module.
export type { ResidentialBorrowerFields, RealEstateOwnedEntry, RecentlySoldPropertyEntry };
