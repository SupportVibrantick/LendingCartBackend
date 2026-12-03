import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  Activity,
  ArrowRight,
  BadgeDollarSign,
  Building2,
  CheckCircle2,
  FileText,
  Landmark,
  MessageSquare,
  Percent,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { adminFetch } from "../../lib/adminApi";
import {
  formatCompactCount,
  formatCompactCurrency,
  type AdminModuleStats,
  type AdminStats,
  type DashboardPeriod,
  type ModuleTrendPoint,
} from "../../lib/adminDashboardStats";
import {
  BarList,
  CHART_COLORS as C,
  ChartCard,
  ChartCardSkeleton,
  ChartEmpty,
  DonutChart,
  KpiTile,
  RadialGauge,
  TrendChart,
  humanize,
  type BarListRow,
} from "./ModuleCharts";

type TabKey =
  | "brokers"
  | "lenders"
  | "pipeline"
  | "officers"
  | "clients"
  | "reports"
  | "contacts"
  | "subscriptions";

const TABS: {
  key: TabKey;
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "brokers", label: "Brokers", path: "/all-brokers-database", icon: Building2 },
  { key: "lenders", label: "Lenders", path: "/all-lenders-Organization", icon: Shield },
  { key: "pipeline", label: "Pipeline", path: "/loan-pipeline", icon: TrendingUp },
  { key: "officers", label: "Officers", path: "/all-loan-officers", icon: Users },
  { key: "clients", label: "Clients", path: "/all-clients", icon: UserCheck },
  { key: "reports", label: "Reports", path: "/platform-reports", icon: FileText },
  { key: "contacts", label: "Contacts", path: "/all-landing-pages-leads", icon: MessageSquare },
  { key: "subscriptions", label: "Subscriptions", path: "/all-subscriptions", icon: Wallet },
];

const SUBTITLES: Record<TabKey, string> = {
  brokers: "Broker organizations onboarded to the platform.",
  lenders: "Lender network, profile completion, and review outcomes.",
  pipeline: "Funnel conversion, status mix, and funded volume.",
  officers: "Loan officer and co-broker team growth and productivity.",
  clients: "Borrower base growth and activation.",
  reports: "Conversion health, lender responses, and platform activity.",
  contacts: "Inbound leads across every acquisition channel.",
  subscriptions: "Recurring revenue, plan mix, and subscription health.",
};

const SOURCE_COLORS = [C.brand, C.teal, C.amber, C.violet];

const LEAD_STATUS_ORDER = ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "NOT_INTERESTED"];
const LEAD_STATUS_COLORS: Record<string, string> = {
  NEW: C.sky,
  CONTACTED: C.brand,
  QUALIFIED: C.violet,
  CONVERTED: C.emerald,
  NOT_INTERESTED: C.slate,
};

const SUBSCRIPTION_STATUS_COLORS: Record<string, string> = {
  ACTIVE: C.emerald,
  TRIAL: C.sky,
  PENDING: C.amber,
  PAST_DUE: C.rose,
  FAILED: "#DC2626",
  CANCELLED: C.slate,
  EXPIRED: "#CBD5E1",
};

const PLAN_COLORS = [C.sky, C.brand, C.violet, C.emerald, C.amber, C.rose];

const REVIEW_COLORS: Record<string, string> = {
  APPROVED: C.emerald,
  CONDITIONAL: C.amber,
  IN_REVIEW: C.sky,
  DECLINED: C.rose,
};

const PROFILE_COLORS: Record<string, string> = {
  COMPLETED: C.emerald,
  INCOMPLETE: C.amber,
  DRAFT: C.slate,
};

const USER_STATUS_COLORS: Record<string, string> = {
  ACTIVE: C.emerald,
  INVITED: C.amber,
  DISABLED: C.slate,
};

function sumRecord(record: Record<string, number> | undefined) {
  return Object.values(record ?? {}).reduce((sum, value) => sum + value, 0);
}

function recordToSlices(
  record: Record<string, number> | undefined,
  colors: Record<string, string>,
  order?: string[],
) {
  const keys = order ?? Object.keys(record ?? {});
  return keys
    .filter((key) => (record?.[key] ?? 0) > 0)
    .map((key) => ({
      label: humanize(key),
      value: record?.[key] ?? 0,
      color: colors[key] ?? C.slate,
    }));
}

function pct(part: number, whole: number) {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : "0%";
}

