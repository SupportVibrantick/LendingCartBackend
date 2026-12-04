import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  Activity,
  BarChart3,
  Building2,
  FileText,
  MessageSquare,
  Package,
  RefreshCw,
  Shield,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import ApplicationsDonutChart from "../../components/charts/bar/ApplicationsDonutChart";
import StatisticsChart from "../../components/ecommerce/StatisticsChart";
import LatestApplicationsTable from "../../components/ecommerce/LatestApplicationsTable";
import ApplicationPipelineChart from "../../components/dashboard/ApplicationPipelineChart";
import PlatformActivityChart from "../../components/dashboard/PlatformActivityChart";
import UserEcosystemChart from "../../components/dashboard/UserEcosystemChart";
import { adminFetch } from "../../lib/adminApi";
import {
  formatChangePercent,
  formatCompactCount,
  formatCompactCurrency,
  orgCount,
  type AdminStats,
  type DashboardPeriod,
  type MetricComparison,
} from "../../lib/adminDashboardStats";

const PERIOD_OPTIONS: { value: DashboardPeriod; label: string }[] = [
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "90d", label: "90D" },
  { value: "12m", label: "12M" },
];

function shouldShowComparison(comparison?: MetricComparison) {
  if (!comparison) return false;
  if (
    comparison.changePercent === null ||
    comparison.changePercent === undefined
  ) {
    return false;
  }
  if (
    comparison.previous > 0 &&
    comparison.previous < 3 &&
    comparison.current === 0
  ) {
    return false;
  }
  return true;
}

