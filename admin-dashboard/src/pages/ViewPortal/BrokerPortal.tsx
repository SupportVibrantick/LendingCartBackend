import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  BadgeCheck,
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LayoutGrid,
  Loader2,
  Mail,
  Phone,
  RefreshCcw,
  Search,
  SearchX,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const BROKER_URI = import.meta.env.VITE_BROKER_URI || "http://localhost:5174";
const SEARCH_DEBOUNCE_MS = 350;
const PAGE_SIZE_OPTIONS = [5, 8, 10, 20] as const;

const api = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("admin_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

type Broker = {
  organizationId: string;
  name: string;
  profileImage: string | null;
  adminEmail: string | null;
  adminName?: string | null;
  phone?: string | null;
  status?: string | null;
  createdAt?: string | null;
  lastLoginAt?: string | null;
  planName?: string | null;
  subscriptionStatus?: string | null;
  billingCycle?: string | null;
};

type ListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

const TH =
  "[&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700!";

const formatDate = (value?: string | null) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const humanize = (value?: string | null) =>
  value
    ? value
        .toLowerCase()
        .split("_")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ")
    : "";

const subscriptionTone = (status?: string | null) => {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-50 text-emerald-600 ring-emerald-200";
    case "TRIAL":
      return "bg-sky-50 text-sky-600 ring-sky-200";
    case "PENDING":
      return "bg-amber-50 text-amber-600 ring-amber-200";
    case "PAST_DUE":
    case "FAILED":
      return "bg-rose-50 text-rose-600 ring-rose-200";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
};

const buildPageList = (current: number, total: number): (number | "…")[] => {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | "…")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("…");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("…");
  pages.push(total);
  return pages;
};