type PanelProps = {
  modules: AdminModuleStats | null;
  stats: AdminStats | null;
  periodLabel: string;
};

/* ------------------------------------------------------------------ */
/* Panels                                                             */
/* ------------------------------------------------------------------ */

function BrokersPanel({ modules, periodLabel }: PanelProps) {
  const data = modules?.brokers;
  if (!data) return null;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Total brokers" value={formatCompactCount(data.total)} hint="All organizations" icon={Building2} tone="bg-sky-50 text-sky-600" />
        <KpiTile label="Active" value={formatCompactCount(data.active)} hint={pct(data.active, data.total) + " of total"} icon={CheckCircle2} tone="bg-emerald-50 text-emerald-600" />
        <KpiTile label="New brokers" value={formatCompactCount(data.newInPeriod)} comparison={data.comparison} hint="vs previous" icon={UserPlus} tone="bg-brand-50 text-brand-600" />
        <KpiTile label="Inactive" value={formatCompactCount(data.inactive)} hint="Suspended / paused" icon={ShieldAlert} tone="bg-slate-100 text-slate-600" />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 xl:col-span-8">
          <ChartCard title="Broker onboarding" subtitle={`New broker organizations · ${periodLabel}`}>
            <TrendChart points={data.trend} series={[{ key: "count", name: "New brokers", color: C.brand }]} />
          </ChartCard>
        </div>
        <div className="col-span-12 md:col-span-6 xl:col-span-4">
          <ChartCard title="Account status" subtitle="Active vs inactive brokers">
            <DonutChart
              centerLabel="Brokers"
              slices={[
                { label: "Active", value: data.active, color: C.emerald },
                { label: "Inactive", value: data.inactive, color: C.slate },
              ]}
            />
          </ChartCard>
        </div>
        <div className="col-span-12">
          <ChartCard title="Top brokers" subtitle={`By applications created · ${periodLabel}`}>
            <BarList
              rows={data.topByApplications.map((row) => ({ label: row.name, value: row.applications }))}
              formatter={(value) => `${value} apps`}
              emptyMessage="No broker application activity in this period."
            />
          </ChartCard>
        </div>
      </div>
    </>
  );
}

function LendersPanel({ modules, stats, periodLabel }: PanelProps) {
  const data = modules?.lenders;
  if (!data) return null;
  const typeRows: BarListRow[] = data.productsByType.map((row) => ({
    label: humanize(row.code),
    value: row.count,
  }));
  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Total lenders" value={formatCompactCount(data.total)} hint={`${data.active} active`} icon={Shield} tone="bg-teal-50 text-teal-700" />
        <KpiTile label="New lenders" value={formatCompactCount(data.newInPeriod)} comparison={data.comparison} hint="vs previous" icon={UserPlus} tone="bg-brand-50 text-brand-600" />
        <KpiTile label="Active products" value={formatCompactCount(stats?.lenders?.products ?? 0)} hint="Loan programs" icon={FileText} tone="bg-rose-50 text-rose-600" />
        <KpiTile label="Deal connections" value={formatCompactCount(stats?.lenders?.connections ?? 0)} hint="Sent to lenders" icon={Send} tone="bg-sky-50 text-sky-600" />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 xl:col-span-8">
          <ChartCard title="Lender onboarding" subtitle={`New lender organizations · ${periodLabel}`}>
            <TrendChart points={data.trend} series={[{ key: "count", name: "New lenders", color: C.teal }]} />
          </ChartCard>
        </div>
        <div className="col-span-12 md:col-span-6 xl:col-span-4">
          <ChartCard title="Profile completion" subtitle="Lender profile status">
            <DonutChart
              centerLabel="Profiles"
              slices={recordToSlices(data.profileStatus, PROFILE_COLORS, ["COMPLETED", "INCOMPLETE", "DRAFT"])}
            />
          </ChartCard>
        </div>
        <div className="col-span-12 md:col-span-6 xl:col-span-5">
          <ChartCard title="Review outcomes" subtitle="Lender decisions on submitted deals">
            <DonutChart
              centerLabel="Reviews"
              slices={recordToSlices(data.reviewStatus, REVIEW_COLORS, ["APPROVED", "CONDITIONAL", "IN_REVIEW", "DECLINED"])}
              emptyMessage="No lender reviews yet."
            />
          </ChartCard>
        </div>
        <div className="col-span-12 md:col-span-6 xl:col-span-7">
          <ChartCard title="Products by loan type" subtitle="Active lender products">
            <BarList rows={typeRows} color={C.teal} emptyMessage="No active lender products." />
          </ChartCard>
        </div>
      </div>
    </>
  );
}

