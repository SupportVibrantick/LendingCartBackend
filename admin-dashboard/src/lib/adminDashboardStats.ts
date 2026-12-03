export type DashboardPeriod = "7d" | "30d" | "90d" | "12m";

export type MetricComparison = {
  current: number;
  previous: number;
  changePercent: number | null;
};

export type MonthlyTrendPoint = {
  label: string;
  applications: number;
  submitted: number;
  approved: number;
  funded: number;
  fundedVolume: number;
};

export type ProductVolumePoint = {
  product: string;
  totalApprovedAmount: number;
};

export type AdminAnalytics = {
  totalApplications: number;
  totalSubmitted: number;
  totalInReview: number;
  totalApproved: number;
  totalDeclined: number;
  totalFunded: number;
  totalWithdrawn: number;
  totalVolumeFunded: number;
  uniqueLendersAccessed: number;
  applicationsByStatus: Record<string, number>;
  conversion: {
    submissionRate: number;
    approvalRate: number;
    fundingRate: number;
  };
  monthlyTrend: MonthlyTrendPoint[];
  productWiseApprovedVolume: ProductVolumePoint[];
  period?: {
    key: DashboardPeriod;
    start: string;
    end: string;
    granularity: "day" | "week" | "month";
  };
  comparison?: Partial<Record<string, MetricComparison>>;
};

export type AdminStats = {
  organizations?: {
    total?: number;
    breakdown?: { type: string; _count: number }[];
  };
  users?: {
    total?: number;
    active?: number;
    loanOfficers?: number;
    subBrokers?: number;
  };
  clients?: { total?: number; active?: number };
  conversations?: { total?: number };
  applications?: {
    total?: number;
    last7Days?: number;
    last30Days?: number;
    fundedVolume?: number | string;
    breakdown?: { status: string; _count: number }[];
  };
  lenders?: {
    products?: number;
    connections?: number;
    reviews?: number;
    conditionalApprovals?: number;
    breakdown?: { status: string; _count: number }[];
  };
  ruleEngine?: {
    totalEvaluations?: number;
    failedRules?: number;
  };
  documents?: { totalUploads?: number };
  relationships?: { activeBrokerLenderLinks?: number };
  leads?: {
    commercialMastery?: number;
    landingPage?: number;
    adminManual?: number;
  };
  analytics?: AdminAnalytics;
};

export type ModuleTrendPoint = { key: string; label: string } & Record<
  string,
  number | string
>;

export type ModuleLeaderboardRow = {
  id: string;
  name: string;
  applications: number;
};

export type AdminModuleStats = {
  period: {
    key: DashboardPeriod;
    granularity: "day" | "week" | "month";
    start: string;
    end: string;
  };
  brokers: {
    total: number;
    active: number;
    inactive: number;
    newInPeriod: number;
    comparison: MetricComparison;
    trend: ModuleTrendPoint[];
    topByApplications: ModuleLeaderboardRow[];
  };
  lenders: {
    total: number;
    active: number;
    inactive: number;
    newInPeriod: number;
    comparison: MetricComparison;
    trend: ModuleTrendPoint[];
    profileStatus: Record<string, number>;
    reviewStatus: Record<string, number>;
    productsByType: { code: string; count: number }[];
  };
  officers: {
    total: number;
    coBrokers: number;
    status: Record<string, number>;
    newInPeriod: number;
    comparison: MetricComparison;
    trend: ModuleTrendPoint[];
    topByApplications: ModuleLeaderboardRow[];
  };
  clients: {
    total: number;
    active: number;
    inactive: number;
    newInPeriod: number;
    comparison: MetricComparison;
    trend: ModuleTrendPoint[];
  };
  contacts: {
    total: number;
    inPeriod: number;
    converted: number;
    conversionRate: number;
    comparison: MetricComparison;
    bySource: { key: string; label: string; total: number; inPeriod: number }[];
    byStatus: Record<string, number>;
    sources: { key: string; label: string }[];
    trend: ModuleTrendPoint[];
  };
  subscriptions: {
    total: number;
    status: Record<string, number>;
    byPlan: { code: string; name: string; count: number }[];
    mrr: number;
    revenueInPeriod: number;
    revenueComparison: MetricComparison;
    newInPeriod: number;
    newComparison: MetricComparison;
    invoiceStatus: Record<string, number>;
    trend: ModuleTrendPoint[];
  };
};

export function formatCompactCurrency(value: number) {
  const amount = Number(value) || 0;
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(2)}M`;
  if (amount >= 1_000)
    return `$${(amount / 1_000).toFixed(amount >= 10_000 ? 0 : 1)}K`;
  return `$${amount.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export function formatCompactCount(value: number) {
  const count = Number(value) || 0;
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return count.toLocaleString();
}

export function formatChangePercent(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return null;
  }
  const prefix = value > 0 ? "+" : "";
  return `${prefix}${value.toFixed(1)}%`;
}

export function orgCount(
  breakdown: { type: string; _count: number }[] | undefined,
  type: string,
) {
  return breakdown?.find((item) => item.type === type)?._count ?? 0;
}
