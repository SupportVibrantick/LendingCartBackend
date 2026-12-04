export const BROKER_ASSIGNED_APPS_PATH = "/broker-detail/applications";

const STORAGE_KEY = "admin_broker_assigned_apps_context";

export type BrokerAssignedAppsKind = "loan-officer" | "sub-broker" | "client";

export type BrokerAssignedAppsContext = {
  brokerId: string;
  kind: BrokerAssignedAppsKind;
  personId: string;
  personName: string;
  personEmail?: string | null;
  /** Tab on the broker detail page to return to. */
  returnTab: "loan-officers" | "Co brokers" | "clients";
};

export function getBrokerAssignedAppsContext(
  state?: Partial<BrokerAssignedAppsContext> | null,
): BrokerAssignedAppsContext | null {
  if (state?.brokerId && state.kind && state.personId) {
    return state as BrokerAssignedAppsContext;
  }
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BrokerAssignedAppsContext;
    return parsed?.brokerId && parsed.kind && parsed.personId ? parsed : null;
  } catch {
    return null;
  }
}

export function openBrokerAssignedApps(
  navigate: (
    path: string,
    options?: { state?: BrokerAssignedAppsContext },
  ) => void,
  context: BrokerAssignedAppsContext,
) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(context));
  navigate(BROKER_ASSIGNED_APPS_PATH, { state: context });
}