function PipelinePanel({ stats, periodLabel }: PanelProps) {
  const analytics = stats?.analytics;
  if (!analytics) return <ChartEmpty message="No pipeline data available." />;

  const funnel: BarListRow[] = [
    { label: "Created", value: analytics.totalApplications, color: C.brand },
    { label: "Submitted", value: analytics.totalSubmitted, color: C.sky },
    { label: "In review", value: analytics.totalInReview, color: C.violet },
    { label: "Approved", value: analytics.totalApproved, color: C.emerald },
    { label: "Funded", value: analytics.totalFunded, color: C.teal },
  ];

  const statusRows: BarListRow[] = Object.entries(analytics.applicationsByStatus ?? {})
    .map(([status, value]) => ({ label: humanize(status), value }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 7);

  const points: ModuleTrendPoint[] = (analytics.monthlyTrend ?? []).map((point) => ({
    ...point,
    key: point.label,
  }));

  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Applications" value={formatCompactCount(analytics.totalApplications)} comparison={analytics.comparison?.totalApplications} hint="vs previous" icon={FileText} tone="bg-brand-50 text-brand-600" />
        <KpiTile label="Approved" value={formatCompactCount(analytics.totalApproved)} comparison={analytics.comparison?.totalApproved} hint="vs previous" icon={CheckCircle2} tone="bg-emerald-50 text-emerald-600" />
        <KpiTile label="Funded" value={formatCompactCount(analytics.totalFunded)} comparison={analytics.comparison?.totalFunded} hint="vs previous" icon={Landmark} tone="bg-teal-50 text-teal-700" />
        <KpiTile label="Funded volume" value={formatCompactCurrency(analytics.totalVolumeFunded)} comparison={analytics.comparison?.totalVolumeFunded} hint="vs previous" icon={BadgeDollarSign} tone="bg-violet-50 text-violet-600" />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 xl:col-span-8">
          <ChartCard title="Deal flow" subtitle={`Submitted, approved & funded · ${periodLabel}`}>
            <TrendChart
              kind="bar"
              points={points}
              series={[
                { key: "submitted", name: "Submitted", color: C.sky },
                { key: "approved", name: "Approved", color: C.emerald },
                { key: "funded", name: "Funded", color: C.teal },
                { key: "fundedVolume", name: "Funded volume", color: C.amber, line: true, format: formatCompactCurrency },
              ]}
            />
          </ChartCard>
        </div>
        <div className="col-span-12 md:col-span-6 xl:col-span-4">
          <ChartCard title="Conversion funnel" subtitle="Application stages in period">
            <BarList rows={funnel} showShare={false} />
          </ChartCard>
        </div>
        <div className="col-span-12">
          <ChartCard title="Status mix" subtitle="Where applications currently sit">
            <BarList rows={statusRows} color={C.brand} showShare emptyMessage="No applications in this period." />
          </ChartCard>
        </div>
      </div>
    </>
  );
}

function OfficersPanel({ modules, periodLabel }: PanelProps) {
  const data = modules?.officers;
  if (!data) return null;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Loan officers" value={formatCompactCount(data.total)} hint={`${data.status.ACTIVE ?? 0} active`} icon={Users} tone="bg-violet-50 text-violet-600" />
        <KpiTile label="Co-brokers" value={formatCompactCount(data.coBrokers)} hint="Sub-broker accounts" icon={Users} tone="bg-amber-50 text-amber-600" />
        <KpiTile label="New officers" value={formatCompactCount(data.newInPeriod)} comparison={data.comparison} hint="vs previous" icon={UserPlus} tone="bg-brand-50 text-brand-600" />
        <KpiTile label="Invited" value={formatCompactCount(data.status.INVITED ?? 0)} hint="Awaiting activation" icon={Send} tone="bg-sky-50 text-sky-600" />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 xl:col-span-8">
          <ChartCard title="Team growth" subtitle={`New officers & co-brokers · ${periodLabel}`}>
            <TrendChart
              kind="bar"
              stacked
              points={data.trend}
              series={[
                { key: "officers", name: "Loan officers", color: C.violet },
                { key: "coBrokers", name: "Co-brokers", color: C.amber },
              ]}
            />
          </ChartCard>
        </div>
        <div className="col-span-12 md:col-span-6 xl:col-span-4">
          <ChartCard title="Officer status" subtitle="Account state of loan officers">
            <DonutChart
              centerLabel="Officers"
              slices={recordToSlices(data.status, USER_STATUS_COLORS, ["ACTIVE", "INVITED", "DISABLED"])}
            />
          </ChartCard>
        </div>
        <div className="col-span-12">
          <ChartCard title="Top performers" subtitle={`By applications created · ${periodLabel}`}>
            <BarList
              rows={data.topByApplications.map((row) => ({ label: row.name, value: row.applications }))}
              color={C.violet}
              formatter={(value) => `${value} apps`}
              emptyMessage="No officer application activity in this period."
            />
          </ChartCard>
        </div>
      </div>
    </>
  );
}

