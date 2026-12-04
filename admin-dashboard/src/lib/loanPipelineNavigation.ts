export const LOAN_PIPELINE_DETAIL_PATH = "/loan-pipeline/detail";

const STORAGE_KEY = "admin_loan_pipeline_application_id";
const BACK_STORAGE_KEY = "admin_loan_pipeline_back_target";

/** Where the "Back" link on the application detail page should return to. */
export type LoanPipelineBackTarget = {
  path: string;
  label: string;
  state?: Record<string, unknown>;
};

export function setLoanPipelineApplicationId(applicationId: string) {
  sessionStorage.setItem(STORAGE_KEY, applicationId);
}

export function getLoanPipelineApplicationId(
  state?: { applicationId?: string } | null,
): string | null {
  if (state?.applicationId) return state.applicationId;
  return sessionStorage.getItem(STORAGE_KEY) || null;
}

export function getLoanPipelineBackTarget(): LoanPipelineBackTarget | null {
  try {
    const raw = sessionStorage.getItem(BACK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LoanPipelineBackTarget;
    return parsed?.path ? parsed : null;
  } catch {
    return null;
  }
}

export function openLoanPipelineDetail(
  navigate: (
    path: string,
    options?: { state?: { applicationId: string } },
  ) => void,
  applicationId: string,
  backTo?: LoanPipelineBackTarget,
) {
  setLoanPipelineApplicationId(applicationId);
  if (backTo) {
    sessionStorage.setItem(BACK_STORAGE_KEY, JSON.stringify(backTo));
  } else {
    sessionStorage.removeItem(BACK_STORAGE_KEY);
  }
  navigate(LOAN_PIPELINE_DETAIL_PATH, { state: { applicationId } });
}
