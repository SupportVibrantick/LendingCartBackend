import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock3,
  DollarSign,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  SearchX,
  X,
} from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import {
  fetchBrokerClientApplications,
  fetchBrokerLoanOfficerApplications,
  fetchBrokerSubBrokerApplications,
  type BrokerApplicationRow,
  type BrokerAssignedApplicationsResponse,
} from "../../lib/brokerDetailApi";
import {
  getBrokerAssignedAppsContext,
  BROKER_ASSIGNED_APPS_PATH,
  type BrokerAssignedAppsContext,
  type BrokerAssignedAppsKind,
} from "../../lib/brokerAssignedAppsNavigation";
import { BROKER_DETAIL_PATH, setActiveBrokerId } from "../../lib/brokerDetailNavigation";
import { openLoanPipelineDetail } from "../../lib/loanPipelineNavigation";

/* ================= CONFIG ================= */
const KIND_COPY: Record<
  BrokerAssignedAppsKind,
  { title: string; roleLabel: string; backLabel: string; emptyHint: string }
> = {
  "loan-officer": {
    title: "Assigned Deals",
    roleLabel: "Loan officer",
    backLabel: "Back to Loan Officers",
    emptyHint: "Deals will appear here once they are assigned to this loan officer.",
  },
  "sub-broker": {
    title: "Assigned Applications",
    roleLabel: "Co-broker",
    backLabel: "Back to Co Brokers",
    emptyHint: "Applications will appear here once they are assigned to this co-broker.",
  },
  client: {
    title: "Client Applications",
    roleLabel: "Client",
    backLabel: "Back to Clients",
    emptyHint: "Applications will appear here once this client starts one.",
  },
};

const LOAN_TYPE_LABELS: Record<string, string> = {
  FIX_AND_FLIP_LOAN_1_TO_4_UNITS: "Fix & Flip",
  DSCR_LOAN: "DSCR",
  BRIDGE_LOAN: "Bridge",
  EQUIPMENT_FINANCE: "Equipment",
};

const STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "DRAFT", label: "Draft" },
  { value: "CLIENT_PENDING", label: "Client Pending" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "IN_REVIEW", label: "In Review" },
  { value: "APPROVED", label: "Approved" },
  { value: "DECLINED", label: "Rejected" },
];

const TABLE_COLUMNS = 7;
/** Columns collapsed below the xl breakpoint so the table never scrolls sideways. */
const WIDE_ONLY_COLUMNS = ["Program", "Received"];
const PAGE_SIZE_OPTIONS = [8, 16, 25, 50];
const DEFAULT_PAGE_SIZE = 8;