function ClientsPanel({ modules, periodLabel }: PanelProps) {
  const data = modules?.clients;
  if (!data) return null;
  const activation = data.total > 0 ? Math.round((data.active / data.total) * 100) : 0;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Total clients" value={formatCompactCount(data.total)} hint="All borrowers" icon={Users} tone="bg-cyan-50 text-cyan-700" />
        <KpiTile label="Active" value={formatCompactCount(data.active)} hint={pct(data.active, data.total) + " of total"} icon={UserCheck} tone="bg-emerald-50 text-emerald-600" />
        <KpiTile label="New clients" value={formatCompactCount(data.newInPeriod)} comparison={data.comparison} hint="vs previous" icon={UserPlus} tone="bg-brand-50 text-brand-600" />
        <KpiTile label="Inactive" value={formatCompactCount(data.inactive)} hint="Archived / paused" icon={ShieldAlert} tone="bg-slate-100 text-slate-600" />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 xl:col-span-8">
          <ChartCard title="Client acquisition" subtitle={`New borrowers added · ${periodLabel}`}>
            <TrendChart points={data.trend} series={[{ key: "count", name: "New clients", color: C.cyan }]} />
          </ChartCard>
        </div>
        <div className="col-span-12 md:col-span-6 xl:col-span-4">
          <ChartCard title="Activation rate" subtitle="Share of clients currently active">
            {data.total > 0 ? (
              <RadialGauge centerLabel="Active" items={[{ label: "Active clients", value: activation, color: C.cyan }]} />
            ) : (
              <ChartEmpty message="No clients yet." />
            )}
          </ChartCard>
        </div>
      </div>
    </>
  );
}

