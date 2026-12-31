export type LenderProfileCompletionProduct = {
  code?: string | null;
  minLoanAmount?: number | null;
  maxLoanAmount?: number | null;
  statesSupported?: string | null;
  isActive?: boolean;
};

export type LenderProfileCompletionInput = {
  summary?: string | null;
  loanTypes?: string[] | null;
  minFunding?: string | number | null;
  maxFunding?: string | number | null;
  statesSupported?: string | null;
  profileStatus?: string | null;
  loanProducts?: LenderProfileCompletionProduct[] | null;
};

export function isLenderProfileComplete(status?: string | null) {
  return status === "COMPLETED";
}

function toPositiveNumber(value?: string | number | null) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function hasStates(value?: string | null) {
  return Boolean(String(value || "").trim());
}

/** Fields required before a profile can be marked complete. */
export function getProfileCompletionGaps(
  profile: LenderProfileCompletionInput,
) {
  const gaps: string[] = [];
  const activeProducts = (profile.loanProducts || []).filter(
    (product) => product.isActive !== false,
  );
  const hasLoanProgram =
    (Array.isArray(profile.loanTypes) && profile.loanTypes.length > 0) ||
    activeProducts.length > 0;
  const minFunding =
    toPositiveNumber(profile.minFunding) ||
    activeProducts
      .map((product) => toPositiveNumber(product.minLoanAmount))
      .filter((value): value is number => value !== null)
      .sort((a, b) => a - b)[0] ||
    null;
  const maxFunding =
    toPositiveNumber(profile.maxFunding) ||
    activeProducts
      .map((product) => toPositiveNumber(product.maxLoanAmount))
      .filter((value): value is number => value !== null)
      .sort((a, b) => b - a)[0] ||
    null;
  const statesSupported =
    String(profile.statesSupported || "").trim() ||
    activeProducts
      .map((product) => String(product.statesSupported || "").trim())
      .find(Boolean) ||
    "";

  if (!hasLoanProgram) {
    gaps.push("At least one loan program");
  }
  if (!minFunding) {
    gaps.push("Minimum loan amount");
  }
  if (!maxFunding) {
    gaps.push("Maximum loan amount");
  }
  if (!hasStates(statesSupported)) {
    gaps.push("States served");
  }

  if (gaps.length === 0 && profile.profileStatus !== "COMPLETED") {
    gaps.push(
      "Finish all steps in Edit Full Profile and submit on the last step",
    );
  }

  return gaps;
}
