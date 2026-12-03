import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import toast from "react-hot-toast";
import {
  Activity,
  ArrowRight,
  BadgeDollarSign,
  Building2,
  CheckCircle2,
  Clock3,
  FileText,
  Landmark,
  MessageSquare,
  RefreshCw,
  Send,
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
import ModuleAnalytics from "../../components/dashboard/ModuleAnalytics";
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

function SectionHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-500">
          {eyebrow}
        </p>
        <h2 className="mt-1 text-[18px] font-semibold tracking-tight text-text-primary dark:text-white">
          {title}
        </h2>
        <p className="mt-1 text-[13px] text-text-secondary">{description}</p>
      </div>
      {action}
    </div>
  );
}

const PERIOD_OPTIONS: { value: DashboardPeriod; label: string; short: string }[] =
  [
    { value: "7d", label: "Last 7 days", short: "7D" },
    { value: "30d", label: "Last 30 days", short: "30D" },
    { value: "90d", label: "Last 90 days", short: "90D" },
    { value: "12m", label: "Last 12 months", short: "12M" },
  ];

const quickActions = [
  {
    label: "Brokers",
    path: "/all-brokers-database",
    icon: Building2,
    tone: "bg-sky-50 text-sky-600",
  },
  {
    label: "Lenders",
    path: "/all-lenders-Organization",
    icon: Shield,
    tone: "bg-teal-50 text-teal-700",
  },
  {
    label: "Pipeline",
    path: "/loan-pipeline",
    icon: TrendingUp,
    tone: "bg-indigo-50 text-indigo-600",
  },
  {
    label: "Officers",
    path: "/all-loan-officers",
    icon: Users,
    tone: "bg-violet-50 text-violet-600",
  },
  {
    label: "Clients",
    path: "/all-clients",
    icon: Users,
    tone: "bg-rose-50 text-rose-600",
  },
  {
    label: "Reports",
    path: "/platform-reports",
    icon: FileText,
    tone: "bg-amber-50 text-amber-600",
  },
  {
    label: "Contacts",
    path: "/all-landing-pages-leads",
    icon: MessageSquare,
    tone: "bg-cyan-50 text-cyan-700",
  },
  {
    label: "Subscriptions",
    path: "/all-subscriptions",
    icon: Wallet,
    tone: "bg-emerald-50 text-emerald-600",
  },
];

function getAdminFirstName() {
  try {
    const raw = sessionStorage.getItem("admin_user");
    if (raw) {
      const user = JSON.parse(raw);
      const first =
        user.firstName ||
        user.name?.split(/\s+/)[0] ||
        user.email?.split("@")[0];
      if (first) return String(first);
    }
    const name = sessionStorage.getItem("admin_user_name");
    if (name?.trim()) return name.trim().split(/\s+/)[0];
    return "Admin";
  } catch {
    return "Admin";
  }
}

