import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import { useNavigate, useSearchParams } from "react-router";
import {
  Building2,
  Calculator,
  HomeIcon,
  Landmark,
  Percent,
  Settings,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useBrokerEntitlements } from "../../lib/brokerEntitlements";
import { hasPermission } from "../../lib/brokerPermissions";
import LoanCategoryUpgradeModal, {
  canPurchaseCategoryUpgrade,
} from "../../components/loanApplication/LoanCategoryUpgradeModal";
import {
  ALL_LOAN_CATEGORIES,
  getLoanCategoryPlanTag,
  isLoanCategoryAllowed,
} from "./loanCategoryAccess";

import {
  createSbaEntityDefaults,
  isSba7aAcquisitionProduct,
  isSbaRealEstateCollateralProduct,
  isSbaBase44Product,
  SBA_BUSINESS_INDUSTRY_TYPES,
} from "../../lib/sba7aAcquisition";
import {
  isAblBase44Product,
  isEquipmentFinanceProduct,
  showAblBase44PurchasePrice,
  showEquipmentFinanceMarketValue,
} from "../../lib/ablBase44";
import { isBase44BusinessCollateralProduct } from "../../lib/base44BusinessCollateral";
import {
  revokePendingDocumentPreview,
  type PendingApplicationDocument,
} from "../../lib/applicationDocumentTypes";
import { uploadPendingApplicationDocuments } from "../../lib/uploadApplicationDocuments";
import {
  createResidentialFinancialsDefaults,
  createEntityAnnualFinancialsDefaults,
  appendResidentialFinancialsSubmission,
  appendEntityAnnualFinancialsSubmission,
  detachLegacyEntityAnnualFromFinancials,
  type EntityAnnualFinancials,
  type ResidentialFinancials,
} from "../../lib/residentialFinancials";
import {
  createEmptyRealEstateProperty,
  createEmptyRecentlySoldProperty,
  createResidentialBorrowerDefaults,
  appendResidentialBorrowerSubmission,
  countUnansweredDeclarations,
  type RealEstateOwnedEntry,
  type RecentlySoldPropertyEntry,
  type ResidentialBorrowerFields,
} from "../../lib/residentialBorrower";
import {
  buildResidentialReviewSections,
  type ReviewValidationIssue,
} from "../../lib/residentialReviewHelpers";
import { resolveCanonicalLoanProductCode } from "../../lib/canonicalLoanProducts";
import LoanDateField from "../../components/form/LoanDateField";
import LoanApplicationStepper from "../../components/loanApplication/LoanApplicationStepper";
import ShareClientApplicationLink from "../../components/loanPipeline/ShareClientApplicationLink";
import ResidentialBorrowerPanel from "../../components/loanApplication/ResidentialBorrowerPanel";
import ResidentialFinancialsStep from "../../components/loanApplication/ResidentialFinancialsStep";
import ResidentialDocumentsStep from "../../components/loanApplication/ResidentialDocumentsStep";
import ResidentialReviewStep from "../../components/loanApplication/ResidentialReviewStep";
import LoanApplicationFeeAgreementStep, {
  EMPTY_FEE_AGREEMENT_DRAFT,
  validateOptionalFeeAgreementDraft,
  type FeeAgreementDraft,
} from "../../components/loanApplication/LoanApplicationFeeAgreementStep";
import Sba7aEntityFields from "../../components/loanApplication/Sba7aEntityFields";
import AblEntityFields from "../../components/loanApplication/AblEntityFields";
import AddCollateralChips from "../../components/loanApplication/AddCollateralChips";
import SaleDetailsCard from "../../components/loanApplication/SaleDetailsCard";
import { IoArrowBack } from "react-icons/io5";
import { IoIosArrowBack } from "react-icons/io";
import { MdDeleteForever } from "react-icons/md";

import {
  ALL_LOAN_PURPOSES,
  CATEGORY_LOAN_TYPES,
  CONSTRUCTION_LOAN_TYPES,
  CRE_RESIDENTIAL_LIKE_LOAN_TYPES,
  ENTITY_TYPE_OPTIONS,
  LOAN_PURPOSE_MAP,
  LOAN_SUB_PURPOSE_MAP,
  LOAN_TOP_PURPOSE_MAP,
  OPTIONAL_LOAN_REQUEST_KEYS,
  ORIGINAL_PURCHASE_DATE_WITH_AMORTIZATION_PURPOSES,
  PRODUCT_LABELS,
  PROPERTY_TYPE_MAP,
  PURCHASE_DATE_WITH_AMORTIZATION_LOAN_TYPES,
  PURCHASE_DATE_WITH_AMORTIZATION_PURPOSES,
  RESIDENTIAL_1_4_PROPERTY_TYPES,
  RESIDENTIAL_MARKET_VALUE_PURPOSES,
  RESIDENTIAL_PURCHASE_PRICE_PURPOSES,
  US_STATES,
} from "./constants";
import {
  formatCurrency,
  formatSSN,
  formatUSPhone,
  metricToNumber,
  toNumber,
} from "./formatters";
import {
  computeLoanMetrics,
  getCoBorrowerSummaries,
} from "./calculations";
import {
  getAblCollateralTypeOptions,
  getDefaultRateTypeForProduct,
  getSbaCollateralTypeLabel,
  getSbaCollateralTypeOptions,
  isAblCollateralProduct,
  isConstructionPurchase,
  isProductAllowedInCategory,
  isSbaUsdaCollateralProduct,
  resolveCategoryLoanProducts,
  isEquipmentLoanProduct,
  showConstructionCostLable,
  showEquityDownPaymentBlock,
  showExitStrategy,
  showPrivateDetails,
  showValuationCostEquity,
  showValuationEquityBlock,
} from "./productRules";
import { validateFieldValue } from "./validation";
import { getRuleForKey, validateValue } from "./liveValidation";
import { withBorrowerNameFields } from "./submission";
import {
  clearApplicationDraft,
  getApplicationDraftKey,
  isMeaningfulApplicationDraft,
  loadApplicationDraft,
  mergeApplicationFormData,
  toSerializableDraftPayload,
  useLoanApplicationAutosave,
} from "./applicationDraft";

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

import {
  CANADIAN_CATEGORY_LABELS,
  CANADIAN_CATEGORY_CODES,
  formatCAD,
  formatCanadianPostalCode,
} from "./canadianConstants";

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

/* ================= HELPERS ================= */
const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";

const BRIDGE_LOAN_TYPES = new Set(["BRIDGE_LOAN", "BRIDGE_LOAN_1_TO_4_UNITS"]);
const BRIDGE_PURCHASE_PURPOSE = "Purchase/Acquisition";
const BRIDGE_ORIGINAL_PURCHASE_DATE_PURPOSES = new Set([
  "Refinance (Rate & Term)",
  "Cash Out Refinance",
]);
const BRIDGE_CONSTRUCTION_COMPLETION_PURPOSE = "Construction Completion";

const FIX_AND_FLIP_LOAN_TYPES = new Set(["FIX_AND_FLIP_LOAN_1_TO_4_UNITS"]);
const FIX_AND_FLIP_PURCHASE_REHAB_PURPOSE = "Purchase & Rehab";
const FIX_AND_FLIP_REFINANCE_REHAB_PURPOSE = "Refinance & Rehab";

const MEZZANINE_LOAN_TYPES = new Set(["MEZZANINE_FINANCE"]);
const MEZZANINE_ACQUISITION_BRIDGE_PURPOSE = "Acquisition Bridge";

const isBridgePurchaseAcquisition = (product: string, purpose: string) =>
  BRIDGE_LOAN_TYPES.has(product) && purpose === BRIDGE_PURCHASE_PURPOSE;

const isBridgeOriginalPurchaseDate = (product: string, purpose: string) =>
  BRIDGE_LOAN_TYPES.has(product) &&
  BRIDGE_ORIGINAL_PURCHASE_DATE_PURPOSES.has(purpose);

const isBridgeConstructionCompletion = (product: string, purpose: string) =>
  BRIDGE_LOAN_TYPES.has(product) &&
  purpose === BRIDGE_CONSTRUCTION_COMPLETION_PURPOSE;

const isConstructionLoanType = (product: string) =>
  CONSTRUCTION_LOAN_TYPES.has(product);

const isMezzanineLoanType = (product: string) =>
  MEZZANINE_LOAN_TYPES.has(product);

const isMezzanineAcquisitionBridge = (product: string, purpose: string) =>
  isMezzanineLoanType(product) &&
  purpose === MEZZANINE_ACQUISITION_BRIDGE_PURPOSE;

const SBA_7A_ACQUISITION_PURCHASE_DATE_PURPOSES = new Set([
  "Purchase/Acquisition",
  "Franchise Purchase",
]);

const isSba7aAcquisitionPurchaseDate = (product: string, purpose: string) =>
  product === "SBA_7A_BUSINESS_ACQUISITION" &&
  SBA_7A_ACQUISITION_PURCHASE_DATE_PURPOSES.has(purpose);

const isSba7aAcquisitionNonPurchase = (product: string, purpose: string) =>
  product === "SBA_7A_BUSINESS_ACQUISITION" &&
  Boolean(purpose?.trim()) &&
  !SBA_7A_ACQUISITION_PURCHASE_DATE_PURPOSES.has(purpose);

const SBA_7A_WORKING_CAPITAL_PURCHASE_DATE_PURPOSES = new Set([
  "Inventory Purchase",
]);

const SBA_7A_WORKING_CAPITAL_ORIGINAL_PURCHASE_DATE_PURPOSES = new Set([
  "Debt Consolidation",
]);

const isSba7aWorkingCapitalOriginalPurchaseDate = (
  product: string,
  purpose: string,
) =>
  product === "SBA_7A_WORKING_CAPITAL" &&
  SBA_7A_WORKING_CAPITAL_ORIGINAL_PURCHASE_DATE_PURPOSES.has(purpose);

const isSba7aWorkingCapitalLoanRequestDate = (
  product: string,
  purpose: string,
) =>
  product === "SBA_7A_WORKING_CAPITAL" &&
  (SBA_7A_WORKING_CAPITAL_PURCHASE_DATE_PURPOSES.has(purpose) ||
    SBA_7A_WORKING_CAPITAL_ORIGINAL_PURCHASE_DATE_PURPOSES.has(purpose));

const isSba7aWorkingCapitalNonPurchase = (product: string, purpose: string) =>
  product === "SBA_7A_WORKING_CAPITAL" &&
  Boolean(purpose?.trim()) &&
  !isSba7aWorkingCapitalLoanRequestDate(product, purpose);

const SBA_7A_EQUIPMENT_ORIGINAL_PURCHASE_DATE_PURPOSES = new Set([
  "Refinance Existing Equipment",
]);

const isSba7aEquipmentOriginalPurchaseDate = (
  product: string,
  purpose: string,
) =>
  product === "SBA_7A_EQUIPMENT_PURCHASE" &&
  SBA_7A_EQUIPMENT_ORIGINAL_PURCHASE_DATE_PURPOSES.has(purpose);

const isSba7aEquipmentLoanRequestDate = (product: string, purpose: string) =>
  product === "SBA_7A_EQUIPMENT_PURCHASE" &&
  SBA_7A_EQUIPMENT_ORIGINAL_PURCHASE_DATE_PURPOSES.has(purpose);

const isSba7aEquipmentNonPurchase = (product: string, purpose: string) =>
  product === "SBA_7A_EQUIPMENT_PURCHASE" &&
  Boolean(purpose?.trim()) &&
  !isSba7aEquipmentLoanRequestDate(product, purpose);

const EQUIPMENT_FINANCE_PURCHASE_DATE_PURPOSES = new Set([
  "New Equipment Purchase",
  "Used Equipment Purchase",
]);

const EQUIPMENT_FINANCE_ORIGINAL_PURCHASE_DATE_PURPOSES = new Set([
  "Refinance/Consolidation",
]);

const isEquipmentFinanceOriginalPurchaseDate = (
  product: string,
  purpose: string,
) =>
  product === "EQUIPMENT_FINANCE" &&
  EQUIPMENT_FINANCE_ORIGINAL_PURCHASE_DATE_PURPOSES.has(purpose);

const isEquipmentFinanceLoanRequestDate = (product: string, purpose: string) =>
  product === "EQUIPMENT_FINANCE" &&
  (EQUIPMENT_FINANCE_PURCHASE_DATE_PURPOSES.has(purpose) ||
    EQUIPMENT_FINANCE_ORIGINAL_PURCHASE_DATE_PURPOSES.has(purpose));

const isEquipmentFinanceNonPurchase = (product: string, purpose: string) =>
  product === "EQUIPMENT_FINANCE" &&
  Boolean(purpose?.trim()) &&
  !isEquipmentFinanceLoanRequestDate(product, purpose);

const PURCHASE_ORDER_FINANCE_PURCHASE_DATE_PURPOSES = new Set<string>([]);
const PURCHASE_ORDER_FINANCE_ORIGINAL_PURCHASE_DATE_PURPOSES = new Set<string>(
  [],
);

const isPurchaseOrderFinanceLoanRequestDate = (
  product: string,
  purpose: string,
) =>
  product === "PURCHASE_ORDER_FINANCE" &&
  (PURCHASE_ORDER_FINANCE_PURCHASE_DATE_PURPOSES.has(purpose) ||
    PURCHASE_ORDER_FINANCE_ORIGINAL_PURCHASE_DATE_PURPOSES.has(purpose));

const isPurchaseOrderFinanceNonPurchase = (product: string, purpose: string) =>
  product === "PURCHASE_ORDER_FINANCE" &&
  Boolean(purpose?.trim()) &&
  !isPurchaseOrderFinanceLoanRequestDate(product, purpose);

const ACCOUNTS_RECEIVABLE_LOAN_TYPES = new Set([
  "ACCOUNTS_RECEIVABLE_FINANCE",
  "ACCOUNTS_RECEIVABLE",
]);

const ACCOUNTS_RECEIVABLE_PURCHASE_DATE_PURPOSES = new Set<string>([]);
const ACCOUNTS_RECEIVABLE_ORIGINAL_PURCHASE_DATE_PURPOSES = new Set<string>([]);

const isAccountsReceivableLoanRequestDate = (
  product: string,
  purpose: string,
) =>
  ACCOUNTS_RECEIVABLE_LOAN_TYPES.has(product) &&
  (ACCOUNTS_RECEIVABLE_PURCHASE_DATE_PURPOSES.has(purpose) ||
    ACCOUNTS_RECEIVABLE_ORIGINAL_PURCHASE_DATE_PURPOSES.has(purpose));

const isAccountsReceivableNonPurchase = (product: string, purpose: string) =>
  ACCOUNTS_RECEIVABLE_LOAN_TYPES.has(product) &&
  Boolean(purpose?.trim()) &&
  !isAccountsReceivableLoanRequestDate(product, purpose);

const ACCOUNTS_PAYABLE_PURCHASE_DATE_PURPOSES = new Set<string>([]);
const ACCOUNTS_PAYABLE_ORIGINAL_PURCHASE_DATE_PURPOSES = new Set<string>([]);

const isAccountsPayableLoanRequestDate = (product: string, purpose: string) =>
  product === "ACCOUNTS_PAYABLE_FINANCE" &&
  (ACCOUNTS_PAYABLE_PURCHASE_DATE_PURPOSES.has(purpose) ||
    ACCOUNTS_PAYABLE_ORIGINAL_PURCHASE_DATE_PURPOSES.has(purpose));

const isAccountsPayableNonPurchase = (product: string, purpose: string) =>
  product === "ACCOUNTS_PAYABLE_FINANCE" &&
  Boolean(purpose?.trim()) &&
  !isAccountsPayableLoanRequestDate(product, purpose);

const hidesLoanRequestAmortization = (product: string, purpose: string) =>
  isBridgeConstructionCompletion(product, purpose) ||
  isConstructionLoanType(product) ||
  (isMezzanineLoanType(product) &&
    !isMezzanineAcquisitionBridge(product, purpose)) ||
  isSba7aAcquisitionNonPurchase(product, purpose) ||
  isSba7aWorkingCapitalNonPurchase(product, purpose) ||
  isSba7aEquipmentNonPurchase(product, purpose) ||
  isEquipmentFinanceNonPurchase(product, purpose) ||
  isPurchaseOrderFinanceNonPurchase(product, purpose) ||
  isAccountsReceivableNonPurchase(product, purpose) ||
  isAccountsPayableNonPurchase(product, purpose);

const isFixAndFlipPurchaseRehab = (product: string, purpose: string) =>
  FIX_AND_FLIP_LOAN_TYPES.has(product) &&
  purpose === FIX_AND_FLIP_PURCHASE_REHAB_PURPOSE;

const isFixAndFlipRefinanceRehab = (product: string, purpose: string) =>
  FIX_AND_FLIP_LOAN_TYPES.has(product) &&
  purpose === FIX_AND_FLIP_REFINANCE_REHAB_PURPOSE;

const isCrePermanentRecapitalization = (product: string, purpose: string) =>
  product === "CRE_PERMANENT_LOAN" && purpose === "Recapitalization";

const AGENCY_MULTIFAMILY_NO_PURCHASE_DATE_PURPOSES = new Set([
  "Affordable Housing",
  "Supplement Loan",
]);

const isAgencyMultifamilyNoPurchaseDate = (product: string, purpose: string) =>
  product === "AGENCY_LOAN_MULTIFAMILY" &&
  AGENCY_MULTIFAMILY_NO_PURCHASE_DATE_PURPOSES.has(purpose);

const isPurchaseDateWithAmortization = (product: string, purpose: string) =>
  PURCHASE_DATE_WITH_AMORTIZATION_LOAN_TYPES.has(product) &&
  (PURCHASE_DATE_WITH_AMORTIZATION_PURPOSES.has(purpose) ||
    ORIGINAL_PURCHASE_DATE_WITH_AMORTIZATION_PURPOSES.has(purpose));

const isOriginalPurchaseDateWithAmortization = (
  product: string,
  purpose: string,
) =>
  PURCHASE_DATE_WITH_AMORTIZATION_LOAN_TYPES.has(product) &&
  ORIGINAL_PURCHASE_DATE_WITH_AMORTIZATION_PURPOSES.has(purpose);

const isLoanRequestOriginalPurchaseDate = (product: string, purpose: string) =>
  isBridgeOriginalPurchaseDate(product, purpose) ||
  isFixAndFlipRefinanceRehab(product, purpose) ||
  isOriginalPurchaseDateWithAmortization(product, purpose) ||
  isSba7aWorkingCapitalOriginalPurchaseDate(product, purpose) ||
  isSba7aEquipmentOriginalPurchaseDate(product, purpose) ||
  isEquipmentFinanceOriginalPurchaseDate(product, purpose);

const isBridgeLoanRequestDateField = (product: string, purpose: string) =>
  isBridgePurchaseAcquisition(product, purpose) ||
  isBridgeOriginalPurchaseDate(product, purpose);

const isLoanRequestPurchaseDateReplacesAmortization = (
  product: string,
  purpose: string,
) =>
  isBridgeLoanRequestDateField(product, purpose) ||
  isFixAndFlipPurchaseRehab(product, purpose) ||
  isFixAndFlipRefinanceRehab(product, purpose) ||
  isMezzanineAcquisitionBridge(product, purpose) ||
  isSba7aAcquisitionPurchaseDate(product, purpose) ||
  isSba7aWorkingCapitalLoanRequestDate(product, purpose) ||
  isSba7aEquipmentLoanRequestDate(product, purpose) ||
  isEquipmentFinanceLoanRequestDate(product, purpose);

const isLoanRequestPurchaseDateField = (product: string, purpose: string) =>
  isLoanRequestPurchaseDateReplacesAmortization(product, purpose) ||
  isPurchaseDateWithAmortization(product, purpose);

const shouldHidePropertyPurchaseDate = (product: string, purpose: string) =>
  isLoanRequestPurchaseDateField(product, purpose) ||
  hidesLoanRequestAmortization(product, purpose) ||
  isCrePermanentRecapitalization(product, purpose) ||
  isAgencyMultifamilyNoPurchaseDate(product, purpose);

const getLoanRequestPurchaseDateLabel = (product: string, purpose: string) =>
  isLoanRequestOriginalPurchaseDate(product, purpose)
    ? "Original Purchase Date"
    : "Purchase Date";

const RENTAL_PORTFOLIO_LOAN_TYPES = new Set([
  "RENTAL_PORTFOLIO",
  "RENTAL_PORTFOLIO_CRE",
]);

const isResidential14Category = (category: LoanCategory) =>
  category === "RESIDENTIAL_1_4";

const isCreResidentialLikeCategoryProduct = (
  category: LoanCategory,
  product: string,
) =>
  category === "CRE_MULTIFAMILY" &&
  CRE_RESIDENTIAL_LIKE_LOAN_TYPES.has(product);

const CRE_PERMANENT_LOAN_TYPE = "CRE_PERMANENT_LOAN";
const AGENCY_MULTIFAMILY_LOAN_TYPE = "AGENCY_LOAN_MULTIFAMILY";
const CMBS_LOAN_TYPE = "CMBS";
const MEZZANINE_FINANCE_LOAN_TYPE = "MEZZANINE_FINANCE";

const CRE_BASE44_LOAN_TYPES = new Set([
  CRE_PERMANENT_LOAN_TYPE,
  AGENCY_MULTIFAMILY_LOAN_TYPE,
  CMBS_LOAN_TYPE,
  MEZZANINE_FINANCE_LOAN_TYPE,
]);

const CRE_BASE44_EBITDA_LOAN_TYPES = new Set([
  CRE_PERMANENT_LOAN_TYPE,
  AGENCY_MULTIFAMILY_LOAN_TYPE,
  CMBS_LOAN_TYPE,
]);

const isCrePermanentProduct = (product: string) =>
  product === CRE_PERMANENT_LOAN_TYPE;

const isAgencyMultifamilyProduct = (product: string) =>
  product === AGENCY_MULTIFAMILY_LOAN_TYPE;

const isCreBase44Product = (product: string) =>
  CRE_BASE44_LOAN_TYPES.has(product);

const showCreBase44EntityEbitda = (product: string) =>
  CRE_BASE44_EBITDA_LOAN_TYPES.has(product);

const isConstructionLoanProduct = (product: string) =>
  product === "CONSTRUCTION_LOAN_1_TO_4_UNITS" ||
  product === "CONSTRUCTION_LOAN";

const showResidentialPropertyPurchasePrice = (
  product: string,
  purpose: string,
) =>
  RESIDENTIAL_PURCHASE_PRICE_PURPOSES.has(purpose) ||
  isBridgePurchaseAcquisition(product, purpose) ||
  isFixAndFlipPurchaseRehab(product, purpose) ||
  isConstructionLoanProduct(product) ||
  isMezzanineLoanType(product) ||
  isSba7aAcquisitionProduct(product) ||
  showAblBase44PurchasePrice(product, purpose) ||
  isSbaRealEstateCollateralProduct(product) ||
  (isCreBase44Product(product) && purpose === "Purchase/Acquisition");

const showResidentialPropertyConstructionCost = (product: string) =>
  isConstructionLoanProduct(product);

const showResidentialPropertyMarketValue = (product: string, purpose: string) =>
  RESIDENTIAL_MARKET_VALUE_PURPOSES.has(purpose) ||
  isBridgeOriginalPurchaseDate(product, purpose) ||
  isBridgeConstructionCompletion(product, purpose) ||
  isFixAndFlipRefinanceRehab(product, purpose) ||
  (isCrePermanentProduct(product) && purpose === "Recapitalization") ||
  (isAgencyMultifamilyProduct(product) &&
    (purpose === "Affordable Housing" || purpose === "Supplement Loan")) ||
  (isSbaRealEstateCollateralProduct(product) &&
    (purpose === "Refinance" ||
      purpose === "Refinance & Rehab" ||
      purpose === "Refinance (504 Debt)" ||
      purpose === "Debt Refinancing")) ||
  (isEquipmentFinanceProduct(product) &&
    showEquipmentFinanceMarketValue(purpose));

const showResidentialPropertyArv = (product: string) =>
  FIX_AND_FLIP_LOAN_TYPES.has(product) || isConstructionLoanProduct(product);

const showResidentialPropertyRehabCost = (product: string) =>
  FIX_AND_FLIP_LOAN_TYPES.has(product);

const isFixAndFlipProduct = (product: string) =>
  FIX_AND_FLIP_LOAN_TYPES.has(product);

const isRentalPortfolioProduct = (product: string) =>
  RENTAL_PORTFOLIO_LOAN_TYPES.has(product);

export type LoanApplicationMode = "create" | "update";

export type LoanApplicationPortal = "broker" | "loanOfficer" | "coBroker";

export type LoanApplicationDocumentPaths = {
  requestDocuments: (loanApplicationId: string) => string;
  listDocuments: (submissionId: string) => string;
  uploadDocument: (submissionId: string, requirementId: string) => string;
};

function getPortalConfig(portal: LoanApplicationPortal, apiBase: string) {
  if (portal === "loanOfficer") {
    return {
      tokenKey: "loan_officer_token",
      submitUrl: `${apiBase}/loanofficer/applications/submit`,
      incompleteSaveUrl: `${apiBase}/loanofficer/applications/incomplete`,
      incompleteGetUrl: (applicationId: string) =>
        `${apiBase}/loanofficer/applications/${applicationId}/incomplete`,
      newApplicationPath: "/loan-officer/loan-application",
      updateIdentityUrl: (clientId: string) =>
        `${apiBase}/loanofficer/borrowers/${clientId}/identity`,
      checkEmailUrl: (email: string) =>
        `${apiBase}/loanofficer/borrowers/check-email?email=${encodeURIComponent(email)}`,
      editUrl: (applicationId: string) =>
        `${apiBase}/loanofficer/applications/${applicationId}/edit`,
      loanProductsUrl: `${apiBase}/common/loan-products/loan-product-code?market=CA`,
      loanProductsAuth: false,
      successPath: "/loan-officer/loan-pipeline",
      matchedLendersPath: "/loan-officer/loan-pipeline-preview",
      backLabel: "Back to Loan Pipeline",
      documentPaths: {
        requestDocuments: (loanApplicationId: string) =>
          `${apiBase}/broker/loan-pipeline/${loanApplicationId}/request-documents`,
        listDocuments: (submissionId: string) =>
          `${apiBase}/broker/loan-pipeline/submissions/${submissionId}/documents?limit=50&documentCategory=upload`,
        uploadDocument: (submissionId: string, requirementId: string) =>
          `${apiBase}/broker/loan-pipeline/submissions/${submissionId}/documents/${requirementId}/upload`,
      } satisfies LoanApplicationDocumentPaths,
    };
  }

  if (portal === "coBroker") {
    return {
      tokenKey: "sub_broker_token",
      submitUrl: `${apiBase}/subbroker/applications/submit`,
      incompleteSaveUrl: `${apiBase}/subbroker/applications/incomplete`,
      incompleteGetUrl: (applicationId: string) =>
        `${apiBase}/subbroker/applications/${applicationId}/incomplete`,
      newApplicationPath: "/sub-broker/loan-application",
      updateIdentityUrl: (clientId: string) =>
        `${apiBase}/subbroker/borrowers/${clientId}/identity`,
      checkEmailUrl: (email: string) =>
        `${apiBase}/subbroker/borrowers/check-email?email=${encodeURIComponent(email)}`,
      editUrl: (applicationId: string) =>
        `${apiBase}/subbroker/applications/${applicationId}/edit`,
      loanProductsUrl: `${apiBase}/common/loan-products/loan-product-code?market=CA`,
      loanProductsAuth: false,
      successPath: "/sub-broker/loan-pipeline",
      matchedLendersPath: "/sub-broker/loan-pipeline-preview",
      backLabel: "Back to Loan Pipeline",
      documentPaths: {
        requestDocuments: (loanApplicationId: string) =>
          `${apiBase}/subbroker/documents/${loanApplicationId}/request-documents`,
        listDocuments: (submissionId: string) =>
          `${apiBase}/subbroker/documents/submissions/${submissionId}/documents?limit=50&documentCategory=upload`,
        uploadDocument: (submissionId: string, requirementId: string) =>
          `${apiBase}/subbroker/documents/submissions/${submissionId}/documents/${requirementId}/upload`,
      } satisfies LoanApplicationDocumentPaths,
    };
  }

  return {
    tokenKey: "broker_token",
    submitUrl: `${apiBase}/broker/applications/submit`,
    incompleteSaveUrl: `${apiBase}/broker/applications/incomplete`,
    incompleteGetUrl: (applicationId: string) =>
      `${apiBase}/broker/applications/${applicationId}/incomplete`,
    newApplicationPath: "/loan-application",
    updateIdentityUrl: (clientId: string) =>
      `${apiBase}/broker/borrowers/${clientId}/identity`,
    checkEmailUrl: (email: string) =>
      `${apiBase}/broker/borrowers/check-email?email=${encodeURIComponent(email)}`,
    editUrl: (applicationId: string) =>
      `${apiBase}/broker/applications/${applicationId}/edit`,
    loanProductsUrl: `${apiBase}/common/loan-products/loan-product-code?market=CA`,
    loanProductsAuth: false,
    successPath: "/submit-applications",
    matchedLendersPath: "/loan-preview",
    backLabel: "Back to Submitted Applications",
    documentPaths: {
      requestDocuments: (loanApplicationId: string) =>
        `${apiBase}/broker/loan-pipeline/${loanApplicationId}/request-documents`,
      listDocuments: (submissionId: string) =>
        `${apiBase}/broker/loan-pipeline/submissions/${submissionId}/documents?limit=50&documentCategory=upload`,
      uploadDocument: (submissionId: string, requirementId: string) =>
        `${apiBase}/broker/loan-pipeline/submissions/${submissionId}/documents/${requirementId}/upload`,
    } satisfies LoanApplicationDocumentPaths,
  };
}

