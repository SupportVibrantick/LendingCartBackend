import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  FiAlertCircle,
  FiCheck,
  FiDollarSign,
  FiEdit2,
  FiLayers,
  FiPlus,
  FiSearch,
  FiTrash2,
} from "react-icons/fi";
import { HiSparkles } from "react-icons/hi2";
import Swal from "sweetalert2";
import { useAdminPermissions } from "../../context/AdminPermissionsContext";
import SubscriptionNav from "../../components/subscriptions/SubscriptionNav";
import {
  EmptyState,
  PaginationBar,
  SearchField,
  StatCard,
  StatGrid,
  SubscriptionPageHeader,
  SubscriptionPageShell,
  toolbarSelectClass,
} from "../../components/subscriptions/SubscriptionUi";
import {
  deletePackage,
  fetchPackages as fetchPackagesApi,
  formatPrice,
  parseFeatures,
  parseFeaturesPayload,
  togglePackageStatus,
  USAGE_METRIC_LABELS,
  type SubscriptionPackage,
  type UsageLimits,
  type UsageMetric,
} from "../../lib/subscriptionApi";
import { getPackageCodeLabel } from "../../lib/packageDisplay";

type BillingCycle = "MONTHLY" | "YEARLY";

const YEARLY_SAVE_PERCENT = 20;

const TIER_STYLES: Record<
  string,
  { border: string; badge: string; price: string; accent: string; icon: string }
> = {
  BASIC: {
    border: "border-border dark:border-slate-700",
    badge: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
    price: "text-slate-900 dark:text-white",
    accent: "border-t-brand-500",
    icon: "bg-slate-100 text-brand-600 dark:bg-slate-800 dark:text-indigo-300",
  },
  STARTER: {
    border: "border-border dark:border-slate-700",
    badge: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
    price: "text-slate-900 dark:text-white",
    accent: "border-t-brand-500",
    icon: "bg-slate-100 text-brand-600 dark:bg-slate-800 dark:text-indigo-300",
  },
  PRO: {
    border: "border-brand-200 dark:border-indigo-500/40",
    badge: "bg-brand-50 text-brand-600 dark:bg-indigo-500/15 dark:text-indigo-300",
    price: "text-brand-600 dark:text-indigo-300",
    accent: "border-t-brand-500",
    icon: "bg-brand-50 text-brand-600 dark:bg-indigo-500/15 dark:text-indigo-300",
  },
  ELITE: {
    border: "border-amber-300/60 dark:border-amber-500/35",
    badge: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    price: "text-amber-700 dark:text-amber-300",
    accent: "border-t-amber-500",
    icon: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  },
};

const DEFAULT_TIER_STYLE = TIER_STYLES.BASIC;

function getTierStyle(code: string) {
  return TIER_STYLES[code.toUpperCase()] ?? DEFAULT_TIER_STYLE;
}

function getPackageDisplayPrice(pkg: SubscriptionPackage, cycle: BillingCycle) {
  if (cycle === "YEARLY" && pkg.priceYearly != null) {
    const yearlyTotal = Number(pkg.priceYearly);
    const meta = parseFeaturesPayload(pkg.features);
    const monthlyEquivalent =
      meta?.priceYearlyMonthly != null &&
      Number.isFinite(Number(meta.priceYearlyMonthly))
        ? Number(meta.priceYearlyMonthly)
        : Math.round(yearlyTotal / 12);
    return {
      amount: monthlyEquivalent,
      billingLabel: "Billed yearly",
      billedToday: yearlyTotal,
      savings: YEARLY_SAVE_PERCENT,
    };
  }
  return {
    amount: Number(pkg.priceMonthly),
    billingLabel: "Billed monthly",
    billedToday: null as number | null,
    savings: null as number | null,
  };
}

