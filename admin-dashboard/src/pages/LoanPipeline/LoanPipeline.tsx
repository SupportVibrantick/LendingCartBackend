import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import {
  Eye,
  Search,
  ChevronLeft,
  ChevronRight,
  Building2,
  MoreHorizontal,
  RefreshCw,
  SearchX,
  FileText,
  Clock3,
  CheckCircle,
  DollarSign,
  Loader2,
  X,
} from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import { ADMIN_API_BASE } from "../../lib/adminApi";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { openLoanPipelineDetail } from "../../lib/loanPipelineNavigation";
import {
  resolveBorrowerName,
  resolveEntityType,
  resolveLoanAmount,
} from "../../lib/loanPipelineUtils";

/* ================= TYPES ================= */
type LenderItem = {
  lenderOrgId: string;
  lenderName: string;
  lenderProduct: string;
  lenderStatus: string;
  sentAt: string;
};

type TableRow = {
  applicationId: string;
  applicationNumber: string;
  borrowerName: string;
  entityType: string;
  loanType: string;
  amount: number | null;
  applicationStatus: string;
  brokerName: string;
  lenderStatus: string;
  sentAt: string | null;
  lenders: LenderItem[];
  createdAt: string;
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

const TABLE_COLUMNS = 8;
/** Columns collapsed below the xl breakpoint so the table never scrolls sideways. */
const WIDE_ONLY_COLUMNS = ["Program", "Received"];
const PAGE_SIZE_OPTIONS = [8, 16, 25, 50, 100];
const DEFAULT_PAGE_SIZE = 8;
const PAGE_SIZE_STORAGE_KEY = "admin_loan_pipeline_page_size";

function readStoredPageSize() {
  try {
    const stored = Number(localStorage.getItem(PAGE_SIZE_STORAGE_KEY));
    return PAGE_SIZE_OPTIONS.includes(stored) ? stored : DEFAULT_PAGE_SIZE;
  } catch {
    return DEFAULT_PAGE_SIZE;
  }
}

/* ================= HELPERS ================= */
function formatLoanType(code?: string) {
  if (!code) return "—";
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

function formatShortDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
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
  const s = status?.toLowerCase();

  switch (s) {
    case "new":
    case "sent":
    case "selected":
    case "lender_selected":
    case "in_review":
    case "submitted":
      return "bg-sky-100 text-sky-700 ring-sky-200";
    case "pending":
    case "conditional":
      return "bg-amber-100 text-amber-700 ring-amber-200";
    case "client_pending":
      return "bg-rose-100 text-rose-700 ring-rose-200";
    case "updated":
      return "bg-[#4C78F5]/10 text-[#3B66E0] ring-[#4C78F5]/25";
    case "approved":
    case "auto_approved":
    case "lender_approved":
      return "bg-emerald-100 text-emerald-700 ring-emerald-200";
    case "declined":
    case "rejected":
    case "auto_declined":
    case "withdrawn":
    case "lender_declined":
      return "bg-rose-100 text-rose-700 ring-rose-200";
    case "draft":
      return "bg-slate-100 text-slate-600 ring-slate-200";
    case "incomplete":
    case "superseded":
    case "suspended":
      return "bg-orange-100 text-orange-700 ring-orange-200";
    case "completed":
    case "funded":
      return "bg-emerald-100 text-emerald-700 ring-emerald-200";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
}

function getAuthHeaders(): HeadersInit {
  const token = sessionStorage.getItem("admin_token");
  return {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
  };
}

function getInitials(name: string) {
  const cleaned = name?.trim();
  if (!cleaned || cleaned === "N/A" || cleaned === "Client") return "?";

  return cleaned
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

/* ================= COMPONENT ================= */
export default function LoanPipeline() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<TableRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm.trim(), 350);
  const [statusFilter, setStatusFilter] = useState("");
  const [viewLenders, setViewLenders] = useState<LenderItem[] | null>(null);
  const [lenderModalQuery, setLenderModalQuery] = useState("");
  const [activeActionId, setActiveActionId] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(readStoredPageSize);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalVolume, setTotalVolume] = useState(0);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [countsTotal, setCountsTotal] = useState(0);
  const [inReviewCount, setInReviewCount] = useState(0);
  const [approvedCount, setApprovedCount] = useState(0);

  const loadSubmissions = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setLoading(true);

        const params = new URLSearchParams({
          page: String(currentPage),
          limit: String(pageSize),
        });
        if (debouncedSearch) params.set("search", debouncedSearch);
        if (statusFilter) params.set("status", statusFilter);

        const res = await fetch(
          `${ADMIN_API_BASE}/admin/loan-pipeline?${params.toString()}`,
          {
            headers: getAuthHeaders(),
            signal,
          },
        );

        const json = await res.json();

        if (!res.ok || !json.success) {
          throw new Error(json.message || "Failed to load loan pipeline");
        }

        const mappedRows: TableRow[] = (json.data || []).map((item: any) => {
          const lender = item.lenders?.[0];

          return {
            applicationId: item.applicationId,
            applicationNumber: item.applicationNumber,
            borrowerName: resolveBorrowerName(item),
            entityType: resolveEntityType(item),
            loanType: item.loanProductCode,
            amount: resolveLoanAmount(item),
            applicationStatus: item.status,
            brokerName: item.broker?.name || "-",
            lenderStatus: lender?.lenderStatus || "-",
            sentAt: lender?.sentAt || null,
            createdAt: item.createdAt,
            lenders: item.lenders || [],
          };
        });

        setRows(mappedRows);
        setTotal(json.pagination?.total ?? json.total ?? mappedRows.length);
        setTotalPages(json.pagination?.totalPages || 1);
        setTotalVolume(Number(json.summary?.totalAmount || 0));
        setStatusCounts(json.summary?.statusCounts || {});
        setCountsTotal(
          Number(
            json.summary?.countsTotal ??
              json.pagination?.total ??
              mappedRows.length,
          ),
        );
        setInReviewCount(Number(json.summary?.inReviewCount || 0));
        setApprovedCount(Number(json.summary?.approvedCount || 0));
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        toast.error(err.message || "Something went wrong");
      } finally {
        setLoading(false);
      }
    },
    [currentPage, pageSize, debouncedSearch, statusFilter],
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, statusFilter]);

  const handlePageSizeChange = (value: number) => {
    setPageSize(value);
    setCurrentPage(1);
    try {
      localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(value));
    } catch {
      /* ignore storage errors */
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadSubmissions(controller.signal);
    return () => controller.abort();
  }, [loadSubmissions]);

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;

      if (dropdownRef.current?.contains(target)) return;

      if (
        target instanceof HTMLElement &&
        target.closest("[data-dropdown-trigger]")
      ) {
        return;
      }

      setActiveActionId(null);
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const openRowPreview = (applicationId: string) => {
    openLoanPipelineDetail(navigate, applicationId);
  };

  const hasActiveFilters = Boolean(debouncedSearch || statusFilter);

  const filteredViewLenders = useMemo(() => {
    if (!viewLenders) return [];
    const q = lenderModalQuery.trim().toLowerCase();
    if (!q) return viewLenders;
    return viewLenders.filter((lender) => {
      const name = (lender.lenderName || "").toLowerCase();
      const product = formatLoanType(lender.lenderProduct).toLowerCase();
      const status = formatStatusLabel(lender.lenderStatus).toLowerCase();
      return name.includes(q) || product.includes(q) || status.includes(q);
    });
  }, [viewLenders, lenderModalQuery]);

  return (
    <>
      <PageMeta
        title="Loan Pipeline | Admin"
        description="Review every loan application across the platform"
      />

      <div className="w-full min-w-0 space-y-4 text-text-primary dark:text-slate-100">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="ds-page-title">Loan Pipeline</h1>
            <p className="ds-page-subtitle">
              Review every deal across the platform.
              {countsTotal > 0 ? (
                <>
                  {" "}
                  <span className="font-semibold text-brand-500">
                    {countsTotal}
                  </span>{" "}
                  total application
                  {countsTotal === 1 ? "" : "s"}.
                </>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadSubmissions()}
            disabled={loading}
            className="ds-btn-secondary h-9 px-3 text-xs disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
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
              label: "In Pipeline",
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
                <Search className="pointer-events-none absolute top-1/2 left-3 z-10 h-4 w-4 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-[#4C78F5]" />
                <input
                  placeholder="Search applications…"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-white py-2 pr-9 pl-10 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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

              <button
                type="button"
                onClick={() => loadSubmissions()}
                disabled={loading}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-white px-3 text-sm font-medium text-text-secondary transition hover:bg-surface disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950"
                title="Refresh"
              >
                <RefreshCw
                  size={14}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>
            </div>

            <label className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-text-secondary">
              Rows per page
              <select
                value={pageSize}
                disabled={loading}
                onChange={(event) =>
                  handlePageSizeChange(Number(event.target.value))
                }
                className="h-10 cursor-pointer rounded-xl border border-border bg-white px-3 text-sm font-semibold text-text-primary outline-none transition focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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
                      ? "bg-[#4C78F5] text-white"
                      : "border border-border bg-white text-text-secondary hover:border-[#4C78F5]/40 hover:text-[#4C78F5] dark:border-slate-700 dark:bg-slate-950"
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
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("");
                }}
                className="ml-1 shrink-0 text-xs font-semibold text-[#4C78F5] hover:underline"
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
                    "Broker",
                    "Stage",
                    "Lenders",
                    "Received",
                    "Action",
                  ].map((label) => (
                    <th
                      key={label}
                      className={`${label === "Action" ? "!text-right" : ""} ${
                        WIDE_ONLY_COLUMNS.includes(label)
                          ? "hidden xl:table-cell"
                          : ""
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
                            cell === 1 || cell === 6
                              ? "hidden xl:table-cell"
                              : undefined
                          }
                        >
                          <div className="h-4 animate-pulse rounded bg-surface dark:bg-slate-800" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : rows.length > 0 ? (
                  rows.map((row) => {
                    const programLabel = formatLoanType(row.loanType);
                    const programMissing = !row.loanType || programLabel === "—";
                    const brokerLabel =
                      !row.brokerName || row.brokerName === "-"
                        ? ""
                        : row.brokerName;
                    const received = formatShortDate(row.createdAt);

                    return (
                      <tr
                        key={row.applicationId}
                        className="cursor-pointer"
                        onClick={() => openRowPreview(row.applicationId)}
                      >
                        <td
                          title={`${row.borrowerName || "Untitled"} · ${row.applicationNumber || ""}`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#4C78F5] text-[11px] font-bold tracking-wide text-white">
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
                              {!programMissing ? (
                                <p className="mt-0.5 truncate text-[11px] lowercase text-text-secondary xl:hidden">
                                  {programLabel}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </td>

                        <td
                          className="hidden xl:table-cell"
                          title={programMissing ? undefined : programLabel}
                        >
                          {programMissing ? (
                            <span className="text-[12px] font-medium italic text-text-secondary/70">
                              Not set
                            </span>
                          ) : (
                            <span className="inline-flex max-w-[180px] truncate rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium lowercase text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {programLabel}
                            </span>
                          )}
                        </td>

                        <td>
                          <span className="ds-table-amount">
                            {formatCompactAmount(row.amount)}
                          </span>
                        </td>

                        <td title={brokerLabel || undefined}>
                          {brokerLabel ? (
                            <span className="block max-w-[160px] truncate text-[13px] font-medium text-text-primary">
                              {brokerLabel}
                            </span>
                          ) : (
                            <span className="text-[12px] font-medium italic text-text-secondary/70">
                              Not set
                            </span>
                          )}
                        </td>

                        <td>
                          <span
                            className={`inline-flex max-w-full items-center truncate rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${getStatusColor(row.applicationStatus)}`}
                            title={formatStatusLabel(row.applicationStatus)}
                          >
                            {formatStatusLabel(row.applicationStatus)}
                          </span>
                        </td>

                        <td
                          onClick={(event) => {
                            if (row.lenders.length) event.stopPropagation();
                          }}
                        >
                          {row.lenders.length === 0 ? (
                            <span className="text-[12px] font-medium italic text-text-secondary/70">
                              Not sent
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setLenderModalQuery("");
                                setViewLenders(row.lenders);
                              }}
                              className="flex min-w-0 items-center gap-1.5 text-left"
                              title={
                                row.lenders.length === 1
                                  ? row.lenders[0].lenderName
                                  : row.lenders
                                      .map((lender) => lender.lenderName)
                                      .join(", ")
                              }
                            >
                              <Building2 className="h-3.5 w-3.5 shrink-0 text-[#4C78F5]" />
                              <span className="max-w-[140px] truncate text-[13px] font-medium text-text-primary">
                                {row.lenders[0].lenderName || "Lender"}
                              </span>
                              {row.lenders.length > 1 ? (
                                <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#4C78F5]/10 px-1.5 text-[10px] font-semibold text-[#4C78F5]">
                                  +{row.lenders.length - 1}
                                </span>
                              ) : null}
                            </button>
                          )}
                        </td>

                        <td className="ds-table-muted hidden whitespace-nowrap xl:table-cell">
                          {received === "—" ? (
                            <span className="italic text-text-secondary/70">
                              —
                            </span>
                          ) : (
                            received
                          )}
                        </td>

                        <td
                          className="text-right"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="inline-flex shrink-0 items-center justify-end">
                            <button
                              type="button"
                              title="More actions"
                              data-id={row.applicationId}
                              data-dropdown-trigger
                              onClick={(event) => {
                                event.stopPropagation();
                                const rect =
                                  event.currentTarget.getBoundingClientRect();
                                setDropdownPos({
                                  top: rect.bottom + 4,
                                  left: rect.right - 220,
                                });
                                setActiveActionId(
                                  activeActionId === row.applicationId
                                    ? null
                                    : row.applicationId,
                                );
                              }}
                              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-text-secondary transition hover:bg-surface ${
                                activeActionId === row.applicationId
                                  ? "border-[#4C78F5]/30 bg-[#4C78F5]/8 text-[#4C78F5]"
                                  : ""
                              }`}
                            >
                              <MoreHorizontal size={16} />
                            </button>
                          </div>

                          {activeActionId === row.applicationId &&
                            createPortal(
                              <div
                                ref={dropdownRef}
                                style={{
                                  position: "fixed",
                                  top: dropdownPos.top,
                                  left: dropdownPos.left,
                                }}
                                onMouseDown={(event) => event.stopPropagation()}
                                className="z-[9999] w-[220px] overflow-hidden rounded-xl border border-border bg-white py-1 shadow-none dark:border-slate-700 dark:bg-slate-950"
                              >
                                <button
                                  type="button"
                                  onMouseDown={(event) => event.preventDefault()}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setActiveActionId(null);
                                    openRowPreview(row.applicationId);
                                  }}
                                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium whitespace-nowrap text-text-primary transition hover:bg-brand-50 hover:text-brand-600"
                                >
                                  <Eye
                                    size={15}
                                    className="h-[15px] w-[15px] shrink-0 text-brand-500"
                                  />
                                  <span className="min-w-0 flex-1 truncate text-left">
                                    Open Application
                                  </span>
                                </button>
                                {row.lenders.length > 0 ? (
                                  <button
                                    type="button"
                                    onMouseDown={(event) =>
                                      event.preventDefault()
                                    }
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      setActiveActionId(null);
                                      setLenderModalQuery("");
                                      setViewLenders(row.lenders);
                                    }}
                                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium whitespace-nowrap text-text-primary transition hover:bg-brand-50 hover:text-brand-600"
                                  >
                                    <Building2
                                      size={15}
                                      className="h-[15px] w-[15px] shrink-0 text-brand-500"
                                    />
                                    <span className="min-w-0 flex-1 truncate text-left">
                                      View Lenders
                                    </span>
                                  </button>
                                ) : null}
                              </div>,
                              document.body,
                            )}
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
                            : "No applications in the pipeline yet"}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                          {hasActiveFilters
                            ? "Try another search term or clear the active filter."
                            : "Applications will appear here once brokers submit them."}
                        </p>
                        {hasActiveFilters ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchTerm("");
                              setStatusFilter("");
                            }}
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
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <p className="text-xs text-text-secondary">
                    Showing{" "}
                    <span className="font-semibold text-text-primary dark:text-white">
                      {(currentPage - 1) * pageSize + 1}–
                      {Math.min(currentPage * pageSize, total)}
                    </span>{" "}
                    of {total}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="hidden text-xs text-text-secondary sm:inline">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage === 1 || loading}
                    onClick={() =>
                      setCurrentPage((page) => Math.max(page - 1, 1))
                    }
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

      {viewLenders &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm dark:bg-black/70">
            <div className="flex max-h-[min(85vh,640px)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800 sm:px-5">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">
                    Lenders
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {viewLenders.length} lender
                    {viewLenders.length === 1 ? "" : "s"} on this application
                    {lenderModalQuery.trim()
                      ? ` · ${filteredViewLenders.length} shown`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLenderModalQuery("");
                    setViewLenders(null);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  aria-label="Close"
                  title="Close"
                >
                  <X size={16} />
                </button>
              </div>

              {viewLenders.length > 4 ? (
                <div className="shrink-0 border-b border-slate-100 px-4 py-2.5 dark:border-slate-800 sm:px-5">
                  <div className="relative">
                    <Search
                      size={14}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="search"
                      value={lenderModalQuery}
                      onChange={(e) => setLenderModalQuery(e.target.value)}
                      placeholder="Search lender, product, or status…"
                      className="h-10 w-full rounded-xl border border-border bg-white py-2 pl-9 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-text-secondary/70 focus:border-[#4C78F5]/50 focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                </div>
              ) : null}

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5">
                {viewLenders.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    No lenders assigned.
                  </p>
                ) : filteredViewLenders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                    <SearchX size={22} className="text-slate-400" />
                    <p className="text-sm text-slate-500">
                      No lenders match “{lenderModalQuery.trim()}”.
                    </p>
                    <button
                      type="button"
                      onClick={() => setLenderModalQuery("")}
                      className="text-xs font-semibold text-[#4C78F5] hover:underline dark:text-blue-400"
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {filteredViewLenders.map((lender) => (
                      <div
                        key={lender.lenderOrgId}
                        className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/40"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#4C78F5]/10 text-[#4C78F5] dark:bg-[#4C78F5]/20 dark:text-[#6B8DF6]">
                            <Building2 className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className="truncate font-semibold text-slate-900 dark:text-slate-100"
                              title={lender.lenderName}
                            >
                              {lender.lenderName || "Lender"}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {formatLoanType(lender.lenderProduct)}
                            </p>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ring-inset ${getStatusColor(lender.lenderStatus)}`}
                              >
                                {formatStatusLabel(lender.lenderStatus)}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                Sent {formatShortDate(lender.sentAt)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