function ComparisonBadge({ comparison }: { comparison?: MetricComparison }) {
  if (!shouldShowComparison(comparison)) return null;
  const label = formatChangePercent(comparison?.changePercent);
  if (!label) return null;

  const value = comparison?.changePercent ?? 0;
  const positive = value > 0;
  const negative = value < 0;

  return (
    <span
      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
        positive
          ? "bg-emerald-50 text-emerald-600"
          : negative
            ? "bg-rose-50 text-rose-600"
            : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
      }`}
    >
      {label}
    </span>
  );
}

export default function PlatformReports() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<DashboardPeriod>("12m");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const json = await adminFetch<{ data: AdminStats }>(
        `/admin/stats?period=${period}`,
      );
      setStats(json.data);
    } catch (err) {
      console.error(err);
      const message =
        err instanceof Error ? err.message : "Failed to load reports";
      setError(message);
      setStats(null);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    load();
  }, [load]);

  const analytics = stats?.analytics;
  const brokerCount = orgCount(stats?.organizations?.breakdown, "BROKER");
  const lenderCount = orgCount(stats?.organizations?.breakdown, "LENDER");
  const periodLabel =
    PERIOD_OPTIONS.find((p) => p.value === period)?.label ?? "12M";

  const periodKpis = [
    {
      key: "totalApplications",
      label: "Applications",
      value: analytics?.totalApplications ?? 0,
      icon: FileText,
      iconWrap:
        "bg-sky-50 text-sky-600",
      isCurrency: false,
    },
    {
      key: "totalSubmitted",
      label: "Submitted",
      value: analytics?.totalSubmitted ?? 0,
      icon: Activity,
      iconWrap:
        "bg-brand-50 text-brand-600",
      isCurrency: false,
    },
    {
      key: "totalInReview",
      label: "In review",
      value: analytics?.totalInReview ?? 0,
      icon: TrendingUp,
      iconWrap:
        "bg-amber-50 text-amber-600",
      isCurrency: false,
    },
    {
      key: "totalApproved",
      label: "Approved",
      value: analytics?.totalApproved ?? 0,
      icon: Shield,
      iconWrap:
        "bg-emerald-50 text-emerald-600",
      isCurrency: false,
    },
    {
      key: "totalFunded",
      label: "Funded",
      value: analytics?.totalFunded ?? 0,
      icon: Wallet,
      iconWrap:
        "bg-violet-50 text-violet-600",
      isCurrency: false,
    },
    {
      key: "totalVolumeFunded",
      label: "Funded volume",
      value: analytics?.totalVolumeFunded ?? 0,
      icon: Building2,
      iconWrap:
        "bg-teal-50 text-teal-600",
      isCurrency: true,
    },
  ] as const;

  const ecosystemCards = [
    {
      label: "Brokers",
      value: brokerCount,
      icon: Building2,
      iconWrap:
        "bg-sky-50 text-sky-600",
    },
    {
      label: "Lenders",
      value: lenderCount,
      icon: Shield,
      iconWrap:
        "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Loan officers",
      value: stats?.users?.loanOfficers ?? 0,
      icon: Users,
      iconWrap:
        "bg-violet-50 text-violet-600",
    },
    {
      label: "Co-brokers",
      value: stats?.users?.subBrokers ?? 0,
      icon: Users,
      iconWrap:
        "bg-amber-50 text-amber-600",
    },
    {
      label: "Clients",
      value: stats?.clients?.total ?? 0,
      icon: Users,
      iconWrap:
        "bg-cyan-50 text-cyan-600",
    },
    {
      label: "Products",
      value: stats?.lenders?.products ?? 0,
      icon: Package,
      iconWrap:
        "bg-rose-50 text-rose-600",
    },
    {
      label: "Conversations",
      value: stats?.conversations?.total ?? 0,
      icon: MessageSquare,
      iconWrap:
        "bg-fuchsia-50 text-fuchsia-600",
    },
    {
      label: "All apps",
      value: stats?.applications?.total ?? 0,
      icon: FileText,
      iconWrap:
        "bg-indigo-50 text-indigo-600",
    },
  ];

  return (
    <>
      <PageMeta
        title="Platform Reports"
        description="System reports and analytics"
      />

      <div className="w-full max-w-full space-y-4 overflow-hidden text-text-primary dark:text-slate-100">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white">
              <BarChart3 className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="ds-page-title !text-[22px]">Reports & Analytics</h1>
              <p className="ds-page-subtitle">
                Platform-wide metrics for super administrators · {periodLabel} window
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-border bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
              {PERIOD_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPeriod(option.value)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    period === option.value
                      ? "bg-brand-500 text-white"
                      : "text-text-secondary hover:bg-surface hover:text-text-primary"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="ds-btn-secondary h-9 px-3 text-xs disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {error && !loading ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p>Unable to load reports. {error}</p>
              <button
                type="button"
                onClick={load}
                className="inline-flex items-center gap-1.5 self-start rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Try again
              </button>
            </div>
          </div>
        ) : null}

        {/* Period KPIs */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {periodKpis.map(({ key, label, value, icon: Icon, iconWrap, isCurrency }) => (
            <div key={key} className="rounded-xl border border-border bg-white px-3.5 py-3 dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-2">
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconWrap}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <ComparisonBadge comparison={analytics?.comparison?.[key]} />
              </div>
              <p className="mt-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                {label}
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums leading-none text-text-primary dark:text-white">
                {loading ? "\u2014" : isCurrency ? formatCompactCurrency(value) : formatCompactCount(value)}
              </p>
            </div>
          ))}
        </div>
        {/* Conversion */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              label: "Submission rate",
              value: analytics?.conversion?.submissionRate ?? 0,
              hint: "Created → submitted",
            },
            {
              label: "Approval rate",
              value: analytics?.conversion?.approvalRate ?? 0,
              hint: "Submitted → approved",
            },
            {
              label: "Funding rate",
              value: analytics?.conversion?.fundingRate ?? 0,
              hint: "Approved → funded",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-border bg-white px-3.5 py-3 dark:border-slate-700 dark:bg-slate-900"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                {item.label}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums leading-none text-text-primary dark:text-white">
                {loading ? "—" : `${item.value}%`}
              </p>
              <p className="mt-0.5 text-xs text-text-secondary">
                {item.hint}
              </p>
            </div>
          ))}
        </div>

        {/* Ecosystem inventory */}
        <div className="rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
          <div className="border-b border-border px-5 py-3.5 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-text-primary dark:text-white">
              Platform inventory
            </h2>
            <p className="mt-0.5 text-xs text-text-secondary">
              Live counts across organizations, users, and products.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 p-4 sm:grid-cols-4 sm:p-5 xl:grid-cols-8">
            {ecosystemCards.map(({ label, value, icon: Icon, iconWrap }) => (
              <div
                key={label}
                className="rounded-xl border border-border bg-surface px-3 py-3 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div
                  className={`mb-2 inline-flex h-8 w-8 items-center justify-center rounded-lg ${iconWrap}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                  {label}
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-text-primary dark:text-white">
                  {loading ? "—" : formatCompactCount(value)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-12 xl:col-span-8">
            <StatisticsChart analytics={analytics} loading={loading} />
          </div>
          <div className="col-span-12 xl:col-span-4">
            <ApplicationsDonutChart analytics={analytics} loading={loading} />
          </div>

          <div className="col-span-12 md:col-span-6">
            <PlatformActivityChart analytics={analytics} loading={loading} />
          </div>
          <div className="col-span-12 md:col-span-6">
            <UserEcosystemChart stats={stats} loading={loading} />
          </div>

          <div className="col-span-12">
            <ApplicationPipelineChart
              analytics={analytics}
              loading={loading}
            />
          </div>
        </div>

        <LatestApplicationsTable />
      </div>
    </>
  );
}