function escapeHtml(value: string) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isPortalNameMismatchWarning(warning: string) {
  const text = String(warning || "").toLowerCase();
  return (
    text.includes("borrower name differs from existing client portal identity") ||
    text.includes("client portal name was updated to match this application")
  );
}

async function maybeSyncPortalNameAfterSubmit({
  resultData,
  token,
  updateIdentityUrl,
  formData,
}: {
  resultData: any;
  token: string;
  updateIdentityUrl: (clientId: string) => string;
  formData: FormDataType;
}) {
  if (
    !resultData?.nameMismatch ||
    resultData?.portalNameUpdated ||
    !resultData?.clientId
  ) {
    return;
  }

  const existingName = resultData.existingClientName || "existing portal name";
  const submittedName =
    resultData.submittedBorrowerName ||
    [formData?.borrower?.firstName, formData?.borrower?.lastName]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    formData?.borrower?.name ||
    "this application name";

  const decision = await Swal.fire({
    icon: "question",
    title: "Client portal name mismatch",
    html: `<p style="text-align:left;margin:0 0 8px">This email already belongs to <strong>${escapeHtml(existingName)}</strong>.</p>
      <p style="text-align:left;margin:0 0 8px">This application uses <strong>${escapeHtml(submittedName)}</strong>.</p>
      <p style="text-align:left;margin:0;color:#64748b;font-size:13px">Update the client portal account name to match this application?</p>`,
    showCancelButton: true,
    confirmButtonText: "Update portal name",
    cancelButtonText: "Keep portal name",
    confirmButtonColor: "#4C78F5",
    reverseButtons: true,
  });

  if (!decision.isConfirmed) return;

  const firstName =
    String(formData?.borrower?.firstName || "").trim() ||
    String(submittedName).trim().split(/\s+/)[0] ||
    "";
  const lastName =
    String(formData?.borrower?.lastName || "").trim() ||
    String(submittedName).trim().split(/\s+/).slice(1).join(" ") ||
    "";

  if (!firstName) {
    toast.error("Could not update portal name: missing first name");
    return;
  }

  const response = await fetch(updateIdentityUrl(resultData.clientId), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ firstName, lastName }),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok || json.success !== true) {
    toast.error(json.message || "Failed to update client portal name");
    return;
  }
  toast.success("Client portal name updated");
}

function normalizeBorrowerEmail(email: string | undefined | null) {
  return String(email || "")
    .trim()
    .toLowerCase();
}

async function confirmReuseExistingClientPortal({
  token,
  checkEmailUrl,
  email,
}: {
  token: string;
  checkEmailUrl: (email: string) => string;
  email: string;
}): Promise<"reuse" | "change_email" | "skip"> {
  const normalized = normalizeBorrowerEmail(email);
  if (!normalized || !token) return "skip";

  try {
    const response = await fetch(checkEmailUrl(normalized), {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok || json.success !== true || !json?.data?.exists) {
      return "skip";
    }

    const clientName = json.data.clientName || "an existing client";
    const appCount = Number(json.data.applicationCount || 0);
    const hasPortal = Boolean(json.data.hasPortalUser);

    const decision = await Swal.fire({
      icon: "warning",
      title: "Email Already in Use / Existing Client Portal Detected",
      html: `<div style="text-align:left;font-size:14px;line-height:1.45;color:#334155">
        <p style="margin:0 0 10px">This email address is already associated with another loan file${
          hasPortal ? " &amp; an existing Client Portal" : ""
        }${clientName ? ` (<strong>${escapeHtml(clientName)}</strong>)` : ""}${
          appCount > 0 ? ` — ${appCount} existing application${appCount === 1 ? "" : "s"}` : ""
        }.</p>
        <p style="margin:0 0 8px">Please choose how you would like to proceed:</p>
        <ul style="margin:0 0 12px;padding-left:18px">
          <li style="margin-bottom:6px"><strong>Use Same Email:</strong> Continue with this email address. The new loan application will be added to the existing Client Portal.</li>
          <li><strong>Use Different Email:</strong> Enter a new email address. A separate Client Portal will be created for this loan application.</li>
        </ul>
        <p style="margin:0;font-weight:600">How would you like to proceed?</p>
      </div>`,
      showCancelButton: true,
      focusCancel: true,
      confirmButtonText: "Reuse Existing Client Portal",
      cancelButtonText: "Enter a Different Email Address",
      confirmButtonColor: "#4C78F5",
      cancelButtonColor: "#64748b",
      reverseButtons: true,
      width: 560,
    });

    return decision.isConfirmed ? "reuse" : "change_email";
  } catch {
    return "skip";
  }
}

async function confirmPortalEmailUpdate({
  previousEmail,
  newEmail,
}: {
  previousEmail: string;
  newEmail: string;
}): Promise<"confirm" | "cancel"> {
  const decision = await Swal.fire({
    icon: "warning",
    title: "WARNING: CLIENT PORTAL EMAIL UPDATE",
    html: `<div style="text-align:left;font-size:14px;line-height:1.45;color:#334155">
      <p style="margin:0 0 10px">You are about to change the login email address for this application.</p>
      <ul style="margin:0 0 12px;padding-left:18px">
        <li style="margin-bottom:6px"><strong>Existing Client Portal:</strong> Will remain unchanged.</li>
        <li style="margin-bottom:6px"><strong>New Email Address:</strong> <span style="color:#0f172a">${escapeHtml(newEmail)}</span> will become the primary login email.</li>
        <li><strong>Previous Email Address:</strong> <span style="color:#0f172a">${escapeHtml(previousEmail)}</span> will be deactivated and can no longer be used to access the portal.</li>
      </ul>
      <p style="margin:0 0 8px">Please review carefully before confirming.</p>
      <p style="margin:0;font-weight:700">CONFIRM YOUR ACTION</p>
    </div>`,
    showCancelButton: true,
    focusCancel: true,
    confirmButtonText: "CONFIRM & UPDATE EMAIL",
    cancelButtonText: "CANCEL – KEEP EXISTING EMAIL",
    confirmButtonColor: "#15803d",
    cancelButtonColor: "#b91c1c",
    reverseButtons: true,
    width: 560,
  });

  return decision.isConfirmed ? "confirm" : "cancel";
}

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
  reviewCaptchaSlot?: ReactNode;
  recaptchaToken?: string | null;
};

async function fetchLoanProductCatalog(
  portalConfig: ReturnType<typeof getPortalConfig>,
) {
  const headers: Record<string, string> = {};

  if (portalConfig.loanProductsAuth) {
    const token = sessionStorage.getItem(portalConfig.tokenKey);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(portalConfig.loanProductsUrl, { headers });
  const result = await response.json();

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "Failed to load loan products");
  }

  const products = (result.data || []).map((product: any) => ({
    productId: product.id,
    loanProductCode: product.code,
    name: product.name,
    sections: [],
    unsectionedFields: [],
  }));

  return { products };
}

