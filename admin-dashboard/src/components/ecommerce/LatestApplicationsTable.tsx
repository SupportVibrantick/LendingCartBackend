import {
  ArrowRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Search,
  SearchX,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { adminFetch } from "../../lib/adminApi";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { openLoanPipelineDetail } from "../../lib/loanPipelineNavigation";

type LatestApplication = {
  id: string;
  applicationNumber?: string;
  brokerName?: string | null;
  clientName?: string | null;
  product?: string | null;
  status?: string;
  amount?: number | string | null;
  createdAt?: string;
  lenderCount?: number;
  lenderNames?: string[];
};

type LatestApplicationsResponse = {
  success: boolean;
  data: LatestApplication[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

const ROWS_PER_PAGE = 8;
const TABLE_COLUMNS = 7;

const US_SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  month: "2-digit",
  day: "2-digit",
  year: "2-digit",
});

function formatUsDate(value?: string | null) {
  if (!value?.trim()) return "—";
  const trimmed = value.trim();
  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (iso && !trimmed.includes("T") && !trimmed.includes(" ")) {
    return `${iso[2]}/${iso[3]}/${iso[1].slice(-2)}`;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? "—" : US_SHORT_DATE.format(parsed);
}

const PRODUCT_LABELS: Record<string, string> = {
  FIX_AND_FLIP_LOAN_1_TO_4_UNITS: "Fix & Flip (1–4 Units)",
  FIX_AND_FLIP: "Fix & Flip",
  DSCR_LOAN_1_TO_4_UNITS: "DSCR (1–4 Units)",
  DSCR_LOAN: "DSCR",
  CONSTRUCTION_LOAN_1_TO_4_UNITS: "Construction (1–4 Units)",
  CONSTRUCTION_LOAN: "Construction",
  BRIDGE_LOAN_1_TO_4_UNITS: "Bridge (1–4 Units)",
  BRIDGE_LOAN: "Bridge",
  EQUIPMENT_FINANCE: "Equipment Finance",
  SBA_EXPRESS: "SBA Express",
};

function getInitials(name?: string | null) {
  if (!name?.trim()) return "N/A";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function LatestApplicationsTable({
  showToolbar = true,
}: {
  showToolbar?: boolean;
}) {
  const navigate = useNavigate();
  const [applications, setApplications] = useState<LatestApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const [currentPage, setCurrentPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const loadApplications = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setLoading(true);
        const params = new URLSearchParams({
          page: String(currentPage),
          limit: String(ROWS_PER_PAGE),
        });
        if (debouncedSearch) params.set("search", debouncedSearch);

        const json = await adminFetch<LatestApplicationsResponse>(
          `/admin/stats/latest-applications?${params.toString()}`,
          { signal },
        );

        setApplications(Array.isArray(json.data) ? json.data : []);
        setTotal(Number(json.pagination?.total ?? 0));
        setTotalPages(Math.max(1, Number(json.pagination?.totalPages) || 1));
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (
          err &&
          typeof err === "object" &&
          "name" in err &&
          (err as { name?: string }).name === "AbortError"
        ) {
          return;
        }
        console.error(err);
        setApplications([]);
        setTotal(0);
        setTotalPages(1);
      } finally {
        setLoading(false);
      }
    },
    [currentPage, debouncedSearch],
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  useEffect(() => {
    const controller = new AbortController();
    loadApplications(controller.signal);
    return () => controller.abort();
  }, [loadApplications]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const showingFrom = total === 0 ? 0 : (currentPage - 1) * ROWS_PER_PAGE + 1;
  const showingTo = Math.min(currentPage * ROWS_PER_PAGE, total);
  const hasSearch = Boolean(debouncedSearch);

  const getStatusStyle = (status?: string) => {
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
  };

  const formatProduct = (product?: string | null) => {
    if (!product) return "—";
    if (PRODUCT_LABELS[product]) return PRODUCT_LABELS[product];
    return product
      .replace(/_/g, " ")
      .toLowerCase()
      .replace(/\b\w/g, (character) => character.toUpperCase());
  };

  const formatStatus = (status?: string | null) => {
    if (!status) return "Unknown";
    return status
      .replace(/^LENDER_/, "")
      .replace(/^AUTO_/, "")
      .replace(/_/g, " ")
      .toUpperCase();
  };

  const formatAmount = (amount?: number | string | null) => {
    const value = Number(amount) || 0;
    if (!Number.isFinite(value) || value <= 0) return "$0";
    if (value >= 1e9) return `$${(value / 1e9).toFixed(1).replace(/\.0$/, "")}B`;
    if (value >= 1e6) return `$${(value / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
    if (value >= 1e3) return `$${(value / 1e3).toFixed(1).replace(/\.0$/, "")}K`;
    return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  };

  const visiblePages = (() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
    return Array.from({ length: 5 }, (_, i) => start + i);
  })();

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
      {showToolbar ? (
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <FileText className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[16px] font-semibold text-text-primary dark:text-white">
                Latest applications
              </h3>
              <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-600">
                {loading && applications.length === 0 ? "…" : total}
              </span>
            </div>
            <p className="text-[13px] text-text-secondary">
              {loading
                ? "Loading recent applications…"
                : hasSearch
                  ? `${total} matching “${debouncedSearch}”`
                  : "Recently submitted loan requests"}
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#4C78F5]/50" />
          <input
            type="text"
            placeholder="Search applications..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-xl border border-[#4C78F5]/20 bg-white py-2 pl-9 pr-9 text-sm outline-none transition focus:border-[#4C78F5] focus:ring-2 focus:ring-[#4C78F5]/15 dark:border-[#4C78F5]/40 dark:bg-gray-950 dark:text-white"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-[#4C78F5]/10 hover:text-[#4C78F5]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="ds-table min-w-[900px] w-full">
          <thead>
            <tr>
              {[
                "Deal",
                "Program",
                "Amount",
                "Lender",
                "Stage",
                "Received",
                "Portal",
              ].map((label) => (
                <th
                  key={label}
                  className={label === "Portal" ? "!text-right" : undefined}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {loading && applications.length === 0 ? (
              Array.from({ length: ROWS_PER_PAGE }).map((_, index) => (
                <tr key={index}>
                  {Array.from({ length: TABLE_COLUMNS }).map((__, cell) => (
                    <td key={cell}>
                      <div className="h-4 animate-pulse rounded bg-surface dark:bg-slate-800" />
                    </td>
                  ))}
                </tr>
              ))
            ) : applications.length === 0 ? (
              <tr>
                <td colSpan={TABLE_COLUMNS} className="px-6 py-14 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#4C78F5]/10 text-[#4C78F5]">
                    <SearchX className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold text-text-primary dark:text-white">
                    {hasSearch ? "No matching applications" : "No applications yet"}
                  </p>
                  <p className="mt-1.5 text-xs text-text-secondary">
                    {hasSearch
                      ? "Try a different search term."
                      : "Recent loan requests will show up here."}
                  </p>
                  {hasSearch ? (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-600"
                    >
                      Clear search
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate("/loan-pipeline")}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-600"
                    >
                      Open pipeline
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              applications.map((app) => (
                <tr
                  key={app.id}
                  className="cursor-pointer"
                  onClick={() => openLoanPipelineDetail(navigate, app.id)}
                >
                  <td
                    title={`${app.clientName || "N/A"} · ${app.applicationNumber || ""}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#4C78F5] text-[11px] font-bold tracking-wide text-white">
                        {getInitials(app.clientName || "N/A")}
                      </span>
                      <div className="min-w-0">
                        <p className="ds-table-title">
                          {app.clientName || "N/A"}
                        </p>
                        <p className="ds-table-meta">
                          {app.applicationNumber || (
                            <span className="italic text-text-secondary/70">
                              Not provided
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td title={formatProduct(app.product)}>
                    {!app.product ? (
                      <span className="text-[12px] font-medium italic text-text-secondary/70">
                        Not set
                      </span>
                    ) : (
                      <span className="inline-flex max-w-[180px] truncate rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium lowercase text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {formatProduct(app.product).toLowerCase()}
                      </span>
                    )}
                  </td>

                  <td>
                    <span className="ds-table-amount">
                      {formatAmount(app.amount)}
                    </span>
                  </td>

                  <td>
                    {(app.lenderCount ?? 0) > 0 || app.lenderNames?.length ? (
                      <div
                        className="flex min-w-0 items-center gap-1.5"
                        title={
                          app.lenderNames?.length
                            ? app.lenderNames.join(", ")
                            : undefined
                        }
                      >
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-[#4C78F5]" />
                        <span className="truncate text-[13px] font-medium text-text-primary">
                          {app.lenderNames?.[0] ||
                            `${app.lenderCount ?? 0} lenders`}
                        </span>
                        {(app.lenderCount ?? 0) > 1 ? (
                          <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#4C78F5]/10 px-1.5 text-[10px] font-semibold text-[#4C78F5]">
                            +{(app.lenderCount ?? 1) - 1}
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <span className="text-[12px] font-medium italic text-text-secondary/70">
                        Not sent
                      </span>
                    )}
                  </td>

                  <td>
                    <span
                      className={`inline-flex max-w-full items-center truncate rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase ring-1 ring-inset ${getStatusStyle(
                        app.status || "",
                      )}`}
                    >
                      {formatStatus(app.status)}
                    </span>
                  </td>

                  <td className="ds-table-muted whitespace-nowrap">
                    {formatUsDate(app.createdAt)}
                  </td>

                  <td
                    className="!text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      title="Open application"
                      aria-label={`Open ${app.applicationNumber || "application"}`}
                      onClick={() => openLoanPipelineDetail(navigate, app.id)}
                      className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#4C78F5] transition hover:text-[#3B66E0] hover:underline"
                    >
                      Open
                      <ExternalLink size={13} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showToolbar && total > 0 ? (
        <div className="flex flex-col gap-3 border-t border-border px-5 py-3.5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between lg:px-6">
          <p className="text-sm text-[#4C78F5]/80 dark:text-[#8AA6F8]/80">
            Showing{" "}
            <span className="font-semibold text-[#4C78F5] dark:text-[#8AA6F8]">
              {showingFrom}–{showingTo}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-[#4C78F5] dark:text-[#8AA6F8]">
              {total}
            </span>{" "}
            results
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1 || loading}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#4C78F5]/20 bg-white px-2.5 text-xs font-semibold text-[#4C78F5] transition hover:bg-[#4C78F5]/5 disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#4C78F5]/40 dark:bg-gray-950 dark:text-[#8AA6F8]"
            >
              <ChevronLeft size={16} />
              Prev
            </button>

            {visiblePages.map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                disabled={loading}
                className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2.5 text-xs font-semibold transition ${
                  currentPage === page
                    ? "bg-[#4C78F5] text-white shadow-sm"
                    : "border border-[#4C78F5]/20 text-[#4C78F5] hover:bg-[#4C78F5]/5 dark:border-[#4C78F5]/40 dark:text-[#8AA6F8] dark:hover:bg-[#4C78F5]/15"
                }`}
              >
                {page}
              </button>
            ))}

            <button
              type="button"
              onClick={() =>
                setCurrentPage((p) => Math.min(p + 1, totalPages))
              }
              disabled={currentPage >= totalPages || loading}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#4C78F5]/20 bg-white px-2.5 text-xs font-semibold text-[#4C78F5] transition hover:bg-[#4C78F5]/5 disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#4C78F5]/40 dark:bg-gray-950 dark:text-[#8AA6F8]"
            >
              Next
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
