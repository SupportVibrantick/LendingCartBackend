import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import Swal from "sweetalert2";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiDollarSign,
  FiFileText,
  FiRefreshCw,
} from "react-icons/fi";
import { useAdminPermissions } from "../../context/AdminPermissionsContext";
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
  fetchInvoices,
  formatPrice,
  markInvoicePaid,
  type InvoiceStatus,
  type SubscriptionInvoice,
} from "../../lib/subscriptionApi";
import { openSubscriberDetail } from "../../lib/subscriberNavigation";

const COLUMNS = [
  { label: "Invoice", width: "15%" },
  { label: "Broker", width: "21%" },
  { label: "Plan", width: "12%" },
  { label: "Amount", width: "11%" },
  { label: "Cycle", width: "9%" },
  { label: "Status", width: "11%" },
  { label: "Due", width: "11%" },
  { label: "Action", width: "10%" },
];

const NOT_SET = (text: string) => (
  <span className="text-[12px] font-medium italic text-text-secondary/70">
    {text}
  </span>
);

function isOverdue(inv: SubscriptionInvoice) {
  if (inv.status !== "PENDING") return false;
  return new Date(inv.dueDate).getTime() < Date.now();
}

export default function SubscriptionInvoices() {
  const navigate = useNavigate();
  const { can } = useAdminPermissions();
  const canManage = can("MANAGE_SUBSCRIPTION_INVOICES");

  const [invoices, setInvoices] = useState<SubscriptionInvoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | "">("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const limit = 20;

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter]);

  const fetchRows = useCallback(async () => {
    try {
      setLoading(true);
      const json = await fetchInvoices({
        page,
        limit,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
      });
      if (!json.success) {
        toast.error(json.message || "Failed to load invoices");
        return;
      }
      setInvoices(json.data || []);
      setTotal(json.meta?.total || 0);
      if (json.meta?.page) setPage(json.meta.page);
    } catch {
      toast.error("Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, limit]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  const totalPages = Math.ceil(total / limit);

  const pageStats = useMemo(() => {
    const pending = invoices.filter((i) => i.status === "PENDING");
    const paid = invoices.filter((i) => i.status === "PAID");
    const overdue = pending.filter(isOverdue);
    const pendingAmount = pending.reduce(
      (sum, i) => sum + Number(i.amount || 0),
      0,
    );
    return {
      pending: pending.length,
      paid: paid.length,
      overdue: overdue.length,
      pendingAmount,
    };
  }, [invoices]);

  const handleMarkPaid = async (id: string, invoiceNumber: string) => {
    const result = await Swal.fire({
      title: "Mark invoice as paid?",
      text: `${invoiceNumber} will be marked PAID.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#059669",
      confirmButtonText: "Mark Paid",
    });
    if (!result.isConfirmed) return;

    try {
      setMarkingId(id);
      const json = await markInvoicePaid(id);
      if (!json.success) {
        toast.error(json.message || "Failed to mark paid");
        return;
      }
      toast.success("Invoice marked as paid");
      fetchRows();
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <SubscriptionPageShell>
      <SubscriptionPageHeader
        title="Subscription Invoices"
        description="View and manage broker subscription invoices."
        actions={
          <button
            type="button"
            onClick={() => void fetchRows()}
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
          label="Pending"
          value={pageStats.pending}
          hint={pageStats.overdue > 0 ? `${pageStats.overdue} overdue` : undefined}
          icon={<FiAlertCircle size={14} />}
          tone="warning"
        />
        <StatCard
          label="Pending amount"
          value={formatPrice(pageStats.pendingAmount)}
          icon={<FiDollarSign size={14} />}
          tone="brand"
        />
        <StatCard
          label="Paid"
          value={pageStats.paid}
          icon={<FiCheckCircle size={14} />}
          tone="success"
        />
      </StatGrid>

      <TableCard>
        <FilterBar embedded>
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Search invoice #, broker, email, or plan…"
          />
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as InvoiceStatus | "")
            }
            className={`${toolbarSelectClass} lg:ml-auto`}
          >
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="PAID">Paid</option>
            <option value="DRAFT">Draft</option>
            <option value="FAILED">Failed</option>
            <option value="VOID">Void</option>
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
                    className={col.label === "Action" ? "text-right!" : undefined}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && invoices.length === 0 ? (
                <TableSkeleton columns={COLUMNS.length} />
              ) : invoices.length === 0 ? (
                <TableEmptyRow
                  colSpan={COLUMNS.length}
                  icon={<FiFileText size={20} />}
                  title={
                    debouncedSearch
                      ? "No invoices match your search"
                      : "No invoices found"
                  }
                  description={
                    debouncedSearch
                      ? "Try a different invoice number, broker, or plan."
                      : "Invoices appear here when plans are assigned or billed."
                  }
                />
              ) : (
                invoices.map((inv) => {
                  const overdue = isOverdue(inv);
                  const brokerName = inv.organization?.name || "";
                  const initial = (brokerName || "?").charAt(0).toUpperCase();
                  const planName = inv.organizationSubscription?.package?.name;

                  return (
                    <tr
                      key={inv.id}
                      className={overdue ? "bg-rose-50/50" : undefined}
                    >
                      <td title={inv.invoiceNumber}>
                        <p className="ds-table-title font-mono text-xs">
                          {inv.invoiceNumber}
                        </p>
                      </td>
                      <td title={brokerName || undefined}>
                        {inv.organization ? (
                          <button
                            type="button"
                            onClick={() =>
                              openSubscriberDetail(
                                navigate,
                                inv.organization!.id,
                              )
                            }
                            className="flex w-full min-w-0 items-center gap-3 text-left transition hover:opacity-90"
                          >
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-500 text-[11px] font-bold text-white">
                              {initial}
                            </span>
                            <span className="ds-table-title text-brand-600">
                              {inv.organization.name}
                            </span>
                          </button>
                        ) : (
                          NOT_SET("No broker")
                        )}
                      </td>
                      <td title={planName || undefined}>
                        {planName ? (
                          <span className="block truncate text-[13px] font-medium text-text-primary">
                            {planName}
                          </span>
                        ) : (
                          NOT_SET("No plan")
                        )}
                      </td>
                      <td>
                        <span className="ds-table-amount">
                          {formatPrice(inv.amount)}
                        </span>
                      </td>
                      <td className="ds-table-muted">
                        {inv.billingCycle === "YEARLY" ? "Yearly" : "Monthly"}
                      </td>
                      <td>
                        <StatusBadge status={inv.status} />
                        {overdue ? (
                          <p className="mt-1 text-[11px] font-semibold text-rose-600">
                            Overdue
                          </p>
                        ) : null}
                      </td>
                      <td className="ds-table-muted whitespace-nowrap">
                        <div>{new Date(inv.dueDate).toLocaleDateString()}</div>
                        {inv.paidAt ? (
                          <div className="text-[11px] font-medium text-emerald-600">
                            Paid {new Date(inv.paidAt).toLocaleDateString()}
                          </div>
                        ) : null}
                      </td>
                      <td className="text-right">
                        {canManage && inv.status === "PENDING" ? (
                          <button
                            type="button"
                            disabled={markingId === inv.id}
                            onClick={() =>
                              handleMarkPaid(inv.id, inv.invoiceNumber)
                            }
                            className="inline-flex h-8 items-center justify-center whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-600 hover:text-white disabled:opacity-50"
                          >
                            {markingId === inv.id ? "Saving…" : "Mark Paid"}
                          </button>
                        ) : (
                          NOT_SET("No action")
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
          noun="invoices"
          onPageChange={setPage}
        />
      </TableCard>
    </SubscriptionPageShell>
  );
}