const ImpersonateBrokers = () => {
  const [brokers, setBrokers] = useState<Broker[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [enteringId, setEnteringId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, pageSize]);

  const fetchBrokers = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const res = await api.get("/admin/impersonate/brokers", {
        params: {
          page: currentPage,
          limit: pageSize,
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
        },
        signal: controller.signal,
      });

      const meta = (res.data?.meta || {}) as Partial<ListMeta>;
      const nextTotal = Number(meta.total) || 0;
      const nextTotalPages = Math.max(1, Number(meta.totalPages) || 1);

      setBrokers(Array.isArray(res.data?.data) ? res.data.data : []);
      setTotal(nextTotal);
      setTotalPages(nextTotalPages);

      if (currentPage > nextTotalPages) {
        setCurrentPage(nextTotalPages);
      }
    } catch (err: any) {
      if (axios.isCancel?.(err) || err?.code === "ERR_CANCELED") return;
      console.error("Failed to fetch brokers", err);
      toast.error("Failed to load broker portals.");
      setBrokers([]);
      setTotal(0);
      setTotalPages(1);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [currentPage, pageSize, debouncedSearch]);

  useEffect(() => {
    fetchBrokers();
    return () => abortRef.current?.abort();
  }, [fetchBrokers]);

  const handleViewPortal = async (orgId: string) => {
    const newTab = window.open("about:blank", "_blank");
    setEnteringId(orgId);

    try {
      const res = await api.post("/admin/auth/impersonate", {
        organizationId: orgId,
      });

      if (res.data?.success) {
        const { token, user } = res.data;
        const encodedUser = encodeURIComponent(JSON.stringify(user));
        const portalUrl = `${BROKER_URI}/impersonate?token=${token}&user=${encodedUser}`;

        if (newTab) {
          newTab.opener = null;
          newTab.location.href = portalUrl;
        } else {
          toast.error(
            "Popup blocked. Allow popups to open the portal in a new tab.",
          );
        }
      } else {
        newTab?.close();
        toast.error("Impersonation failed.");
      }
    } catch (err: any) {
      newTab?.close();
      console.error("Impersonation error", err?.response?.data || err);
      toast.error("Something went wrong while impersonating.");
    } finally {
      setEnteringId(null);
    }
  };

  const rangeStart = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(currentPage * pageSize, total);
  const activeOnPage = brokers.filter((b) => b.status === "ACTIVE").length;
  const subscribedOnPage = brokers.filter(
    (b) => b.subscriptionStatus === "ACTIVE" || b.subscriptionStatus === "TRIAL",
  ).length;

  const stats = [
    {
      label: debouncedSearch ? "Matching brokers" : "Total brokers",
      value: total,
      icon: LayoutGrid,
      iconWrap: "bg-brand-50 text-brand-600",
    },
    {
      label: "Active on page",
      value: activeOnPage,
      icon: BadgeCheck,
      iconWrap: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "With active plan on page",
      value: subscribedOnPage,
      icon: Building2,
      iconWrap: "bg-violet-50 text-violet-600",
    },
  ];

  return (
    <div className="w-full max-w-full space-y-4 overflow-hidden text-text-primary dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white">
            <Building2 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="ds-page-title !text-[22px]">Broker Portal Access</h1>
            <p className="ds-page-subtitle">
              Search broker organizations and open their portal in a new tab to
              review the live experience.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => fetchBrokers()}
          disabled={loading}
          className="ds-btn-secondary h-9 shrink-0 self-start px-3 text-xs disabled:opacity-60 sm:self-auto"
        >
          <RefreshCcw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
          />
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stats.map(({ label, value, icon: Icon, iconWrap }) => (
          <div
            key={label}
            className="flex items-center gap-3 rounded-xl border border-border bg-white px-4 py-3.5 dark:border-slate-700 dark:bg-slate-900"
          >
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconWrap}`}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                {label}
              </p>
              {loading && brokers.length === 0 ? (
                <div className="mt-1 h-6 w-10 animate-pulse rounded bg-surface" />
              ) : (
                <p className="text-xl font-bold tabular-nums leading-tight text-text-primary dark:text-white">
                  {value}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Table card */}
      <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-border p-4 dark:border-slate-800 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-text-primary dark:text-white">
              Broker organizations
            </h2>
            <p className="mt-0.5 text-xs text-text-secondary">
              {total} broker{total === 1 ? "" : "s"}
              {debouncedSearch ? " matching search" : " available"}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
              <input
                type="search"
                placeholder="Search name or email…"
                className="h-10 w-full rounded-xl border border-border bg-white py-2 pl-9 pr-9 text-sm text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-600 dark:bg-slate-800 dark:text-gray-100"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-text-secondary hover:text-text-primary"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            <label className="flex items-center gap-2 self-end text-xs text-text-secondary sm:self-auto">
              Rows per page
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="h-10 rounded-xl border border-border bg-white px-2.5 text-sm font-medium text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                aria-label="Rows per page"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="custom-scrollbar overflow-x-auto">
          <table className={`ds-table w-full table-fixed ${TH}`}>
            <thead>
              <tr>
                <th className="w-[22%]">Organization</th>
                <th className="w-[24%]">Admin contact</th>
                <th className="w-[17%]">Phone &amp; activity</th>
                <th className="w-[15%]">Plan</th>
                <th className="w-[9%]">Status</th>
                <th className="w-[13%] text-right">Action</th>
              </tr>
            </thead>

            <tbody
              className={`divide-y divide-border dark:divide-slate-800 ${
                loading && brokers.length > 0 ? "opacity-60" : ""
              }`}
            >
              {loading && brokers.length === 0 ? (
                Array.from({ length: Math.min(pageSize, 5) }).map((_, i) => (
                  <tr key={`sk-${i}`}>
                    {Array.from({ length: 6 }).map((__, j) => (
                      <td key={j}>
                        <div className="h-4 w-3/4 animate-pulse rounded bg-surface" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : brokers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-14">
                    <div className="flex flex-col items-center justify-center text-center">
                      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-surface text-text-secondary">
                        <SearchX className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-medium text-text-primary">
                        {debouncedSearch
                          ? "No results found"
                          : "No brokers found"}
                      </p>
                      <p className="mt-1 max-w-sm text-sm text-text-secondary">
                        {debouncedSearch
                          ? `Nothing matched "${debouncedSearch}". Try a different name or email.`
                          : "Broker organizations will appear here once available."}
                      </p>
                      {searchQuery ? (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          className="mt-3 text-sm font-medium text-brand-600 hover:underline"
                        >
                          Clear search
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : (
                brokers.map((broker) => {
                  const isEntering = enteringId === broker.organizationId;
                  const joined = formatDate(broker.createdAt);
                  const lastLogin = formatDate(broker.lastLoginAt);
                  const isActive = broker.status === "ACTIVE";
                  return (
                    <tr
                      key={broker.organizationId}
                      className="transition-colors hover:bg-brand-25/60 dark:hover:bg-slate-800/50"
                    >
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-500 text-sm font-bold text-white">
                            {broker.profileImage ? (
                              <img
                                src={`${API_BASE}${broker.profileImage}`}
                                alt={broker.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              (broker.name?.charAt(0) || "?").toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="ds-table-title">
                              {broker.name || "Untitled organization"}
                            </p>
                            <p className="ds-table-meta">
                              {joined ? `Joined ${joined}` : "Join date unavailable"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="min-w-0">
                          <p className="ds-table-title">
                            {broker.adminName || "Admin name not set"}
                          </p>
                          <p className="ds-table-meta flex items-center gap-1.5">
                            <Mail className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {broker.adminEmail || "No email"}
                            </span>
                          </p>
                        </div>
                      </td>

                      <td>
                        <div className="min-w-0">
                          {broker.phone ? (
                            <p className="flex items-center gap-1.5 text-sm text-text-primary dark:text-slate-200">
                              <Phone className="h-3.5 w-3.5 shrink-0 text-text-secondary" />
                              <span className="truncate">{broker.phone}</span>
                            </p>
                          ) : (
                            <p className="ds-table-muted truncate">
                              No phone added
                            </p>
                          )}
                          <p className="ds-table-meta">
                            {lastLogin
                              ? `Last login ${lastLogin}`
                              : "Never logged in"}
                          </p>
                        </div>
                      </td>

                      <td>
                        {broker.planName ? (
                          <div className="min-w-0">
                            <p className="ds-table-title">{broker.planName}</p>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${subscriptionTone(
                                  broker.subscriptionStatus,
                                )}`}
                              >
                                {humanize(broker.subscriptionStatus)}
                              </span>
                              {broker.billingCycle ? (
                                <span className="truncate text-[11px] text-text-secondary">
                                  {humanize(broker.billingCycle)}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        ) : (
                          <span className="ds-table-muted">No plan assigned</span>
                        )}
                      </td>

                      <td>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                            isActive
                              ? "bg-emerald-50 text-emerald-600 ring-emerald-200"
                              : "bg-slate-100 text-slate-600 ring-slate-200"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isActive ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          />
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="text-right">
                        <button
                          type="button"
                          disabled={Boolean(enteringId)}
                          onClick={() =>
                            handleViewPortal(broker.organizationId)
                          }
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-500 px-2.5 py-2 text-xs font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isEntering ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Opening…
                            </>
                          ) : (
                            <>
                              Enter portal
                              <ExternalLink className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {total > 0 ? (
          <div className="flex flex-col gap-3 border-t border-border px-5 py-3.5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-text-secondary">
              Showing{" "}
              <span className="font-medium text-text-primary dark:text-slate-200">
                {rangeStart}–{rangeEnd}
              </span>{" "}
              of{" "}
              <span className="font-medium text-text-primary dark:text-slate-200">
                {total}
              </span>
            </p>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage === 1 || loading}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-sm font-medium text-text-primary transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>

              {buildPageList(currentPage, totalPages).map((page, idx) =>
                page === "…" ? (
                  <span
                    key={`gap-${idx}`}
                    className="px-1 text-sm text-text-secondary"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    disabled={loading}
                    className={`h-8 min-w-8 rounded-lg border px-2.5 text-sm font-medium transition ${
                      page === currentPage
                        ? "border-brand-500 bg-brand-500 text-white"
                        : "border-border bg-white text-text-primary hover:bg-surface dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    }`}
                  >
                    {page}
                  </button>
                ),
              )}

              <button
                type="button"
                onClick={() =>
                  setCurrentPage((p) => Math.min(p + 1, totalPages))
                }
                disabled={currentPage >= totalPages || loading}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-sm font-medium text-text-primary transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default ImpersonateBrokers;