function BillingCycleToggle({
  value,
  onChange,
  hasYearly,
}: {
  value: BillingCycle;
  onChange: (cycle: BillingCycle) => void;
  hasYearly: boolean;
}) {
  if (!hasYearly) return null;

  return (
    <div className="inline-flex h-10 items-center gap-1 rounded-xl border border-border bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => onChange("MONTHLY")}
        className={`rounded-lg px-4 py-1.5 text-[13px] font-semibold transition ${
          value === "MONTHLY"
            ? "bg-brand-500 text-white"
            : "text-text-secondary hover:text-brand-600"
        }`}
      >
        Monthly
      </button>
      <button
        type="button"
        onClick={() => onChange("YEARLY")}
        className={`inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-[13px] font-semibold transition ${
          value === "YEARLY"
            ? "bg-brand-500 text-white"
            : "text-text-secondary hover:text-brand-600"
        }`}
      >
        Yearly
        <span
          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
            value === "YEARLY"
              ? "bg-white/20 text-white"
              : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
          }`}
        >
          −{YEARLY_SAVE_PERCENT}%
        </span>
      </button>
    </div>
  );
}

function formatUsageLimitValue(value: number) {
  if (value >= 1000) return `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  return String(value);
}

function UsageLimitsBadges({ limits }: { limits?: UsageLimits | null }) {
  if (!limits || typeof limits !== "object") return null;

  const displayOrder: UsageMetric[] = [
    "LOAN_APPLICATIONS",
    "CO_BROKERS",
    "LOAN_OFFICERS",
    "LENDER_CONNECTIONS",
  ];
  const entries = displayOrder.filter((key) => {
    if (limits[key] != null) return true;
    // Legacy packages may still store ACTIVE_USERS instead of CO_BROKERS
    if (key === "CO_BROKERS" && limits.ACTIVE_USERS != null) return true;
    return false;
  });

  if (entries.length === 0) return null;

  return (
    <div className="mb-4">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
        Usage limits
      </p>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border">
        {entries.map((key) => {
          const value =
            key === "CO_BROKERS" && limits.CO_BROKERS == null
              ? limits.ACTIVE_USERS!
              : limits[key]!;
          return (
            <div key={key} className="bg-white px-3 py-2.5 dark:bg-slate-900">
              <p className="text-base font-bold tabular-nums leading-none text-text-primary dark:text-white">
                {formatUsageLimitValue(value)}
              </p>
              <p className="mt-1 truncate text-[11px] text-text-secondary">
                {USAGE_METRIC_LABELS[key]}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const FEATURE_PREVIEW = 5;

function FeatureList({
  features,
  iconClass,
}: {
  features: string[];
  iconClass: string;
}) {
  const [expanded, setExpanded] = useState(false);
  if (features.length === 0) return null;

  const visible = expanded ? features : features.slice(0, FEATURE_PREVIEW);
  const hiddenCount = features.length - FEATURE_PREVIEW;

  return (
    <div className="mb-5 flex-1">
      <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
        What&apos;s included
      </p>
      <ul className="space-y-2">
        {visible.map((feature, index) => {
          const isHeading = feature.startsWith("▸ ");
          const isChild = feature.startsWith("· ");
          if (isHeading) {
            return (
              <li
                key={`heading-${index}-${feature}`}
                className="pt-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-600/80"
              >
                {feature.replace(/^▸\s*/, "")}
              </li>
            );
          }
          return (
            <li
              key={`feature-${index}-${feature}`}
              className={`flex items-start gap-2.5 text-[13px] leading-snug text-text-primary/85 dark:text-slate-300 ${
                isChild ? "ml-4" : ""
              }`}
            >
              <span
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${iconClass}`}
              >
                <FiCheck size={10} strokeWidth={3} />
              </span>
              <span>{isChild ? feature.replace(/^·\s*/, "") : feature}</span>
            </li>
          );
        })}
      </ul>
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-3 text-xs font-semibold text-brand-500 hover:underline"
        >
          {expanded ? "Show less" : `Show ${hiddenCount} more features`}
        </button>
      )}
    </div>
  );
}

const AllSubscriptions = () => {
  const navigate = useNavigate();
  const { can } = useAdminPermissions();
  const canCreate = can("CREATE_SUBSCRIPTION");
  const canUpdate = can("UPDATE_SUBSCRIPTION");
  const canDelete = can("DELETE_SUBSCRIPTION");

  const [packages, setPackages] = useState<SubscriptionPackage[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [limit] = useState(12);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("YEARLY");

  const totalPages = Math.ceil(total / limit);

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages.filter((pkg) => {
      if (statusFilter === "active" && !pkg.isActive) return false;
      if (statusFilter === "inactive" && pkg.isActive) return false;
      if (!q) return true;
      return (
        pkg.name.toLowerCase().includes(q) ||
        pkg.code.toLowerCase().includes(q) ||
        (pkg.description || "").toLowerCase().includes(q)
      );
    });
  }, [packages, search, statusFilter]);

  const stats = useMemo(() => {
    const active = packages.filter((p) => p.isActive).length;
    const prices = packages
      .map((p) => {
        if (billingCycle === "YEARLY" && p.priceYearly != null) {
          const meta = parseFeaturesPayload(p.features);
          if (
            meta?.priceYearlyMonthly != null &&
            Number.isFinite(Number(meta.priceYearlyMonthly))
          ) {
            return Number(meta.priceYearlyMonthly);
          }
          return Math.round(Number(p.priceYearly) / 12);
        }
        return Number(p.priceMonthly);
      })
      .filter((n) => !Number.isNaN(n));
    const min = prices.length ? Math.min(...prices) : 0;
    const max = prices.length ? Math.max(...prices) : 0;
    const hasYearly = packages.some((p) => p.priceYearly != null);

    return { active, min, max, hasYearly };
  }, [packages, billingCycle]);

  const loadPackages = async (page = 1) => {
    try {
      setLoadingList(true);

      const json = await fetchPackagesApi({ page, limit });

      if (!json.success) {
        toast.error(json.message || "Failed to load subscription packages");
        return;
      }

      setPackages(
        (json.data || []).map((item) => ({
          ...item,
          id: String(item.id),
          name: item.name ?? "",
          code: item.code ?? "",
          sortOrder: Number(item.sortOrder ?? 0),
          isActive: Boolean(item.isActive),
          isPopular: Boolean(item.isPopular),
        })),
      );

      setTotal(json.meta?.total || 0);
      setCurrentPage(json.meta?.page || 1);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load subscription packages");
    } finally {
      setLoadingList(false);
    }
  };

  const handleToggleStatus = async (pkg: SubscriptionPackage) => {
    const nextActive = !pkg.isActive;
    const result = await Swal.fire({
      title: nextActive ? "Activate package?" : "Deactivate package?",
      text: nextActive
        ? `"${pkg.name}" will become available for new subscriptions.`
        : `"${pkg.name}" will be hidden from new signups.`,
      icon: nextActive ? "question" : "warning",
      showCancelButton: true,
      confirmButtonColor: nextActive ? "#059669" : "#d97706",
      cancelButtonColor: "#64748b",
      confirmButtonText: nextActive ? "Activate" : "Deactivate",
      cancelButtonText: "Cancel",
    });

    if (!result.isConfirmed) return;

    try {
      setTogglingId(pkg.id);

      const json = await togglePackageStatus(pkg.id, nextActive);
      if (!json.success) {
        await Swal.fire({
          title: "Update failed",
          text: json.message || "Status update failed",
          icon: "error",
          confirmButtonColor: "#4C78F5",
        });
        return;
      }

      await Swal.fire({
        title: nextActive ? "Package activated" : "Package deactivated",
        text: `"${pkg.name}" is now ${nextActive ? "active" : "inactive"}.`,
        icon: "success",
        timer: 1600,
        showConfirmButton: false,
      });
      await loadPackages(currentPage);
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (pkg: SubscriptionPackage) => {
    const result = await Swal.fire({
      title: "Delete package?",
      text: `"${pkg.name}" will be permanently removed.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      confirmButtonText: "Delete",
    });

    if (!result.isConfirmed) return;

    try {
      setDeletingId(pkg.id);

      const json = await deletePackage(pkg.id);
      if (!json.success) {
        toast.error(json.message || "Delete failed");
        return;
      }

      toast.success("Package deleted");
      await loadPackages(currentPage);
    } finally {
      setDeletingId(null);
    }
  };

  const gotoPage = (page: number) => {
    if (page < 1 || page > totalPages) return;
    loadPackages(page);
  };

  useEffect(() => {
    loadPackages(1);
  }, []);

  return (
    <SubscriptionPageShell>
      <SubscriptionPageHeader
        title="Subscription Packages"
        description="Manage broker subscription tiers, monthly/yearly pricing, and included features."
        actions={
          canCreate ? (
            <Link
              to="/all-subscriptions/new"
              className="ds-btn-primary h-9 px-3 text-xs"
            >
              <FiPlus size={14} />
              Add Package
            </Link>
          ) : null
        }
      />

      <SubscriptionNav />

      <StatGrid>
        <StatCard
          label="Total plans"
          value={total}
          icon={<FiLayers size={14} />}
          tone="brand"
        />
        <StatCard
          label="Active plans"
          value={stats.active}
          icon={<FiCheck size={14} />}
          tone="success"
        />
        <StatCard
          label="Price range / mo"
          value={
            total > 0 ? (
              `${formatPrice(stats.min)} – ${formatPrice(stats.max)}`
            ) : (
              <span className="text-sm font-medium italic text-text-secondary/70">
                No plans yet
              </span>
            )
          }
          hint={billingCycle === "YEARLY" ? "yearly display" : "monthly"}
          icon={<FiDollarSign size={14} />}
          tone="warning"
        />
      </StatGrid>

      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-white px-4 py-3.5 dark:border-slate-700 dark:bg-slate-900 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center lg:min-w-0 lg:flex-1">
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Search by name, code, or description…"
          />
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "active" | "inactive")
            }
            className={toolbarSelectClass}
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </select>
        </div>

        <div className="flex justify-start lg:justify-end">
          <BillingCycleToggle
            value={billingCycle}
            onChange={setBillingCycle}
            hasYearly={stats.hasYearly}
          />
        </div>
      </div>

      {loadingList ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] items-stretch gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-[28rem] animate-pulse rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : packages.length === 0 ? (
        <EmptyState
          icon={<FiAlertCircle size={28} />}
          title="No subscription packages yet"
          description="Create your first plan to start offering subscriptions to brokers."
          action={
            canCreate ? (
              <Link
                to="/all-subscriptions/new"
                className="ds-btn-primary h-9 px-4 text-sm"
              >
                <FiPlus size={16} />
                Create first package
              </Link>
            ) : null
          }
        />
      ) : filteredPackages.length === 0 ? (
        <EmptyState
          icon={<FiSearch size={28} />}
          title="No packages match your filters"
          description="Try a different search or status filter."
          action={
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
              className="text-sm font-semibold text-brand-500 hover:underline"
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] items-stretch gap-4">
          {filteredPackages.map((pkg) => {
            const style = getTierStyle(pkg.code);
            const features = parseFeatures(pkg.features);
            const featureMeta = parseFeaturesPayload(pkg.features);
            const display = getPackageDisplayPrice(pkg, billingCycle);
            const badgeLabel =
              featureMeta?.badge || (pkg.isPopular ? "Most Popular" : null);
            const bar =
              pkg.code.toUpperCase() === "ELITE"
                ? "bg-amber-500"
                : pkg.code.toUpperCase() === "PRO"
                  ? "bg-brand-500"
                  : "bg-slate-300";
            const seatCells = [
              { label: "Included", value: featureMeta?.includedUsers ?? null },
              { label: "Max", value: featureMeta?.maxUsers ?? null },
              {
                label: "Extra user",
                value:
                  featureMeta?.extraUserPrice != null
                    ? `${formatPrice(featureMeta.extraUserPrice)}/m`
                    : null,
              },
            ];
            const showSeats =
              featureMeta?.includedUsers != null ||
              featureMeta?.maxUsers != null ||
              featureMeta?.extraUserPrice != null;

            return (
              <article
                key={pkg.id}
                className={`flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white transition-colors hover:border-brand-300 dark:bg-slate-900 ${style.border} ${
                  pkg.isPopular ? "ring-1 ring-brand-500/25" : ""
                } ${!pkg.isActive ? "opacity-70" : ""}`}
              >
                <div className={`h-1 w-full ${bar}`} />

                <div className="flex flex-1 flex-col p-5">
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${style.badge}`}
                      >
                        {getPackageCodeLabel(pkg.code)}
                      </span>
                      {badgeLabel ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-brand-500 px-2 py-0.5 text-[11px] font-semibold text-white">
                          <HiSparkles size={11} />
                          {badgeLabel}
                        </span>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleStatus(pkg)}
                      disabled={togglingId === pkg.id || !canUpdate}
                      title={
                        pkg.isActive ? "Click to deactivate" : "Click to activate"
                      }
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        pkg.isActive
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100"
                          : "bg-rose-50 text-rose-700 ring-rose-200 hover:bg-rose-100"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          pkg.isActive ? "bg-emerald-500" : "bg-rose-500"
                        }`}
                      />
                      {togglingId === pkg.id
                        ? "Saving…"
                        : pkg.isActive
                          ? "Active"
                          : "Inactive"}
                    </button>
                  </div>

                  <div className="mb-4 min-w-0">
                    <h3 className="text-xl font-bold tracking-tight text-text-primary dark:text-white">
                      {pkg.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-[13px] leading-relaxed text-text-secondary">
                      {pkg.description || (
                        <span className="italic text-text-secondary/70">
                          No description added
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="mb-4 border-y border-border py-4">
                    <div className="flex flex-wrap items-baseline gap-x-1.5">
                      <span
                        className={`text-3xl font-extrabold tabular-nums tracking-tight ${style.price}`}
                      >
                        {formatPrice(display.amount)}
                      </span>
                      <span className="text-sm text-text-secondary">/mo</span>
                      {display.savings != null && display.savings > 0 ? (
                        <span className="ml-auto inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                          Save {display.savings}%
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-text-secondary">
                      {display.billingLabel}
                      {display.billedToday != null
                        ? ` · ${formatPrice(display.billedToday)}/yr`
                        : ""}
                      {billingCycle === "MONTHLY" && pkg.priceYearly != null
                        ? ` · ${formatPrice(pkg.priceYearly)}/yr if yearly`
                        : ""}
                    </p>
                  </div>

                  {showSeats ? (
                    <div className="mb-4">
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                        Team seats
                      </p>
                      <div className="grid grid-cols-3 divide-x divide-border overflow-hidden rounded-xl border border-border">
                        {seatCells.map((cell) => (
                          <div key={cell.label} className="px-2 py-2.5 text-center">
                            <p className="text-sm font-bold tabular-nums text-text-primary dark:text-white">
                              {cell.value ?? (
                                <span className="text-[11px] font-medium italic text-text-secondary/70">
                                  Not set
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-text-secondary">
                              {cell.label}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <UsageLimitsBadges limits={pkg.usageLimits} />

                  <FeatureList features={features} iconClass={style.icon} />

                  <div className="mt-auto flex items-center gap-2 border-t border-border pt-4">
                    {canUpdate ? (
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/all-subscriptions/edit?id=${pkg.id}`)
                        }
                        className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-25 px-3 text-sm font-semibold text-brand-600 transition hover:bg-brand-500 hover:text-white"
                      >
                        <FiEdit2 size={15} />
                        Edit package
                      </button>
                    ) : null}
                    {canDelete ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(pkg)}
                        disabled={deletingId === pkg.id}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-600 hover:text-white disabled:opacity-50"
                        title="Delete package"
                        aria-label="Delete package"
                      >
                        <FiTrash2 size={15} />
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <PaginationBar
        page={currentPage}
        totalPages={totalPages}
        total={total}
        noun="packages"
        onPageChange={gotoPage}
      />
    </SubscriptionPageShell>
  );
};

export default AllSubscriptions;
