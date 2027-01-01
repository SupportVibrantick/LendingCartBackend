/**
 * Canadian Lending Products category list and access helpers.
 * All 7 Canadian product categories are enabled for Canadian Loan Application.
 */

import {
  CANADIAN_CATEGORY_CODES,
  type CanadianCategoryCode,
} from "./canadianConstants";

export type LoanCategoryCode = CanadianCategoryCode;

export const ALL_LOAN_CATEGORIES: LoanCategoryCode[] = [
  ...CANADIAN_CATEGORY_CODES,
];

export const LOAN_CATEGORY_PLAN_TAG: Record<
  LoanCategoryCode,
  "Starter" | "Pro" | "Elite" | null
> = {
  CA_CRE: null,
  CA_BUSINESS: null,
  CA_CONSTRUCTION: null,
  CA_MULTIFAMILY_CMHC: null,
  CA_ABL: null,
  CA_EQUIPMENT: null,
  CA_ALTERNATIVE_PRIVATE: null,
  CA_ADDITIONAL_PROGRAMS: null,
};

export function getLoanCategoryPlanTag(
  category: string,
): "Starter" | "Pro" | "Elite" | null {
  return LOAN_CATEGORY_PLAN_TAG[category as LoanCategoryCode] ?? null;
}

export const LOAN_CATEGORY_UPGRADE_ADDONS: Record<string, string[]> = {};

export function getUpgradeAddOnCodesForCategory(_category: string): string[] {
  return [];
}

/**
 * All 7 Canadian categories are available in the Canadian Loan Application.
 */
export function isLoanCategoryAllowed(
  category: string,
  _allowedCategories?: string[] | null,
): boolean {
  return CANADIAN_CATEGORY_CODES.includes(category as CanadianCategoryCode);
}