const LoanApplication = ({
  mode = "create",
  portal = "broker",
  embedded = false,
  publicEmbed = false,
  editApplicationId,
  initialFormData,
  initialSelectedProduct = "",
  initialSelectedCategory = "",
  initialDynamicFormData,
  initialCreditAuthorizationConsent = false,
  onUpdateSuccess,
  onPublicSubmitSuccess,
  reviewCaptchaSlot,
  recaptchaToken = null,
}: LoanApplicationProps = {}) => {
  const {
    entitlements,
    loading: entitlementsLoading,
    refresh: refreshEntitlements,
  } = useBrokerEntitlements();
  const localDraftEnabled = publicEmbed && mode === "create" && !initialFormData;
  const backendDraftEnabled =
    !publicEmbed && mode === "create" && !initialFormData;
  const draftStorageKey = getApplicationDraftKey({
    portal,
    publicEmbed,
  });
  const initialDraftRef = useRef<
    ReturnType<typeof loadApplicationDraft> | undefined
  >(undefined);
  if (initialDraftRef.current === undefined) {
    initialDraftRef.current = localDraftEnabled
      ? loadApplicationDraft(draftStorageKey)
      : null;
  }
  const [searchParams, setSearchParams] = useSearchParams();
  const incompleteIdFromUrl = searchParams.get("incompleteId");
  const [incompleteApplicationId, setIncompleteApplicationId] = useState<
    string | null
  >(() =>
    backendDraftEnabled && incompleteIdFromUrl ? incompleteIdFromUrl : null,
  );
  const incompleteApplicationIdRef = useRef<string | null>(
    incompleteApplicationId,
  );
  incompleteApplicationIdRef.current = incompleteApplicationId;
  const persistIncompleteRef = useRef<
    | ((options?: {
        keepalive?: boolean;
        force?: boolean;
        draftOverride?: Partial<{
          currentStep: number;
          selectedProduct: string;
          selectedCategory: string;
          formData: Record<string, unknown>;
          dynamicFormData: Record<string, unknown>;
          creditAuthorizationConsent: boolean;
          feeAgreementDraft: Record<string, unknown> | null;
        }>;
      }) => Promise<string | null>)
    | null
  >(null);
  const persistIncompleteLockRef = useRef<Promise<string | null> | null>(null);
  const lastSavedIncompleteHashRef = useRef<string | null>(null);
  const incompleteSaveSeqRef = useRef(0);
  const incompleteAbortRef = useRef<AbortController | null>(null);
  const draftPayloadRef = useRef({
    currentStep: 0,
    selectedProduct: "",
    selectedCategory: "" as LoanCategory | "",
    formData: {} as Record<string, unknown>,
    dynamicFormData: {} as Record<string, unknown>,
    creditAuthorizationConsent: false,
    feeAgreementDraft: null as Record<string, unknown> | null,
  });
  const selectedProductRef = useRef("");
  const [incompleteHydrating, setIncompleteHydrating] = useState(
    Boolean(backendDraftEnabled && incompleteIdFromUrl),
  );
  const coBorrowerRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [lastAddedId, setLastAddedId] = useState<number | null>(null);
  const [upgradeCategory, setUpgradeCategory] = useState<LoanCategory | null>(
    null,
  );
  const [selectedProduct, setSelectedProduct] = useState<string>(
    () =>
      initialSelectedProduct || initialDraftRef.current?.selectedProduct || "",
  );
  const [dynamicSections, setDynamicSections] = useState<any[]>([]);
  const [activeSectionIndex, setActiveSectionIndex] = useState<number | null>(
    null,
  );
  const [dynamicFormData, setDynamicFormData] = useState<Record<string, any>>(
    () =>
      initialDynamicFormData ||
      initialDraftRef.current?.dynamicFormData ||
      {},
  );
  // const [applicationId, setApplicationId] = useState<string>("");
  const [productsMeta, setProductsMeta] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [creditAuthorizationConsent, setCreditAuthorizationConsent] = useState(
    () =>
      Boolean(initialCreditAuthorizationConsent) ||
      Boolean(initialDraftRef.current?.creditAuthorizationConsent),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [highlightedErrorKey, setHighlightedErrorKey] = useState<string | null>(
    null,
  );
  const [pendingDocuments, setPendingDocuments] = useState<
    PendingApplicationDocument[]
  >([]);
  const pendingDocumentsRef = useRef<PendingApplicationDocument[]>([]);
  pendingDocumentsRef.current = pendingDocuments;

  const [selectedCategory, setSelectedCategory] = useState<LoanCategory>(
    () =>
      initialSelectedCategory ||
      ((initialDraftRef.current?.selectedCategory as LoanCategory) || ""),
  );
  const navigate = useNavigate();
  const portalConfig = useMemo(
    () => getPortalConfig(portal, API_BASE),
    [portal],
  );

  const goToPostSubmitDestination = useCallback(
    (submissionId?: string | null) => {
      if (submissionId && portalConfig.matchedLendersPath) {
        navigate(portalConfig.matchedLendersPath, {
          state: {
            submissionId,
            activeTab: "find-lenders",
          },
        });
        return;
      }
      navigate(portalConfig.successPath);
    },
    [navigate, portalConfig.matchedLendersPath, portalConfig.successPath],
  );

  const isCanadianFlow = Boolean(
    selectedCategory && selectedCategory.startsWith("CA_"),
  );
  const isCanadianCollateralCategory =
    selectedCategory === "CA_BUSINESS" ||
    selectedCategory === "CA_ABL" ||
    selectedCategory === "CA_EQUIPMENT";
  const isResidentialFlow = isResidential14Category(selectedCategory);
  const isCreResidentialLikeFlow = isCreResidentialLikeCategoryProduct(
    selectedCategory,
    selectedProduct,
  );
  const isCreBase44Flow =
    selectedCategory === "CRE_MULTIFAMILY" &&
    isCreBase44Product(selectedProduct);
  const isSba7aBase44Flow =
    selectedCategory === "SBA_USDA" && isSbaBase44Product(selectedProduct);
  const isAblBase44Flow =
    selectedCategory === "ABL" && isAblBase44Product(selectedProduct);
  const isBase44CollateralStep =
    isCanadianFlow ||
    isResidential14Category(selectedCategory) ||
    isCreResidentialLikeFlow ||
    isCreBase44Flow ||
    isSba7aBase44Flow ||
    isAblBase44Flow;
  const isBase44Flow =
    isCanadianFlow ||
    isResidentialFlow ||
    isCreResidentialLikeFlow ||
    isCreBase44Flow ||
    isSba7aBase44Flow ||
    isAblBase44Flow;

  /** SBA/USDA products that use the per-product collateral-type dropdown
   *  (Business / Industry Type or Property Type) backed by
   *  `loanRequest.collateralType`. */
  const isSbaUsdaCollateralFlow =
    isSba7aBase44Flow && isSbaUsdaCollateralProduct(selectedProduct);

  /** ABL products that use the per-product collateral-type dropdown
   *  ("Business / Industry Type") backed by `loanRequest.collateralType`. */
  const isAblCollateralFlow =
    isAblBase44Flow && isAblCollateralProduct(selectedProduct);

  /** Show the standard 7-step stepper until category + loan type are both chosen. */
  const useStandardSevenStepFlow = true;

  const includeFeeAgreementStep =
    !publicEmbed &&
    hasPermission(
      "VIEW_FEE_AGREEMENT",
      portal === "loanOfficer"
        ? "loanOfficer"
        : portal === "coBroker"
          ? "coBroker"
          : "broker",
    );

  const showDefaultEntityInfoFields = !selectedCategory || !selectedProduct;

  const showDefaultPropertyInfoFields = showDefaultEntityInfoFields;

  const showDefaultBorrowerInfoFields = showDefaultEntityInfoFields;

  const useResidentialBorrowerPanel =
    isBase44CollateralStep || showDefaultBorrowerInfoFields;

  const usesBase44Financials = useStandardSevenStepFlow;

  const baseSteps = useStandardSevenStepFlow
    ? [
        "Loan Request",
        "Entity Info",
        isCanadianCollateralCategory
          ? "Collateral Info"
          : "Property Info",
        "Borrower Info",
        "Financials",
        "Documents",
        ...(includeFeeAgreementStep ? ["Fee Agreement"] : []),
        "Review & Submit",
      ]
    : [
        "Loan Request",
        "Entity Info",
        selectedCategory === "SBA_USDA" || selectedCategory === "ABL"
          ? "Collateral Info"
          : "Property Info",
        "Borrower Info",
        "Loan Term & Income",
      ];

  const reviewStepIndex = useStandardSevenStepFlow ? baseSteps.length - 1 : -1;

  const handleAmountChange = (
    section: "loanRequest" | "loanTermIncome" | "coBorrower",
    field: string,
    value: string,
    index?: number,
  ) => {
    const formatted = formatCurrency(value);

    if (section === "loanRequest") {
      updateLoanRequest(field, formatted);
    }

    if (section === "loanTermIncome") {
      updateLoanTermIncome(field, formatted);
    }

    if (section === "coBorrower" && index !== undefined) {
      updateCoBorrower(index, field, formatted);
    }
  };

  const toTitleCase = (text: string) => {
    return text
      .toLowerCase()
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const allSteps = useStandardSevenStepFlow
    ? baseSteps
    : [
        ...baseSteps,
        ...dynamicSections.map((section) => toTitleCase(section.sectionName)),
        ...(includeFeeAgreementStep ? ["Fee Agreement"] : []),
      ];

  const feeAgreementStepIndex = allSteps.indexOf("Fee Agreement");

  const [currentStep, setCurrentStep] = useState(() => {
    const step = initialDraftRef.current?.currentStep;
    return typeof step === "number" && Number.isFinite(step) && step >= 0
      ? Math.floor(step)
      : 0;
  });
  const [feeAgreementDraft, setFeeAgreementDraft] = useState<FeeAgreementDraft>(
    () => {
      const draft = initialDraftRef.current?.feeAgreementDraft;
      if (draft && typeof draft === "object") {
        return {
          ...EMPTY_FEE_AGREEMENT_DRAFT,
          ...(draft as Partial<FeeAgreementDraft>),
        };
      }
      return EMPTY_FEE_AGREEMENT_DRAFT;
    },
  );
  const createEmptyBorrower = (): Borrower => ({
    ...createResidentialBorrowerDefaults(),
    name: "",
    entityName: "",
    phone: "",
    email: "",
    employer: "",
    dob: "",
    ssn: "",
    creditScore: "",
    address: "",
    city: "",
    state: "",
    mailingAddress: "",
  });

  const createBlankFormData = (): FormDataType => ({
      borrower: createEmptyBorrower(),
      coBorrowers: [],
      loanRequest: {
        purpose: "",
        subPurpose: "",
        amount: "",
        interestRate: "",
        sellerFinancing: "no",
        sellerNoteAmount: "",
        estimatedClosingDate: "",
        rateType: "FIXED",
        brokerPoints: "",
        amortization: "",
        currentMarketValue: "",
        currentLoanBalance: "",
        purchasePrice: "",
        purchaseDate: "",
        totalAssets: "",
        totalLiabilities: "",
        afterRepairValue: "",
        rehabCost: "",
        constructionCost: "",

        propertyType: "",
        subPropertyType: "",
        collateralType: "",
        additionalCollateral: [],
        privateSale: false,
        vendorName: "",
        vendorPhone: "",
        recourse: "",
        businessAddress: "",
        city: "",
        state: "",
        zip: "",
        numberOfUnits: "",
        downPayment: "",
        useOfFunds: "",
        exitStrategy: "",
        buildToRentOrSell: "",
      },
      loanTermIncome: {
        loanTerm: "",
        monthlyRent: "",
        grossRevenueActual: "",
        grossRevenueProforma: "",
        noiActual: "",
        noiProforma: "",
        annualTaxes: "",
        floodZone: "",
        insurancePremium: "",
        hoaDues: "",
      },
      entity: {
        legalName: "",
        entityType: "",
        dba: "",
        formationDate: "",
        yearsInBusiness: "",
        ebitdaWithNoi: "",
        ...createSbaEntityDefaults(),
      },
      financials: createResidentialFinancialsDefaults(),
      entityAnnualFinancials: createEntityAnnualFinancialsDefaults(),
      workingWithMortgageBroker: "",
      referringBroker: {
        email: "",
        firstName: "",
        lastName: "",
        companyName: "",
        phone: "",
      },
  });

  const normalizeFormFinancials = (data: FormDataType): FormDataType => {
    const detached = detachLegacyEntityAnnualFromFinancials(
      data.financials || createResidentialFinancialsDefaults(),
      data.entityAnnualFinancials || createEntityAnnualFinancialsDefaults(),
    );
    return {
      ...data,
      financials: detached.financials,
      entityAnnualFinancials: detached.entityAnnual,
    };
  };

  const [formData, setFormData] = useState<FormDataType>(() => {
    const blank = createBlankFormData();
    if (initialFormData) return normalizeFormFinancials(initialFormData);
    const draftForm = initialDraftRef.current?.formData;
    if (draftForm) {
      return normalizeFormFinancials(
        mergeApplicationFormData(blank, draftForm),
      );
    }
    return blank;
  });

  const [loanProducts, setLoanProducts] = useState<string[]>(() => {
    const category =
      initialSelectedCategory ||
      (initialDraftRef.current?.selectedCategory as LoanCategory) ||
      "";
    return category ? [...(CATEGORY_LOAN_TYPES[category] || [])] : [];
  });
  const [loadingProducts, setLoadingProducts] = useState(false);

  const draftPayload = useMemo(
    () => ({
      currentStep,
      selectedProduct,
      selectedCategory,
      formData: formData as unknown as Record<string, unknown>,
      dynamicFormData,
      creditAuthorizationConsent,
      feeAgreementDraft: feeAgreementDraft as unknown as Record<
        string,
        unknown
      >,
    }),
    [
      currentStep,
      selectedProduct,
      selectedCategory,
      formData,
      dynamicFormData,
      creditAuthorizationConsent,
      feeAgreementDraft,
    ],
  );

  useLoanApplicationAutosave(localDraftEnabled, draftStorageKey, draftPayload);

  draftPayloadRef.current = draftPayload;
  selectedProductRef.current = selectedProduct;

  const persistIncompleteApplication = useCallback(
    async (options?: {
      keepalive?: boolean;
      force?: boolean;
      draftOverride?: Partial<{
        currentStep: number;
        selectedProduct: string;
        selectedCategory: string;
        formData: Record<string, unknown>;
        dynamicFormData: Record<string, unknown>;
        creditAuthorizationConsent: boolean;
        feeAgreementDraft: Record<string, unknown> | null;
      }>;
    }): Promise<string | null> => {
      if (!backendDraftEnabled || incompleteHydrating || submitting) {
        return incompleteApplicationIdRef.current;
      }

      const latestPayload = {
        ...draftPayloadRef.current,
        ...(options?.draftOverride || {}),
      };
      const productCode =
        (options?.draftOverride?.selectedProduct as string | undefined) ||
        selectedProductRef.current;

      if (!productCode) return incompleteApplicationIdRef.current;
      if (!isMeaningfulApplicationDraft(latestPayload)) {
        return incompleteApplicationIdRef.current;
      }

      const serializableDraft = toSerializableDraftPayload(latestPayload);
      const requestHash = JSON.stringify({
        applicationId: incompleteApplicationIdRef.current || null,
        loanProductCode: productCode,
        draft: serializableDraft,
      });

      // Skip duplicate network writes (force only bypasses debounce timing).
      if (requestHash === lastSavedIncompleteHashRef.current) {
        return incompleteApplicationIdRef.current;
      }

      if (persistIncompleteLockRef.current && !options?.keepalive) {
        try {
          await persistIncompleteLockRef.current;
        } catch {
          // Previous save failed; continue with a new attempt.
        }
      }

      // Re-check after waiting — another save may have already persisted this.
      const latestAfterWait = {
        ...draftPayloadRef.current,
        ...(options?.draftOverride || {}),
      };
      const productAfterWait =
        (options?.draftOverride?.selectedProduct as string | undefined) ||
        selectedProductRef.current;
      if (!productAfterWait) return incompleteApplicationIdRef.current;
      const draftAfterWait = toSerializableDraftPayload(latestAfterWait);
      const hashAfterWait = JSON.stringify({
        applicationId: incompleteApplicationIdRef.current || null,
        loanProductCode: productAfterWait,
        draft: draftAfterWait,
      });
      // Identical payload already on server — skip even for forced step saves.
      if (hashAfterWait === lastSavedIncompleteHashRef.current) {
        return incompleteApplicationIdRef.current;
      }

      const token = sessionStorage.getItem(portalConfig.tokenKey);
      if (!token) return incompleteApplicationIdRef.current;

      if (!options?.keepalive) {
        incompleteAbortRef.current?.abort();
      }
      const controller = options?.keepalive ? null : new AbortController();
      if (controller) incompleteAbortRef.current = controller;

      const seq = ++incompleteSaveSeqRef.current;
      const body = JSON.stringify({
        applicationId: incompleteApplicationIdRef.current || undefined,
        loanProductCode: productAfterWait,
        draft: draftAfterWait,
      });

      const run = (async () => {
        try {
          const response = await fetch(portalConfig.incompleteSaveUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body,
            keepalive: Boolean(options?.keepalive),
            ...(controller ? { signal: controller.signal } : {}),
          });
          const result = await response.json().catch(() => null);
          if (!response.ok || result?.success !== true) {
            if (!options?.keepalive) {
              throw new Error(
                result?.message || "Failed to save incomplete application",
              );
            }
            return incompleteApplicationIdRef.current;
          }

          // Ignore stale responses that finished after a newer save started.
          if (seq !== incompleteSaveSeqRef.current) {
            return incompleteApplicationIdRef.current;
          }

          lastSavedIncompleteHashRef.current = hashAfterWait;

          const savedId = result?.data?.applicationId as string | undefined;
          if (savedId && savedId !== incompleteApplicationIdRef.current) {
            incompleteApplicationIdRef.current = savedId;
            setIncompleteApplicationId(savedId);
            setSearchParams(
              (prev) => {
                const next = new URLSearchParams(prev);
                next.set("incompleteId", savedId);
                return next;
              },
              { replace: true },
            );
            // Hash included null applicationId; refresh so later skips work.
            lastSavedIncompleteHashRef.current = JSON.stringify({
              applicationId: savedId,
              loanProductCode: productAfterWait,
              draft: draftAfterWait,
            });
          }
          return savedId || incompleteApplicationIdRef.current;
        } catch (error: any) {
          if (error?.name === "AbortError") {
            return incompleteApplicationIdRef.current;
          }
          throw error;
        } finally {
          if (incompleteAbortRef.current === controller) {
            incompleteAbortRef.current = null;
          }
        }
      })();

      persistIncompleteLockRef.current = run;
      return run;
    },
    [
      backendDraftEnabled,
      incompleteHydrating,
      submitting,
      portalConfig.tokenKey,
      portalConfig.incompleteSaveUrl,
      setSearchParams,
    ],
  );
  persistIncompleteRef.current = persistIncompleteApplication;

  useEffect(() => {
    if (!backendDraftEnabled) return;
    clearApplicationDraft(draftStorageKey);
  }, [backendDraftEnabled, draftStorageKey]);

  useEffect(() => {
    if (!backendDraftEnabled || !incompleteIdFromUrl) {
      setIncompleteHydrating(false);
      return;
    }

    let cancelled = false;
    const token = sessionStorage.getItem(portalConfig.tokenKey);
    if (!token) {
      setIncompleteHydrating(false);
      return;
    }

    setIncompleteHydrating(true);
    (async () => {
      try {
        const response = await fetch(
          portalConfig.incompleteGetUrl(incompleteIdFromUrl),
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        const result = await response.json();
        if (!response.ok || result?.success !== true || !result?.data?.draft) {
          throw new Error(result?.message || "Incomplete application not found");
        }
        if (cancelled) return;

        const draft = result.data.draft;
        const blank = createBlankFormData();
        setIncompleteApplicationId(result.data.applicationId);
        incompleteApplicationIdRef.current = result.data.applicationId;
        setSelectedProduct(draft.selectedProduct || "");
        setSelectedCategory((draft.selectedCategory as LoanCategory) || "");
        setDynamicFormData(draft.dynamicFormData || {});
        setCreditAuthorizationConsent(Boolean(draft.creditAuthorizationConsent));
        setCurrentStep(
          typeof draft.currentStep === "number" && draft.currentStep >= 0
            ? Math.floor(draft.currentStep)
            : 0,
        );
        setFeeAgreementDraft({
          ...EMPTY_FEE_AGREEMENT_DRAFT,
          ...((draft.feeAgreementDraft as Partial<FeeAgreementDraft>) || {}),
        });
        setFormData(
          normalizeFormFinancials(
            mergeApplicationFormData(blank, draft.formData),
          ),
        );
        lastSavedIncompleteHashRef.current = JSON.stringify({
          applicationId: result.data.applicationId || null,
          loanProductCode: draft.selectedProduct || "",
          draft: toSerializableDraftPayload({
            currentStep:
              typeof draft.currentStep === "number" && draft.currentStep >= 0
                ? Math.floor(draft.currentStep)
                : 0,
            selectedProduct: draft.selectedProduct || "",
            selectedCategory: draft.selectedCategory || "",
            formData: (draft.formData || {}) as Record<string, unknown>,
            dynamicFormData: (draft.dynamicFormData || {}) as Record<
              string,
              unknown
            >,
            creditAuthorizationConsent: Boolean(
              draft.creditAuthorizationConsent,
            ),
            feeAgreementDraft:
              (draft.feeAgreementDraft as Record<string, unknown> | null) ||
              null,
          }),
        });
      } catch (error: any) {
        if (!cancelled) {
          toast.error(error.message || "Could not restore incomplete application");
          setSearchParams(
            (prev) => {
              const next = new URLSearchParams(prev);
              next.delete("incompleteId");
              return next;
            },
            { replace: true },
          );
          setIncompleteApplicationId(null);
          incompleteApplicationIdRef.current = null;
        }
      } finally {
        if (!cancelled) setIncompleteHydrating(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // Hydrate once per incompleteId in the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendDraftEnabled, incompleteIdFromUrl, portalConfig.incompleteGetUrl]);

  useEffect(() => {
    if (!backendDraftEnabled || incompleteHydrating) return;
    const timer = window.setTimeout(() => {
      void persistIncompleteApplication().catch(() => undefined);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [
    backendDraftEnabled,
    incompleteHydrating,
    draftPayload,
    persistIncompleteApplication,
  ]);

  useEffect(() => {
    if (!backendDraftEnabled) return;
    const persist = () => {
      void persistIncompleteRef.current?.({ keepalive: true });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") persist();
    };
    window.addEventListener("pagehide", persist);
    window.addEventListener("beforeunload", persist);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      persist();
      window.removeEventListener("pagehide", persist);
      window.removeEventListener("beforeunload", persist);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [backendDraftEnabled]);

  useEffect(() => {
    if (loadingProducts) return;
    if (currentStep >= allSteps.length && allSteps.length > 0) {
      setCurrentStep(allSteps.length - 1);
    }
  }, [loadingProducts, allSteps.length, currentStep]);

  const discardSavedDraft = () => {
    clearApplicationDraft(draftStorageKey);
  };

  const handleAddCoBorrower = () => {
    const newId = Date.now();

    setFormData((prev) => ({
      ...prev,
      coBorrowers: [
        ...prev.coBorrowers,
        {
          id: newId,
          ...createEmptyBorrower(),
          currentMarketValue: "",
          purchasePrice: "",
          interestRate: "",
          noi: "",
          totalAssets: "",
          totalLiabilities: "",
        },
      ],
    }));

    setLastAddedId(newId);
  };

  const handleRemoveCoBorrower = (id: number) => {
    setFormData((prev) => ({
      ...prev,
      coBorrowers: prev.coBorrowers.filter((b) => b.id !== id),
    }));
  };

  const updateLoanRequest = (
    field: string,
    value: string | string[] | boolean,
  ) => {
    setFormData((prev) => ({
      ...prev,
      loanRequest: {
        ...prev.loanRequest,
        [field]: value as any,
      },
    }));

    // Live validation: lookup rule for `loanRequest.${field}` and validate
    const fieldKey = `loanRequest.${field}`;
    const rule = getRuleForKey(fieldKey);
    if (rule) {
      const result = validateValue(value, rule);

      setErrors((prev) => {
        const updated = { ...prev };
        if (result.hasError) {
          updated[fieldKey] = result.error;
        } else {
          delete updated[fieldKey];
        }
        return updated;
      });
    } else {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[`loanRequest.${field}`];
        return updated;
      });
    }
  };

  const updateLoanTermIncome = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      loanTermIncome: {
        ...prev.loanTermIncome,
        [field]: value,
      },
    }));

    const fieldKey = `loanTermIncome.${field}`;
    const rule = getRuleForKey(fieldKey);
    if (rule) {
      const result = validateValue(value, rule);
      setErrors((prev) => {
        const updated = { ...prev };
        if (result.hasError) {
          updated[fieldKey] = result.error;
        } else {
          delete updated[fieldKey];
        }
        return updated;
      });
    } else {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[fieldKey];
        return updated;
      });
    }
  };

  const updateFinancials = (financials: ResidentialFinancials) => {
    setFormData((prev) => ({
      ...prev,
      financials,
    }));
  };

  const updateEntityAnnualFinancials = (
    entityAnnualFinancials: EntityAnnualFinancials,
  ) => {
    setFormData((prev) => ({
      ...prev,
      entityAnnualFinancials,
    }));
  };

  useEffect(() => {
    return () => {
      pendingDocumentsRef.current.forEach(revokePendingDocumentPreview);
    };
  }, []);

  const Stat = ({
    label,
    value,
    icon,
  }: {
    label: string;
    value: string;
    icon: ReactNode;
  }) => {
    const empty = value === "-" || value === "$0";
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-950">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#4C78F5]/10 text-[#4C78F5]">
            {icon}
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              {label}
            </p>
            <p
              className={`mt-0.5 truncate text-base font-bold tabular-nums leading-none ${
                empty ? "text-slate-400" : "text-slate-900 dark:text-white"
              }`}
            >
              {value}
            </p>
          </div>
        </div>
      </div>
    );
  };

  const activeProduct = productsMeta.find(
    (p: any) => p.loanProductCode === selectedProduct,
  );

  // EMAIL_REGEX / PHONE_REGEX / SSN_REGEX are imported from ./formatters.
  // ZIP_REGEX is also imported from ./formatters.
  // validateFieldValue / collectStepValidationErrors / collectDynamicSectionErrors
  // validateAllStepsBeforeSubmit / getReviewValidationIssues are imported from
  // ./validation.

  // -----------------------------------------------------------------
  // Inline wrappers for validation/submission helpers that need
  // closure access to local state. They delegate to the imported
  // pure helpers where possible.
  // -----------------------------------------------------------------

  const collectStepValidationErrors = (stepIndex: number) => {
    const newErrors: Record<string, string> = {};
    const purpose = formData.loanRequest.purpose;
    const propertyPurchaseDateVisible =
      !!selectedProduct &&
      !shouldHidePropertyPurchaseDate(selectedProduct, purpose);

    const checkObject = (obj: Record<string, any>, prefix: string) => {
      Object.entries(obj).forEach(([key, value]) => {
        if (
          key === "mailingAddress" ||
          key === "id" ||
          key === "dba" ||
          key === "ebitdaWithNoi" ||
          key === "naicsCode" ||
          key === "goodwillAmount" ||
          key === "inventoryIncluded" ||
          key === "inventoryValue" ||
          key === "equipmentIncluded" ||
          key === "equipmentValue" ||
          key === "hoaDues"
        )
          return;
        const error = validateFieldValue(key, value, true);
        if (error) newErrors[`${prefix}.${key}`] = error;
      });
    };

    if (stepIndex === 0) {
      if (!selectedCategory) newErrors["category"] = "Category is required";
      if (!selectedProduct)
        newErrors["selectedProduct"] = "Program selection is required";
      if (selectedProduct) {
        if (!formData.loanRequest.purpose?.trim())
          newErrors["loanRequest.purpose"] = "Loan purpose is required";
        const subPurposeList = LOAN_SUB_PURPOSE_MAP[selectedProduct] || [];
        if (
          subPurposeList.length > 0 &&
          formData.loanRequest.purpose?.trim() &&
          !formData.loanRequest.subPurpose?.trim()
        ) {
          newErrors["loanRequest.subPurpose"] = "Sub-loan purpose is required";
        }
        const amount = toNumber(formData.loanRequest.amount);
        if (!amount || amount <= 0)
          newErrors["loanRequest.amount"] =
            "Requested loan amount must be greater than 0";
        if (!formData.loanRequest.estimatedClosingDate?.trim()) {
          newErrors["loanRequest.estimatedClosingDate"] =
            "Closing date is required";
        }
        if (
          isLoanRequestPurchaseDateField(selectedProduct, purpose) &&
          !formData.loanRequest.purchaseDate?.trim()
        ) {
          newErrors["loanRequest.purchaseDate"] =
            isLoanRequestOriginalPurchaseDate(selectedProduct, purpose)
              ? "Original purchase date is required"
              : "Purchase date is required";
        }
        if (
          showEquityDownPaymentBlock(
            selectedProduct,
            purpose,
            selectedCategory,
          ) &&
          toNumber(formData.loanRequest.purchasePrice) <= 0
        ) {
          newErrors["loanRequest.purchasePrice"] =
            "Purchase price must be greater than 0";
        }
        if (
          showEquityDownPaymentBlock(
            selectedProduct,
            purpose,
            selectedCategory,
          ) &&
          toNumber(formData.loanRequest.downPayment) < 0
        ) {
          newErrors["loanRequest.downPayment"] =
            "Down payment cannot be negative";
        }
      }
    }
    if (stepIndex === 1) {
      if (showDefaultEntityInfoFields) {
        if (!formData.entity.legalName?.trim())
          newErrors["entity.legalName"] =
            "Legal business / entity name is required";
        if (!formData.entity.entityType?.trim())
          newErrors["entity.entityType"] = "Entity type is required";
        if (!formData.entity.formationDate?.trim())
          newErrors["entity.formationDate"] = "Formation date is required";
        if (!formData.entity.yearsInBusiness?.trim()) {
          newErrors["entity.yearsInBusiness"] = "Years in business is required";
        } else if (Number(formData.entity.yearsInBusiness) < 0) {
          newErrors["entity.yearsInBusiness"] =
            "Years in business cannot be negative";
        }
      } else {
        checkObject(formData.entity, "entity");
        if (Number(formData.entity.yearsInBusiness) < 0)
          newErrors["entity.yearsInBusiness"] =
            "Years in business cannot be negative";
        if (
          isSba7aBase44Flow &&
          formData.entity.inventoryIncluded &&
          toNumber(formData.entity.inventoryValue) <= 0
        )
          newErrors["entity.inventoryValue"] =
            "Inventory value must be greater than 0";
        if (
          isSba7aBase44Flow &&
          formData.entity.equipmentIncluded &&
          toNumber(formData.entity.equipmentValue) <= 0
        )
          newErrors["entity.equipmentValue"] =
            "Equipment value must be greater than 0";
      }
    }
    if (stepIndex === 2) {
      if (showDefaultPropertyInfoFields) {
        if (!formData.loanRequest.businessAddress?.trim())
          newErrors["loanRequest.businessAddress"] =
            "Property address is required";
        if (!formData.loanRequest.city?.trim())
          newErrors["loanRequest.city"] = "City is required";
        if (!formData.loanRequest.state?.trim())
          newErrors["loanRequest.state"] = "Province / Territory is required";
        if (!formData.loanRequest.zip?.trim())
          newErrors["loanRequest.zip"] = "Postal Code is required";
      } else if (isBase44CollateralStep) {
        if (isSbaUsdaCollateralFlow || isAblCollateralFlow) {
          if (!formData.loanRequest.collateralType?.trim()) {
            const label = isAblCollateralFlow
              ? "Business / industry type"
              : getSbaCollateralTypeLabel(selectedProduct) ||
                "Business / industry type";
            newErrors["loanRequest.collateralType"] = `${label} is required`;
          }
        } else if (!formData.loanRequest.propertyType?.trim()) {
          newErrors["loanRequest.propertyType"] =
            isBase44BusinessCollateralProduct(selectedProduct)
              ? "Business / industry type is required"
              : "Property type is required";
        }
        if (
          isCreResidentialLikeFlow &&
          !formData.loanRequest.subPropertyType?.trim()
        )
          newErrors["loanRequest.subPropertyType"] =
            "Sub property type is required";
        if (!formData.loanRequest.businessAddress?.trim())
          newErrors["loanRequest.businessAddress"] =
            "Property address is required";
        if (!formData.loanRequest.city?.trim())
          newErrors["loanRequest.city"] = "City is required";
        if (!formData.loanRequest.state?.trim())
          newErrors["loanRequest.state"] = "Province / Territory is required";
        if (!formData.loanRequest.zip?.trim())
          newErrors["loanRequest.zip"] = "Postal Code is required";
        if (
          showResidentialPropertyPurchasePrice(selectedProduct, purpose) &&
          toNumber(formData.loanRequest.purchasePrice) <= 0
        )
          newErrors["loanRequest.purchasePrice"] =
            "Purchase price must be greater than 0";
        if (
          showResidentialPropertyPurchasePrice(selectedProduct, purpose) &&
          equityMismatchError
        )
          newErrors["loanRequest.downPayment"] =
            isConstructionLoanProduct(selectedProduct)
              ? "Loan Amount + Down Payment + Seller Financing must equal Purchase Price + Construction Cost"
              : isFixAndFlipProduct(selectedProduct)
                ? "Loan Amount + Down Payment + Seller Financing must equal Purchase Price + Rehab Cost"
                : "Loan Amount + Down Payment + Seller Financing must equal the Purchase Price";
        if (
          showResidentialPropertyMarketValue(selectedProduct, purpose) &&
          toNumber(formData.loanRequest.currentMarketValue) <= 0
        )
          newErrors["loanRequest.currentMarketValue"] =
            "Current market value must be greater than 0";
        if (
          showResidentialPropertyArv(selectedProduct) &&
          toNumber(formData.loanRequest.afterRepairValue) <= 0
        )
          newErrors["loanRequest.afterRepairValue"] =
            "After repair value must be greater than 0";
        if (
          showResidentialPropertyRehabCost(selectedProduct) &&
          toNumber(formData.loanRequest.rehabCost) <= 0
        )
          newErrors["loanRequest.rehabCost"] =
            "Rehab cost must be greater than 0";
        if (
          showResidentialPropertyConstructionCost(selectedProduct) &&
          toNumber(formData.loanRequest.constructionCost) <= 0
        )
          newErrors["loanRequest.constructionCost"] =
            "Construction cost must be greater than 0";
        if (
          propertyPurchaseDateVisible &&
          !formData.loanRequest.purchaseDate?.trim()
        )
          newErrors["loanRequest.purchaseDate"] = "Purchase date is required";
      } else {
        Object.entries(formData.loanRequest).forEach(([key, value]) => {
          if (OPTIONAL_LOAN_REQUEST_KEYS.has(key)) return;
          if (
            shouldHidePropertyPurchaseDate(selectedProduct, purpose) &&
            key === "purchaseDate"
          )
            return;
          const error = validateFieldValue(key, value, true);
          if (error) newErrors[`loanRequest.${key}`] = error;
        });
        if (toNumber(formData.loanRequest.totalAssets) <= 0)
          newErrors["loanRequest.totalAssets"] =
            "Total Assets must be greater than 0";
        if (toNumber(formData.loanRequest.totalLiabilities) < 0)
          newErrors["loanRequest.totalLiabilities"] =
            "Liabilities cannot be negative";
        if (!formData.loanRequest.businessAddress)
          newErrors["loanRequest.businessAddress"] = "Address is required";
        if (!formData.loanRequest.city)
          newErrors["loanRequest.city"] = "City is required";
        if (!formData.loanRequest.state)
          newErrors["loanRequest.state"] = "Province / Territory is required";
        if (!formData.loanRequest.zip)
          newErrors["loanRequest.zip"] = "Postal Code is required";
      }
    }
    if (stepIndex === 3) {
      if (useResidentialBorrowerPanel) {
        if (!formData.borrower.firstName?.trim())
          newErrors["borrower.firstName"] = "First name is required";
        if (!formData.borrower.lastName?.trim())
          newErrors["borrower.lastName"] = "Last name is required";
        {
          const dobRule = getRuleForKey("borrower.dob");
          if (dobRule) {
            const dobResult = validateValue(
              formData.borrower.dob || "",
              dobRule,
            );
            if (dobResult.hasError)
              newErrors["borrower.dob"] = dobResult.error;
          } else if (!formData.borrower.dob?.trim()) {
            newErrors["borrower.dob"] = "Date of Birth is required";
          }
        }
        formData.coBorrowers.forEach((coBorrower, index) => {
          if (!coBorrower.firstName?.trim())
            newErrors[`coBorrowers.${index}.firstName`] =
              "First name is required";
          if (!coBorrower.lastName?.trim())
            newErrors[`coBorrowers.${index}.lastName`] =
              "Last name is required";
          const coDobRule = getRuleForKey(`coBorrowers.${index}.dob`);
          if (coDobRule) {
            const dobResult = validateValue(coBorrower.dob || "", coDobRule);
            if (dobResult.hasError)
              newErrors[`coBorrowers.${index}.dob`] = dobResult.error;
          } else if (!coBorrower.dob?.trim()) {
            newErrors[`coBorrowers.${index}.dob`] =
              "Date of Birth is required";
          }
        });
        if (formData.borrower.phone?.trim()) {
          const e = validateFieldValue("phone", formData.borrower.phone, false);
          if (e) newErrors["borrower.phone"] = e;
        }
        if (formData.borrower.email?.trim()) {
          const e = validateFieldValue("email", formData.borrower.email, false);
          if (e) newErrors["borrower.email"] = e;
        }
        if (formData.borrower.ssn?.trim()) {
          const e = validateFieldValue("ssn", formData.borrower.ssn, false);
          if (e) newErrors["borrower.ssn"] = e;
        }
      } else {
        checkObject(formData.borrower, "borrower");
      }
    }
    if (stepIndex === 4 && !usesBase44Financials) {
      checkObject(formData.loanTermIncome, "loanTermIncome");
      const loanTerm = Number(formData.loanTermIncome.loanTerm);
      if (loanTerm && loanTerm <= 0)
        newErrors["loanTermIncome.loanTerm"] =
          "Loan term must be greater than 0";
      const noi = Number(formData.loanTermIncome.noiActual);
      if (noi && noi < 0)
        newErrors["loanTermIncome.noiActual"] = "NOI cannot be negative";
    }
    if (stepIndex === feeAgreementStepIndex && feeAgreementDraft.include) {
      Object.assign(
        newErrors,
        validateOptionalFeeAgreementDraft(feeAgreementDraft),
      );
    }
    return newErrors;
  };

  const getReviewValidationIssues = (): ReviewValidationIssue[] => {
    const issues: ReviewValidationIssue[] = [];
    const add = (
      label: string,
      stepIndex: number,
      missing: boolean,
      errorKey?: string,
      message = "This field is required",
    ) => {
      if (missing) issues.push({ label, stepIndex, errorKey, message });
    };
    add("Loan Category", 0, !selectedCategory, "category", "Category is required");
    add(
      "Loan Program",
      0,
      !selectedProduct,
      "selectedProduct",
      "Program selection is required",
    );
    add(
      "Loan Purpose",
      0,
      !formData.loanRequest.purpose?.trim(),
      "loanRequest.purpose",
      "Loan purpose is required",
    );
    add(
      "Loan Amount",
      0,
      toNumber(formData.loanRequest.amount) <= 0,
      "loanRequest.amount",
      "Requested loan amount must be greater than 0",
    );
    add(
      "Closing Date",
      0,
      !formData.loanRequest.estimatedClosingDate?.trim(),
      "loanRequest.estimatedClosingDate",
      "Closing date is required",
    );
    const purpose = formData.loanRequest.purpose;
    if (
      selectedProduct &&
      isLoanRequestPurchaseDateField(selectedProduct, purpose) &&
      !formData.loanRequest.purchaseDate?.trim()
    ) {
      add(
        isLoanRequestOriginalPurchaseDate(selectedProduct, purpose)
          ? "Original Purchase Date"
          : "Purchase Date",
        0,
        true,
        "loanRequest.purchaseDate",
        isLoanRequestOriginalPurchaseDate(selectedProduct, purpose)
          ? "Original purchase date is required"
          : "Purchase date is required",
      );
    }
    add(
      "Legal Business / Entity Name",
      1,
      !formData.entity.legalName?.trim(),
      "entity.legalName",
      "Legal business / entity name is required",
    );
    add(
      "Entity Type",
      1,
      !formData.entity.entityType?.trim(),
      "entity.entityType",
      "Entity type is required",
    );
    add(
      "Formation Date",
      1,
      !formData.entity.formationDate?.trim(),
      "entity.formationDate",
      "Formation date is required",
    );
    add(
      "Years in Business",
      1,
      !formData.entity.yearsInBusiness?.trim(),
      "entity.yearsInBusiness",
      "Years in business is required",
    );

    if (showDefaultPropertyInfoFields) {
      add(
        "Property Address",
        2,
        !formData.loanRequest.businessAddress?.trim(),
        "loanRequest.businessAddress",
      );
      add("City", 2, !formData.loanRequest.city?.trim(), "loanRequest.city");
      add("Province / Territory", 2, !formData.loanRequest.state?.trim(), "loanRequest.state");
      add("Postal Code", 2, !formData.loanRequest.zip?.trim(), "loanRequest.zip");
    } else if (isSbaUsdaCollateralFlow || isAblCollateralFlow) {
      add(
        isAblCollateralFlow
          ? "Business / Industry Type"
          : getSbaCollateralTypeLabel(selectedProduct) ||
              "Business / Industry Type",
        2,
        !formData.loanRequest.collateralType?.trim(),
        "loanRequest.collateralType",
      );
    }
    if (useResidentialBorrowerPanel) {
      add(
        "Date of Birth",
        3,
        !formData.borrower.dob?.trim(),
        "borrower.dob",
      );
      add(
        "Borrower Email",
        3,
        !formData.borrower.email?.trim(),
        "borrower.email",
      );
      const unanswered = countUnansweredDeclarations(
        formData.borrower.declarations,
      );
      if (unanswered > 0) {
        add(
          unanswered === 1
            ? "Declarations (1 unanswered)"
            : `Declarations (${unanswered} unanswered)`,
          3,
          true,
          "borrower.declarations",
        );
      }
      formData.coBorrowers.forEach((coBorrower, index) => {
        if (!coBorrower.dob?.trim()) {
          add(
            `Co-Borrower ${index + 1} Date of Birth`,
            3,
            true,
            `coBorrowers.${index}.dob`,
          );
        }
        if (!coBorrower.email?.trim()) {
          add(
            `Co-Borrower ${index + 1} Email`,
            3,
            true,
            `coBorrowers.${index}.email`,
          );
        }
        const coUnanswered = countUnansweredDeclarations(
          coBorrower.declarations,
        );
        if (coUnanswered > 0) {
          add(
            coUnanswered === 1
              ? `Co-Borrower ${index + 1} Declarations (1 unanswered)`
              : `Co-Borrower ${index + 1} Declarations (${coUnanswered} unanswered)`,
            3,
            true,
            `coBorrowers.${index}.declarations`,
          );
        }
      });
    }
    return issues;
  };

  const validateAllStepsBeforeSubmit = (): boolean => {
    let newErrors: Record<string, string> = {};
    for (let i = 0; i < baseSteps.length; i++) {
      newErrors = { ...newErrors, ...collectStepValidationErrors(i) };
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleReviewSubmit = () => {
    const issues = getReviewValidationIssues();
    if (issues.length > 0) {
      toast.error("Please complete all required fields before submitting");
      return;
    }
    if (feeAgreementDraft.include) {
      const feeErrors = validateOptionalFeeAgreementDraft(feeAgreementDraft);
      if (Object.keys(feeErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...feeErrors }));
        toast.error(
          "Please complete the fee agreement fields or skip the step",
        );
        if (feeAgreementStepIndex >= 0) goToStep(feeAgreementStepIndex);
        return;
      }
    }
    if (!creditAuthorizationConsent) {
      toast.error(
        "Please agree to the Credit Authorization Consent before submitting",
      );
      return;
    }
    if (publicEmbed && !recaptchaToken) {
      toast.error("Please verify reCAPTCHA before submitting");
      return;
    }
    handleSubmitApplication();
  };

  const updateEntity = (field: string, value: string | boolean) => {
    setFormData((prev) => ({
      ...prev,
      entity: {
        ...prev.entity,
        [field]: value,
      },
    }));

    const fieldKey = `entity.${field}`;
    const rule = getRuleForKey(fieldKey);
    if (rule) {
      const result = validateValue(value, rule);
      setErrors((prev) => {
        const updated = { ...prev };
        if (result.hasError) {
          updated[fieldKey] = result.error;
        } else {
          delete updated[fieldKey];
        }
        return updated;
      });
    } else {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[fieldKey];
        return updated;
      });
    }
  };

  const handleSubmitApplication = async () => {
    try {
      if (useStandardSevenStepFlow && getReviewValidationIssues().length > 0) {
        toast.error("Please complete all required fields before submitting");
        return;
      }

      if (useStandardSevenStepFlow && !creditAuthorizationConsent) {
        toast.error(
          "Please agree to the Credit Authorization Consent before submitting",
        );
        return;
      }

      if (feeAgreementDraft.include) {
        const feeErrors = validateOptionalFeeAgreementDraft(feeAgreementDraft);
        if (Object.keys(feeErrors).length > 0) {
          setErrors((prev) => ({ ...prev, ...feeErrors }));
          toast.error(
            "Please complete the fee agreement fields or skip the step",
          );
          if (feeAgreementStepIndex >= 0) goToStep(feeAgreementStepIndex);
          return;
        }
      }

      if (!selectedProduct) {
        toast.error("Please select a loan product");
        return;
      }

      setSubmitting(true);

      const allProductFields = [
        ...(activeProduct?.unsectionedFields || []),
        ...(activeProduct?.sections || []).flatMap(
          (section: any) => section.fields || [],
        ),
      ];

      const fieldIdByKey = new Map<string, string>(
        allProductFields
          .filter((field: any) => field.fieldKey && field.fieldId)
          .map((field: any) => [field.fieldKey, field.fieldId]),
      );

      const fieldsMap = new Map<string, { value: any; fieldId?: string }>();

      const addField = (key: string, value: any, fieldId?: string) => {
        if (value === undefined || value === null || value === "") return;

        if (typeof value === "string") {
          value = value.trim();
        }

        const resolvedFieldId = fieldId ?? fieldIdByKey.get(key);

        fieldsMap.set(key, {
          value,
          ...(resolvedFieldId ? { fieldId: resolvedFieldId } : {}),
        });
      };

      /* ================= BORROWER ================= */

      if (usesBase44Financials) {
        appendResidentialBorrowerSubmission(addField, formData.borrower);

        formData.coBorrowers.forEach((borrower, index) => {
          appendResidentialBorrowerSubmission(
            addField,
            borrower,
            `coBorrower_${index + 1}`,
          );
        });
      } else {
        const fullName = formData.borrower.name.trim().split(" ");
        const firstName = fullName[0] || "";
        const lastName = fullName.slice(1).join(" ") || "";

        addField("borrowerFirstName", firstName);
        addField("borrowerLastName", lastName);
        addField("companyName", formData.borrower.entityName);
        addField("email", formData.borrower.email?.toLowerCase());
        addField("phone", formData.borrower.phone);
        addField("creditScore", formData.borrower.creditScore);

        addField("borrowerCity", formData.borrower.city);
        addField("borrowerState", formData.borrower.state);
        addField("borrowerProvince", formData.borrower.state);
        addField("borrowerCountry", "CAN");
        addField("dob", formData.borrower.dob);
        addField("ssn", formData.borrower.ssn);
        addField("address", formData.borrower.address);
        addField("mailingAddress", formData.borrower.mailingAddress);
        addField("employer", formData.borrower.employer);
      }

      /* ================= LOAN REQUEST ================= */

      const canonicalLoanProductCode =
        resolveCanonicalLoanProductCode(selectedProduct);
      addField("loanProductCode", canonicalLoanProductCode);
      addField("loanCategory", selectedCategory);
      addField("amountRequested", toNumber(formData.loanRequest.amount));
      addField("interestRate", formData.loanRequest.interestRate);
      addField("purpose", formData.loanRequest.purpose);
      addField("subPurpose", formData.loanRequest.subPurpose);
      addField("buildToRentOrSell", formData.loanRequest.buildToRentOrSell);
      addField("propertyType", formData.loanRequest.propertyType);
      addField("subPropertyType", formData.loanRequest.subPropertyType);
      addField("recourse", formData.loanRequest.recourse);
      addField("sellerFinancing", formData.loanRequest.sellerFinancing);
      addField(
        "sellerNoteAmount",
        toNumber(formData.loanRequest.sellerNoteAmount),
      );
      addField(
        "estimatedClosingDate",
        formData.loanRequest.estimatedClosingDate,
      );
      addField("rateType", formData.loanRequest.rateType);
      // addField("brokerPoints", formData.loanRequest.brokerPoints);
      addField("amortization", formData.loanRequest.amortization);

      /* ================= PROPERTY LOCATION ================= */

      addField("propertyAddress", formData.loanRequest.businessAddress);
      addField("propertyCity", formData.loanRequest.city);
      addField("propertyState", formData.loanRequest.state);
      addField("propertyProvince", formData.loanRequest.state);
      addField("propertyZip", formData.loanRequest.zip?.trim().toUpperCase());
      addField("propertyPostalCode", formData.loanRequest.zip?.trim().toUpperCase());
      addField("propertyCountry", "CAN");
      addField("market", "CA");
      addField("currency", "CAD");
      addField("numberOfUnits", formData.loanRequest.numberOfUnits);

      /* ================= LOAN TERM & ENTITY ================= */

      addField("loanTerm", formData.loanTermIncome.loanTerm);

      addField("entityLegalName", formData.entity.legalName);
      addField("entityType", formData.entity.entityType);
      addField("dba", formData.entity.dba);
      addField("formationDate", formData.entity.formationDate);
      addField("yearsInBusiness", formData.entity.yearsInBusiness);
      addField("ebitda", toNumber(formData.entity.ebitdaWithNoi));
      addField("naicsCode", formData.entity.naicsCode);
      addField("naics", formData.entity.naicsCode);
      addField("goodwillAmount", toNumber(formData.entity.goodwillAmount));
      addField(
        "inventoryIncluded",
        formData.entity.inventoryIncluded ? "yes" : "no",
      );
      addField(
        "equipmentIncluded",
        formData.entity.equipmentIncluded ? "yes" : "no",
      );
      addField("inventoryValue", toNumber(formData.entity.inventoryValue));
      addField("equipmentValue", toNumber(formData.entity.equipmentValue));
      addField(
        "businessIndustry",
        isSbaUsdaCollateralFlow || isAblCollateralFlow
          ? formData.loanRequest.collateralType
          : formData.loanRequest.propertyType,
      );

      addField("collateralType", formData.loanRequest.collateralType);
      if (formData.loanRequest.additionalCollateral.length > 0) {
        addField("additionalCollateral", [
          ...formData.loanRequest.additionalCollateral,
        ]);
      }

      if (showPrivateDetails(selectedProduct)) {
        addField(
          "privateSale",
          formData.loanRequest.privateSale ? "yes" : "no",
        );
        addField("vendorName", formData.loanRequest.vendorName);
        addField("vendorPhone", formData.loanRequest.vendorPhone);
      }

      addField(
        "currentMarketValue",
        toNumber(formData.loanRequest.currentMarketValue),
      );
      if (String(formData.loanRequest.currentLoanBalance || "").trim()) {
        addField(
          "currentLoanBalance",
          toNumber(formData.loanRequest.currentLoanBalance),
        );
      }
      addField(
        "afterRepairValue",
        toNumber(formData.loanRequest.afterRepairValue),
      );
      addField("purchasePrice", toNumber(formData.loanRequest.purchasePrice));
      addField("downPayment", toNumber(formData.loanRequest.downPayment));
      addField("useOfFunds", formData.loanRequest.useOfFunds);
      addField("exitStrategy", formData.loanRequest.exitStrategy);
      addField("rehabBudget", toNumber(formData.loanRequest.rehabCost));
      addField(
        "constructionBudget",
        toNumber(formData.loanRequest.constructionCost),
      );
      addField("purchaseDate", formData.loanRequest.purchaseDate);
      addField("totalAssets", borrowerAssets);
      addField("totalLiabilities", borrowerLiabilities);

      if (usesBase44Financials) {
        appendResidentialFinancialsSubmission(
          addField,
          formData.financials,
          totalAnnualDebtPayment,
        );
        appendEntityAnnualFinancialsSubmission(
          addField,
          formData.entityAnnualFinancials,
        );
      } else {
        addField("noiActual", formData.loanTermIncome.noiActual);
        addField("monthlyRent", formData.loanTermIncome.monthlyRent);
        addField(
          "grossRevenueActual",
          formData.loanTermIncome.grossRevenueActual,
        );
        addField(
          "grossRevenueProforma",
          formData.loanTermIncome.grossRevenueProforma,
        );
        addField("noiProforma", formData.loanTermIncome.noiProforma);
        addField("annualTaxes", formData.loanTermIncome.annualTaxes);
        addField("floodZone", formData.loanTermIncome.floodZone);
        addField("insurancePremium", formData.loanTermIncome.insurancePremium);
        addField("hoaDues", formData.loanTermIncome.hoaDues);
      }

      /* ================= CO BORROWERS ================= */

      if (!usesBase44Financials) {
        const coBorrowerSummaries = getCoBorrowerSummaries(formData, metrics);
        formData.coBorrowers.forEach((borrower, index) => {
          const i = index + 1;
          const summary = coBorrowerSummaries[index];

          Object.entries(borrower).forEach(([key, value]) => {
            if (key === "id") return;
            addField(`coBorrower_${i}_${key}`, value);
          });

          addField(`coBorrower_${i}_netWorth`, summary.netWorth);
          addField(`coBorrower_${i}_ltv`, summary.ltv);
          addField(`coBorrower_${i}_ltc`, summary.ltc);
          addField(`coBorrower_${i}_dscr`, summary.dscr);
        });
      }

      /* ================= DYNAMIC FIELDS ================= */

      const allDynamicFields = allProductFields;

      Object.entries(dynamicFormData).forEach(([fieldId, value]) => {
        if (!value || value instanceof File) return;

        const fieldMeta = allDynamicFields.find(
          (f: any) => f.fieldId === fieldId,
        );

        const key = fieldMeta?.fieldKey || fieldMeta?.label || fieldId;

        addField(key, value, fieldId);
      });

      /* ================= CALCULATED ================= */

      addField("ltvPercentage", metricToNumber(ltv));
      addField("ltcPercentage", metricToNumber(ltc));
      addField("arvPercentage", metricToNumber(arv));
      addField("dscr", metricToNumber(dscr));

      addField("totalAssets", borrowerAssets);
      addField("totalLiabilities", borrowerLiabilities);
      addField("netWorth", netWorth);

      pendingDocuments.forEach((doc, index) => {
        addField(`applicationDocument_${index}_fileName`, doc.fileName);
        addField(`applicationDocument_${index}_documentType`, doc.documentType);
      });
      addField("applicationDocumentCount", pendingDocuments.length);
      addField(
        "creditAuthorizationConsent",
        creditAuthorizationConsent ? "yes" : "no",
      );

      /* ================= FINAL PAYLOAD ================= */

      const fields = Array.from(fieldsMap.entries()).map(
        ([fieldKey, { value, fieldId }]) => ({
          fieldKey,
          value,
          ...(fieldId ? { fieldId } : {}),
        }),
      );

      const payload = {
        market: "CA",
        currency: "CAD",
        loanProductCode: resolveCanonicalLoanProductCode(selectedProduct),
        fields,
        feeAgreement: feeAgreementDraft.include
          ? {
              include: true,
              brokerPoints: toNumber(feeAgreementDraft.brokerPoints),
              upfrontFee: Number(feeAgreementDraft.upfrontFee),
              exclusivityMonths: Number(feeAgreementDraft.exclusivityMonths),
            }
          : { include: false },
      };

      const token = sessionStorage.getItem(portalConfig.tokenKey);
      const borrowerEmail = normalizeBorrowerEmail(formData.borrower.email);
      const originalBorrowerEmail = normalizeBorrowerEmail(
        initialFormData?.borrower?.email,
      );
      const borrowerStepIndex = Math.max(baseSteps.indexOf("Borrower Info"), 0);

      if (mode === "update" && editApplicationId) {
        let updateBorrowerEmail = false;
        let fieldsForUpdate = payload.fields;
        if (
          borrowerEmail &&
          originalBorrowerEmail &&
          borrowerEmail !== originalBorrowerEmail
        ) {
          const emailDecision = await confirmPortalEmailUpdate({
            previousEmail: originalBorrowerEmail,
            newEmail: borrowerEmail,
          });
          if (emailDecision === "cancel") {
            setFormData((prev) => ({
              ...prev,
              borrower: {
                ...prev.borrower,
                email: initialFormData?.borrower?.email || prev.borrower.email,
              },
            }));
            // Keep existing portal login email; still save other application edits.
            fieldsForUpdate = payload.fields.map((field) =>
              field.fieldKey === "email"
                ? {
                    ...field,
                    value:
                      initialFormData?.borrower?.email ||
                      originalBorrowerEmail,
                  }
                : field,
            );
            toast("Existing email kept. Other application changes will still be saved.", {
              icon: "ℹ️",
            });
          } else {
            updateBorrowerEmail = true;
          }
        }

        const response = await fetch(portalConfig.editUrl(editApplicationId), {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            fields: fieldsForUpdate,
            feeAgreement: payload.feeAgreement,
            ...(updateBorrowerEmail
              ? {
                  updateBorrowerEmail: true,
                  previousBorrowerEmail: originalBorrowerEmail,
                  newBorrowerEmail: borrowerEmail,
                }
              : {}),
          }),
        });

        const result = await response.json();

        if (!response.ok || result.success !== true) {
          throw new Error(result.message || "Update failed");
        }

        // Upload any newly added documents in Step 6 — without this the
        // broker can re-tag and upload files during edit, but they never
        // reach the backend. Edit endpoint returns the existing
        // `submissionId` so we can re-use the same requirement/upload flow
        // as a fresh submission.
        const submissionId = result?.data?.submissionId;
        if (pendingDocuments.length > 0 && submissionId) {
          try {
            await uploadPendingApplicationDocuments({
              apiBase: API_BASE,
              token,
              loanApplicationId: editApplicationId,
              submissionId,
              documents: pendingDocuments,
              documentPaths: portalConfig.documentPaths,
            });
          } catch (uploadError: any) {
            toast.error(
              uploadError.message ||
                "Application updated but some documents failed to upload",
            );
            navigate(portalConfig.successPath);
            return;
          }
        }

        if (Array.isArray(result?.data?.warnings)) {
          result.data.warnings.forEach((warning: string) =>
            toast.error(warning),
          );
        }
        if (result?.data?.clientPortalEmailSent) {
          toast.success(
            result.data.clientPortalEmailTo
              ? `Application updated. Portal link emailed to ${result.data.clientPortalEmailTo}.`
              : "Application updated. Portal link emailed to the client.",
          );
        } else {
          toast.success(
            feeAgreementDraft.include
              ? "Application updated. Fee agreement is available in the client portal."
              : "Application Updated Successfully",
          );
        }
        onUpdateSuccess?.(result.data?.submissionId);
        if (!embedded) {
          navigate(portalConfig.successPath);
        }
        return;
      }

      if (publicEmbed) {
        if (!recaptchaToken) {
          throw new Error("Please verify reCAPTCHA before submitting");
        }

        const publicFields = withBorrowerNameFields([...payload.fields]);
        const hasFirstName = publicFields.some(
          (f) => f.fieldKey === "first_name",
        );
        const hasLastName = publicFields.some(
          (f) => f.fieldKey === "last_name",
        );

        if (!hasFirstName) {
          publicFields.push({
            fieldKey: "first_name",
            value:
              formData.borrower.firstName ||
              formData.borrower.name?.trim().split(/\s+/)[0] ||
              "",
          });
        }

        if (!hasLastName) {
          const nameParts = formData.borrower.name?.trim().split(/\s+/) || [];
          publicFields.push({
            fieldKey: "last_name",
            value:
              formData.borrower.lastName || nameParts.slice(1).join(" ") || "",
          });
        }

        const response = await fetch(
          `${API_BASE}/api/public/broker/applications/submit`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              ...payload,
              fields: publicFields,
              captchaToken: recaptchaToken,
            }),
          },
        );

        const result = await response.json();

        if (!response.ok || result.success !== true) {
          throw new Error(result.message || "Submission failed");
        }

        if (pendingDocuments.length > 0) {
          toast(
            "Application submitted. A client portal access link was sent to the borrower email.",
            { icon: "ℹ️" },
          );
        } else {
          toast.success(
            "Application submitted. Client portal access link sent to borrower email.",
          );
        }

        discardSavedDraft();
        onPublicSubmitSuccess?.(result?.data?.submissionId);
        return;
      }

      if (borrowerEmail && token && portalConfig.checkEmailUrl) {
        const reuseDecision = await confirmReuseExistingClientPortal({
          token,
          checkEmailUrl: portalConfig.checkEmailUrl,
          email: borrowerEmail,
        });
        if (reuseDecision === "change_email") {
          const emailErrorKey = "borrower.email";
          await goToStep(borrowerStepIndex, { clearErrors: false });
          setErrors((prev) => ({
            ...prev,
            [emailErrorKey]:
              "Enter a different email address for this application.",
          }));
          setHighlightedErrorKey(emailErrorKey);
          toast("Enter a different borrower email to continue.", {
            icon: "ℹ️",
          });
          window.setTimeout(() => {
            const el = document.querySelector(
              `[data-field="${CSS.escape(emailErrorKey)}"]`,
            ) as HTMLInputElement | null;
            el?.scrollIntoView({ behavior: "smooth", block: "center" });
            el?.focus?.({ preventScroll: true });
            el?.select?.();
          }, 180);
          window.setTimeout(() => {
            setHighlightedErrorKey((current) =>
              current === emailErrorKey ? null : current,
            );
          }, 4500);
          return;
        }
      }

      const response = await fetch(portalConfig.submitUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...payload,
          fields: withBorrowerNameFields(payload.fields),
          ...(incompleteApplicationIdRef.current
            ? { incompleteApplicationId: incompleteApplicationIdRef.current }
            : {}),
        }),
      });

      const result = await response.json();

      if (!response.ok || result.success !== true) {
        throw new Error(result.message || "Submission failed");
      }

      const loanApplicationId = result?.data?.applicationId;
      const submissionId = result?.data?.submissionId;

      if (pendingDocuments.length > 0 && loanApplicationId && submissionId) {
        try {
          await uploadPendingApplicationDocuments({
            apiBase: API_BASE,
            token,
            loanApplicationId,
            submissionId,
            documents: pendingDocuments,
            documentPaths: portalConfig.documentPaths,
          });
        } catch (uploadError: any) {
          toast.error(
            uploadError.message ||
              "Application saved but some documents failed to upload",
          );
          discardSavedDraft();
          goToPostSubmitDestination(submissionId);
          return;
        }
      }

      if (Array.isArray(result?.data?.warnings)) {
        result.data.warnings
          .filter(
            (warning: string) =>
              !(
                result?.data?.nameMismatch &&
                isPortalNameMismatchWarning(warning)
              ),
          )
          .forEach((warning: string) => toast.error(warning));
      }
      discardSavedDraft();
      toast.success(
        feeAgreementDraft.include
          ? "Application submitted. Fee agreement is now available in the client portal."
          : "Application submitted. Client portal access link sent to borrower email.",
      );
      if (token) {
        await maybeSyncPortalNameAfterSubmit({
          resultData: result?.data,
          token,
          updateIdentityUrl: portalConfig.updateIdentityUrl,
          formData,
        });
      }
      goToPostSubmitDestination(submissionId);
    } catch (error: any) {
      const message = error.message || "Something went wrong";
      toast.error(message);
      // Portal login email conflict: keep user on borrower email to pick another.
      if (
        mode === "update" &&
        /already used by another client portal account/i.test(message)
      ) {
        const emailErrorKey = "borrower.email";
        const stepIndex = Math.max(baseSteps.indexOf("Borrower Info"), 0);
        await goToStep(stepIndex, { clearErrors: false });
        setErrors((prev) => ({
          ...prev,
          [emailErrorKey]:
            "This email is already used by another client portal account. Enter a different email.",
        }));
        setHighlightedErrorKey(emailErrorKey);
        window.setTimeout(() => {
          const el = document.querySelector(
            `[data-field="${CSS.escape(emailErrorKey)}"]`,
          ) as HTMLInputElement | null;
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          el?.focus?.({ preventScroll: true });
          el?.select?.();
        }, 180);
        window.setTimeout(() => {
          setHighlightedErrorKey((current) =>
            current === emailErrorKey ? null : current,
          );
        }, 4500);
      }
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const fetchLoanProducts = async () => {
      try {
        setLoadingProducts(true);

        const data = await fetchLoanProductCatalog(portalConfig);
        const products = data?.products || [];

        // If catalog is empty/unreachable codes, still allow category-mapped products.
        if (products.length === 0) {
          const allCategoryCodes = Array.from(
            new Set(Object.values(CATEGORY_LOAN_TYPES).flat()),
          );
          setProductsMeta(
            allCategoryCodes.map((code) => ({
              productId: code,
              loanProductCode: code,
              name: PRODUCT_LABELS[code] || code,
              sections: [],
              unsectionedFields: [],
            })),
          );
        } else {
          setProductsMeta(products);
        }

        // setApplicationId("");
        setLoanProducts([]);
        setDynamicSections([]);
      } catch (error: any) {
        console.error("Error fetching loan products:", error);

        // Local fallback so the form remains usable without Application Builder
        const allCategoryCodes = Array.from(
          new Set(Object.values(CATEGORY_LOAN_TYPES).flat()),
        );
        setProductsMeta(
          allCategoryCodes.map((code) => ({
            productId: code,
            loanProductCode: code,
            name: PRODUCT_LABELS[code] || code,
            sections: [],
            unsectionedFields: [],
          })),
        );
        // setApplicationId("");
        setLoanProducts([]);
        setDynamicSections([]);
        toast.error(
          error.message ||
            "Catalog unavailable — using built-in loan product list",
        );
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchLoanProducts();
  }, [portal, portalConfig]);

  const fetchSectionsByProduct = async () => {
    // Application Builder removed — form fields are static per product flow.
    setDynamicSections([]);
  };

  useEffect(() => {
    if (!lastAddedId) return;

    const el = coBorrowerRefs.current[lastAddedId];

    if (el) {
      el.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [lastAddedId]);

  const metrics = computeLoanMetrics({
    selectedProduct,
    usesBase44Financials,
    formData,
  });
  const {
    borrowerAssets,
    borrowerLiabilities,
    netWorth,
    rehabCost,
    constructionCost,
    totalFlipCost,
    totalConstructionCost,
    downPaymentTotal,
    hasSellerFinancing,
    sellerFinancingTotal,
    loanAmountTotal,
    purchasePriceTotal,
    hasPurchasePrice,
    equityTargetTotal,
    equityGrandTotal,
    equityMismatchError,
    marketValue,
    asIsEquity,
    valuationCapex,
    valuationProjectCost,
    ltv,
    ltc,
    arv,
    dscr,
    monthlyPaymentDisplay,
    totalAnnualDebtPayment,
  } = metrics;

  const handleDynamicFieldChange = (fieldId: string, value: any) => {
    setDynamicFormData((prev) => ({
      ...prev,
      [fieldId]: value,
    }));
  };

  const renderField = (field: any, hasError?: boolean) => {
    const commonClasses = `
  h-10 w-full rounded-lg border bg-white px-3 text-sm text-slate-800 outline-none transition
  dark:bg-slate-950 dark:text-slate-200
  focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15
  ${
    hasError
      ? "border-rose-500 bg-rose-50 dark:bg-rose-900/20"
      : "border-slate-200 dark:border-slate-700"
  }
  `;

    switch (field.type) {
      case "TEXT": {
        const lowerKey = (field.fieldKey || field.label || "").toLowerCase();

        const isPhone = lowerKey.includes("phone");
        const isSSN = lowerKey.includes("ssn");

        return (
          <input
            type="text"
            inputMode={isPhone || isSSN ? "numeric" : "text"}
            placeholder={field.placeholder || ""}
            required={field.required}
            value={dynamicFormData[field.fieldId] || ""}
            onChange={(e) => {
              let value = e.target.value;

              if (isPhone) {
                value = formatUSPhone(value);
              }

              if (isSSN) {
                value = formatSSN(value);
              }

              handleDynamicFieldChange(field.fieldId, value);
            }}
            className={commonClasses}
          />
        );
      }

      case "TEXTAREA":
      case "textarea":
        return (
          <textarea
            rows={4}
            placeholder={field.placeholder || ""}
            required={field.required}
            value={dynamicFormData[field.fieldId] || ""}
            onChange={(e) =>
              handleDynamicFieldChange(field.fieldId, e.target.value)
            }
            className={commonClasses}
          />
        );

      case "EMAIL":
        return (
          <input
            type="email"
            placeholder={field.placeholder || ""}
            required={field.required}
            value={dynamicFormData[field.fieldId] || ""}
            onChange={(e) =>
              handleDynamicFieldChange(field.fieldId, e.target.value)
            }
            className={commonClasses}
          />
        );

      case "NUMBER": {
        const lowerKey = (field.fieldKey || field.label || "").toLowerCase();

        const isPhone = lowerKey.includes("phone");
        const isSSN = lowerKey.includes("ssn");

        return (
          <input
            type="text"
            inputMode="numeric"
            placeholder={field.placeholder || ""}
            required={field.required}
            value={dynamicFormData[field.fieldId] || ""}
            onChange={(e) => {
              let value = e.target.value;

              if (isPhone) {
                value = formatUSPhone(value);
              } else if (isSSN) {
                value = formatSSN(value);
              }
              handleDynamicFieldChange(field.fieldId, value);
            }}
            className={commonClasses}
          />
        );
      }

      case "DATE":
        return (
          <LoanDateField
            value={dynamicFormData[field.fieldId] || ""}
            onChange={(val) => handleDynamicFieldChange(field.fieldId, val)}
            className={commonClasses.replace(/^w-full\s+/, "")}
          />
        );

      case "SELECT":
        return (
          <select
            required={field.required}
            value={dynamicFormData[field.fieldId] || ""}
            onChange={(e) =>
              handleDynamicFieldChange(field.fieldId, e.target.value)
            }
            className={commonClasses}
          >
            <option value="">Select</option>
            {field.options?.map((opt: string, i: number) => (
              <option key={i} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        );

      case "RADIO":
        return (
          <div
            className={`mt-1 flex flex-wrap gap-5 rounded-lg border bg-white p-2.5 text-sm text-slate-800 dark:bg-slate-950 dark:text-slate-200 ${
              hasError
                ? "border-rose-500 bg-rose-50 dark:bg-rose-900/20"
                : "border-slate-200 dark:border-slate-700"
            }`}
          >
            {field.options?.map((opt: string, i: number) => (
              <label key={i} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name={field.fieldKey}
                  value={opt}
                  checked={dynamicFormData[field.fieldId] === opt}
                  onChange={() => handleDynamicFieldChange(field.fieldId, opt)}
                />
                {opt}
              </label>
            ))}
          </div>
        );

      case "CHECKBOX_GROUP":
        return (
          <div
            className={`mt-1 flex flex-wrap gap-4 rounded-lg border bg-white p-2.5 text-sm text-slate-800 dark:bg-slate-950 dark:text-slate-200 ${
              hasError
                ? "border-rose-500 bg-rose-50 dark:bg-rose-900/20"
                : "border-slate-200 dark:border-slate-700"
            }`}
          >
            {field.options?.map((opt: string, i: number) => (
              <label key={i} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  value={opt}
                  checked={
                    dynamicFormData[field.fieldId]?.includes(opt) || false
                  }
                  onChange={(e) => {
                    const prevValues = dynamicFormData[field.fieldId] || [];

                    if (e.target.checked) {
                      handleDynamicFieldChange(field.fieldId, [
                        ...prevValues,
                        opt,
                      ]);
                    } else {
                      handleDynamicFieldChange(
                        field.fieldId,
                        prevValues.filter((v: string) => v !== opt),
                      );
                    }
                  }}
                />
                {opt}
              </label>
            ))}
          </div>
        );
      default:
        return null;
    }
  };

  const goToStep = async (
    stepIndex: number,
    options?: { clearErrors?: boolean },
  ) => {
    if (options?.clearErrors !== false) {
      setErrors({});
      setHighlightedErrorKey(null);
    }

    if (backendDraftEnabled) {
      try {
        await persistIncompleteApplication({
          force: true,
          draftOverride: { currentStep: stepIndex },
        });
      } catch {
        // Step navigation should still proceed; background autosave will retry.
      }
    }

    setCurrentStep(stepIndex);

    if (
      !useStandardSevenStepFlow &&
      stepIndex !== feeAgreementStepIndex &&
      stepIndex >= baseSteps.length
    ) {
      setActiveSectionIndex(stepIndex - baseSteps.length);
    } else {
      setActiveSectionIndex(null);
    }
  };

  const goToReviewIssue = async (issue: ReviewValidationIssue) => {
    const stepErrors = {
      ...collectStepValidationErrors(issue.stepIndex),
    };
    if (issue.errorKey) {
      stepErrors[issue.errorKey] =
        issue.message || stepErrors[issue.errorKey] || "This field is required";
    }

    await goToStep(issue.stepIndex, { clearErrors: false });
    setErrors(stepErrors);
    setHighlightedErrorKey(issue.errorKey || null);

    window.setTimeout(() => {
      const key = issue.errorKey;
      let el: HTMLElement | null = null;
      if (key) {
        el = document.querySelector(
          `[data-field="${CSS.escape(key)}"]`,
        ) as HTMLElement | null;
      }
      if (!el) {
        el = document.querySelector(
          "input.border-red-500, select.border-red-500, textarea.border-red-500, [data-field].ring-red-500",
        ) as HTMLElement | null;
      }
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      const focusable = (
        el?.matches?.("input, select, textarea, button")
          ? el
          : el?.querySelector(
              "input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])",
            )
      ) as HTMLElement | null;
      focusable?.focus?.({ preventScroll: true });
    }, 180);

    if (issue.errorKey) {
      window.setTimeout(() => {
        setHighlightedErrorKey((current) =>
          current === issue.errorKey ? null : current,
        );
      }, 4500);
    }
  };

  const handleReviewEditStep = (
    stepIndex: number,
    issue?: ReviewValidationIssue,
  ) => {
    if (issue) {
      void goToReviewIssue(issue);
      return;
    }
    // Accordion "Edit": jump to step and highlight every missing field there.
    void (async () => {
      const stepErrors = collectStepValidationErrors(stepIndex);
      await goToStep(stepIndex, { clearErrors: false });
      setErrors(stepErrors);
      const firstKey = Object.keys(stepErrors)[0] || null;
      setHighlightedErrorKey(firstKey);
      window.setTimeout(() => {
        const el = firstKey
          ? (document.querySelector(
              `[data-field="${CSS.escape(firstKey)}"]`,
            ) as HTMLElement | null)
          : (document.querySelector(
              "input.border-red-500, select.border-red-500, textarea.border-red-500",
            ) as HTMLElement | null);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 180);
      if (firstKey) {
        window.setTimeout(() => {
          setHighlightedErrorKey((current) =>
            current === firstKey ? null : current,
          );
        }, 4500);
      }
    })();
  };

  const fieldErrorClass = (key: string, extraWhenError = "") => {
    const hasError = Boolean(errors[key]);
    const isHighlighted = highlightedErrorKey === key;
    return [
      hasError ? `border-red-500 bg-red-50 ${extraWhenError}`.trim() : "",
      isHighlighted ? "ring-2 ring-red-500 ring-offset-1" : "",
    ]
      .filter(Boolean)
      .join(" ");
  };

  const handleStepClick = (index: number) => {
    if (index === currentStep) return;
    void goToStep(index);
  };

  useEffect(() => {
    if (selectedProduct) {
      fetchSectionsByProduct();
    }
  }, [selectedProduct]);

  useEffect(() => {
    if (!isRentalPortfolioProduct(selectedProduct)) return;

    setFormData((prev) => {
      if (prev.financials.rentalProperty) return prev;

      return {
        ...prev,
        financials: {
          ...prev.financials,
          rentalProperty: true,
        },
      };
    });
  }, [selectedProduct]);

  useEffect(() => {
    if (!selectedCategory) return;

    const allowedProducts = CATEGORY_LOAN_TYPES[selectedCategory] || [];
    const categoryProducts = allowedProducts;

    const catalogCodes = productsMeta.map((p: any) =>
      String(p.loanProductCode || ""),
    );

    const resolvedProducts = resolveCategoryLoanProducts(
      categoryProducts,
      catalogCodes,
    );

    // Prefer catalog matches; if none match category mapping, show category codes.
    const nextProducts =
      resolvedProducts.length > 0 ? resolvedProducts : categoryProducts;
    setLoanProducts(nextProducts);

    setSelectedProduct((prev) => {
      if (
        mode === "update" &&
        initialSelectedProduct &&
        isProductAllowedInCategory(initialSelectedProduct, selectedCategory)
      ) {
        return initialSelectedProduct;
      }
      if (prev && nextProducts.includes(prev)) return prev;
      if (
        prev &&
        nextProducts.length === 0 &&
        isProductAllowedInCategory(prev, selectedCategory)
      ) {
        return prev;
      }
      return "";
    });
  }, [
    selectedCategory,
    productsMeta,
    mode,
    initialSelectedProduct,
    entitlements?.loanTypes,
  ]);

  const updateBorrower = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      borrower: {
        ...prev.borrower,
        [field]: value,
      },
    }));

    // Live validation
    const fieldKey = `borrower.${field}`;
    const rule = getRuleForKey(fieldKey);
    if (rule) {
      const result = validateValue(value, rule);
      setErrors((prev) => {
        const updated = { ...prev };
        if (result.hasError) {
          updated[fieldKey] = result.error;
        } else {
          delete updated[fieldKey];
        }
        return updated;
      });
    } else {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[fieldKey];
        return updated;
      });
    }
  };

  const updateCoBorrower = (index: number, field: string, value: string) => {
    setFormData((prev) => {
      const updated = [...prev.coBorrowers];
      updated[index] = {
        ...updated[index],
        [field]: value,
      };
      return { ...prev, coBorrowers: updated };
    });

    // Live validation - resolve indexed key to rule (e.g. "coBorrowers.0.name" → "coBorrower.name")
    const indexedKey = `coBorrowers.${index}.${field}`;
    const rule = getRuleForKey(indexedKey);
    if (rule) {
      const result = validateValue(value, rule);
      setErrors((prev) => {
        const updated = { ...prev };
        if (result.hasError) {
          updated[indexedKey] = result.error;
        } else {
          delete updated[indexedKey];
        }
        return updated;
      });
    } else {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[indexedKey];
        return updated;
      });
    }
  };

  const updateBorrowerNested = <T extends Record<string, unknown>>(
    scope: "borrower" | "coBorrower",
    nestedKey: "assets" | "liabilities" | "declarations" | "realEstateOwned",
    field: string,
    value: unknown,
    coIndex?: number,
  ) => {
    setFormData((prev) => {
      if (scope === "borrower") {
        const current = prev.borrower[nestedKey] as unknown as T;
        return {
          ...prev,
          borrower: {
            ...prev.borrower,
            [nestedKey]:
              nestedKey === "realEstateOwned"
                ? (value as RealEstateOwnedEntry[])
                : { ...current, [field]: value },
          },
        };
      }

      const updated = [...prev.coBorrowers];
      const current = updated[coIndex!][nestedKey] as unknown as T;
      updated[coIndex!] = {
        ...updated[coIndex!],
        [nestedKey]:
          nestedKey === "realEstateOwned"
            ? (value as RealEstateOwnedEntry[])
            : { ...current, [field]: value },
      };
      return { ...prev, coBorrowers: updated };
    });

    if (nestedKey === "declarations") {
      const errorKey =
        scope === "borrower"
          ? `borrower.declarations.${field}`
          : `coBorrowers.${coIndex}.declarations.${field}`;

      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[errorKey];
        return updated;
      });
    }
  };

  const updateBorrowerAmountField = (
    scope: "borrower" | "coBorrower",
    field: "totalCashReserves" | "existingDebt",
    rawValue: string,
    coIndex?: number,
  ) => {
    const cleaned = (rawValue ?? "").replace(/[^\d.]/g, "");
    const parts = cleaned.split(".");
    const normalized =
      parts.length > 1
        ? `${parts[0]}.${parts.slice(1).join("")}`
        : parts[0] || "";
    const formatted = normalized
      ? Number(normalized).toLocaleString("en-US")
      : "";

    if (scope === "borrower") {
      updateBorrower(field, formatted);
      return;
    }

    updateCoBorrower(coIndex!, field, formatted);
  };

  const addBorrowerProperty = (
    scope: "borrower" | "coBorrower",
    coIndex?: number,
  ) => {
    setFormData((prev) => {
      const property = createEmptyRealEstateProperty();
      if (scope === "borrower") {
        return {
          ...prev,
          borrower: {
            ...prev.borrower,
            realEstateOwned: [...prev.borrower.realEstateOwned, property],
          },
        };
      }

      const updated = [...prev.coBorrowers];
      updated[coIndex!] = {
        ...updated[coIndex!],
        realEstateOwned: [...updated[coIndex!].realEstateOwned, property],
      };
      return { ...prev, coBorrowers: updated };
    });
  };

  const removeBorrowerProperty = (
    scope: "borrower" | "coBorrower",
    propertyId: number,
    coIndex?: number,
  ) => {
    setFormData((prev) => {
      if (scope === "borrower") {
        return {
          ...prev,
          borrower: {
            ...prev.borrower,
            realEstateOwned: prev.borrower.realEstateOwned.filter(
              (entry) => entry.id !== propertyId,
            ),
          },
        };
      }

      const updated = [...prev.coBorrowers];
      updated[coIndex!] = {
        ...updated[coIndex!],
        realEstateOwned: updated[coIndex!].realEstateOwned.filter(
          (entry) => entry.id !== propertyId,
        ),
      };
      return { ...prev, coBorrowers: updated };
    });

    const errorPrefix =
      scope === "borrower"
        ? `borrower.realEstateOwned.${propertyId}.`
        : `coBorrowers.${coIndex}.realEstateOwned.${propertyId}.`;
    setErrors((prev) => {
      const updated = { ...prev };
      Object.keys(updated).forEach((key) => {
        if (key.startsWith(errorPrefix)) delete updated[key];
      });
      return updated;
    });
  };

  const updateBorrowerProperty = (
    scope: "borrower" | "coBorrower",
    propertyId: number,
    field: keyof RealEstateOwnedEntry,
    value: string,
    coIndex?: number,
  ) => {
    setFormData((prev) => {
      const mapProperties = (entries: RealEstateOwnedEntry[]) =>
        entries.map((entry) =>
          entry.id === propertyId ? { ...entry, [field]: value } : entry,
        );

      if (scope === "borrower") {
        return {
          ...prev,
          borrower: {
            ...prev.borrower,
            realEstateOwned: mapProperties(prev.borrower.realEstateOwned),
          },
        };
      }

      const updated = [...prev.coBorrowers];
      updated[coIndex!] = {
        ...updated[coIndex!],
        realEstateOwned: mapProperties(updated[coIndex!].realEstateOwned),
      };
      return { ...prev, coBorrowers: updated };
    });

    // Live validation - field key uses property.${field} for rules lookup
    const fieldKey = `property.${String(field)}`;
    const rule = getRuleForKey(fieldKey);
    if (rule) {
      const result = validateValue(value, rule);
      // For properties inside co-borrowers, namespace the error
      const errorKey =
        scope === "borrower"
          ? `borrower.realEstateOwned.${propertyId}.${String(field)}`
          : `coBorrowers.${coIndex}.realEstateOwned.${propertyId}.${String(field)}`;
      setErrors((prev) => {
        const updated = { ...prev };
        if (result.hasError) {
          updated[errorKey] = result.error;
        } else {
          delete updated[errorKey];
        }
        return updated;
      });
    }
  };

  const updateBorrowerPropertyAmount = (
    scope: "borrower" | "coBorrower",
    propertyId: number,
    field: keyof RealEstateOwnedEntry,
    rawValue: string,
    coIndex?: number,
  ) => {
    const cleaned = (rawValue ?? "").replace(/[^\d.]/g, "");
    const parts = cleaned.split(".");
    const normalized =
      parts.length > 1
        ? `${parts[0]}.${parts.slice(1).join("")}`
        : parts[0] || "";
    const formatted = normalized
      ? Number(normalized).toLocaleString("en-US")
      : "";
    updateBorrowerProperty(scope, propertyId, field, formatted, coIndex);
  };

  const addBorrowerSoldProperty = (
    scope: "borrower" | "coBorrower",
    coIndex?: number,
  ) => {
    setFormData((prev) => {
      const property = createEmptyRecentlySoldProperty();
      if (scope === "borrower") {
        return {
          ...prev,
          borrower: {
            ...prev.borrower,
            recentlySoldProperties: [
              ...(prev.borrower.recentlySoldProperties || []),
              property,
            ],
          },
        };
      }

      const updated = [...prev.coBorrowers];
      updated[coIndex!] = {
        ...updated[coIndex!],
        recentlySoldProperties: [
          ...(updated[coIndex!].recentlySoldProperties || []),
          property,
        ],
      };
      return { ...prev, coBorrowers: updated };
    });
  };

  const removeBorrowerSoldProperty = (
    scope: "borrower" | "coBorrower",
    propertyId: number,
    coIndex?: number,
  ) => {
    setFormData((prev) => {
      if (scope === "borrower") {
        return {
          ...prev,
          borrower: {
            ...prev.borrower,
            recentlySoldProperties: (
              prev.borrower.recentlySoldProperties || []
            ).filter((entry) => entry.id !== propertyId),
          },
        };
      }

      const updated = [...prev.coBorrowers];
      updated[coIndex!] = {
        ...updated[coIndex!],
        recentlySoldProperties: (
          updated[coIndex!].recentlySoldProperties || []
        ).filter((entry) => entry.id !== propertyId),
      };
      return { ...prev, coBorrowers: updated };
    });

    const errorPrefix =
      scope === "borrower"
        ? `borrower.recentlySoldProperties.${propertyId}.`
        : `coBorrowers.${coIndex}.recentlySoldProperties.${propertyId}.`;
    setErrors((prev) => {
      const updated = { ...prev };
      Object.keys(updated).forEach((key) => {
        if (key.startsWith(errorPrefix)) delete updated[key];
      });
      return updated;
    });
  };

  const updateBorrowerSoldProperty = (
    scope: "borrower" | "coBorrower",
    propertyId: number,
    field: keyof RecentlySoldPropertyEntry,
    value: string,
    coIndex?: number,
  ) => {
    setFormData((prev) => {
      const mapProperties = (entries: RecentlySoldPropertyEntry[]) =>
        entries.map((entry) =>
          entry.id === propertyId ? { ...entry, [field]: value } : entry,
        );

      if (scope === "borrower") {
        return {
          ...prev,
          borrower: {
            ...prev.borrower,
            recentlySoldProperties: mapProperties(
              prev.borrower.recentlySoldProperties || [],
            ),
          },
        };
      }

      const updated = [...prev.coBorrowers];
      updated[coIndex!] = {
        ...updated[coIndex!],
        recentlySoldProperties: mapProperties(
          updated[coIndex!].recentlySoldProperties || [],
        ),
      };
      return { ...prev, coBorrowers: updated };
    });

    const fieldKey = `soldProperty.${String(field)}`;
    const rule = getRuleForKey(fieldKey);
    const errorKey =
      scope === "borrower"
        ? `borrower.recentlySoldProperties.${propertyId}.${String(field)}`
        : `coBorrowers.${coIndex}.recentlySoldProperties.${propertyId}.${String(field)}`;
    const soldDateErrorKey =
      scope === "borrower"
        ? `borrower.recentlySoldProperties.${propertyId}.soldDate`
        : `coBorrowers.${coIndex}.recentlySoldProperties.${propertyId}.soldDate`;

    setErrors((prev) => {
      const updated = { ...prev };
      if (rule) {
        const result = validateValue(value, rule);
        if (result.hasError) {
          updated[errorKey] = result.error;
        } else {
          delete updated[errorKey];
        }
      }

      if (field === "purchaseDate" || field === "soldDate") {
        const entries =
          scope === "borrower"
            ? formData.borrower.recentlySoldProperties || []
            : formData.coBorrowers[coIndex!]?.recentlySoldProperties || [];
        const entry = entries.find((item) => item.id === propertyId);
        const purchaseDate =
          field === "purchaseDate" ? value : entry?.purchaseDate || "";
        const soldDate = field === "soldDate" ? value : entry?.soldDate || "";
        if (
          purchaseDate.trim() &&
          soldDate.trim() &&
          soldDate < purchaseDate
        ) {
          updated[soldDateErrorKey] =
            "Sold date must be on or after purchase date";
        } else if (
          updated[soldDateErrorKey] ===
          "Sold date must be on or after purchase date"
        ) {
          delete updated[soldDateErrorKey];
        }
      }

      return updated;
    });
  };

  const updateBorrowerSoldPropertyAmount = (
    scope: "borrower" | "coBorrower",
    propertyId: number,
    field: keyof RecentlySoldPropertyEntry,
    rawValue: string,
    coIndex?: number,
  ) => {
    const cleaned = (rawValue ?? "").replace(/[^\d.]/g, "");
    const parts = cleaned.split(".");
    const normalized =
      parts.length > 1
        ? `${parts[0]}.${parts.slice(1).join("")}`
        : parts[0] || "";
    const formatted = normalized
      ? Number(normalized).toLocaleString("en-US")
      : "";
    updateBorrowerSoldProperty(scope, propertyId, field, formatted, coIndex);
  };

  const loanPurposeOptions = LOAN_PURPOSE_MAP[selectedProduct] || [];
  const topPurposeOptions = LOAN_TOP_PURPOSE_MAP[selectedProduct] || [];
  const subPurposeOptions = LOAN_SUB_PURPOSE_MAP[selectedProduct] || [];

  // For products that have a top-level purpose + sub-purpose split, use the
  // top-level list for the "Loan Purpose" dropdown and surface sub-purposes
  // in a separate "Sub-Loan Purpose" dropdown.
  const purposesToShow =
    topPurposeOptions.length > 0
      ? topPurposeOptions
      : loanPurposeOptions && loanPurposeOptions.length > 0
        ? loanPurposeOptions
        : ALL_LOAN_PURPOSES;

  const subPropertyOptions =
    PROPERTY_TYPE_MAP[formData.loanRequest.propertyType] || [];

  // All 7 Canadian lending categories are enabled in Canadian Loan Application.
  const categories: LoanCategory[] = useMemo(
    () => [...ALL_LOAN_CATEGORIES] as LoanCategory[],
    [],
  );

  const allowedLoanCategories = useMemo(
    () => [...CANADIAN_CATEGORY_CODES],
    [],
  );

  // Clear category if no longer entitled (e.g. after entitlements load)
  useEffect(() => {
    if (!selectedCategory || entitlementsLoading) return;
    if (!isLoanCategoryAllowed(selectedCategory, allowedLoanCategories)) {
      setSelectedCategory("");
      setSelectedProduct("");
    }
  }, [allowedLoanCategories, selectedCategory, entitlementsLoading]);

  // After add-on checkout return: refresh entitlements and auto-select unlocked category
  useEffect(() => {
    if (typeof window === "undefined" || publicEmbed) return;
    const params = new URLSearchParams(window.location.search);
    const upgrade = params.get("categoryUpgrade");
    if (!upgrade) return;

    const unlock = params.get("unlock") || "";
    const cleanUrl = () => {
      window.history.replaceState({}, "", window.location.pathname);
    };

    if (upgrade === "cancelled") {
      toast("Checkout cancelled — no charges were made.", { icon: "ℹ️" });
      cleanUrl();
      return;
    }

    if (upgrade !== "paid") return;

    toast.success(
      "Payment received. Unlocking your loan category once billing confirms…",
    );
    cleanUrl();

    let attempts = 0;
    let cancelled = false;
    const poll = async () => {
      while (!cancelled && attempts < 8) {
        attempts += 1;
        const ents = await refreshEntitlements();
        const allowed = ents?.loanCategories || [];
        if (unlock && isLoanCategoryAllowed(unlock, allowed)) {
          setSelectedCategory(unlock as LoanCategory);
          setUpgradeCategory(null);
          toast.success("Loan category unlocked — you can continue your application.");
          return;
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      if (!cancelled) {
        toast(
          "Payment received. If the category is still locked, refresh in a few seconds.",
          { icon: "ℹ️" },
        );
      }
    };
    void poll();

    return () => {
      cancelled = true;
    };
  }, [publicEmbed, refreshEntitlements]);

  const CATEGORY_ICONS: Record<string, any> = {
    CA_CRE: Building2,
    CA_BUSINESS: Landmark,
    CA_CONSTRUCTION: Building2,
    CA_MULTIFAMILY_CMHC: HomeIcon,
    CA_ABL: Settings,
    CA_EQUIPMENT: Settings,
    CA_ALTERNATIVE_PRIVATE: Landmark,
    CA_ADDITIONAL_PROGRAMS: Landmark,
  };

  const CATEGORY_LABELS: Record<string, string> = {
    ...CANADIAN_CATEGORY_LABELS,
  };

  const selectedProductLabel =
    PRODUCT_LABELS[selectedProduct] ||
    (selectedProduct ?? "").replace(/_/g, " ");

  const reviewValidationIssues = useMemo(
    () => getReviewValidationIssues(),
    [useStandardSevenStepFlow, selectedCategory, selectedProduct, formData],
  );

  const reviewSections = useMemo(() => {
    if (!useStandardSevenStepFlow) return [];
    const sections = buildResidentialReviewSections({
      loanRequest: formData.loanRequest,
      entity: formData.entity,
      borrower: formData.borrower,
      financials: formData.financials,
      pendingDocuments,
      productLabel: selectedProductLabel,
      selectedProduct,
    });
    if (includeFeeAgreementStep) {
      sections.push({
        stepIndex: feeAgreementStepIndex,
        title: "Fee Agreement",
        rows: feeAgreementDraft.include
          ? [
              {
                label: "Included",
                value: "Yes — will appear in client portal",
              },
              {
                label: "Broker Points",
                value: feeAgreementDraft.brokerPoints
                  ? `${feeAgreementDraft.brokerPoints}%`
                  : "—",
              },
              {
                label: "Upfront Fee",
                value: feeAgreementDraft.upfrontFee
                  ? `CA$${feeAgreementDraft.upfrontFee} CAD`
                  : "—",
              },
              {
                label: "Exclusivity",
                value: feeAgreementDraft.exclusivityMonths
                  ? `${feeAgreementDraft.exclusivityMonths} months`
                  : "—",
              },
            ]
          : [
              {
                label: "Included",
                value: "Skipped (optional)",
              },
            ],
      });
    }
    return sections;
  }, [
    useStandardSevenStepFlow,
    includeFeeAgreementStep,
    feeAgreementStepIndex,
    feeAgreementDraft,
    formData.loanRequest,
    formData.entity,
    formData.borrower,
    formData.financials,
    pendingDocuments,
    selectedProductLabel,
    selectedProduct,
  ]);

  const isReviewStep =
    useStandardSevenStepFlow && currentStep === reviewStepIndex;

  const selectionBannerText =
    selectedCategory && selectedProduct
      ? formData.loanRequest.purpose?.trim()
        ? `${CATEGORY_LABELS[selectedCategory]} — ${selectedProductLabel} · ${formData.loanRequest.purpose.trim()}`
        : `${CATEGORY_LABELS[selectedCategory]} — ${selectedProductLabel}`
      : "";

  const showLoanRequestPurchaseDateReplacesAmortization =
    isLoanRequestPurchaseDateReplacesAmortization(
      selectedProduct,
      formData.loanRequest.purpose,
    );

  const showLoanRequestPurchaseDateWithAmortization =
    isPurchaseDateWithAmortization(
      selectedProduct,
      formData.loanRequest.purpose,
    );

  const loanRequestPurchaseDateLabel = getLoanRequestPurchaseDateLabel(
    selectedProduct,
    formData.loanRequest.purpose,
  );

  const showLoanRequestAmortization =
    !showLoanRequestPurchaseDateReplacesAmortization &&
    !hidesLoanRequestAmortization(
      selectedProduct,
      formData.loanRequest.purpose,
    );

  const showPropertyPurchaseDate = !shouldHidePropertyPurchaseDate(
    selectedProduct,
    formData.loanRequest.purpose,
  );

  return (
    <>
      {incompleteHydrating ? (
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
          Restoring incomplete application…
        </div>
      ) : null}
      <div
        className={
          embedded
            ? `bg-transparent font-[Inter,system-ui,sans-serif]${
                incompleteHydrating ? " hidden" : ""
              }`
            : `min-h-screen bg-slate-50 px-4 py-4 font-[Inter,system-ui,sans-serif] dark:bg-slate-900 sm:px-6${
                incompleteHydrating ? " hidden" : ""
              }`
        }
      >
        {/* ===== FIXED HEADER SECTION ===== */}
        <div
          className={
            embedded
              ? "w-full pb-2"
              : "sticky top-[1px] z-30 w-full border-b border-slate-200/80 bg-slate-50/95 pb-3 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95"
          }
        >
          {/* HEADER */}
          <div className="mb-3">
            {/* BACK BUTTON */}
            {!embedded && (
              <button
                type="button"
                onClick={async () => {
                  if (backendDraftEnabled) {
                    try {
                      await persistIncompleteApplication({ force: true });
                    } catch (error: any) {
                      toast.error(
                        error.message || "Could not save incomplete application",
                      );
                    }
                  }
                  navigate(portalConfig.successPath);
                }}
                className="mb-3 inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-[#4C78F5] transition hover:bg-[#4C78F5]/[0.06] dark:border-slate-700 dark:bg-slate-950 dark:text-sky-300 dark:hover:bg-sky-500/10"
              >
                <IoArrowBack size={16} />
                {portalConfig.backLabel}
              </button>
            )}

            {/* TITLE + SHARE LINK */}
            {!embedded && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C78F5]">
                      Canadian Application
                    </p>
                    <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
                      Canada · CAD
                    </span>
                  </div>
                  <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                    {mode === "update"
                      ? "Update Canadian Loan Application"
                      : "Canadian Loan Application"}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {mode === "update"
                      ? "Review and update the submitted Canadian application details (CAD)"
                      : "Complete all steps to submit your Canadian loan request (CAD) for lender matching."}
                  </p>
                </div>
                {mode !== "update" ? (
                  <div className="shrink-0 self-start">
                    <ShareClientApplicationLink
                      portal={portal}
                      variant="button"
                      market="CA"
                    />
                  </div>
                ) : null}
              </div>
            )}
          </div>
          {/* STEPPER */}
          <LoanApplicationStepper
            steps={allSteps}
            currentStep={currentStep}
            onStepClick={handleStepClick}
          />

          {/* STATS */}
          <div className="mt-3">
            {selectionBannerText && (
              <div className="mb-3 rounded-xl border border-[#4C78F5]/20 bg-[#4C78F5]/[0.06] px-3 py-2 text-center text-sm font-semibold text-[#4C78F5] dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-300">
                {selectionBannerText}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
              <Stat
                label="Monthly Payment"
                value={monthlyPaymentDisplay}
                icon={<Wallet className="h-4 w-4" />}
              />
              <Stat
                label="LTV %"
                value={ltv !== "-" ? `${ltv}%` : "-"}
                icon={<Percent className="h-4 w-4" />}
              />
              <Stat
                label="LTC %"
                value={ltc !== "-" ? `${ltc}%` : "-"}
                icon={<Calculator className="h-4 w-4" />}
              />
              <Stat
                label="ARV %"
                value={arv !== "-" ? `${arv}%` : "-"}
                icon={<HomeIcon className="h-4 w-4" />}
              />
              <Stat
                label="DSCR"
                value={dscr !== "-" ? dscr : "-"}
                icon={<TrendingUp className="h-4 w-4" />}
              />
              <Stat
                label="Net Worth (CAD)"
                value={formatCAD(netWorth)}
                icon={<Landmark className="h-4 w-4" />}
              />
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="w-full">
          {/* ================= STEP 0 ================= */}
          {currentStep === 0 && (
            <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-none dark:border-slate-700 dark:bg-slate-950 sm:p-5">
              <div className="mb-5 border-b border-slate-100 pb-4 dark:border-slate-800">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C78F5]">
                  Step 1
                </p>
                <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                  Loan Request
                </h3>
              </div>

              {/* ================= LOAN CATEGORY ================= */}
              <div
                className={`mb-5 rounded-xl p-0.5 ${
                  errors["category"]
                    ? "border border-rose-500 bg-rose-50/70 dark:bg-rose-900/10"
                    : ""
                } ${
                  highlightedErrorKey === "category"
                    ? "ring-2 ring-rose-500 ring-offset-1"
                    : ""
                }`}
                data-field="category"
              >
                <label className="mb-2.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Select a Loan Category <span className="text-rose-500">*</span>
                </label>
                {errors["category"] ? (
                  <p className="mb-2 text-sm text-rose-500">{errors["category"]}</p>
                ) : null}

                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                  {categories.map((category: LoanCategory) => {
                    const Icon = CATEGORY_ICONS[category] || Settings;
                    const locked = !isLoanCategoryAllowed(
                      category,
                      allowedLoanCategories,
                    );
                    const planTag = locked
                      ? getLoanCategoryPlanTag(category)
                      : null;
                    const isSelected =
                      !locked && selectedCategory === category;

                    return (
                      <button
                        key={category}
                        type="button"
                        disabled={mode === "update"}
                        title={
                          locked && planTag
                            ? `Requires ${planTag} plan — click to upgrade`
                            : undefined
                        }
                        onClick={() => {
                          if (mode === "update") return;
                          if (locked) {
                            if (publicEmbed) {
                              toast.error(
                                planTag
                                  ? `This category requires the ${planTag} plan.`
                                  : "This category is not available on your plan.",
                              );
                              return;
                            }
                            setUpgradeCategory(category);
                            return;
                          }
                          setSelectedCategory(category);
                        }}
                        className={`relative flex w-full min-h-[88px] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition disabled:cursor-not-allowed ${
                          locked
                            ? "cursor-pointer border-slate-200 bg-slate-50 text-slate-400 opacity-80 hover:border-amber-300 hover:opacity-100 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-500 dark:hover:border-amber-600"
                            : isSelected
                              ? "border-[#4C78F5] bg-[#4C78F5]/[0.06] text-[#4C78F5] dark:bg-[#4C78F5]/10 dark:text-sky-300"
                              : "border-slate-200 bg-white text-slate-600 hover:border-[#4C78F5]/40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                        }`}
                      >
                        {planTag && (
                          <span className="absolute right-1.5 top-1.5 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:border-amber-700 dark:bg-amber-500/20 dark:text-amber-200">
                            {planTag}
                          </span>
                        )}
                        <span
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${
                            locked
                              ? "bg-slate-100 text-slate-400 dark:bg-slate-800"
                              : isSelected
                                ? "bg-[#4C78F5] text-white"
                                : "bg-[#4C78F5]/10 text-[#4C78F5]"
                          }`}
                        >
                          <Icon size={18} />
                        </span>

                        <span className="px-1 text-sm font-semibold leading-tight">
                          {CATEGORY_LABELS[category] || category}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Product Code  */}
                <div className="md:col-span-2">
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Loan Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={selectedProduct}
                    disabled={mode === "update" || !selectedCategory}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedProduct(val);
                      // Live validate selectedProduct
                      const rule = getRuleForKey("loanRequest.selectedProduct");
                      if (rule) {
                        const result = validateValue(val, rule);
                        setErrors((prev) => {
                          const updated = { ...prev };
                          if (result.hasError) {
                            updated["selectedProduct"] = result.error;
                          } else {
                            delete updated["selectedProduct"];
                          }
                          return updated;
                        });
                      }
                      updateLoanRequest("purpose", "");
                      updateLoanRequest("subPurpose", "");
                      updateLoanRequest("buildToRentOrSell", "");
                      updateLoanRequest("collateralType", "");
                      updateLoanRequest("additionalCollateral", []);
                      updateLoanRequest("privateSale", false);
                      updateLoanRequest("vendorName", "");
                      updateLoanRequest("vendorPhone", "");
                      updateLoanRequest(
                        "rateType",
                        getDefaultRateTypeForProduct(val),
                      );
                      setDynamicSections([]);
                      setActiveSectionIndex(null);
                    }}
                    data-field="selectedProduct"
                    className={`h-10 w-full rounded-lg border bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:disabled:bg-slate-900 ${
                      fieldErrorClass("selectedProduct") || "border-slate-200"
                    }`}
                  >
                    <option value="">
                      {selectedCategory
                        ? "Select loan type"
                        : "Select a loan category first"}
                    </option>

                    {loadingProducts ? (
                      <option disabled>Loading...</option>
                    ) : (
                      <>
                        {loanProducts.map((code) => (
                          <option key={code} value={code}>
                            {PRODUCT_LABELS[code] || code.replace(/_/g, " ")}
                          </option>
                        ))}
                        {selectedProduct &&
                        !loanProducts.includes(selectedProduct) ? (
                          <option value={selectedProduct}>
                            {PRODUCT_LABELS[selectedProduct] ||
                              selectedProduct.replace(/_/g, " ")}
                          </option>
                        ) : null}
                      </>
                    )}
                  </select>
                  {errors["selectedProduct"] && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors["selectedProduct"]}
                    </p>
                  )}
                </div>

                {selectedProduct && (
                  <>
                    {/* Loan Purpose */}
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Loan Purpose <span className="text-red-500">*</span>
                      </label>
                      <select
                        data-field="loanRequest.purpose"
                        value={formData.loanRequest.purpose}
                        onChange={(e) => {
                          const purpose = e.target.value;
                          updateLoanRequest("purpose", purpose);
                          updateLoanRequest("subPurpose", "");
                          if (
                            isLoanRequestPurchaseDateReplacesAmortization(
                              selectedProduct,
                              purpose,
                            ) ||
                            hidesLoanRequestAmortization(
                              selectedProduct,
                              purpose,
                            )
                          ) {
                            updateLoanRequest("amortization", "");
                          }
                          if (
                            hidesLoanRequestAmortization(
                              selectedProduct,
                              purpose,
                            ) ||
                            isCrePermanentRecapitalization(
                              selectedProduct,
                              purpose,
                            ) ||
                            isAgencyMultifamilyNoPurchaseDate(
                              selectedProduct,
                              purpose,
                            )
                          ) {
                            updateLoanRequest("purchaseDate", "");
                          }
                        }}
                        className={`h-10 w-full rounded-lg border px-3
border-slate-200 dark:border-slate-600
bg-white dark:bg-slate-900
text-slate-800 dark:text-slate-200
focus:ring-2 focus:ring-[#4C78F5]/15
focus:border-[#4C78F5]/50 outline-none text-sm ${
                          fieldErrorClass("loanRequest.purpose") ||
                          "border-slate-200"
                        }`}
                      >
                        <option value="">Select purpose</option>
                        {purposesToShow.map((purpose) => (
                          <option key={purpose} value={purpose}>
                            {purpose}
                          </option>
                        ))}
                        {formData.loanRequest.purpose &&
                        !purposesToShow.includes(
                          formData.loanRequest.purpose,
                        ) ? (
                          <option value={formData.loanRequest.purpose}>
                            {formData.loanRequest.purpose}
                          </option>
                        ) : null}
                      </select>
                      {errors["loanRequest.purpose"] && (
                        <p className="text-xs text-red-500 mt-1">
                          {errors["loanRequest.purpose"]}
                        </p>
                      )}
                    </div>
                    {/* Sub-Loan Purpose - shown for Construction (1-4 + CRE) & Mezzanine. */}
                    {subPurposeOptions.length > 0 && (
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                          Sub-Loan Purpose{" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <select
                          value={formData.loanRequest.subPurpose}
                          onChange={(e) =>
                            updateLoanRequest("subPurpose", e.target.value)
                          }
                          className={`h-10 w-full rounded-lg border px-3
border-slate-200 dark:border-slate-600
bg-white dark:bg-slate-900
text-slate-800 dark:text-slate-200
focus:ring-2 focus:ring-[#4C78F5]/15
focus:border-[#4C78F5]/50 outline-none text-sm ${
                            errors["loanRequest.subPurpose"]
                              ? "border-red-500 bg-red-50"
                              : "border-slate-200"
                          }`}
                        >
                          <option value="">Select sub-purpose</option>
                          {subPurposeOptions.map((sub) => (
                            <option key={sub} value={sub}>
                              {sub}
                            </option>
                          ))}
                          {formData.loanRequest.subPurpose &&
                          !subPurposeOptions.includes(
                            formData.loanRequest.subPurpose,
                          ) ? (
                            <option value={formData.loanRequest.subPurpose}>
                              {formData.loanRequest.subPurpose}
                            </option>
                          ) : null}
                        </select>
                        {errors["loanRequest.subPurpose"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["loanRequest.subPurpose"]}
                          </p>
                        )}
                      </div>
                    )}
                    {(isFixAndFlipProduct(selectedProduct) ||
                      isConstructionLoanProduct(selectedProduct)) && (
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                          Build to Rent or Build to Sell
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {(
                            [
                              {
                                value: "BUILD_TO_RENT",
                                label: "Build to Rent",
                              },
                              {
                                value: "BUILD_TO_SELL",
                                label: "Build to Sell",
                              },
                            ] as const
                          ).map((option) => {
                            const selected =
                              formData.loanRequest.buildToRentOrSell ===
                              option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                onClick={() =>
                                  updateLoanRequest(
                                    "buildToRentOrSell",
                                    option.value,
                                  )
                                }
                                className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${
                                  selected
                                    ? "border-[#4C78F5] bg-[#4C78F5] text-white"
                                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                                }`}
                              >
                                {option.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {/* Seller Financing */}
                    <div
                      className={`md:col-span-2 ${
                        formData.loanRequest.sellerFinancing === "yes"
                          ? "grid grid-cols-1 md:grid-cols-2 gap-4 items-end"
                          : ""
                      }`}
                    >
                      <div className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-3">
                        <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          Seller Financing?
                        </span>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={
                            formData.loanRequest.sellerFinancing === "yes"
                          }
                          onClick={() => {
                            const enabling =
                              formData.loanRequest.sellerFinancing !== "yes";
                            updateLoanRequest(
                              "sellerFinancing",
                              enabling ? "yes" : "no",
                            );

                            if (!enabling) {
                              updateLoanRequest("sellerNoteAmount", "");
                            }
                          }}
                          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition ${
                            formData.loanRequest.sellerFinancing === "yes"
                              ? "bg-[#4C78F5]"
                              : "bg-slate-200 dark:bg-slate-700"
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
                              formData.loanRequest.sellerFinancing === "yes"
                                ? "translate-x-5"
                                : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      {formData.loanRequest.sellerFinancing === "yes" && (
                        <div>
                          <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                            Seller Note Amount ($)
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
                              $
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={formData.loanRequest.sellerNoteAmount}
                              onChange={(e) => {
                                const formatted = formatCurrency(
                                  e.target.value,
                                );
                                updateLoanRequest(
                                  "sellerNoteAmount",
                                  formatted,
                                );
                              }}
                              placeholder="0"
                              className="w-full pl-7 pr-4 py-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 dark:text-slate-200 focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                    {/* Requested Loan Amount */}
                    <div>
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Requested Loan Amount ($){" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
                          $
                        </span>
                        <input
                          data-field="loanRequest.amount"
                          type="text"
                          inputMode="numeric"
                          value={formData.loanRequest.amount}
                          onChange={(e) => {
                            const formatted = formatCurrency(e.target.value);
                            updateLoanRequest("amount", formatted);
                          }}
                          placeholder="0"
                          className={`w-full pl-7 pr-4 py-1 rounded-lg border dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                            fieldErrorClass("loanRequest.amount") ||
                            "border-slate-200"
                          } focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm`}
                        />
                      </div>
                      {errors["loanRequest.amount"] && (
                        <p className="text-xs text-red-500 mt-1">
                          {errors["loanRequest.amount"]}
                        </p>
                      )}
                    </div>
                    {/* Estimated Closing Date */}
                    <div data-field="loanRequest.estimatedClosingDate">
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Estimated Closing Date{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <LoanDateField
                        disablePastDates
                        value={formData.loanRequest.estimatedClosingDate}
                        onChange={(val) =>
                          updateLoanRequest("estimatedClosingDate", val)
                        }
                        hasError={Boolean(
                          errors["loanRequest.estimatedClosingDate"],
                        )}
                        className={
                          highlightedErrorKey ===
                          "loanRequest.estimatedClosingDate"
                            ? "ring-2 ring-red-500 ring-offset-1"
                            : ""
                        }
                      />
                      {errors["loanRequest.estimatedClosingDate"] ? (
                        <p className="mt-1 text-xs text-red-500">
                          {errors["loanRequest.estimatedClosingDate"]}
                        </p>
                      ) : null}
                    </div>
                    {/* Expected Interest Rate */}
                    <div>
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Expected Interest Rate (%)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.loanRequest.interestRate}
                        onChange={(e) =>
                          updateLoanRequest("interestRate", e.target.value)
                        }
                        placeholder="e.g. 7.5"
                        className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                          errors["loanRequest.brokerPoints"]
                            ? "border-red-500 bg-red-50"
                            : "border-slate-200"
                        } focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm`}
                      />
                      {errors["loanRequest.interestRate"] && (
                        <p className="text-xs text-red-500 mt-1">
                          {errors["loanRequest.interestRate"]}
                        </p>
                      )}
                    </div>
                    {/* Recourse */}
                    <div>
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Recourse
                      </label>
                      <select
                        value={formData.loanRequest.recourse}
                        onChange={(e) =>
                          updateLoanRequest("recourse", e.target.value)
                        }
                        className="h-10 w-full rounded-lg border px-3 border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm"
                      >
                        <option value="">Select</option>
                        <option value="FULL_RECOURSE">Full Recourse</option>
                        <option value="NON_RECOURSE">Non-Recourse</option>
                        <option value="LIMITED_RECOURSE">
                          Limited Recourse
                        </option>
                      </select>
                    </div>
                    {/* Loan Term + Rate Type — Loan Term stays visible for Interest Only */}
                    <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                          Loan Term (in Months)
                        </label>
                        <input
                          type="number"
                          value={formData.loanTermIncome.loanTerm}
                          onChange={(e) =>
                            updateLoanTermIncome("loanTerm", e.target.value)
                          }
                          placeholder="e.g. 12"
                          className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                            errors["loanTermIncome.loanTerm"]
                              ? "border-red-500 bg-red-50"
                              : "border-slate-200"
                          } focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm`}
                        />
                        {errors["loanTermIncome.loanTerm"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["loanTermIncome.loanTerm"]}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                          Rate Type
                        </label>
                        <select
                          value={formData.loanRequest.rateType}
                          onChange={(e) =>
                            updateLoanRequest("rateType", e.target.value)
                          }
                          className="h-10 w-full rounded-lg border px-3 border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm"
                        >
                          <option value="INTEREST_ONLY">Interest Only</option>
                          <option value="FIXED">Fixed</option>
                          <option value="VARIABLE">Variable</option>
                          <option value="HYBRID">Hybrid</option>
                        </select>
                      </div>
                    </div>
                    {/* Broker Points */}
                    {/* <div>
                      <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Broker Points (%){" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.loanRequest.brokerPoints}
                        onChange={(e) =>
                          updateLoanRequest("brokerPoints", e.target.value)
                        }
                        placeholder="e.g. 1.0"
                        className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                          errors["loanRequest.brokerPoints"]
                            ? "border-red-500 bg-red-50"
                            : "border-slate-200"
                        } focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm`}
                      />
                      {errors["loanRequest.brokerPoints"] && (
                        <p className="text-xs text-red-500 mt-1">
                          {errors["loanRequest.brokerPoints"]}
                        </p>
                      )}
                    </div> */}
                    {/* Amortization / purchase date (replaces amortization slot) */}
                    {showLoanRequestPurchaseDateReplacesAmortization ? (
                      <div>
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                          {loanRequestPurchaseDateLabel}
                        </label>
                        <LoanDateField
                          value={formData.loanRequest.purchaseDate}
                          onChange={(val) =>
                            updateLoanRequest("purchaseDate", val)
                          }
                          className={
                            errors["loanRequest.purchaseDate"]
                              ? "border-red-500 bg-red-50"
                              : ""
                          }
                        />
                        {errors["loanRequest.purchaseDate"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["loanRequest.purchaseDate"]}
                          </p>
                        )}
                      </div>
                    ) : showLoanRequestAmortization ? (
                      <div>
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                          Amortization (in Years)
                        </label>
                        <input
                          type="number"
                          value={formData.loanRequest.amortization}
                          onChange={(e) =>
                            updateLoanRequest("amortization", e.target.value)
                          }
                          placeholder="e.g. 30"
                          className="h-10 w-full rounded-lg border px-3 border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 dark:text-slate-200 focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm"
                        />
                      </div>
                    ) : null}
                    {showLoanRequestPurchaseDateWithAmortization && (
                      <div>
                        <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1">
                          {loanRequestPurchaseDateLabel}
                        </label>
                        <LoanDateField
                          value={formData.loanRequest.purchaseDate}
                          onChange={(val) =>
                            updateLoanRequest("purchaseDate", val)
                          }
                          className={
                            errors["loanRequest.purchaseDate"]
                              ? "border-red-500 bg-red-50"
                              : ""
                          }
                        />
                        {errors["loanRequest.purchaseDate"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["loanRequest.purchaseDate"]}
                          </p>
                        )}
                      </div>
                    )}
                    {/* Purchase, Equity, & Costs (Fix & Flip, 1-4 Unit Residential only) */}
                    {showEquityDownPaymentBlock(
                      selectedProduct,
                      formData.loanRequest.purpose,
                      selectedCategory,
                    ) && (
                      <div className="md:col-span-2 mt-2 rounded-lg border border-slate-200 dark:border-slate-700 p-4">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                          Purchase, Equity, &amp; Costs
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {isConstructionLoanProduct(selectedProduct)
                            ? "Total Amount = Purchase Price + Construction Cost. Also, Total Amount = Loan Amount + Down Payment + Seller Financing."
                            : isFixAndFlipProduct(selectedProduct)
                              ? "Total Amount = Purchase Price + Rehab Cost. Also, Total Amount = Loan Amount + Down Payment + Seller Financing."
                              : "Loan Amount + Down Payment + Seller Financing must equal the Purchase Price."}
                        </p>

                        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                              Purchase Price ($){" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <div className="relative mt-1">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                                $
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={formData.loanRequest.purchasePrice}
                                onChange={(e) =>
                                  handleAmountChange(
                                    "loanRequest",
                                    "purchasePrice",
                                    e.target.value,
                                  )
                                }
                                placeholder="0"
                                className={`h-10 w-full rounded-lg border py-0 pl-7 pr-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                                  errors["loanRequest.purchasePrice"] ||
                                  equityMismatchError
                                    ? "border-red-500 bg-red-50"
                                    : "border-slate-200"
                                }`}
                              />
                            </div>
                            {errors["loanRequest.purchasePrice"] && (
                              <p className="mt-1 text-xs text-red-500">
                                {errors["loanRequest.purchasePrice"]}
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                              Down Payment ($){" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <div className="relative mt-1">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                                $
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={formData.loanRequest.downPayment}
                                onChange={(e) =>
                                  handleAmountChange(
                                    "loanRequest",
                                    "downPayment",
                                    e.target.value,
                                  )
                                }
                                placeholder="0"
                                className={`h-10 w-full rounded-lg border py-0 pl-7 pr-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                                  errors["loanRequest.downPayment"] ||
                                  equityMismatchError
                                    ? "border-red-500 bg-red-50"
                                    : "border-slate-200"
                                }`}
                              />
                            </div>
                            {errors["loanRequest.downPayment"] && (
                              <p className="mt-1 text-xs text-red-500">
                                {errors["loanRequest.downPayment"]}
                              </p>
                            )}
                          </div>
                        </div>

                        {(isFixAndFlipProduct(selectedProduct) ||
                          isConstructionPurchase(
                            formData.loanRequest.purpose,
                            selectedProduct,
                          )) && (
                            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                                  {showConstructionCostLable(selectedProduct)
                                    ? "Construction Cost"
                                    : "Rehab Cost"}{" "}
                                  ($)
                                </label>
                                <div className="relative mt-1">
                                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                                    $
                                  </span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={
                                      showConstructionCostLable(selectedProduct)
                                        ? formData.loanRequest.constructionCost
                                        : formData.loanRequest.rehabCost
                                    }
                                    onChange={(e) =>
                                      handleAmountChange(
                                        "loanRequest",
                                        showConstructionCostLable(
                                          selectedProduct,
                                        )
                                          ? "constructionCost"
                                          : "rehabCost",
                                        e.target.value,
                                      )
                                    }
                                    placeholder="0"
                                    className={`h-10 w-full rounded-lg border py-0 pl-7 pr-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                                      errors["loanRequest.rehabCost"] ||
                                      errors["loanRequest.constructionCost"] ||
                                      equityMismatchError
                                        ? "border-red-500 bg-red-50"
                                        : "border-slate-200"
                                    }`}
                                  />
                                </div>
                                {(errors["loanRequest.rehabCost"] ||
                                  errors["loanRequest.constructionCost"]) && (
                                  <p className="mt-1 text-xs text-red-500">
                                    {errors["loanRequest.rehabCost"] ||
                                      errors["loanRequest.constructionCost"]}
                                  </p>
                                )}
                              </div>

                              <div>
                                <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                                  After Repair Value (ARV) ($)
                                </label>
                                <div className="relative mt-1">
                                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                                    $
                                  </span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={
                                      formData.loanRequest.afterRepairValue
                                    }
                                    onChange={(e) =>
                                      handleAmountChange(
                                        "loanRequest",
                                        "afterRepairValue",
                                        e.target.value,
                                      )
                                    }
                                    placeholder="0"
                                    className={`h-10 w-full rounded-lg border py-0 pl-7 pr-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                                      errors["loanRequest.afterRepairValue"]
                                        ? "border-red-500 bg-red-50"
                                        : "border-slate-200"
                                    }`}
                                  />
                                </div>
                                {errors["loanRequest.afterRepairValue"] && (
                                  <p className="mt-1 text-xs text-red-500">
                                    {errors["loanRequest.afterRepairValue"]}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                        {(isFixAndFlipProduct(selectedProduct) ||
                          isConstructionLoanProduct(selectedProduct)) && (
                          <div className="mt-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 p-3 text-xs text-slate-600 dark:text-slate-300">
                            <span className="font-semibold">
                              Total Amount / Project Cost (Auto):
                            </span>{" "}
                            $
                            {(isConstructionLoanProduct(selectedProduct)
                              ? totalConstructionCost
                              : totalFlipCost
                            ).toLocaleString()}{" "}
                            &nbsp;|&nbsp; Purchase Price: $
                            {purchasePriceTotal.toLocaleString()} +{" "}
                            {isConstructionLoanProduct(selectedProduct)
                              ? "Construction Cost"
                              : "Rehab Cost"}
                            : $
                            {(isConstructionLoanProduct(selectedProduct)
                              ? constructionCost
                              : rehabCost
                            ).toLocaleString()}
                          </div>
                        )}

                        <div
                          className={`mt-3 rounded-lg border p-3 text-xs ${
                            !hasPurchasePrice
                              ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-300"
                              : equityMismatchError
                                ? "border-red-300 bg-red-50 text-red-700 dark:border-red-700 dark:bg-red-900/20 dark:text-red-300"
                                : "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
                          }`}
                        >
                          <div>
                            Loan Amount: ${loanAmountTotal.toLocaleString()} +
                            Down Payment: ${downPaymentTotal.toLocaleString()}{" "}
                            {hasSellerFinancing
                              ? `+ Seller Financing: $${sellerFinancingTotal.toLocaleString()}`
                              : ""}{" "}
                            = ${equityGrandTotal.toLocaleString()}
                          </div>
                          {!hasPurchasePrice ? (
                            <div className="mt-1">
                              Enter a Purchase Price to validate.
                            </div>
                          ) : equityMismatchError ? (
                            <div className="mt-1">
                              {isConstructionLoanProduct(selectedProduct) ||
                              isFixAndFlipProduct(selectedProduct)
                                ? `Total must equal Purchase Price + ${
                                    isConstructionLoanProduct(selectedProduct)
                                      ? "Construction Cost"
                                      : "Rehab Cost"
                                  } ($${equityTargetTotal.toLocaleString()}).`
                                : `Total must equal the Purchase Price ($${purchasePriceTotal.toLocaleString()}).`}
                            </div>
                          ) : (
                            <div className="mt-1">
                              {isConstructionLoanProduct(selectedProduct) ||
                              isFixAndFlipProduct(selectedProduct)
                                ? "Total matches Purchase Price + " +
                                  (isConstructionLoanProduct(selectedProduct)
                                    ? "Construction Cost"
                                    : "Rehab Cost") +
                                  "."
                                : "Total matches Purchase Price."}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    {/* Valuation & Equity */}
                    {showValuationEquityBlock(
                      selectedProduct,
                      formData.loanRequest.purpose,
                    ) && (
                      <div className="md:col-span-2 mt-2 rounded-lg border border-slate-200 dark:border-slate-700 p-4">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                          Valuation & Equity
                        </p>

                        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                              Current As-Is Property Value ($)
                            </label>
                            <div className="relative mt-1">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                                $
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={
                                  formData.loanRequest.currentMarketValue || ""
                                }
                                onChange={(e) =>
                                  handleAmountChange(
                                    "loanRequest",
                                    "currentMarketValue",
                                    e.target.value,
                                  )
                                }
                                placeholder="0"
                                className="h-10 w-full rounded-lg border border-slate-200 py-0 pl-7 pr-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                              Current Loan Balance ($)
                            </label>
                            <div className="relative mt-1">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                                $
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={
                                  formData.loanRequest.currentLoanBalance || ""
                                }
                                onChange={(e) =>
                                  handleAmountChange(
                                    "loanRequest",
                                    "currentLoanBalance",
                                    e.target.value,
                                  )
                                }
                                placeholder="0"
                                className="h-10 w-full rounded-lg border border-slate-200 py-0 pl-7 pr-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 p-3 text-xs text-slate-600 dark:text-slate-300">
                          <span className="font-semibold">Equity (Auto):</span>{" "}
                          ${asIsEquity.toLocaleString()}
                        </div>
                      </div>
                    )}

                    {/* Valuation, Costs & Equity */}
                    {showValuationCostEquity(
                      selectedProduct,
                      formData.loanRequest.purpose,
                    ) && (
                      <div className="md:col-span-2 mt-2 rounded-lg border border-slate-200 dark:border-slate-700 p-4">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                          Valuation, Costs & Equity
                        </p>

                        {/* Row 1: As-Is Value + Loan Balance */}
                        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                              Current As-Is Property Value ($)
                            </label>
                            <div className="relative mt-1">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                                $
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={
                                  formData.loanRequest.currentMarketValue || ""
                                }
                                onChange={(e) =>
                                  handleAmountChange(
                                    "loanRequest",
                                    "currentMarketValue",
                                    e.target.value,
                                  )
                                }
                                placeholder="0"
                                className="h-10 w-full rounded-lg border border-slate-200 py-0 pl-7 pr-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                              Current Loan Balance ($)
                            </label>
                            <div className="relative mt-1">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                                $
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={
                                  formData.loanRequest.currentLoanBalance || ""
                                }
                                onChange={(e) =>
                                  handleAmountChange(
                                    "loanRequest",
                                    "currentLoanBalance",
                                    e.target.value,
                                  )
                                }
                                placeholder="0"
                                className="h-10 w-full rounded-lg border border-slate-200 py-0 pl-7 pr-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Equity Auto Summary */}
                        <div className="mt-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 p-3 text-xs text-slate-600 dark:text-slate-300">
                          <span className="font-semibold">Equity (Auto):</span>{" "}
                          ${asIsEquity.toLocaleString()}
                        </div>

                        {/* Row 2: Rehab Cost + ARV */}
                        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                              {showConstructionCostLable(selectedProduct)
                                ? "Construction Cost"
                                : "Rehab Cost"}
                            </label>
                            <div className="relative mt-1">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                                $
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={
                                  showConstructionCostLable(selectedProduct)
                                    ? formData.loanRequest.constructionCost
                                    : formData.loanRequest.rehabCost
                                }
                                onChange={(e) =>
                                  handleAmountChange(
                                    "loanRequest",
                                    showConstructionCostLable(selectedProduct)
                                      ? "constructionCost"
                                      : "rehabCost",
                                    e.target.value,
                                  )
                                }
                                placeholder="0"
                                className="h-10 w-full rounded-lg border border-slate-200 py-0 pl-7 pr-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                              After Repair Value (ARV) ($)
                            </label>
                            <div className="relative mt-1">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                                $
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={
                                  formData.loanRequest.afterRepairValue || ""
                                }
                                onChange={(e) =>
                                  handleAmountChange(
                                    "loanRequest",
                                    "afterRepairValue",
                                    e.target.value,
                                  )
                                }
                                placeholder="0"
                                className="h-10 w-full rounded-lg border border-slate-200 py-0 pl-7 pr-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Total Project Cost Auto Summary */}
                        <div className="mt-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 p-3 text-xs text-slate-600 dark:text-slate-300">
                          <span className="font-semibold">
                            Total Project Cost (Auto):
                          </span>{" "}
                          ${valuationProjectCost.toLocaleString()}{" "}
                          &nbsp;|&nbsp; Current As-Is Value: $
                          {marketValue.toLocaleString()}{" "}
                          +{" "}
                          {showConstructionCostLable(selectedProduct)
                            ? "Construction Cost"
                            : "Rehab Cost"}
                          : ${valuationCapex.toLocaleString()}
                        </div>
                      </div>
                    )}
                    {/* Use of Funds */}
                    <div className="md:col-span-2 mt-2">
                      <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                        Use of Funds
                      </label>
                      <textarea
                        value={formData.loanRequest.useOfFunds}
                        onChange={(e) =>
                          updateLoanRequest("useOfFunds", e.target.value)
                        }
                        rows={4}
                        placeholder="Describe how the loan funds will be used (e.g., acquisition cost, rehab, closing costs, reserves)..."
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 dark:text-slate-200 px-4 py-2 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15"
                      />
                    </div>
                    {/* Exit Strategy */}
                    {showExitStrategy(selectedProduct, selectedCategory) && (
                      <div className="md:col-span-2 mt-2">
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          Exit Strategy
                        </label>
                        <textarea
                          value={formData.loanRequest.exitStrategy}
                          onChange={(e) =>
                            updateLoanRequest("exitStrategy", e.target.value)
                          }
                          rows={4}
                          placeholder="Describe how you plan to repay or refinance this loan..."
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 dark:text-slate-200 px-4 py-2 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* step-1 — Entity Info */}
          {currentStep === 1 && (
            <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-none dark:border-slate-700 dark:bg-slate-950 sm:p-5">
              <div className="mb-5 border-b border-slate-100 pb-4 dark:border-slate-800">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C78F5]">
                  Step 2
                </p>
                <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                  Entity Info
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Business / entity information
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Legal Business / Entity Name{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <input
                    data-field="entity.legalName"
                    value={formData.entity.legalName}
                    onChange={(e) => updateEntity("legalName", e.target.value)}
                    placeholder="Maple Leaf Holdings Inc."
                    className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                      fieldErrorClass("entity.legalName") || "border-slate-200"
                    }`}
                  />

                  {errors["entity.legalName"] && (
                    <p className="mt-1 text-xs text-red-500">
                      {errors["entity.legalName"]}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Entity Type <span className="text-red-500">*</span>
                  </label>

                  <select
                    data-field="entity.entityType"
                    value={formData.entity.entityType}
                    onChange={(e) => updateEntity("entityType", e.target.value)}
                    className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                      fieldErrorClass("entity.entityType") || "border-slate-200"
                    }`}
                  >
                    <option value="">Select</option>
                    {ENTITY_TYPE_OPTIONS.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>

                  {errors["entity.entityType"] && (
                    <p className="mt-1 text-xs text-red-500">
                      {errors["entity.entityType"]}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Operating Name / Trade Name (if applicable)
                  </label>

                  <input
                    value={formData.entity.dba}
                    onChange={(e) => updateEntity("dba", e.target.value)}
                    placeholder="Doing Business As..."
                    className="mt-1 w-full rounded-lg border border-slate-200 px-4 py-1 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Entity Formation Date{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <div data-field="entity.formationDate">
                    <LoanDateField
                      value={formData.entity.formationDate}
                      onChange={(val) => updateEntity("formationDate", val)}
                      hasError={Boolean(errors["entity.formationDate"])}
                      className={
                        highlightedErrorKey === "entity.formationDate"
                          ? "ring-2 ring-red-500 ring-offset-1"
                          : ""
                      }
                    />
                  </div>

                  {errors["entity.formationDate"] && (
                    <p className="mt-1 text-xs text-red-500">
                      {errors["entity.formationDate"]}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Years in Business <span className="text-red-500">*</span>
                  </label>

                  <input
                    data-field="entity.yearsInBusiness"
                    type="number"
                    min={0}
                    value={formData.entity.yearsInBusiness}
                    onChange={(e) =>
                      updateEntity("yearsInBusiness", e.target.value)
                    }
                    placeholder="0"
                    className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                      fieldErrorClass("entity.yearsInBusiness") ||
                      "border-slate-200"
                    }`}
                  />

                  {errors["entity.yearsInBusiness"] && (
                    <p className="mt-1 text-xs text-red-500">
                      {errors["entity.yearsInBusiness"]}
                    </p>
                  )}
                </div>
              </div>

              {!showDefaultEntityInfoFields && isSba7aBase44Flow && (
                <Sba7aEntityFields
                  entity={formData.entity}
                  entityAnnualFinancials={formData.entityAnnualFinancials}
                  onEntityChange={updateEntity}
                  onEntityAnnualFinancialsChange={updateEntityAnnualFinancials}
                  errors={errors}
                  formatCurrency={formatCurrency}
                />
              )}

              {!showDefaultEntityInfoFields && isAblBase44Flow && (
                <AblEntityFields
                  ebitdaWithNoi={formData.entity.ebitdaWithNoi}
                  entityAnnualFinancials={formData.entityAnnualFinancials}
                  onEbitdaChange={(value) =>
                    updateEntity("ebitdaWithNoi", value)
                  }
                  onEntityAnnualFinancialsChange={updateEntityAnnualFinancials}
                  formatCurrency={formatCurrency}
                />
              )}

              {!showDefaultEntityInfoFields &&
                isCreBase44Flow &&
                showCreBase44EntityEbitda(selectedProduct) && (
                  <>
                    <p className="mb-3 mt-6 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      EBITDA / NOI
                    </p>

                    <div className="max-w-md">
                      <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                        EBITDA with NOI ($)
                      </label>

                      <div className="relative mt-1">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                          $
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={formData.entity.ebitdaWithNoi}
                          onChange={(e) =>
                            updateEntity(
                              "ebitdaWithNoi",
                              formatCurrency(e.target.value),
                            )
                          }
                          placeholder="0"
                          className="h-10 w-full rounded-lg border border-slate-200 py-0 pl-7 pr-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                        />
                      </div>
                    </div>
                  </>
                )}
            </div>
          )}

          {/* step-2 — Property Info / Collateral Info */}
          {currentStep === 2 && (
            <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-none dark:border-slate-700 dark:bg-slate-950 sm:p-5">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C78F5]">
                    Step 3
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                    {selectedCategory === "SBA_USDA" ||
                    selectedCategory === "ABL"
                      ? "Collateral Info"
                      : "Property Info"}
                  </h3>
                </div>
                {selectedCategory &&
                  (selectedCategory === "SBA_USDA" ||
                    selectedCategory === "ABL") && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#4C78F5]/25 bg-[#4C78F5]/[0.06] px-2.5 py-1 text-xs font-semibold text-[#4C78F5]">
                      {(() => {
                        const Icon = CATEGORY_ICONS[selectedCategory];
                        return Icon ? <Icon className="h-3.5 w-3.5" /> : null;
                      })()}
                      {CATEGORY_LABELS[selectedCategory]}
                    </span>
                  )}
              </div>

              {showDefaultPropertyInfoFields ? (
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      Property Address <span className="text-red-500">*</span>
                    </label>

                    <input
                      value={formData.loanRequest.businessAddress}
                      onChange={(e) =>
                        updateLoanRequest("businessAddress", e.target.value)
                      }
                      placeholder="123 Main Street"
                      className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanRequest.businessAddress"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }`}
                    />

                    {errors["loanRequest.businessAddress"] && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors["loanRequest.businessAddress"]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      City <span className="text-red-500">*</span>
                    </label>

                    <input
                      value={formData.loanRequest.city}
                      onChange={(e) =>
                        updateLoanRequest("city", e.target.value)
                      }
                      className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanRequest.city"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }`}
                    />

                    {errors["loanRequest.city"] && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors["loanRequest.city"]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      State <span className="text-red-500">*</span>
                    </label>

                    <select
                      value={formData.loanRequest.state}
                      onChange={(e) =>
                        updateLoanRequest("state", e.target.value)
                      }
                      className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanRequest.state"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }`}
                    >
                      <option value="">Select province / territory</option>
                      {US_STATES.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </select>

                    {errors["loanRequest.state"] && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors["loanRequest.state"]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      Postal Code <span className="text-red-500">*</span>
                    </label>

                    <input
                      type="text"
                      placeholder="M5V 2T6"
                      value={formData.loanRequest.zip}
                      onChange={(e) => {
                        updateLoanRequest(
                          "zip",
                          formatCanadianPostalCode(e.target.value),
                        );
                      }}
                      className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanRequest.zip"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }`}
                    />

                    {errors["loanRequest.zip"] && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors["loanRequest.zip"]}
                      </p>
                    )}
                  </div>

                  <div>
                    {errors["loanRequest.purchasePrice"] && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors["loanRequest.purchasePrice"]}
                      </p>
                    )}
                  </div>
                </div>
              ) : isBase44CollateralStep ? (
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {isSbaUsdaCollateralFlow || isAblCollateralFlow ? (
                    <div className="md:col-span-2">
                      <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                        {isAblCollateralFlow
                          ? "Business / Industry Type"
                          : getSbaCollateralTypeLabel(selectedProduct) ||
                            "Business / Industry Type"}{" "}
                        <span className="text-red-500">*</span>
                      </label>

                      <select
                        value={formData.loanRequest.collateralType}
                        onChange={(e) =>
                          updateLoanRequest("collateralType", e.target.value)
                        }
                        className={`mt-1 w-full appearance-none rounded-lg border bg-white px-4 py-2 text-sm leading-snug outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                          errors["loanRequest.collateralType"]
                            ? "border-red-500 bg-red-50"
                            : "border-slate-200"
                        }`}
                        style={{
                          backgroundImage:
                            "url(\"data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='%2364748b'%3E%3Cpath fill-rule='evenodd' d='M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.06l3.71-3.83a.75.75 0 1 1 1.08 1.04l-4.25 4.39a.75.75 0 0 1-1.08 0L5.21 8.27a.75.75 0 0 1 .02-1.06z' clip-rule='evenodd'/%3E%3C/svg%3E\")",
                          backgroundRepeat: "no-repeat",
                          backgroundPosition: "right 0.75rem center",
                          backgroundSize: "1.25rem 1.25rem",
                          paddingRight: "2.5rem",
                        }}
                      >
                        <option value="">
                          {isAblCollateralFlow ||
                          (getSbaCollateralTypeLabel(selectedProduct) ||
                            "Business / Industry Type") ===
                            "Business / Industry Type"
                            ? "Select business type"
                            : "Select property type"}
                        </option>
                        {(isAblCollateralFlow
                          ? getAblCollateralTypeOptions(selectedProduct)
                          : getSbaCollateralTypeOptions(selectedProduct) ||
                            SBA_BUSINESS_INDUSTRY_TYPES)!.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>

                      {errors["loanRequest.collateralType"] && (
                        <p className="mt-1 text-xs text-red-500">
                          {errors["loanRequest.collateralType"]}
                        </p>
                      )}

                      {/* ================= ADD COLLATERAL (chip input) ================= */}
                      <AddCollateralChips
                        items={formData.loanRequest.additionalCollateral}
                        onChange={(items) =>
                          updateLoanRequest("additionalCollateral", items)
                        }
                      />
                    </div>
                  ) : (
                    <div className="md:col-span-2">
                      <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                        {isBase44BusinessCollateralProduct(selectedProduct)
                          ? "Business / Industry Type"
                          : "Property Type"}{" "}
                        <span className="text-red-500">*</span>
                      </label>

                      <select
                        value={formData.loanRequest.propertyType}
                        onChange={(e) => {
                          updateLoanRequest("propertyType", e.target.value);
                          if (isCreResidentialLikeFlow) {
                            updateLoanRequest("subPropertyType", "");
                          }
                        }}
                        className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                          errors["loanRequest.propertyType"]
                            ? "border-red-500 bg-red-50"
                            : "border-slate-200"
                        }`}
                      >
                        <option value="">
                          {isBase44BusinessCollateralProduct(selectedProduct)
                            ? "Select business type"
                            : "Select property type"}
                        </option>
                        {(isBase44BusinessCollateralProduct(selectedProduct)
                          ? SBA_BUSINESS_INDUSTRY_TYPES
                          : isResidential14Category(selectedCategory)
                            ? RESIDENTIAL_1_4_PROPERTY_TYPES
                            : Object.keys(PROPERTY_TYPE_MAP)
                        ).map((type) => (
                          <option key={type} value={type}>
                            {isResidential14Category(selectedCategory) ||
                            isBase44BusinessCollateralProduct(selectedProduct)
                              ? type
                              : type.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>

                      {errors["loanRequest.propertyType"] && (
                        <p className="mt-1 text-xs text-red-500">
                          {errors["loanRequest.propertyType"]}
                        </p>
                      )}
                    </div>
                  )}

                  {isCreResidentialLikeFlow && (
                    <div className="md:col-span-2">
                      <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                        Sub Property Type{" "}
                        <span className="text-red-500">*</span>
                      </label>

                      <select
                        value={formData.loanRequest.subPropertyType}
                        onChange={(e) =>
                          updateLoanRequest("subPropertyType", e.target.value)
                        }
                        disabled={!formData.loanRequest.propertyType}
                        className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                          errors["loanRequest.subPropertyType"]
                            ? "border-red-500 bg-red-50"
                            : "border-slate-200"
                        }`}
                      >
                        <option value="">
                          {formData.loanRequest.propertyType
                            ? "Select sub property type"
                            : "Select property type first"}
                        </option>
                        {subPropertyOptions.map((sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </select>

                      {errors["loanRequest.subPropertyType"] && (
                        <p className="mt-1 text-xs text-red-500">
                          {errors["loanRequest.subPropertyType"]}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="md:col-span-2">
                    <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      {isBase44BusinessCollateralProduct(selectedProduct)
                        ? "Business Address"
                        : "Property Address"}{" "}
                      <span className="text-red-500">*</span>
                    </label>

                    <input
                      value={formData.loanRequest.businessAddress}
                      onChange={(e) =>
                        updateLoanRequest("businessAddress", e.target.value)
                      }
                      placeholder="123 Main Street"
                      className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanRequest.businessAddress"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }`}
                    />

                    {errors["loanRequest.businessAddress"] && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors["loanRequest.businessAddress"]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      City <span className="text-red-500">*</span>
                    </label>

                    <input
                      value={formData.loanRequest.city}
                      onChange={(e) =>
                        updateLoanRequest("city", e.target.value)
                      }
                      className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanRequest.city"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }`}
                    />

                    {errors["loanRequest.city"] && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors["loanRequest.city"]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      State <span className="text-red-500">*</span>
                    </label>

                    <select
                      value={formData.loanRequest.state}
                      onChange={(e) =>
                        updateLoanRequest("state", e.target.value)
                      }
                      className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanRequest.state"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }`}
                    >
                      <option value="">Select province / territory</option>
                      {US_STATES.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </select>

                    {errors["loanRequest.state"] && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors["loanRequest.state"]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      Postal Code <span className="text-red-500">*</span>
                    </label>

                    <input
                      type="text"
                      placeholder="M5V 2T6"
                      value={formData.loanRequest.zip}
                      onChange={(e) => {
                        updateLoanRequest(
                          "zip",
                          formatCanadianPostalCode(e.target.value),
                        );
                      }}
                      className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanRequest.zip"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }`}
                    />

                    {errors["loanRequest.zip"] && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors["loanRequest.zip"]}
                      </p>
                    )}
                  </div>

                  {(isResidential14Category(selectedCategory) ||
                    isCreResidentialLikeFlow ||
                    isCreBase44Flow ||
                    isSbaRealEstateCollateralProduct(selectedProduct)) && (
                    <div>
                      <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                        Number of Units
                      </label>

                      <input
                        type="text"
                        inputMode="numeric"
                        value={formData.loanRequest.numberOfUnits}
                        onChange={(e) =>
                          updateLoanRequest(
                            "numberOfUnits",
                            e.target.value.replace(/\D/g, ""),
                          )
                        }
                        placeholder="e.g. 4"
                        className="mt-1 w-full rounded-lg border border-slate-200 px-4 py-1 text-sm outline-none focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                      />
                    </div>
                  )}

                  {/* ================= SALE DETAILS ================= */}

                  {/* {(isSbaUsdaCollateralFlow || isAblCollateralFlow) && (
                    <div className="md:col-span-2">
                      <SaleDetailsCard
                        privateSale={formData.loanRequest.privateSale}
                        vendorName={formData.loanRequest.vendorName}
                        vendorPhone={formData.loanRequest.vendorPhone}
                        onPrivateSaleChange={(v) =>
                          updateLoanRequest("privateSale", v)
                        }
                        onVendorNameChange={(v) =>
                          updateLoanRequest("vendorName", v)
                        }
                        onVendorPhoneChange={(v) =>
                          updateLoanRequest("vendorPhone", v)
                        }
                        formatUSPhone={formatUSPhone}
                      />
                    </div>
                  )} */}
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1 dark:text-slate-300">
                      Property Type <span className="text-red-500">*</span>
                    </label>

                    <select
                      value={formData.loanRequest.propertyType}
                      onChange={(e) => {
                        updateLoanRequest("propertyType", e.target.value);
                        updateLoanRequest("subPropertyType", ""); // reset child
                      }}
                      className={`h-10 w-full rounded-lg border px-3
border-slate-200 dark:border-slate-600
bg-white dark:bg-slate-900
text-slate-800 dark:text-slate-200
focus:ring-2 focus:ring-[#4C78F5]/15
focus:border-[#4C78F5]/50 outline-none text-sm ${
                        errors["loanRequest.propertyType"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      } bg-white focus:ring-2 focus:ring-[#4C78F5]/15
  focus:border-[#4C78F5]/50 outline-none text-sm`}
                    >
                      <option value="">Select Property Type</option>
                      {Object.keys(PROPERTY_TYPE_MAP).map((type) => (
                        <option key={type} value={type}>
                          {type.replace("_", " ")}
                        </option>
                      ))}
                    </select>
                    {errors["loanRequest.propertyType"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanRequest.propertyType"]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1 dark:text-slate-300">
                      Sub Property Type <span className="text-red-500">*</span>
                    </label>

                    <select
                      value={formData.loanRequest.subPropertyType}
                      onChange={(e) =>
                        updateLoanRequest("subPropertyType", e.target.value)
                      }
                      disabled={!formData.loanRequest.propertyType}
                      className={`h-10 w-full rounded-lg border px-3
border-slate-200 dark:border-slate-600
bg-white dark:bg-slate-900
text-slate-800 dark:text-slate-200
focus:ring-2 focus:ring-[#4C78F5]/15
focus:border-[#4C78F5]/50 outline-none text-sm ${
                        errors["loanRequest.subPropertyType"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      } bg-white focus:ring-2 focus:ring-[#4C78F5]/15
  focus:border-[#4C78F5]/50 outline-none text-sm`}
                    >
                      <option value="">
                        {formData.loanRequest.propertyType
                          ? "Select Sub Property Type"
                          : "Select Property Type First"}
                      </option>

                      {subPropertyOptions.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                    {errors["loanRequest.subPropertyType"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanRequest.subPropertyType"]}
                      </p>
                    )}
                  </div>

                  {/* Market Value */}
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1 dark:text-slate-300">
                      Current Market Value (As-Is){" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.loanRequest.currentMarketValue}
                      onChange={(e) =>
                        handleAmountChange(
                          "loanRequest",
                          "currentMarketValue",
                          e.target.value,
                        )
                      }
                      placeholder="1,500,000"
                      className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanRequest.currentMarketValue"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      } 
          focus:ring-2 focus:ring-[#4C78F5]/15 
          focus:border-[#4C78F5]/50 outline-none transition text-sm`}
                    />
                    {errors["loanRequest.currentMarketValue"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanRequest.currentMarketValue"]}
                      </p>
                    )}
                  </div>

                  {/* Purchase Price */}
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1 dark:text-slate-300">
                      Purchase Price $ <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.loanRequest.purchasePrice}
                      onChange={(e) =>
                        handleAmountChange(
                          "loanRequest",
                          "purchasePrice",
                          e.target.value,
                        )
                      }
                      placeholder="1,200,000"
                      className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanRequest.purchasePrice"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      } 
          focus:ring-2 focus:ring-[#4C78F5]/15 
          focus:border-[#4C78F5]/50 outline-none transition text-sm`}
                    />
                    {errors["loanRequest.purchasePrice"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanRequest.purchasePrice"]}
                      </p>
                    )}
                  </div>

                  {/* After Repair Value */}
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1 dark:text-slate-300">
                      After Repair Value (ARV) $
                      <span className="text-red-500">*</span>
                    </label>

                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.loanRequest.afterRepairValue}
                      onChange={(e) =>
                        handleAmountChange(
                          "loanRequest",
                          "afterRepairValue",
                          e.target.value,
                        )
                      }
                      placeholder="2,000,000"
                      className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanRequest.afterRepairValue"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }
    focus:ring-2 focus:ring-[#4C78F5]/15
    focus:border-[#4C78F5]/50 outline-none transition text-sm`}
                    />

                    {errors["loanRequest.afterRepairValue"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanRequest.afterRepairValue"]}
                      </p>
                    )}
                  </div>

                  {/* Purchase Date */}
                  {showPropertyPurchaseDate && (
                    <div>
                      <label className="block text-sm font-medium text-slate-600 mb-1 dark:text-slate-300">
                        Purchase Date <span className="text-red-500">*</span>
                      </label>
                      <LoanDateField
                        value={formData.loanRequest.purchaseDate}
                        onChange={(val) =>
                          updateLoanRequest("purchaseDate", val)
                        }
                        className={
                          errors["loanRequest.purchaseDate"]
                            ? "border-red-500 bg-red-50"
                            : ""
                        }
                      />
                      {errors["loanRequest.purchaseDate"] && (
                        <p className="text-xs text-red-500 mt-1">
                          {errors["loanRequest.purchaseDate"]}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1 dark:text-slate-300">
                      Total Assets ($) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={formData.loanRequest.totalAssets}
                      onChange={(e) =>
                        handleAmountChange(
                          "loanRequest",
                          "totalAssets",
                          e.target.value,
                        )
                      }
                      className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
                        errors["loanRequest.totalAssets"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }
    focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm`}
                    />
                    {errors["loanRequest.totalAssets"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanRequest.totalAssets"]}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-1 dark:text-slate-300">
                      Total Liabilities ($){" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={formData.loanRequest.totalLiabilities}
                      onChange={(e) =>
                        handleAmountChange(
                          "loanRequest",
                          "totalLiabilities",
                          e.target.value,
                        )
                      }
                      className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
                        errors["loanRequest.totalLiabilities"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }
    focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm`}
                    />
                    {errors["loanRequest.totalLiabilities"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanRequest.totalLiabilities"]}
                      </p>
                    )}
                  </div>

                  {/* ================= BUSINESS ADDRESS ================= */}

                  <div className="md:col-span-2">
                    <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      Business Address <span className="text-red-500">*</span>
                    </label>

                    <input
                      value={formData.loanRequest.businessAddress}
                      onChange={(e) =>
                        updateLoanRequest("businessAddress", e.target.value)
                      }
                      placeholder="123 Main Street"
                      className={`mt-1 h-10 w-full rounded-lg border px-3 
    dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200
    ${
      errors["loanRequest.businessAddress"]
        ? "border-red-500 bg-red-50"
        : "border-slate-200"
    }
    focus:ring-2 focus:ring-[#4C78F5]/15 
    focus:border-[#4C78F5]/50 outline-none text-sm`}
                    />

                    {errors["loanRequest.businessAddress"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanRequest.businessAddress"]}
                      </p>
                    )}
                  </div>

                  {/* CITY */}
                  <div>
                    <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      City <span className="text-red-500">*</span>
                    </label>

                    <input
                      value={formData.loanRequest.city}
                      onChange={(e) =>
                        updateLoanRequest("city", e.target.value)
                      }
                      className={`mt-1 h-10 w-full rounded-lg border px-3 
    dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200
    ${
      errors["loanRequest.city"]
        ? "border-red-500 bg-red-50"
        : "border-slate-200"
    }
    focus:ring-2 focus:ring-[#4C78F5]/15 
    focus:border-[#4C78F5]/50 outline-none text-sm`}
                    />

                    {errors["loanRequest.city"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanRequest.city"]}
                      </p>
                    )}
                  </div>

                  {/* STATE */}
                  <div>
                    <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      State <span className="text-red-500">*</span>
                    </label>

                    <select
                      value={formData.loanRequest.state}
                      onChange={(e) =>
                        updateLoanRequest("state", e.target.value)
                      }
                      className={`h-10 w-full rounded-lg border px-3 
    dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200
    ${
      errors["loanRequest.state"]
        ? "border-red-500 bg-red-50"
        : "border-slate-200"
    }
    focus:ring-2 focus:ring-[#4C78F5]/15 
    focus:border-[#4C78F5]/50 outline-none text-sm`}
                    >
                      <option value="">Select province / territory</option>
                      {US_STATES.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </select>

                    {errors["loanRequest.state"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanRequest.state"]}
                      </p>
                    )}
                  </div>

                  {/* ZIP */}
                  <div>
                    <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      Postal Code <span className="text-red-500">*</span>
                    </label>

                    <input
                      type="text"
                      placeholder="M5V 2T6"
                      value={formData.loanRequest.zip}
                      onChange={(e) => {
                        updateLoanRequest(
                          "zip",
                          formatCanadianPostalCode(e.target.value),
                        );
                      }}
                      className={`mt-1 h-10 w-full rounded-lg border px-3 
    dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200
    ${
      errors["loanRequest.zip"]
        ? "border-red-500 bg-red-50"
        : "border-slate-200"
    }
    focus:ring-2 focus:ring-[#4C78F5]/15 
    focus:border-[#4C78F5]/50 outline-none text-sm`}
                    />

                    {errors["loanRequest.zip"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanRequest.zip"]}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {showPrivateDetails(
                selectedProduct,
                // formData.loanRequest.purpose,
              ) ? (
                <div className="md:col-span-2">
                  <SaleDetailsCard
                    privateSale={formData.loanRequest.privateSale}
                    vendorName={formData.loanRequest.vendorName}
                    vendorPhone={formData.loanRequest.vendorPhone}
                    onPrivateSaleChange={(v) =>
                      updateLoanRequest("privateSale", v)
                    }
                    onVendorNameChange={(v) =>
                      updateLoanRequest("vendorName", v)
                    }
                    onVendorPhoneChange={(v) =>
                      updateLoanRequest("vendorPhone", v)
                    }
                    formatUSPhone={formatUSPhone}
                    isEquipmentLoan={isEquipmentLoanProduct(
                      selectedProduct,
                      formData.loanRequest.purpose,
                    )}
                  />
                </div>
              ) : null}
            </div>
          )}

          {/* step-3 — Borrower Info */}
          {currentStep === 3 && (
            <>
              {useResidentialBorrowerPanel ? (
                <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-none dark:border-slate-700 dark:bg-slate-950 sm:p-5">
                  <div className="mb-5 border-b border-slate-100 pb-4 dark:border-slate-800">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C78F5]">
                      Step 4
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                      Borrower Info
                    </h3>
                  </div>

                  <ResidentialBorrowerPanel
                    borrowerIndex={0}
                    isPrimary
                    borrower={formData.borrower}
                    errors={errors}
                    errorPrefix="borrower"
                    formatUSPhone={formatUSPhone}
                    formatSSN={formatSSN}
                    onFieldChange={(field, value) =>
                      updateBorrower(field, value)
                    }
                    onAssetChange={(field, value) =>
                      updateBorrowerNested("borrower", "assets", field, value)
                    }
                    onLiabilityChange={(field, value) =>
                      updateBorrowerNested(
                        "borrower",
                        "liabilities",
                        field,
                        value,
                      )
                    }
                    onDeclarationChange={(field, value) =>
                      updateBorrowerNested(
                        "borrower",
                        "declarations",
                        field,
                        value,
                      )
                    }
                    onAddProperty={() => addBorrowerProperty("borrower")}
                    onRemoveProperty={(propertyId) =>
                      removeBorrowerProperty("borrower", propertyId)
                    }
                    onAddSoldProperty={() =>
                      addBorrowerSoldProperty("borrower")
                    }
                    onRemoveSoldProperty={(propertyId) =>
                      removeBorrowerSoldProperty("borrower", propertyId)
                    }
                    onSoldPropertyChange={(propertyId, field, value) => {
                      if (
                        [
                          "purchasePrice",
                          "rehabConstructionUpgradeCost",
                          "costOfBorrowing",
                          "soldPrice",
                        ].includes(field)
                      ) {
                        updateBorrowerSoldPropertyAmount(
                          "borrower",
                          propertyId,
                          field,
                          value,
                        );
                        return;
                      }
                      updateBorrowerSoldProperty(
                        "borrower",
                        propertyId,
                        field,
                        value,
                      );
                    }}
                    onPropertyChange={(propertyId, field, value) => {
                      if (
                        [
                          "purchasePrice",
                          "rehabUpgradeCost",
                          "currentMarketValue",
                          "loanMortgageBalance",
                          "grossRentalIncome",
                          "loanTaxInsurancePaymentYr",
                          "totalAnnualExpenses",
                        ].includes(field)
                      ) {
                        updateBorrowerPropertyAmount(
                          "borrower",
                          propertyId,
                          field,
                          value,
                        );
                        return;
                      }
                      updateBorrowerProperty(
                        "borrower",
                        propertyId,
                        field,
                        value,
                      );
                    }}
                    onAmountChange={(field, value) =>
                      updateBorrowerAmountField(
                        "borrower",
                        field as "totalCashReserves" | "existingDebt",
                        value,
                      )
                    }
                  />

                  {formData.coBorrowers.map((borrower, index) => (
                    <div
                      key={borrower.id}
                      ref={(el) => {
                        coBorrowerRefs.current[borrower.id] = el;
                      }}
                    >
                      <ResidentialBorrowerPanel
                        borrowerIndex={index + 1}
                        isPrimary={false}
                        borrower={borrower}
                        errors={errors}
                        errorPrefix={`coBorrowers.${index}`}
                        formatUSPhone={formatUSPhone}
                        formatSSN={formatSSN}
                        onFieldChange={(field, value) =>
                          updateCoBorrower(index, field, value)
                        }
                        onAssetChange={(field, value) =>
                          updateBorrowerNested(
                            "coBorrower",
                            "assets",
                            field,
                            value,
                            index,
                          )
                        }
                        onLiabilityChange={(field, value) =>
                          updateBorrowerNested(
                            "coBorrower",
                            "liabilities",
                            field,
                            value,
                            index,
                          )
                        }
                        onDeclarationChange={(field, value) =>
                          updateBorrowerNested(
                            "coBorrower",
                            "declarations",
                            field,
                            value,
                            index,
                          )
                        }
                        onAddProperty={() =>
                          addBorrowerProperty("coBorrower", index)
                        }
                        onRemoveProperty={(propertyId) =>
                          removeBorrowerProperty(
                            "coBorrower",
                            propertyId,
                            index,
                          )
                        }
                        onAddSoldProperty={() =>
                          addBorrowerSoldProperty("coBorrower", index)
                        }
                        onRemoveSoldProperty={(propertyId) =>
                          removeBorrowerSoldProperty(
                            "coBorrower",
                            propertyId,
                            index,
                          )
                        }
                        onSoldPropertyChange={(propertyId, field, value) => {
                          if (
                            [
                              "purchasePrice",
                              "rehabConstructionUpgradeCost",
                              "costOfBorrowing",
                              "soldPrice",
                            ].includes(field)
                          ) {
                            updateBorrowerSoldPropertyAmount(
                              "coBorrower",
                              propertyId,
                              field,
                              value,
                              index,
                            );
                            return;
                          }
                          updateBorrowerSoldProperty(
                            "coBorrower",
                            propertyId,
                            field,
                            value,
                            index,
                          );
                        }}
                        onPropertyChange={(propertyId, field, value) => {
                          if (
                            [
                              "purchasePrice",
                              "rehabUpgradeCost",
                              "currentMarketValue",
                              "loanMortgageBalance",
                              "grossRentalIncome",
                              "loanTaxInsurancePaymentYr",
                              "totalAnnualExpenses",
                            ].includes(field)
                          ) {
                            updateBorrowerPropertyAmount(
                              "coBorrower",
                              propertyId,
                              field,
                              value,
                              index,
                            );
                            return;
                          }
                          updateBorrowerProperty(
                            "coBorrower",
                            propertyId,
                            field,
                            value,
                            index,
                          );
                        }}
                        onRemove={() => handleRemoveCoBorrower(borrower.id)}
                        onAmountChange={(field, value) =>
                          updateBorrowerAmountField(
                            "coBorrower",
                            field as "totalCashReserves" | "existingDebt",
                            value,
                            index,
                          )
                        }
                      />
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddCoBorrower}
                    className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#4C78F5] transition hover:bg-[#4C78F5]/[0.06] dark:border-slate-700 dark:bg-slate-950"
                  >
                    + Add Borrower
                  </button>
                </div>
              ) : (
                <>
                  <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-none dark:border-slate-700 dark:bg-slate-950 sm:p-5">
                    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C78F5]">
                          Step 4
                        </p>
                        <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                          Borrower Information
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={handleAddCoBorrower}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-[#4C78F5] transition hover:bg-[#4C78F5]/[0.06] dark:border-slate-700 dark:bg-slate-950"
                      >
                        + Add Co-Borrower
                      </button>
                    </div>

                    {/* Primary Borrower */}
                    <div className="mb-4 flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-slate-700 dark:text-white">
                        Primary Borrower
                      </h4>
                    </div>

                    {/* Form Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          Name<span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.borrower.name}
                          onChange={(e) =>
                            updateBorrower("name", e.target.value)
                          }
                          className={`mt-1 h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                            errors["borrower.name"]
                              ? "border-red-500 bg-red-50"
                              : "border-slate-200"
                          }
                     focus:ring-2 focus:ring-[#4C78F5]/15 
                     focus:border-[#4C78F5]/50 outline-none text-sm`}
                        />
                        {errors["borrower.name"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["borrower.name"]}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          Entity Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.borrower.entityName}
                          onChange={(e) =>
                            updateBorrower("entityName", e.target.value)
                          }
                          className={`mt-1 h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
                            errors["borrower.entityName"]
                              ? "border-red-500 bg-red-50"
                              : "border-slate-200"
                          }
                     focus:ring-2 focus:ring-[#4C78F5]/15 
                     focus:border-[#4C78F5]/50 outline-none text-sm`}
                        />
                        {errors["borrower.entityName"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["borrower.entityName"]}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          Phone <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          required
                          value={formData.borrower.phone}
                          onChange={(e) => {
                            const formatted = formatUSPhone(e.target.value);
                            updateBorrower("phone", formatted);

                            const error = validateFieldValue(
                              "phone",
                              formatted,
                              true,
                            );

                            setErrors((prev) => {
                              const updated = { ...prev };
                              if (error) {
                                updated["borrower.phone"] = error;
                              } else {
                                delete updated["borrower.phone"];
                              }
                              return updated;
                            });
                          }}
                          className={`mt-1 h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
                            errors["borrower.phone"]
                              ? "border-red-500 bg-red-50"
                              : "border-slate-200"
                          }
                     focus:ring-2 focus:ring-[#4C78F5]/15 
                     focus:border-[#4C78F5]/50 outline-none text-sm`}
                        />
                        {errors["borrower.phone"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["borrower.phone"]}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          Email <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          data-field="borrower.email"
                          value={formData.borrower.email}
                          onChange={(e) =>
                            updateBorrower("email", e.target.value)
                          }
                          className={`mt-1 h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                            fieldErrorClass("borrower.email") ||
                            "border-slate-200"
                          } focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm`}
                        />
                        {errors["borrower.email"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["borrower.email"]}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          Employer / Self-Employed{" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.borrower.employer}
                          onChange={(e) =>
                            updateBorrower("employer", e.target.value)
                          }
                          className={`mt-1 h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                            errors["borrower.employer"]
                              ? "border-red-500 bg-red-50"
                              : "border-slate-200"
                          }
                     focus:ring-2 focus:ring-[#4C78F5]/15 
                     focus:border-[#4C78F5]/50 outline-none text-sm`}
                        />
                        {errors["borrower.employer"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["borrower.employer"]}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          DOB (mm/dd/yyyy){" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <LoanDateField
                          value={formData.borrower.dob}
                          onChange={(val) => updateBorrower("dob", val)}
                          className={`mt-1 ${
                            errors["borrower.dob"]
                              ? "border-red-500 bg-red-50"
                              : ""
                          }`}
                        />
                        {errors["borrower.dob"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["borrower.dob"]}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          SSN <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.borrower.ssn}
                          onChange={(e) => {
                            const formatted = formatSSN(e.target.value);
                            updateBorrower("ssn", formatted);

                            const error = validateFieldValue(
                              "ssn",
                              formatted,
                              true,
                            );

                            setErrors((prev) => {
                              const updated = { ...prev };
                              if (error) {
                                updated["borrower.ssn"] = error;
                              } else {
                                delete updated["borrower.ssn"];
                              }
                              return updated;
                            });
                          }}
                          className={`mt-1 h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                            errors["borrower.ssn"]
                              ? "border-red-500 bg-red-50"
                              : "border-slate-200"
                          }
                     focus:ring-2 focus:ring-[#4C78F5]/15 
                     focus:border-[#4C78F5]/50 outline-none text-sm`}
                        />
                        {errors["borrower.ssn"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["borrower.ssn"]}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          Credit Score <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={formData.borrower.creditScore}
                          onChange={(e) =>
                            updateBorrower("creditScore", e.target.value)
                          }
                          className={`mt-1 h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                            errors["borrower.creditScore"]
                              ? "border-red-500 bg-red-50"
                              : "border-slate-200"
                          }
                     focus:ring-2 focus:ring-[#4C78F5]/15 
                     focus:border-[#4C78F5]/50 outline-none text-sm`}
                        />
                        {errors["borrower.creditScore"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["borrower.creditScore"]}
                          </p>
                        )}
                      </div>

                      <div className="md:col-span-2">
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          Present Address{" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.borrower.address}
                          onChange={(e) =>
                            updateBorrower("address", e.target.value)
                          }
                          className={`mt-1 h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                            errors["borrower.address"]
                              ? "border-red-500 bg-red-50"
                              : "border-slate-200"
                          }
                     focus:ring-2 focus:ring-[#4C78F5]/15 
                     focus:border-[#4C78F5]/50 outline-none text-sm`}
                        />
                        {errors["borrower.address"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["borrower.address"]}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          City <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.borrower.city}
                          onChange={(e) =>
                            updateBorrower("city", e.target.value)
                          }
                          className={`mt-1 h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                            errors["borrower.city"]
                              ? "border-red-500 bg-red-50"
                              : "border-slate-200"
                          }
    focus:ring-2 focus:ring-[#4C78F5]/15 
    focus:border-[#4C78F5]/50 outline-none text-sm`}
                        />
                        {errors["borrower.city"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["borrower.city"]}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          State <span className="text-red-500">*</span>
                        </label>

                        <select
                          value={formData.borrower.state}
                          onChange={(e) =>
                            updateBorrower("state", e.target.value)
                          }
                          className={`h-10 w-full rounded-lg border px-3
border-slate-200 dark:border-slate-600
bg-white dark:bg-slate-900
text-slate-800 dark:text-slate-200
focus:ring-2 focus:ring-[#4C78F5]/15
focus:border-[#4C78F5]/50 outline-none text-sm ${
                            errors["borrower.state"]
                              ? "border-red-500 bg-red-50"
                              : "border-slate-200"
                          }
    bg-white focus:ring-2 focus:ring-[#4C78F5]/15 
    focus:border-[#4C78F5]/50 outline-none text-sm`}
                        >
                          <option value="">Select province / territory</option>
                          {US_STATES.map((state) => (
                            <option key={state} value={state}>
                              {state}
                            </option>
                          ))}
                        </select>

                        {errors["borrower.state"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["borrower.state"]}
                          </p>
                        )}
                      </div>

                      <div className="md:col-span-2">
                        <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
                          Mailing Address (if different)
                        </label>
                        <input
                          type="text"
                          value={formData.borrower.mailingAddress}
                          onChange={(e) =>
                            updateBorrower("mailingAddress", e.target.value)
                          }
                          className={`mt-1 h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                            errors["borrower.mailingAddress"]
                              ? "border-red-500 bg-red-50"
                              : "border-slate-200"
                          }
                     focus:ring-2 focus:ring-[#4C78F5]/15 
                     focus:border-[#4C78F5]/50 outline-none text-sm`}
                        />
                        {errors["borrower.mailingAddress"] && (
                          <p className="text-xs text-red-500 mt-1">
                            {errors["borrower.mailingAddress"]}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  {formData.coBorrowers.map((borrower, index) => {
                    /* ================= STEP 4 CALCULATIONS ================= */
                    const toNum = (v: string) =>
                      parseFloat((v || "0").replace(/,/g, ""));

                    const coAssets = toNum(borrower.totalAssets);
                    const coLiabilities = toNum(borrower.totalLiabilities);

                    const coNetWorth = coAssets - coLiabilities;

                    return (
                      <>
                        <div
                          key={borrower.id}
                          ref={(el) => {
                            coBorrowerRefs.current[borrower.id] = el;
                          }}
                          className="mt-4 mb-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-none dark:border-slate-700 dark:bg-slate-950 sm:p-5"
                        >
                          <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                              Co-Borrower {index + 1}
                            </h3>

                            <div className="flex items-center gap-3">
                              <span className="rounded-full border border-[#4C78F5]/20 bg-[#4C78F5]/[0.06] px-2.5 py-1 text-xs font-semibold text-[#4C78F5]">
                                Net Worth: ${coNetWorth.toLocaleString()}
                              </span>

                              <button
                                type="button"
                                onClick={() =>
                                  handleRemoveCoBorrower(borrower.id)
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 transition hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                aria-label={`Remove co-borrower ${index + 1}`}
                              >
                                <MdDeleteForever size={18} />
                              </button>
                            </div>
                          </div>

                          {/* Fields */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="text-sm font-medium dark:text-slate-300">
                                Name <span className="text-red-500">*</span>
                              </label>
                              <input
                                required
                                value={formData.coBorrowers[index]?.name}
                                onChange={(e) =>
                                  updateCoBorrower(
                                    index,
                                    "name",
                                    e.target.value,
                                  )
                                }
                                className={`mt-1 h-10 w-full rounded-lg border px-3 focus:ring-2 focus:ring-[#4C78F5]/15 
          focus:border-[#4C78F5]/50 outline-none transition text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
            errors[`coBorrowers.${index}.name`]
              ? "border-red-500 bg-red-50"
              : "border-slate-200"
          }`}
                              />
                              {errors[`coBorrowers.${index}.name`] && (
                                <p className="text-xs text-red-500 mt-1">
                                  {errors[`coBorrowers.${index}.name`]}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="text-sm font-medium dark:text-slate-300">
                                Entity Name{" "}
                                <span className="text-red-500">*</span>
                              </label>
                              <input
                                value={formData.coBorrowers[index]?.entityName}
                                onChange={(e) =>
                                  updateCoBorrower(
                                    index,
                                    "entityName",
                                    e.target.value,
                                  )
                                }
                                className={`mt-1 h-10 w-full rounded-lg border px-3    focus:ring-2 focus:ring-[#4C78F5]/15 
          focus:border-[#4C78F5]/50 outline-none transition text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
            errors[`coBorrowers.${index}.entityName`]
              ? "border-red-500 bg-red-50"
              : "border-slate-200"
          }`}
                              />

                              {errors[`coBorrowers.${index}.entityName`] && (
                                <p className="text-xs text-red-500 mt-1">
                                  {errors[`coBorrowers.${index}.entityName`]}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="text-sm font-medium dark:text-slate-300">
                                Phone <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="tel"
                                inputMode="numeric"
                                required
                                value={formData.coBorrowers[index]?.phone}
                                onChange={(e) => {
                                  const formatted = formatUSPhone(
                                    e.target.value,
                                  );
                                  updateCoBorrower(index, "phone", formatted);
                                }}
                                className={`mt-1 h-10 w-full rounded-lg border px-3    focus:ring-2 focus:ring-[#4C78F5]/15 
          focus:border-[#4C78F5]/50 outline-none transition text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
            errors[`coBorrowers.${index}.phone`]
              ? "border-red-500 bg-red-50"
              : "border-slate-200"
          }`}
                              />

                              {errors[`coBorrowers.${index}.phone`] && (
                                <p className="text-xs text-red-500 mt-1">
                                  {errors[`coBorrowers.${index}.phone`]}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="text-sm font-medium dark:text-slate-300">
                                Email <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="email"
                                required
                                value={formData.coBorrowers[index]?.email}
                                onChange={(e) =>
                                  updateCoBorrower(
                                    index,
                                    "email",
                                    e.target.value,
                                  )
                                }
                                className={`mt-1 h-10 w-full rounded-lg border px-3    focus:ring-2 focus:ring-[#4C78F5]/15 
          focus:border-[#4C78F5]/50 outline-none transition text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
            errors[`coBorrowers.${index}.email`]
              ? "border-red-500 bg-red-50"
              : "border-slate-200"
          }`}
                              />

                              {errors[`coBorrowers.${index}.email`] && (
                                <p className="text-xs text-red-500 mt-1">
                                  {errors[`coBorrowers.${index}.email`]}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="text-sm font-medium dark:text-slate-300">
                                Employer / Self-Employed{" "}
                                <span className="text-red-500">*</span>
                              </label>
                              <input
                                value={formData.coBorrowers[index]?.employer}
                                onChange={(e) =>
                                  updateCoBorrower(
                                    index,
                                    "employer",
                                    e.target.value,
                                  )
                                }
                                className={`mt-1 h-10 w-full rounded-lg border px-3    focus:ring-2 focus:ring-[#4C78F5]/15 
          focus:border-[#4C78F5]/50 outline-none transition text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
            errors[`coBorrowers.${index}.employer`]
              ? "border-red-500 bg-red-50"
              : "border-slate-200"
          }`}
                              />

                              {errors[`coBorrowers.${index}.employer`] && (
                                <p className="text-xs text-red-500 mt-1">
                                  {errors[`coBorrowers.${index}.employer`]}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="text-sm font-medium dark:text-slate-300">
                                DOB (mm/dd/yyyy){" "}
                                <span className="text-red-500">*</span>
                              </label>
                              <LoanDateField
                                value={formData.coBorrowers[index]?.dob}
                                onChange={(val) =>
                                  updateCoBorrower(index, "dob", val)
                                }
                                className={`mt-1 ${
                                  errors[`coBorrowers.${index}.dob`]
                                    ? "border-red-500 bg-red-50"
                                    : ""
                                }`}
                              />

                              {errors[`coBorrowers.${index}.dob`] && (
                                <p className="text-xs text-red-500 mt-1">
                                  {errors[`coBorrowers.${index}.dob`]}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="text-sm font-medium dark:text-slate-300">
                                SSN <span className="text-red-500">*</span>
                              </label>
                              <input
                                required
                                value={formData.coBorrowers[index]?.ssn}
                                onChange={(e) => {
                                  const formatted = formatSSN(e.target.value);
                                  updateCoBorrower(index, "ssn", formatted);
                                }}
                                className={`mt-1 h-10 w-full rounded-lg border px-3    focus:ring-2 focus:ring-[#4C78F5]/15 
          focus:border-[#4C78F5]/50 outline-none transition text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
            errors[`coBorrowers.${index}.ssn`]
              ? "border-red-500 bg-red-50"
              : "border-slate-200"
          }`}
                              />

                              {errors[`coBorrowers.${index}.ssn`] && (
                                <p className="text-xs text-red-500 mt-1">
                                  {errors[`coBorrowers.${index}.ssn`]}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="text-sm font-medium dark:text-slate-300">
                                Credit Score{" "}
                                <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="number"
                                value={formData.coBorrowers[index]?.creditScore}
                                onChange={(e) =>
                                  updateCoBorrower(
                                    index,
                                    "creditScore",
                                    e.target.value,
                                  )
                                }
                                className={`text-sm mt-1 h-10 w-full rounded-lg border px-3 focus:ring-2 focus:ring-[#4C78F5]/15 
          focus:border-[#4C78F5]/50 outline-none transition dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
            errors[`coBorrowers.${index}.creditScore`]
              ? "border-red-500 bg-red-50"
              : "border-slate-200"
          }`}
                              />

                              {errors[`coBorrowers.${index}.creditScore`] && (
                                <p className="text-xs text-red-500 mt-1">
                                  {errors[`coBorrowers.${index}.creditScore`]}
                                </p>
                              )}
                            </div>

                            <div className="md:col-span-2">
                              <label className="text-sm font-medium dark:text-slate-300">
                                Present Address{" "}
                                <span className="text-red-500">*</span>
                              </label>
                              <input
                                value={formData.coBorrowers[index]?.address}
                                onChange={(e) =>
                                  updateCoBorrower(
                                    index,
                                    "address",
                                    e.target.value,
                                  )
                                }
                                required
                                className={`text-sm mt-1 h-10 w-full rounded-lg border px-3 focus:ring-2 focus:ring-[#4C78F5]/15 
          focus:border-[#4C78F5]/50 outline-none transition dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
            errors[`coBorrowers.${index}.address`]
              ? "border-red-500 bg-red-50"
              : "border-slate-200"
          }`}
                              />

                              {errors[`coBorrowers.${index}.address`] && (
                                <p className="text-xs text-red-500 mt-1">
                                  {errors[`coBorrowers.${index}.address`]}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="text-sm font-medium dark:text-slate-300">
                                City <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                value={formData.coBorrowers[index]?.city}
                                onChange={(e) =>
                                  updateCoBorrower(
                                    index,
                                    "city",
                                    e.target.value,
                                  )
                                }
                                className={`mt-1 h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                                  errors[`coBorrowers.${index}.city`]
                                    ? "border-red-500 bg-red-50"
                                    : "border-slate-200"
                                } focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm`}
                              />
                              {errors[`coBorrowers.${index}.city`] && (
                                <p className="text-xs text-red-500 mt-1">
                                  {errors[`coBorrowers.${index}.city`]}
                                </p>
                              )}
                            </div>

                            <div>
                              <label className="text-sm font-medium dark:text-slate-300">
                                State <span className="text-red-500">*</span>
                              </label>

                              <select
                                value={formData.coBorrowers[index]?.state}
                                onChange={(e) =>
                                  updateCoBorrower(
                                    index,
                                    "state",
                                    e.target.value,
                                  )
                                }
                                className={`h-10 w-full rounded-lg border px-3
border-slate-200 dark:border-slate-600
bg-white dark:bg-slate-900
text-slate-800 dark:text-slate-200
focus:ring-2 focus:ring-[#4C78F5]/15
focus:border-[#4C78F5]/50 outline-none text-sm ${
                                  errors[`coBorrowers.${index}.state`]
                                    ? "border-red-500 bg-red-50"
                                    : "border-slate-200"
                                } bg-white focus:ring-2 focus:ring-[#4C78F5]/15 focus:border-[#4C78F5]/50 outline-none text-sm`}
                              >
                                <option value="">Select province / territory</option>
                                {US_STATES.map((state) => (
                                  <option key={state} value={state}>
                                    {state}
                                  </option>
                                ))}
                              </select>

                              {errors[`coBorrowers.${index}.state`] && (
                                <p className="text-xs text-red-500 mt-1">
                                  {errors[`coBorrowers.${index}.state`]}
                                </p>
                              )}
                            </div>

                            <div className="md:col-span-2">
                              <label className="text-sm font-medium dark:text-slate-300">
                                Mailing Address (if different)
                              </label>
                              <input
                                value={
                                  formData.coBorrowers[index]?.mailingAddress
                                }
                                onChange={(e) =>
                                  updateCoBorrower(
                                    index,
                                    "mailingAddress",
                                    e.target.value,
                                  )
                                }
                                className={`text-sm mt-1 h-10 w-full rounded-lg border px-3 focus:ring-2 focus:ring-[#4C78F5]/15 
          focus:border-[#4C78F5]/50 outline-none transition dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
            errors[`coBorrowers.${index}.mailingAddress`]
              ? "border-red-500 bg-red-50"
              : "border-slate-200"
          }`}
                              />

                              {errors[
                                `coBorrowers.${index}.mailingAddress`
                              ] && (
                                <p className="text-xs text-red-500 mt-1">
                                  {
                                    errors[
                                      `coBorrowers.${index}.mailingAddress`
                                    ]
                                  }
                                </p>
                              )}
                            </div>
                          </div>

                          {/* ================= FINANCIAL DETAILS ================= */}
                          <div className="md:col-span-2 mt-6">
                            <h4 className="text-md font-semibold text-slate-700 mb-4 border-t pt-4 dark:text-white">
                              Financial Details
                            </h4>
                          </div>

                          {/* ================= FINANCIAL DETAILS ================= */}
                          <div className="md:col-span-2 mt-6">
                            {/* GRID-2 START */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {[
                                {
                                  label: "Current Market Value",
                                  key: "currentMarketValue",
                                },
                                {
                                  label: "Purchase Price",
                                  key: "purchasePrice",
                                },
                                {
                                  label: "Interest Rate (%)",
                                  key: "interestRate",
                                },
                                { label: "NOI (Annual)", key: "noi" },
                                { label: "Total Assets", key: "totalAssets" },
                                {
                                  label: "Total Liabilities",
                                  key: "totalLiabilities",
                                },
                              ].map((field) => (
                                <div key={field.key}>
                                  <label className="text-sm font-medium dark:text-slate-300">
                                    {field.label}{" "}
                                    <span className="text-red-500">*</span>
                                  </label>

                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={
                                      (formData.coBorrowers[index] as any)[
                                        field.key
                                      ]
                                    }
                                    onChange={(e) => {
                                      if (field.key === "interestRate") {
                                        updateCoBorrower(
                                          index,
                                          field.key,
                                          e.target.value,
                                        );
                                      } else {
                                        handleAmountChange(
                                          "coBorrower",
                                          field.key,
                                          e.target.value,
                                          index,
                                        );
                                      }
                                    }}
                                    className={`mt-1 h-10 w-full rounded-lg border px-3 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                                      errors[
                                        `coBorrowers.${index}.${field.key}`
                                      ]
                                        ? "border-red-500 bg-red-50"
                                        : "border-slate-200"
                                    }`}
                                  />

                                  {errors[
                                    `coBorrowers.${index}.${field.key}`
                                  ] && (
                                    <p className="text-xs text-red-500 mt-1">
                                      {
                                        errors[
                                          `coBorrowers.${index}.${field.key}`
                                        ]
                                      }
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                            {/* GRID-2 END */}
                          </div>
                        </div>
                      </>
                    );
                  })}
                </>
              )}
            </>
          )}

          {/* step-4 — Financials / Loan Term */}
          {currentStep === 4 &&
            (useStandardSevenStepFlow ? (
              <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-none dark:border-slate-700 dark:bg-slate-950 sm:p-5">
                <div className="mb-5 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C78F5]">
                    Step 5
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                    Financials
                  </h3>
                </div>

                <ResidentialFinancialsStep
                  financials={formData.financials}
                  onChange={updateFinancials}
                  annualDebtServiceDefault={totalAnnualDebtPayment}
                />
              </div>
            ) : (
              <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-none dark:border-slate-700 dark:bg-slate-950 sm:p-5">
                <div className="mb-5 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C78F5]">
                    Step 5
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                    Loan Term & Property Income
                  </h3>
                </div>

                {/* Loan Term */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-slate-700 mb-2 dark:text-slate-300">
                    Loan Term Request <span className="text-red-500"> *</span>
                  </label>
                  <select
                    value={formData.loanTermIncome.loanTerm}
                    onChange={(e) =>
                      updateLoanTermIncome("loanTerm", e.target.value)
                    }
                    className={`h-10 w-full rounded-lg border px-3
border-slate-200 dark:border-slate-600
bg-white dark:bg-slate-900
text-slate-800 dark:text-slate-200
focus:ring-2 focus:ring-[#4C78F5]/15
focus:border-[#4C78F5]/50 outline-none text-sm ${
                      errors["loanTermIncome.loanTerm"]
                        ? "border-red-500 bg-red-50"
                        : "border-slate-200"
                    } bg-white focus:ring-2 focus:ring-[#4C78F5]/15
  focus:border-[#4C78F5]/50 outline-none transition`}
                  >
                    <option value="">Select Term</option>
                    <option value="12">12 Months</option>
                    <option value="24">24 Months</option>
                    <option value="36">36 Months</option>
                  </select>
                  {errors["loanTermIncome.loanTerm"] && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors["loanTermIncome.loanTerm"]}
                    </p>
                  )}
                </div>

                {/* Property Income Heading */}
                <h4 className="text-md font-semibold text-slate-700 mb-4 dark:text-slate-300">
                  Property Income
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Monthly Rent */}
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-2 dark:text-slate-300">
                      Monthly Rent / Market Rent{" "}
                      <span className="text-red-500"> *</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.loanTermIncome.monthlyRent}
                      onChange={(e) =>
                        handleAmountChange(
                          "loanTermIncome",
                          "monthlyRent",
                          e.target.value,
                        )
                      }
                      className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
                        errors["loanTermIncome.monthlyRent"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }
          focus:ring-2 focus:ring-[#4C78F5]/15
          focus:border-[#4C78F5]/50 outline-none transition text-sm`}
                    />
                    {errors["loanTermIncome.monthlyRent"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanTermIncome.monthlyRent"]}
                      </p>
                    )}
                  </div>

                  {/* Gross Revenue Actual */}
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-2 dark:text-slate-300">
                      Gross Revenue / Year (Actual){" "}
                      <span className="text-red-500"> *</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.loanTermIncome.grossRevenueActual}
                      onChange={(e) =>
                        handleAmountChange(
                          "loanTermIncome",
                          "grossRevenueActual",
                          e.target.value,
                        )
                      }
                      className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
                        errors["loanTermIncome.grossRevenueActual"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }
          focus:ring-2 focus:ring-[#4C78F5]/15
          focus:border-[#4C78F5]/50 outline-none transition text-sm`}
                    />
                    {errors["loanTermIncome.grossRevenueActual"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanTermIncome.grossRevenueActual"]}
                      </p>
                    )}
                  </div>

                  {/* Gross Revenue ProForma */}
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-2 dark:text-slate-300">
                      Gross Revenue / Year (ProForma){" "}
                      <span className="text-red-500"> *</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.loanTermIncome.grossRevenueProforma}
                      onChange={(e) =>
                        handleAmountChange(
                          "loanTermIncome",
                          "grossRevenueProforma",
                          e.target.value,
                        )
                      }
                      className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanTermIncome.grossRevenueProforma"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }
          focus:ring-2 focus:ring-[#4C78F5]/15
          focus:border-[#4C78F5]/50 outline-none transition text-sm`}
                    />
                    {errors["loanTermIncome.grossRevenueProforma"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanTermIncome.grossRevenueProforma"]}
                      </p>
                    )}
                  </div>

                  {/* NOI Actual */}
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-2 dark:text-slate-300">
                      Net Operating Income / Year (Actual){" "}
                      <span className="text-red-500"> *</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.loanTermIncome.noiActual}
                      onChange={(e) =>
                        handleAmountChange(
                          "loanTermIncome",
                          "noiActual",
                          e.target.value,
                        )
                      }
                      className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanTermIncome.noiActual"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }
          focus:ring-2 focus:ring-[#4C78F5]/15
          focus:border-[#4C78F5]/50 outline-none transition text-sm`}
                    />
                    {errors["loanTermIncome.noiActual"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanTermIncome.noiActual"]}
                      </p>
                    )}
                  </div>

                  {/* NOI ProForma */}
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-2 dark:text-slate-300">
                      Net Operating Income / Year (ProForma){" "}
                      <span className="text-red-500"> *</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formData.loanTermIncome.noiProforma}
                      onChange={(e) =>
                        handleAmountChange(
                          "loanTermIncome",
                          "noiProforma",
                          e.target.value,
                        )
                      }
                      className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ${
                        errors["loanTermIncome.noiProforma"]
                          ? "border-red-500 bg-red-50"
                          : "border-slate-200"
                      }
          focus:ring-2 focus:ring-[#4C78F5]/15
          focus:border-[#4C78F5]/50 outline-none transition text-sm`}
                    />
                    {errors["loanTermIncome.noiProforma"] && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors["loanTermIncome.noiProforma"]}
                      </p>
                    )}
                  </div>
                </div>
                {/* ---------------- EXPENSES SECTION ---------------- */}
                <div className="mt-8">
                  <h4 className="text-md font-semibold text-slate-700 mb-4 dark:text-slate-300">
                    Expenses <span className="text-red-500"> *</span>
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Annual Property Taxes */}
                    <div>
                      <label className="block text-sm font-medium text-slate-600 mb-2 dark:text-slate-300">
                        Annual Property Taxes{" "}
                        <span className="text-red-500"> *</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={formData.loanTermIncome.annualTaxes}
                        onChange={(e) =>
                          handleAmountChange(
                            "loanTermIncome",
                            "annualTaxes",
                            e.target.value,
                          )
                        }
                        className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
                          errors["loanTermIncome.annualTaxes"]
                            ? "border-red-500 bg-red-50"
                            : "border-slate-200"
                        }
          focus:ring-2 focus:ring-[#4C78F5]/15
          focus:border-[#4C78F5]/50 outline-none transition text-sm`}
                      />
                      {errors["loanTermIncome.annualTaxes"] && (
                        <p className="text-xs text-red-500 mt-1">
                          {errors["loanTermIncome.annualTaxes"]}
                        </p>
                      )}
                    </div>

                    {/* Property in Flood Zone */}
                    <div>
                      <label className="block text-sm font-medium text-slate-600 mb-2 dark:text-slate-300">
                        Property in Flood Zone{" "}
                        <span className="text-red-500"> *</span>
                      </label>

                      <div
                        className={`flex items-center gap-6 mt-2 dark:text-white ${
                          errors["loanTermIncome.floodZone"]
                            ? "border p-1 rounded-lg border-red-500 bg-red-50"
                            : "border p-1 rounded-lg border-slate-200 bg-white dark:bg-slate-900"
                        }`}
                      >
                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="radio"
                            value="yes"
                            checked={
                              formData.loanTermIncome.floodZone === "yes"
                            }
                            onChange={(e) =>
                              updateLoanTermIncome("floodZone", e.target.value)
                            }
                          />
                          Yes
                        </label>

                        <label className="flex items-center gap-2 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 ">
                          <input
                            type="radio"
                            value="no"
                            checked={formData.loanTermIncome.floodZone === "no"}
                            onChange={(e) =>
                              updateLoanTermIncome("floodZone", e.target.value)
                            }
                          />
                          No
                        </label>
                      </div>
                      {errors["loanTermIncome.floodZone"] && (
                        <p className="text-xs text-red-500 mt-1">
                          {errors["loanTermIncome.floodZone"]}
                        </p>
                      )}
                    </div>

                    {/* Annual Insurance Premium */}
                    <div>
                      <label className="block text-sm font-medium text-slate-600 mb-2 dark:text-slate-300">
                        Annual Insurance Premium{" "}
                        <span className="text-red-500"> *</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={formData.loanTermIncome.insurancePremium}
                        onChange={(e) =>
                          handleAmountChange(
                            "loanTermIncome",
                            "insurancePremium",
                            e.target.value,
                          )
                        }
                        className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
                          errors["loanTermIncome.insurancePremium"]
                            ? "border-red-500 bg-red-50"
                            : "border-slate-200"
                        }
          focus:ring-2 focus:ring-[#4C78F5]/15
          focus:border-[#4C78F5]/50 outline-none transition text-sm`}
                      />
                      {errors["loanTermIncome.insurancePremium"] && (
                        <p className="text-xs text-red-500 mt-1">
                          {errors["loanTermIncome.insurancePremium"]}
                        </p>
                      )}
                    </div>

                    {/* HOA Dues */}
                    <div>
                      <label className="block text-sm font-medium text-slate-600 mb-2 dark:text-slate-300">
                        HOA Dues (If Applicable)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={formData.loanTermIncome.hoaDues}
                        onChange={(e) =>
                          handleAmountChange(
                            "loanTermIncome",
                            "hoaDues",
                            e.target.value,
                          )
                        }
                        className={`h-10 w-full rounded-lg border px-3 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200  ${
                          errors["loanTermIncome.hoaDues"]
                            ? "border-red-500 bg-red-50"
                            : "border-slate-200"
                        }
          focus:ring-2 focus:ring-[#4C78F5]/15
          focus:border-[#4C78F5]/50 outline-none transition text-sm`}
                      />
                      {errors["loanTermIncome.hoaDues"] && (
                        <p className="text-xs text-red-500 mt-1">
                          {errors["loanTermIncome.hoaDues"]}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}

          {/* step-5 — Documents */}
          {currentStep === 5 && useStandardSevenStepFlow && (
            <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-none dark:border-slate-700 dark:bg-slate-950 sm:p-5">
              <div className="mb-5 border-b border-slate-100 pb-4 dark:border-slate-800">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C78F5]">
                  Step {currentStep + 1}
                </p>
                <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                  Documents
                </h3>
              </div>

              <ResidentialDocumentsStep
                documents={pendingDocuments}
                onChange={setPendingDocuments}
                uploading={submitting}
              />
            </div>
          )}

          {currentStep === feeAgreementStepIndex &&
            feeAgreementStepIndex >= 0 && (
              <LoanApplicationFeeAgreementStep
                draft={feeAgreementDraft}
                errors={errors}
                onChange={(next) => {
                  setFeeAgreementDraft(next);
                  setErrors((prev) => {
                    const updated = { ...prev };
                    delete updated["feeAgreement.brokerPoints"];
                    delete updated["feeAgreement.upfrontFee"];
                    delete updated["feeAgreement.exclusivityMonths"];
                    return updated;
                  });
                }}
                stepNumber={currentStep + 1}
              />
            )}

          {/* Step 8 — Review & Submit */}
          {isReviewStep && (
            <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-none dark:border-slate-700 dark:bg-slate-950 sm:p-5">
              <div className="mb-5 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C78F5]">
                    Step {currentStep + 1}
                  </p>
                  <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
                    Canada · CAD
                  </span>
                </div>
                <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                  Review & Submit
                </h3>
              </div>

              <div className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-[#4C78F5]/20 bg-[#4C78F5]/[0.04] p-3.5 sm:grid-cols-2 lg:grid-cols-4 dark:border-sky-800/50 dark:bg-sky-950/20">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Lending Market
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                    Canada (CA)
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Currency
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                    CAD (CA$)
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Canadian Category
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedCategory
                      ? CATEGORY_LABELS[selectedCategory] || selectedCategory
                      : "Not selected"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Program / Province
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedProductLabel || "Not selected"}
                    {formData.loanRequest.state
                      ? ` · ${formData.loanRequest.state}`
                      : ""}
                    {formData.loanRequest.zip
                      ? ` ${formData.loanRequest.zip}`
                      : ""}
                  </p>
                </div>
              </div>

              <ResidentialReviewStep
                sections={reviewSections}
                issues={reviewValidationIssues}
                documents={pendingDocuments}
                onEditStep={handleReviewEditStep}
                onSubmit={handleReviewSubmit}
                submitting={submitting}
                requireCaptcha={publicEmbed}
                captchaVerified={Boolean(recaptchaToken)}
                captchaSlot={publicEmbed ? reviewCaptchaSlot : null}
                creditAuthorizationConsent={creditAuthorizationConsent}
                onCreditAuthorizationConsentChange={
                  setCreditAuthorizationConsent
                }
              />
            </div>
          )}

          {!useStandardSevenStepFlow &&
            activeSectionIndex !== null &&
            dynamicSections[activeSectionIndex] && (
              <div className="relative z-10 mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-none dark:border-slate-700 dark:bg-slate-950 sm:p-5">
                <div className="mb-5 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C78F5]">
                    Additional Info
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                    {toTitleCase(
                      dynamicSections[activeSectionIndex].sectionName,
                    )}
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {dynamicSections[activeSectionIndex].fields.map(
                    (field: any) => {
                      const errorKey = `dynamic.${field.fieldId}`;
                      const hasError = !!errors[errorKey];

                      return (
                        <div key={field.fieldId}>
                          <label className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">
                            {field.label}
                            {field.required && (
                              <span className="text-rose-500"> *</span>
                            )}
                          </label>

                          {renderField(field, hasError)}

                          {hasError && (
                            <p className="mt-1 text-xs text-rose-500">
                              {errors[errorKey]}
                            </p>
                          )}
                        </div>
                      );
                    },
                  )}
                </div>
              </div>
            )}

          {/* Footer */}
          <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => {
                if (currentStep > 0) {
                  void goToStep(currentStep - 1);
                }
              }}
              disabled={currentStep === 0}
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-4 text-sm font-semibold transition ${
                currentStep === 0
                  ? "cursor-not-allowed border-slate-200 text-slate-400 dark:border-slate-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900"
              }`}
            >
              <IoIosArrowBack />
              Back
            </button>

            {!isReviewStep && (
              <button
                type="button"
                onClick={() => {
                  if (currentStep === allSteps.length - 1) {
                    if (!validateAllStepsBeforeSubmit()) {
                      toast.error(
                        "Please complete all required fields before submitting",
                      );
                      return;
                    }
                    handleSubmitApplication();
                    return;
                  }

                  if (
                    currentStep === feeAgreementStepIndex &&
                    feeAgreementDraft.include
                  ) {
                    const feeErrors =
                      validateOptionalFeeAgreementDraft(feeAgreementDraft);
                    if (Object.keys(feeErrors).length > 0) {
                      setErrors((prev) => ({ ...prev, ...feeErrors }));
                      toast.error(
                        "Please complete the fee agreement fields or uncheck include",
                      );
                      return;
                    }
                  }

                  if (
                    currentStep === 2 &&
                    selectedProduct &&
                    dynamicSections.length === 0 &&
                    !useStandardSevenStepFlow
                  ) {
                    fetchSectionsByProduct();
                  }

                  void goToStep(currentStep + 1);
                }}
                disabled={submitting}
                className="inline-flex h-10 items-center rounded-xl bg-[#4C78F5] px-5 text-sm font-semibold text-white transition hover:bg-[#3B66E0] disabled:opacity-50"
              >
                {currentStep === allSteps.length - 1
                  ? submitting
                    ? mode === "update"
                      ? "Updating..."
                      : "Submitting..."
                    : mode === "update"
                      ? "Update Application"
                      : "Submit"
                  : "Next"}
              </button>
            )}
          </div>
        </div>
      </div>

      <LoanCategoryUpgradeModal
        isOpen={Boolean(upgradeCategory)}
        category={upgradeCategory}
        categoryLabel={
          upgradeCategory
            ? CATEGORY_LABELS[upgradeCategory] || upgradeCategory
            : ""
        }
        canPurchase={canPurchaseCategoryUpgrade(portal, publicEmbed)}
        onClose={() => setUpgradeCategory(null)}
      />
    </>
  );
};

export default LoanApplication;
