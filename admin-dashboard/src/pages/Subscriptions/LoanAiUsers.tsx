import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  FiClock,
  FiExternalLink,
  FiRefreshCw,
  FiUserCheck,
  FiUsers,
} from "react-icons/fi";
import SubscriptionNav from "../../components/subscriptions/SubscriptionNav";
import {
  FilterBar,
  PaginationBar,
  SearchField,
  StatCard,
  StatGrid,
  StatusBadge,
  SubscriptionPageHeader,
  SubscriptionPageShell,
  SUBSCRIPTION_TABLE_TH,
  TableCard,
  TableEmptyRow,
  TableSkeleton,
  toolbarSelectClass,
} from "../../components/subscriptions/SubscriptionUi";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import {
  fetchLoanAiUsers,
  fetchLoanAiUserStats,
  formatDate,
  formatUserName,
  type LoanAiUserRow,
  type LoanAiUserStats,
} from "../../lib/loanAiUsersApi";
import { getPackageCodeLabel } from "../../lib/packageDisplay";
import { openSubscriberDetail } from "../../lib/subscriberNavigation";

const COLUMNS = [
  { label: "User", width: "26%" },
  { label: "Registered", width: "14%" },
  { label: "Last login", width: "14%" },
  { label: "Status", width: "11%" },
  { label: "Plan", width: "14%" },
  { label: "Add-ons", width: "9%" },
  { label: "Actions", width: "12%" },
];

const NOT_SET = (text: string) => (
  <span className="text-[12px] font-medium italic text-text-secondary/70">
    {text}
  </span>
);

export default function LoanAiUsers() {
  const navigate = useNavigate();

  const [rows, setRows] = useState<LoanAiUserRow[]>([]);
  const [stats, setStats] = useState<LoanAiUserStats>({
    total: 0,
    subscribed: 0,
    pending: 0,
  });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 15;

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterStatus]);

  const loadStats = useCallback(async () => {
    const json = await fetchLoanAiUserStats();
    if (json.success && json.data) setStats(json.data);
  }, []);

  const fetchRows = useCallback(async () => {
    try {
      setLoading(true);
      const json = await fetchLoanAiUsers({
        page,
        limit,
        search: debouncedSearch || undefined,
        hasSubscription: filterStatus
          ? (filterStatus as "true" | "false")
          : undefined,
      });
      if (!json.success) {
        toast.error(json.message || "Failed to load Loan AI users");
        return;
      }
      setRows(json.data || []);
      setTotal(json.meta?.total || 0);
      if (json.meta?.page) setPage(json.meta.page);
    } catch {
      toast.error("Failed to load Loan AI users");
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, filterStatus, limit]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  useEffect(() => {
    loadStats();
  }, [loadStats, rows.length]);

  const totalPages = Math.ceil(total / limit);

  const refreshAll = async () => {
    await Promise.all([fetchRows(), loadStats()]);
  };

  return (
    <SubscriptionPageShell>
      <SubscriptionPageHeader
        title="Loan AI Signups"
        description="Users who registered on the Loan AI marketing site — before and after subscription."
        actions={
          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={loading}
            className="ds-btn-secondary h-9 px-3 text-xs disabled:opacity-60"
          >
            <FiRefreshCw
              size={14}
              className={loading ? "animate-spin" : undefined}
            />
            Refresh
          </button>
        }
      />

      <SubscriptionNav />

      <StatGrid>
        <StatCard
          label="Total signups"
          value={stats.total}
          icon={<FiUsers size={14} />}
          tone="brand"
        />
        <StatCard
          label="Subscribed"
          value={stats.subscribed}
          icon={<FiUserCheck size={14} />}
          tone="success"
        />
        <StatCard
          label="Registered only"
          value={stats.pending}
          icon={<FiClock size={14} />}
          tone="warning"
        />
      </StatGrid>

      <TableCard>
        <FilterBar embedded>
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Search by name or email…"
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className={`${toolbarSelectClass} lg:ml-auto`}
          >
            <option value="">All users</option>
            <option value="true">Subscribed</option>
            <option value="false">Registered only</option>
          </select>
        </FilterBar>

        <div className="w-full overflow-x-auto">
          <table className={`ds-table w-full table-fixed ${SUBSCRIPTION_TABLE_TH}`}>
            <colgroup>
              {COLUMNS.map((col) => (
                <col key={col.label} style={{ width: col.width }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {COLUMNS.map((col) => (
                  <th
                    key={col.label}
                    className={col.label === "Actions" ? "text-right!" : undefined}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0 ? (
                <TableSkeleton columns={COLUMNS.length} />
              ) : rows.length === 0 ? (
                <TableEmptyRow
                  colSpan={COLUMNS.length}
                  icon={<FiUsers size={20} />}
                  title={
                    debouncedSearch
                      ? "No users match your search"
                      : "No Loan AI registrations yet"
                  }
                  description={
                    debouncedSearch
                      ? "Try a different name or email."
                      : "New signups from the marketing site will show up here."
                  }
                />
              ) : (
                rows.map((row) => {
                  const addOnCount = Array.isArray(
                    row.subscription?.purchasedAddOns,
                  )
                    ? row.subscription.purchasedAddOns.length
                    : 0;
                  const name = formatUserName(row);

                  return (
                    <tr key={row.id}>
                      <td title={`${name} · ${row.email}`}>
                        <div className="flex items-center gap-3">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-500 text-[11px] font-bold tracking-wide text-white">
                            {name.charAt(0).toUpperCase() || "U"}
                          </span>
                          <div className="min-w-0">
                            <p className="ds-table-title">{name}</p>
                            <p className="ds-table-meta">{row.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="ds-table-muted whitespace-nowrap">
                        {formatDate(row.createdAt)}
                      </td>
                      <td className="ds-table-muted whitespace-nowrap">
                        {row.lastLoginAt
                          ? formatDate(row.lastLoginAt)
                          : NOT_SET("Never logged in")}
                      </td>
                      <td>
                        {row.hasBrokerSubscription ? (
                          <StatusBadge
                            status={row.subscription?.status || "ACTIVE"}
                          />
                        ) : (
                          <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                            Registered
                          </span>
                        )}
                      </td>
                      <td>
                        {row.subscription?.package ? (
                          <div className="min-w-0">
                            <p className="ds-table-title font-medium">
                              {row.subscription.package.name}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
                              {getPackageCodeLabel(
                                row.subscription.package.code,
                              )}
                            </p>
                          </div>
                        ) : (
                          NOT_SET("No plan")
                        )}
                      </td>
                      <td>
                        {addOnCount > 0 ? (
                          <span className="inline-flex rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">
                            {addOnCount} add-on{addOnCount === 1 ? "" : "s"}
                          </span>
                        ) : (
                          NOT_SET("None")
                        )}
                      </td>
                      <td className="text-right">
                        {row.organization?.id ? (
                          <button
                            type="button"
                            onClick={() =>
                              openSubscriberDetail(
                                navigate,
                                row.organization!.id,
                              )
                            }
                            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-text-secondary transition hover:border-brand-500/30 hover:bg-brand-50 hover:text-brand-600"
                          >
                            View
                            <FiExternalLink size={12} />
                          </button>
                        ) : (
                          NOT_SET("No organization")
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          embedded
          page={page}
          totalPages={totalPages}
          total={total}
          limit={limit}
          noun="users"
          onPageChange={setPage}
        />
      </TableCard>
    </SubscriptionPageShell>
  );
}