function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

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
      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
        positive
          ? "bg-emerald-50 text-emerald-700"
          : negative
            ? "bg-rose-50 text-rose-700"
            : "bg-slate-100 text-slate-500"
      }`}
    >
      {label}
    </span>
  );
}

export default function Home() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<DashboardPeriod>("12m");
  const firstName = useMemo(() => getAdminFirstName(), []);
  const greeting = useMemo(() => getGreeting(), []);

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
        err instanceof Error ? err.message : "Failed to load dashboard";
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
    PERIOD_OPTIONS.find((option) => option.value === period)?.label.toLowerCase() ||
    "this period";

  const periodKpis = [
    {
      key: "totalApplications" as const,
      label: "Applications",
      value: analytics?.totalApplications ?? 0,
      icon: FileText,
      iconWrap: "bg-brand-50 text-brand-600",
      isCurrency: false,
    },
    {
      key: "totalSubmitted" as const,
      label: "Submitted",
      value: analytics?.totalSubmitted ?? 0,
      icon: Send,
      iconWrap: "bg-sky-50 text-sky-600",
      isCurrency: false,
    },
    {
      key: "totalInReview" as const,
      label: "In Review",
      value: analytics?.totalInReview ?? 0,
      icon: Clock3,
      iconWrap: "bg-indigo-50 text-indigo-600",
      isCurrency: false,
    },
    {
      key: "totalApproved" as const,
      label: "Approved",
      value: analytics?.totalApproved ?? 0,
      icon: CheckCircle2,
      iconWrap: "bg-emerald-50 text-emerald-600",
      isCurrency: false,
    },
    {
      key: "totalFunded" as const,
      label: "Funded",
      value: analytics?.totalFunded ?? 0,
      icon: Landmark,
      iconWrap: "bg-teal-50 text-teal-700",
      isCurrency: false,
    },
    {
      key: "totalVolumeFunded" as const,
      label: "Funded Volume",
      value: analytics?.totalVolumeFunded ?? 0,
      icon: BadgeDollarSign,
      iconWrap: "bg-violet-50 text-violet-600",
      isCurrency: true,
    },
  ];

  const ecosystemCards = [
    {
      label: "Brokers",
      value: brokerCount,
      icon: Building2,
      accent: "bg-sky-50 text-sky-600",
    },
    {
      label: "Lenders",
      value: lenderCount,
      icon: Shield,
      accent: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Loan Officers",
      value: stats?.users?.loanOfficers ?? 0,
      icon: Users,
      accent: "bg-violet-50 text-violet-600",
    },
    {
      label: "Co-Brokers",
      value: stats?.users?.subBrokers ?? 0,
      icon: Users,
      accent: "bg-amber-50 text-amber-600",
    },
    {
      label: "Clients",
      value: stats?.clients?.total ?? 0,
      icon: Users,
      accent: "bg-cyan-50 text-cyan-700",
    },
    {
      label: "All Apps",
      value: stats?.applications?.total ?? 0,
      icon: Activity,
      accent: "bg-brand-50 text-brand-600",
    },
    {
      label: "Products",
      value: stats?.lenders?.products ?? 0,
      icon: FileText,
      accent: "bg-rose-50 text-rose-600",
    },
    {
      label: "Conversations",
      value: stats?.conversations?.total ?? 0,
      icon: MessageSquare,
      accent: "bg-fuchsia-50 text-fuchsia-600",
    },
  ];

  const conversionRates = [
    {
      label: "Submission rate",
      value: analytics?.conversion?.submissionRate ?? 0,
      hint: "Created to submitted",
    },
    {
      label: "Approval rate",
      value: analytics?.conversion?.approvalRate ?? 0,
      hint: "Submitted to approved",
    },
    {
      label: "Funding rate",
      value: analytics?.conversion?.fundingRate ?? 0,
      hint: "Approved to funded",
    },
  ];

  return (
    <>
      <PageMeta
        title="Admin Dashboard | Loan Automation"
        description="Platform-wide visibility and control for Loan Automation administrators."
      />

      <div className="space-y-5">
        <section className="rounded-2xl border border-border bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-medium text-brand-500">
                {greeting}, {firstName}
              </p>
              <h1 className="mt-1 text-[24px] font-semibold tracking-tight text-text-primary dark:text-white">
                Platform overview
              </h1>
              <p className="mt-1 text-[13px] text-text-secondary">
                Live platform analytics for {periodLabel}.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-full bg-surface p-1 ring-1 ring-border dark:bg-slate-800 dark:ring-slate-700">
                {PERIOD_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setPeriod(option.value)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      period === option.value
                        ? "bg-brand-500 text-white"
                        : "text-text-secondary hover:text-text-primary dark:text-slate-300"
                    }`}
                  >
                    {option.short}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={load}
                disabled={loading}
                title="Refresh"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-white text-text-secondary transition hover:bg-surface disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                />
              </button>
              <Link
                to="/platform-reports"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-600"
              >
                Full reports
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-8">
            {quickActions.map((action) => (
              <Link
                key={action.path}
                to={action.path}
                className="group flex items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 transition hover:border-brand-200 hover:bg-white dark:border-slate-700 dark:bg-slate-800/80"
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${action.tone}`}
                >
                  <action.icon className="h-4 w-4" />
                </span>
                <span className="truncate text-[13px] font-semibold text-text-primary dark:text-slate-200">
                  {action.label}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {error && !loading ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p>Unable to load analytics. {error}</p>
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

        <section className="space-y-4">
          <SectionHeader
            eyebrow="Pipeline"
            title="Application performance"
            description="Volume, conversion, and status movement across the platform."
            action={
              <Link
                to="/loan-pipeline"
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-500 hover:underline"
              >
                Open pipeline
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {loading
              ? Array.from({ length: 6 }).map((_, index) => (
                  <div
                    key={index}
                    className="rounded-2xl border border-border bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="animate-pulse space-y-3">
                      <div className="h-3 w-20 rounded bg-surface dark:bg-slate-800" />
                      <div className="h-7 w-14 rounded bg-surface dark:bg-slate-800" />
                    </div>
                  </div>
                ))
              : periodKpis.map(
                  ({ key, label, value, icon: Icon, iconWrap, isCurrency }) => (
                    <Link
                      key={key}
                      to="/loan-pipeline"
                      className="rounded-2xl border border-border bg-white p-4 transition hover:border-brand-200 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                              {label}
                            </p>
                            <ComparisonBadge
                              comparison={analytics?.comparison?.[key]}
                            />
                          </div>
                          <p className="mt-2 text-[28px] font-bold leading-none tracking-tight text-text-primary dark:text-white">
                            {isCurrency
                              ? formatCompactCurrency(value)
                              : formatCompactCount(value)}
                          </p>
                        </div>
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconWrap}`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                      </div>
                    </Link>
                  ),
                )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {conversionRates.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-border bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                  {item.label}
                </p>
                <p className="mt-2 text-[28px] font-bold leading-none tracking-tight text-text-primary dark:text-white">
                  {loading ? "—" : `${item.value}%`}
                </p>
                <p className="mt-2 text-[13px] text-text-secondary">{item.hint}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 xl:col-span-8">
              <StatisticsChart analytics={analytics} loading={loading} />
            </div>
            <div className="col-span-12 xl:col-span-4">
              <ApplicationsDonutChart analytics={analytics} loading={loading} />
            </div>
            <div className="col-span-12 md:col-span-6 xl:col-span-4">
              <PlatformActivityChart analytics={analytics} loading={loading} />
            </div>
            <div className="col-span-12 md:col-span-6 xl:col-span-4">
              <UserEcosystemChart stats={stats} loading={loading} />
            </div>
            <div className="col-span-12 xl:col-span-4">
              <div className="flex h-full flex-col rounded-2xl border border-border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-[16px] font-semibold leading-tight text-text-primary dark:text-white">
                  Platform inventory
                </h3>
                <p className="mt-1 text-[13px] text-text-secondary">
                  Organizations, users, and products
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {ecosystemCards.map(({ label, value, icon: Icon, accent }) => (
                    <div
                      key={label}
                      className="rounded-xl border border-border bg-surface px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800/60"
                    >
                      <div
                        className={`mb-1.5 inline-flex rounded-lg p-1.5 ${accent}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-text-secondary">
                        {label}
                      </p>
                      <p className="text-lg font-semibold text-text-primary dark:text-white">
                        {loading ? "—" : formatCompactCount(value)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="col-span-12">
              <ApplicationPipelineChart analytics={analytics} loading={loading} />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            eyebrow="Insights"
            title="Platform analytics"
            description="Growth, activity, and revenue across every area of the platform."
          />
          <ModuleAnalytics
            stats={stats}
            period={period}
            periodLabel={periodLabel}
            statsLoading={loading}
          />
        </section>

        <section className="space-y-4">
          <SectionHeader
            eyebrow="Pipeline"
            title="Recent applications"
            description="Latest files moving through your platform pipeline."
            action={
              <Link
                to="/loan-pipeline"
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-500 hover:underline"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <LatestApplicationsTable showToolbar={false} />
        </section>
      </div>
    </>
  );
}