/* ================= HELPERS ================= */
function formatLoanType(code?: string | null) {
  if (!code) return "";
  if (LOAN_TYPE_LABELS[code]) return LOAN_TYPE_LABELS[code];
  return code.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatCompactAmount(value?: number | null) {
  const num = Number(value) || 0;
  if (!Number.isFinite(num) || num <= 0) return "$0";
  if (num >= 1e9) return `$${(num / 1e9).toFixed(1).replace(/\.0$/, "")}B`;
  if (num >= 1e6) return `$${(num / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
  if (num >= 1e3) return `$${(num / 1e3).toFixed(1).replace(/\.0$/, "")}K`;
  return `$${num.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function formatShortDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatStatusLabel(status?: string) {
  if (!status) return "Unknown";
  if (status === "APPROVED" || status === "LENDER_APPROVED" || status === "AUTO_APPROVED") {
    return "Approved";
  }
  if (status === "FUNDED") return "Funded";
  if (
    status === "DECLINED" ||
    status === "REJECTED" ||
    status === "LENDER_DECLINED" ||
    status === "AUTO_DECLINED"
  ) {
    return "Rejected";
  }
  if (status === "CLIENT_PENDING") return "Client Pending";
  if (status === "IN_REVIEW") return "In Review";
  if (status === "LENDER_SELECTED") return "Lender Selected";
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function getStatusColor(status?: string) {
  switch (status?.toLowerCase()) {
    case "lender_selected":
    case "in_review":
    case "submitted":
      return "bg-sky-100 text-sky-700 ring-sky-200";
    case "client_pending":
      return "bg-rose-100 text-rose-700 ring-rose-200";
    case "approved":
    case "auto_approved":
    case "lender_approved":
    case "funded":
      return "bg-emerald-100 text-emerald-700 ring-emerald-200";
    case "declined":
    case "rejected":
    case "auto_declined":
    case "withdrawn":
    case "lender_declined":
      return "bg-rose-100 text-rose-700 ring-rose-200";
    case "incomplete":
    case "superseded":
    case "suspended":
      return "bg-orange-100 text-orange-700 ring-orange-200";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
}

function getInitials(name?: string | null) {
  const cleaned = name?.trim();
  if (!cleaned || cleaned === "N/A" || cleaned === "Client") return "?";
  return cleaned
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

async function fetchByKind(
  ctx: BrokerAssignedAppsContext,
  options: { page: number; limit: number; search: string; status: string },
): Promise<BrokerAssignedApplicationsResponse> {
  if (ctx.kind === "loan-officer") {
    return fetchBrokerLoanOfficerApplications(ctx.brokerId, ctx.personId, options);
  }
  if (ctx.kind === "sub-broker") {
    return fetchBrokerSubBrokerApplications(ctx.brokerId, ctx.personId, options);
  }
  return fetchBrokerClientApplications(ctx.brokerId, ctx.personId, options);
}

/* ================= COMPONENT ================= */
export default function BrokerAssignedApplicationsPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const ctx = useMemo(
    () =>
      getBrokerAssignedAppsContext(
        location.state as Partial<BrokerAssignedAppsContext> | null,
      ),
    [location.state],
  );

  const [rows, setRows] = useState<BrokerApplicationRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm.trim(), 350);
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalVolume, setTotalVolume] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [countsTotal, setCountsTotal] = useState(0);
  const [inReviewCount, setInReviewCount] = useState(0);
  const [approvedCount, setApprovedCount] = useState(0);
  const requestRef = useRef(0);

  const copy = ctx ? KIND_COPY[ctx.kind] : KIND_COPY["loan-officer"];

  const load = useCallback(async () => {
    if (!ctx) return;
    const requestId = ++requestRef.current;
    try {
      setLoading(true);
      const json = await fetchByKind(ctx, {
        page: currentPage,
        limit: pageSize,
        search: debouncedSearch,
        status: statusFilter,
      });
      if (requestId !== requestRef.current) return;
      if (!json.success) throw new Error("Failed to load applications");

      setRows(json.data || []);
      setTotal(json.meta?.total ?? json.data?.length ?? 0);
      setTotalPages(json.meta?.totalPages || 1);
      setTotalVolume(Number(json.summary?.totalAmount || 0));
      setStatusCounts(json.summary?.statusCounts || {});
      setCountsTotal(Number(json.summary?.countsTotal ?? json.meta?.total ?? 0));
      setInReviewCount(Number(json.summary?.inReviewCount || 0));
      setApprovedCount(Number(json.summary?.approvedCount || 0));
    } catch (err) {
      if (requestId !== requestRef.current) return;
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [ctx, currentPage, pageSize, debouncedSearch, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, statusFilter, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) setCurrentPage(totalPages);
  }, [totalPages, currentPage]);

  if (!ctx) return <Navigate to="/all-brokers-database" replace />;

  const goBack = () => {
    setActiveBrokerId(ctx.brokerId);
    navigate(BROKER_DETAIL_PATH, {
      state: { brokerId: ctx.brokerId, tab: ctx.returnTab },
    });
  };

  const openApplication = (applicationId: string) => {
    openLoanPipelineDetail(navigate, applicationId, {
      path: BROKER_ASSIGNED_APPS_PATH,
      label: `Back to ${copy.title}`,
      state: { ...ctx },
    });
  };

  const hasActiveFilters = Boolean(debouncedSearch || statusFilter);
  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("");
  };

  return (
    <>
      <PageMeta
        title={`${copy.title} | Admin`}
        description={`Applications for ${ctx.personName}`}
      />

      <div className="w-full min-w-0 space-y-4 text-text-primary dark:text-slate-100">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex w-fit items-center gap-2 rounded-lg border border-brand-200 bg-white px-3 py-1.5 text-sm font-semibold text-brand-600 transition hover:border-brand-300 hover:bg-brand-25"
        >
          <ArrowLeft size={16} className="shrink-0" />
          {copy.backLabel}
        </button>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-bold tracking-wide text-white">
              {getInitials(ctx.personName)}
            </span>
            <div className="min-w-0">
              <h1 className="ds-page-title truncate">{copy.title}</h1>
              <p className="ds-page-subtitle truncate">
                {copy.roleLabel}{" "}
                <span className="font-semibold text-text-primary">
                  {ctx.personName}
                </span>
                {ctx.personEmail ? ` · ${ctx.personEmail}` : ""}
                {countsTotal > 0 ? (
                  <>
                    {" · "}
                    <span className="font-semibold text-brand-500">
                      {countsTotal}
                    </span>{" "}
                    application{countsTotal === 1 ? "" : "s"}
                  </>
                ) : null}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="ds-btn-secondary h-9 px-3 text-xs disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
          {[
            {
              label: "Total Volume",
              value: formatCompactAmount(totalVolume),
              icon: DollarSign,
              tone: "bg-emerald-50 text-emerald-600",
            },
            {
              label: "Needs Review",
              value: inReviewCount,
              icon: Clock3,
              tone: "bg-amber-50 text-amber-600",
            },
            {
              label: "Approved",
              value: approvedCount,
              icon: CheckCircle,
              tone: "bg-brand-50 text-brand-600",
            },
            {
              label: "Total Applications",
              value: countsTotal,
              icon: FileText,
              tone: "bg-sky-50 text-sky-600",
            },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-xl border border-border bg-white px-3.5 py-3 dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                    {card.label}
                  </p>
                  <p className="mt-1 truncate text-xl font-bold tabular-nums leading-none text-text-primary dark:text-white">
                    {card.value}
                  </p>
                </div>
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.tone}`}
                >
                  <card.icon className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-col gap-2.5 border-b border-border px-4 py-3.5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center lg:min-w-0 lg:flex-1">
              <div className="group relative w-full sm:max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3 z-10 h-4 w-4 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500" />
                <input
                  placeholder="Search applications…"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-white py-2 pr-9 pl-10 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                {searchTerm ? (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-text-secondary hover:bg-surface hover:text-text-primary"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                ) : null}
              </div>
            </div>

            <label className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-text-secondary">
              Rows per page
              <select
                value={pageSize}
                disabled={loading}
                onChange={(event) => setPageSize(Number(event.target.value))}
                className="h-10 cursor-pointer rounded-xl border border-border bg-white px-3 text-sm font-semibold text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {PAGE_SIZE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border px-4 py-2.5 scrollbar-hide sm:px-5 dark:border-slate-800">
            <span className="mr-1 shrink-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
              Status
            </span>
            {STATUS_FILTERS.map(({ value, label }) => {
              const count = value ? statusCounts[value] || 0 : countsTotal;
              const active = statusFilter === value;

              return (
                <button
                  key={value || "all"}
                  type="button"
                  onClick={() => setStatusFilter(value)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "bg-brand-500 text-white"
                      : "border border-border bg-white text-text-secondary hover:border-brand-500/40 hover:text-brand-500 dark:border-slate-700 dark:bg-slate-950"
                  }`}
                >
                  {label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                      active
                        ? "bg-white/20"
                        : "bg-slate-100 text-text-secondary dark:bg-slate-800"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="ml-1 shrink-0 text-xs font-semibold text-brand-500 hover:underline"
              >
                Clear
              </button>
            ) : null}
          </div>

          <div className="w-full overflow-x-hidden">
            <table className="ds-table w-full">
              <thead>
                <tr>
                  {[
                    "Deal",
                    "Program",
                    "Amount",
                    "Stage",
                    "Lenders",
                    "Received",
                    "Action",
                  ].map((label) => (
                    <th
                      key={label}
                      className={`${label === "Action" ? "!text-right" : ""} ${
                        WIDE_ONLY_COLUMNS.includes(label) ? "hidden xl:table-cell" : ""
                      }`}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {loading && rows.length === 0 ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: TABLE_COLUMNS }).map((__, cell) => (
                        <td
                          key={cell}
                          className={
                            cell === 1 || cell === 5 ? "hidden xl:table-cell" : undefined
                          }
                        >
                          <div className="h-4 animate-pulse rounded bg-surface dark:bg-slate-800" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : rows.length > 0 ? (
                  rows.map((row) => {
                    const programLabel = formatLoanType(row.loanProductCode);
                    const received = formatShortDate(row.createdAt);
                    const lenders = row.lenders || [];

                    return (
                      <tr
                        key={row.applicationId}
                        className="cursor-pointer"
                        onClick={() => openApplication(row.applicationId)}
                      >
                        <td
                          title={`${row.borrowerName || "Untitled"} · ${row.applicationNumber || ""}`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-500 text-[11px] font-bold tracking-wide text-white">
                              {getInitials(row.borrowerName)}
                            </span>
                            <div className="min-w-0 max-w-[220px]">
                              <p className="ds-table-title">
                                {row.borrowerName || "Untitled"}
                              </p>
                              <p className="ds-table-meta">
                                {row.applicationNumber || (
                                  <span className="italic text-text-secondary/70">
                                    Not provided
                                  </span>
                                )}
                              </p>
                              {programLabel ? (
                                <p className="mt-0.5 truncate text-[11px] lowercase text-text-secondary xl:hidden">
                                  {programLabel}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </td>

                        <td
                          className="hidden xl:table-cell"
                          title={programLabel || undefined}
                        >
                          {programLabel ? (
                            <span className="inline-flex max-w-[180px] truncate rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium lowercase text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {programLabel}
                            </span>
                          ) : (
                            <span className="text-[12px] font-medium italic text-text-secondary/70">
                              Not set
                            </span>
                          )}
                        </td>

                        <td>
                          <span className="ds-table-amount">
                            {formatCompactAmount(row.amountRequested)}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`inline-flex max-w-full items-center truncate rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${getStatusColor(row.status)}`}
                            title={formatStatusLabel(row.status)}
                          >
                            {formatStatusLabel(row.status)}
                          </span>
                        </td>

                        <td
                          title={
                            lenders.length
                              ? lenders.map((lender) => lender.lenderName).join(", ")
                              : undefined
                          }
                        >
                          {lenders.length === 0 ? (
                            <span className="text-[12px] font-medium italic text-text-secondary/70">
                              Not sent
                            </span>
                          ) : (
                            <div className="flex min-w-0 items-center gap-1.5">
                              <Building2 className="h-3.5 w-3.5 shrink-0 text-brand-500" />
                              <span className="max-w-[140px] truncate text-[13px] font-medium text-text-primary">
                                {lenders[0].lenderName || "Lender"}
                              </span>
                              {lenders.length > 1 ? (
                                <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-500/10 px-1.5 text-[10px] font-semibold text-brand-500">
                                  +{lenders.length - 1}
                                </span>
                              ) : null}
                            </div>
                          )}
                        </td>

                        <td className="ds-table-muted hidden whitespace-nowrap xl:table-cell">
                          {received || (
                            <span className="italic text-text-secondary/70">
                              Not provided
                            </span>
                          )}
                        </td>

                        <td
                          className="text-right"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <button
                            type="button"
                            title="Open application"
                            onClick={() => openApplication(row.applicationId)}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-text-secondary transition hover:border-brand-500/30 hover:bg-brand-50 hover:text-brand-600"
                          >
                            <Eye size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={TABLE_COLUMNS} className="px-6 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center">
                        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
                          {hasActiveFilters ? (
                            <SearchX className="h-5 w-5" />
                          ) : (
                            <FileText className="h-5 w-5" />
                          )}
                        </div>
                        <h3 className="text-sm font-semibold text-text-primary dark:text-slate-100">
                          {hasActiveFilters
                            ? "No matches for this filter"
                            : "No applications yet"}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                          {hasActiveFilters
                            ? "Try another search term or clear the active filter."
                            : copy.emptyHint}
                        </p>
                        {hasActiveFilters ? (
                          <button
                            type="button"
                            onClick={clearFilters}
                            className="ds-btn-primary mt-4 h-9 rounded-lg px-4 text-sm"
                          >
                            Clear filters
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {total > 0 ? (
              <div className="flex flex-col gap-3 border-t border-border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 sm:px-5">
                <p className="text-xs text-text-secondary">
                  Showing{" "}
                  <span className="font-semibold text-text-primary dark:text-white">
                    {(currentPage - 1) * pageSize + 1}–
                    {Math.min(currentPage * pageSize, total)}
                  </span>{" "}
                  of {total}
                </p>
                <div className="flex items-center gap-2">
                  <span className="hidden text-xs text-text-secondary sm:inline">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage === 1 || loading}
                    onClick={() => setCurrentPage((page) => Math.max(page - 1, 1))}
                    className="ds-btn-secondary inline-flex h-9 items-center gap-1 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={currentPage === totalPages || loading}
                    onClick={() =>
                      setCurrentPage((page) => Math.min(page + 1, totalPages))
                    }
                    className="ds-btn-primary inline-flex h-9 items-center gap-1 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : null}

            {loading && rows.length > 0 ? (
              <div className="border-t border-border px-6 py-3 text-center dark:border-slate-800">
                <Loader2 className="mx-auto h-5 w-5 animate-spin text-brand-500" />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