function ReportsPanel({ modules, stats }: PanelProps) {
  const analytics = stats?.analytics;
  const lenderStatus = stats?.lenders?.breakdown ?? [];
  const lenderRows: BarListRow[] = lenderStatus
    .map((row) => ({ label: humanize(row.status), value: row._count }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Documents" value={formatCompactCount(stats?.documents?.totalUploads ?? 0)} hint="Total uploads" icon={FileText} tone="bg-amber-50 text-amber-600" />
        <KpiTile label="Rule evaluations" value={formatCompactCount(stats?.ruleEngine?.totalEvaluations ?? 0)} hint="Eligibility checks" icon={Activity} tone="bg-brand-50 text-brand-600" />
        <KpiTile label="Failed rules" value={formatCompactCount(stats?.ruleEngine?.failedRules ?? 0)} hint="Flagged results" icon={ShieldAlert} tone="bg-rose-50 text-rose-600" />
        <KpiTile label="Lender reviews" value={formatCompactCount(stats?.lenders?.reviews ?? 0)} hint={`${stats?.lenders?.conditionalApprovals ?? 0} conditional`} icon={CheckCircle2} tone="bg-emerald-50 text-emerald-600" />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 md:col-span-6 xl:col-span-4">
          <ChartCard title="Conversion rates" subtitle="Stage-to-stage performance">
            {analytics ? (
              <RadialGauge
                centerLabel="Average"
                items={[
                  { label: "Submission", value: analytics.conversion?.submissionRate ?? 0, color: C.brand },
                  { label: "Approval", value: analytics.conversion?.approvalRate ?? 0, color: C.emerald },
                  { label: "Funding", value: analytics.conversion?.fundingRate ?? 0, color: C.amber },
                ]}
              />
            ) : (
              <ChartEmpty message="No conversion data." />
            )}
          </ChartCard>
        </div>
        <div className="col-span-12 md:col-span-6 xl:col-span-4">
          <ChartCard title="Lender decisions" subtitle="Review outcomes across lenders">
            <DonutChart
              centerLabel="Reviews"
              slices={recordToSlices(modules?.lenders.reviewStatus, REVIEW_COLORS, ["APPROVED", "CONDITIONAL", "IN_REVIEW", "DECLINED"])}
              emptyMessage="No lender reviews yet."
            />
          </ChartCard>
        </div>
        <div className="col-span-12 xl:col-span-4">
          <ChartCard title="Lender responses" subtitle="Deal status across all lenders">
            <BarList rows={lenderRows} color={C.teal} showShare emptyMessage="No deals sent to lenders yet." />
          </ChartCard>
        </div>
      </div>
    </>
  );
}

function ContactsPanel({ modules, periodLabel }: PanelProps) {
  const data = modules?.contacts;
  if (!data) return null;

  const statusRows: BarListRow[] = LEAD_STATUS_ORDER.map((status) => ({
    label: humanize(status),
    value: data.byStatus[status] ?? 0,
    color: LEAD_STATUS_COLORS[status],
  }));

  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Total contacts" value={formatCompactCount(data.total)} hint="All sources" icon={MessageSquare} tone="bg-cyan-50 text-cyan-700" />
        <KpiTile label="New contacts" value={formatCompactCount(data.inPeriod)} comparison={data.comparison} hint="vs previous" icon={UserPlus} tone="bg-brand-50 text-brand-600" />
        <KpiTile label="Converted" value={formatCompactCount(data.converted)} hint="Became customers" icon={CheckCircle2} tone="bg-emerald-50 text-emerald-600" />
        <KpiTile label="Conversion rate" value={`${data.conversionRate}%`} hint="Lifetime" icon={Percent} tone="bg-violet-50 text-violet-600" />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 xl:col-span-8">
          <ChartCard title="Lead inflow" subtitle={`New contacts by channel · ${periodLabel}`}>
            <TrendChart
              kind="bar"
              stacked
              points={data.trend}
              series={data.sources.map((source, index) => ({
                key: source.key,
                name: source.label,
                color: SOURCE_COLORS[index % SOURCE_COLORS.length],
              }))}
            />
          </ChartCard>
        </div>
        <div className="col-span-12 md:col-span-6 xl:col-span-4">
          <ChartCard title="Source mix" subtitle="All-time contacts by channel">
            <DonutChart
              centerLabel="Contacts"
              slices={data.bySource.map((source, index) => ({
                label: source.label,
                value: source.total,
                color: SOURCE_COLORS[index % SOURCE_COLORS.length],
              }))}
            />
          </ChartCard>
        </div>
        <div className="col-span-12">
          <ChartCard title="Lead status" subtitle="Where contacts sit in the follow-up cycle">
            <BarList rows={statusRows} showShare emptyMessage="No contacts yet." />
          </ChartCard>
        </div>
      </div>
    </>
  );
}

function SubscriptionsPanel({ modules, periodLabel }: PanelProps) {
  const data = modules?.subscriptions;
  if (!data) return null;
  const live = (data.status.ACTIVE ?? 0) + (data.status.TRIAL ?? 0);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Monthly recurring" value={formatCompactCurrency(data.mrr)} hint="Active plans (MRR)" icon={BadgeDollarSign} tone="bg-violet-50 text-violet-600" />
        <KpiTile label="Revenue collected" value={formatCompactCurrency(data.revenueInPeriod)} comparison={data.revenueComparison} hint="vs previous" icon={Wallet} tone="bg-emerald-50 text-emerald-600" />
        <KpiTile label="Live subscriptions" value={formatCompactCount(live)} hint={`${data.status.TRIAL ?? 0} on trial`} icon={CheckCircle2} tone="bg-sky-50 text-sky-600" />
        <KpiTile label="New subscriptions" value={formatCompactCount(data.newInPeriod)} comparison={data.newComparison} hint="vs previous" icon={UserPlus} tone="bg-brand-50 text-brand-600" />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 xl:col-span-8">
          <ChartCard title="Revenue & signups" subtitle={`Paid invoices and new subscriptions · ${periodLabel}`}>
            <TrendChart
              kind="bar"
              points={data.trend}
              series={[
                { key: "newSubscriptions", name: "New subscriptions", color: C.brand },
                { key: "revenue", name: "Revenue", color: C.emerald, line: true, format: formatCompactCurrency },
              ]}
            />
          </ChartCard>
        </div>
        <div className="col-span-12 md:col-span-6 xl:col-span-4">
          <ChartCard title="Plan mix" subtitle="Live subscriptions by plan">
            <DonutChart
              centerLabel="Live"
              slices={data.byPlan.map((plan, index) => ({
                label: plan.name,
                value: plan.count,
                color: PLAN_COLORS[index % PLAN_COLORS.length],
              }))}
              emptyMessage="No live subscriptions."
            />
          </ChartCard>
        </div>
        <div className="col-span-12 md:col-span-6">
          <ChartCard title="Subscription health" subtitle="Status of all subscriptions">
            <BarList
              rows={Object.entries(data.status)
                .filter(([, value]) => value > 0)
                .sort((a, b) => b[1] - a[1])
                .map(([status, value]) => ({
                  label: humanize(status),
                  value,
                  color: SUBSCRIPTION_STATUS_COLORS[status] ?? C.slate,
                }))}
              showShare
              emptyMessage="No subscriptions yet."
            />
          </ChartCard>
        </div>
        <div className="col-span-12 md:col-span-6">
          <ChartCard title="Invoices" subtitle={`${formatCompactCount(sumRecord(data.invoiceStatus))} total invoices`}>
            <DonutChart
              centerLabel="Invoices"
              slices={[
                { label: "Paid", value: data.invoiceStatus.PAID ?? 0, color: C.emerald },
                { label: "Pending", value: data.invoiceStatus.PENDING ?? 0, color: C.amber },
                { label: "Failed", value: data.invoiceStatus.FAILED ?? 0, color: C.rose },
                { label: "Draft", value: data.invoiceStatus.DRAFT ?? 0, color: C.slate },
                { label: "Void", value: data.invoiceStatus.VOID ?? 0, color: "#CBD5E1" },
              ]}
              emptyMessage="No invoices yet."
            />
          </ChartCard>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Section                                                            */
/* ------------------------------------------------------------------ */

type Props = {
  stats: AdminStats | null;
  period: DashboardPeriod;
  periodLabel: string;
  statsLoading: boolean;
};

export default function ModuleAnalytics({
  stats,
  period,
  periodLabel,
  statsLoading,
}: Props) {
  const [tab, setTab] = useState<TabKey>("brokers");
  const [modules, setModules] = useState<AdminModuleStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const json = await adminFetch<{ data: AdminModuleStats }>(
        `/admin/stats/modules?period=${period}`,
      );
      setModules(json.data);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Failed to load module analytics");
      setModules(null);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    load();
  }, [load]);

  const activeTab = useMemo(() => TABS.find((item) => item.key === tab) ?? TABS[0], [tab]);

  // Pipeline relies solely on /admin/stats; every other tab needs module data.
  const needsModules = tab !== "pipeline";
  const showSkeleton = needsModules ? loading && !modules : statsLoading;
  const panelProps: PanelProps = { modules, stats, periodLabel };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="scrollbar-hide flex gap-1 overflow-x-auto">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition ${
                tab === key
                  ? "bg-brand-500 text-white"
                  : "text-text-secondary hover:bg-surface hover:text-text-primary dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-text-secondary">{SUBTITLES[tab]}</p>
        <Link
          to={activeTab.path}
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-500 hover:underline"
        >
          Open {activeTab.label.toLowerCase()}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {error && needsModules ? (
        <div className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
          <p>Unable to load {activeTab.label.toLowerCase()} analytics. {error}</p>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 self-start rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </button>
        </div>
      ) : showSkeleton ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-[110px] animate-pulse rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 xl:col-span-8">
              <ChartCardSkeleton height={280} />
            </div>
            <div className="col-span-12 xl:col-span-4">
              <ChartCardSkeleton height={250} />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {tab === "brokers" ? <BrokersPanel {...panelProps} /> : null}
          {tab === "lenders" ? <LendersPanel {...panelProps} /> : null}
          {tab === "pipeline" ? <PipelinePanel {...panelProps} /> : null}
          {tab === "officers" ? <OfficersPanel {...panelProps} /> : null}
          {tab === "clients" ? <ClientsPanel {...panelProps} /> : null}
          {tab === "reports" ? <ReportsPanel {...panelProps} /> : null}
          {tab === "contacts" ? <ContactsPanel {...panelProps} /> : null}
          {tab === "subscriptions" ? <SubscriptionsPanel {...panelProps} /> : null}
        </div>
      )}
    </div>
  );
}
