import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { MdDelete } from "react-icons/md";
import Swal from "sweetalert2";
import {
  Users,
  UserCheck,
  Activity,
  Search,
  SearchX,
  Loader2,
  UserRound,
  Briefcase,
  RefreshCw,
  X,
  Filter,
  MoreVertical,
  RefreshCcw,
  Eye,
  Pencil,
  Plus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";

type GhlSyncStatus = "PENDING" | "SYNCED" | "FAILED" | "SKIPPED";
type LeadStatus =
  | "NEW"
  | "CONTACTED"
  | "QUALIFIED"
  | "NOT_INTERESTED"
  | "CONVERTED";
type SourceFilter =
  | ""
  | "commerciallendingmastery"
  | "clmlandingpage"
  | "loan-ai-book-demo"
  | "Admin";

type Lead = {
  id: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phone?: string;
  company?: string;
  message?: string;
  interestedPlanCode?: string | null;
  interestedPlanName?: string | null;
  status: LeadStatus;
  source: string;
  ghlSyncStatus?: GhlSyncStatus | null;
  ghlContactId?: string | null;
  ghlSyncedAt?: string | null;
  ghlLastError?: string | null;
  createdAt?: string;
  leadType: string;
};

const STATUS_OPTIONS: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "NOT_INTERESTED",
  "CONVERTED",
];

const GHL_OPTIONS: GhlSyncStatus[] = [
  "PENDING",
  "SYNCED",
  "FAILED",
  "SKIPPED",
];

const PAGE_SIZE = 10;

/** Format as 999-999-9999 while typing (max 10 digits). */
function formatPhoneInput(value: string) {
  const digits = String(value || "")
    .replace(/\D/g, "")
    .slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function formatSourceLabel(source: string) {
  switch (source) {
    case "loan-ai-book-demo":
      return "Loan AI Book Demo";
    case "commerciallendingmastery":
      return "Commercial Lending Mastery";
    case "clmlandingpage":
      return "CLM Landing Page";
    case "Admin":
      return "Admin";
    default:
      return source;
  }
}

function statusTone(status: LeadStatus) {
  switch (status) {
    case "NEW":
      return "bg-sky-50 text-sky-700 ring-sky-200";
    case "CONTACTED":
      return "bg-amber-50 text-amber-700 ring-amber-200";
    case "QUALIFIED":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "CONVERTED":
      return "bg-violet-50 text-violet-700 ring-violet-200";
    case "NOT_INTERESTED":
      return "bg-rose-50 text-rose-700 ring-rose-200";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
}

function ghlTone(status?: GhlSyncStatus | null) {
  switch (status) {
    case "SYNCED":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "PENDING":
      return "bg-amber-50 text-amber-700 ring-amber-200";
    case "FAILED":
      return "bg-rose-50 text-rose-700 ring-rose-200";
    case "SKIPPED":
      return "bg-slate-100 text-slate-600 ring-slate-200";
    default:
      return "bg-slate-100 text-slate-500 ring-slate-200";
  }
}

function nameInitials(name: string) {
  const cleaned = name.trim();
  if (!cleaned || cleaned === "N/A") return "?";
  return cleaned
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function formatDateLong(value?: string) {
  if (!value) return "Not available";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Not available";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function buildPageList(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
}

function getAuthHeaders(): Record<string, string> {
  const token = sessionStorage.getItem("admin_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-w-[160px] flex-1 flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-text-primary dark:text-slate-200">
        {label}
      </span>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-border bg-white pl-3 pr-9 text-sm text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          {children}
        </select>
        <svg
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </div>
    </label>
  );
}

export default function AllLeads() {
  const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";

  const [source, setSource] = useState<SourceFilter>("");
  const [statusFilter, setStatusFilter] = useState<"" | LeadStatus>("");
  const [ghlFilter, setGhlFilter] = useState<"" | GhlSyncStatus>("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(false);
  const [rowLoadingId, setRowLoadingId] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [total, setTotal] = useState(0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<"view" | "edit">("view");
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [editForm, setEditForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    company: "",
    message: "",
    interestedPlanCode: "",
    interestedPlanName: "",
    status: "NEW" as LeadStatus,
    syncGhl: false,
  });
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    source: "Admin",
    status: "NEW" as LeadStatus,
    campaign: "",
    company: "",
    message: "",
    interestedPlanCode: "",
    interestedPlanName: "",
    syncGhl: true,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const menuRef = useRef<HTMLDivElement | null>(null);
  const MENU_WIDTH = 188;

  const [stats, setStats] = useState({
    totalLeads: 0,
    convertedLeads: 0,
    newLeads: 0,
  });

  const hasActiveFilters = Boolean(
    source || statusFilter || ghlFilter || debouncedQuery,
  );

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!openMenuId) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest?.("[data-lead-menu-trigger]")) return;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setOpenMenuId(null);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenuId(null);
    };

    const onRepositionClose = () => setOpenMenuId(null);

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onRepositionClose);
    window.addEventListener("scroll", onRepositionClose, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onRepositionClose);
      window.removeEventListener("scroll", onRepositionClose, true);
    };
  }, [openMenuId]);

  function openRowMenu(leadId: string, anchor: HTMLElement) {
    const rect = anchor.getBoundingClientRect();
    const estimatedHeight = 96;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight + 8;

    const top = openUp
      ? Math.max(8, rect.top - estimatedHeight - 4)
      : rect.bottom + 4;
    const left = Math.min(
      Math.max(8, rect.right - MENU_WIDTH),
      window.innerWidth - MENU_WIDTH - 8,
    );

    setMenuPos({ top, left });
    setOpenMenuId((prev) => (prev === leadId ? null : leadId));
  }

  async function fetchLeads(page = 1) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(PAGE_SIZE));
      if (source) params.set("source", source);
      if (statusFilter) params.set("status", statusFilter);
      if (ghlFilter) params.set("ghlSyncStatus", ghlFilter);
      if (debouncedQuery) params.set("q", debouncedQuery);

      const res = await fetch(
        `${API_BASE}/admin/landing-page-leads/leads?${params.toString()}`,
        { headers: getAuthHeaders() },
      );
      if (!res.ok) throw new Error("Failed to load leads");

      const json = await res.json();
      setLeads(json.data || []);
      setCurrentPage(json.meta?.page || page);
      setTotal(json.meta?.total || 0);
    } catch (err) {
      console.error("Leads error:", err);
      toast.error("Failed to load leads");
    } finally {
      setLoading(false);
    }
  }

  async function fetchStats() {
    try {
      const res = await fetch(`${API_BASE}/admin/landing-page-leads/stats`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load stats");
      const json = await res.json();
      const d = json.data;
      setStats({
        totalLeads: d.totalLeads || 0,
        newLeads: d.newLeads || 0,
        convertedLeads: d.convertedLeads || 0,
      });
    } catch (err) {
      console.error("Stats error:", err);
    }
  }

  useEffect(() => {
    setCurrentPage(1);
    fetchLeads(1);
  }, [source, statusFilter, ghlFilter, debouncedQuery]);

  useEffect(() => {
    fetchStats();
  }, []);

  const clearFilters = () => {
    setSource("");
    setStatusFilter("");
    setGhlFilter("");
    setQuery("");
    setDebouncedQuery("");
  };

  async function changeStatus(
    id: string,
    status: LeadStatus,
    leadType: string,
  ) {
    setRowLoadingId(id);
    try {
      const res = await fetch(
        `${API_BASE}/admin/landing-page-leads/leads/status`,
        {
          method: "PATCH",
          headers: getAuthHeaders(),
          body: JSON.stringify({ id, status, leadType }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.message || "Failed to update status");
        return;
      }
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
      fetchStats();
    } catch {
      toast.error("Failed to update status");
    } finally {
      setRowLoadingId(null);
    }
  }

  async function retryGhlSync(id: string, leadType?: string) {
    setRowLoadingId(id);
    try {
      const type =
        leadType ||
        leads.find((l) => l.id === id)?.leadType ||
        editingLead?.leadType ||
        "LOAN_AI_BOOK_DEMO";

      const url =
        type === "ADMIN_MANUAL"
          ? `${API_BASE}/admin/landing-page-leads/crm/manual-leads/${id}/sync-ghl`
          : `${API_BASE}/admin/landing-page-leads/loan-ai-book-demo/${id}/sync-ghl`;

      const res = await fetch(url, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.message || "GHL sync failed");
        return;
      }
      const data = json?.data;
      setLeads((prev) =>
        prev.map((l) =>
          l.id === id
            ? {
                ...l,
                ghlSyncStatus: data?.ghlSyncStatus ?? l.ghlSyncStatus,
                ghlContactId: data?.ghlContactId ?? l.ghlContactId,
                ghlSyncedAt: data?.ghlSyncedAt ?? l.ghlSyncedAt,
                ghlLastError: data?.ghlLastError ?? null,
              }
            : l,
        ),
      );
      setEditingLead((prev) =>
        prev?.id === id
          ? {
              ...prev,
              ghlSyncStatus: data?.ghlSyncStatus ?? prev.ghlSyncStatus,
              ghlContactId: data?.ghlContactId ?? prev.ghlContactId,
              ghlSyncedAt: data?.ghlSyncedAt ?? prev.ghlSyncedAt,
              ghlLastError: data?.ghlLastError ?? null,
            }
          : prev,
      );
      if (data?.ghlSyncStatus === "SYNCED") toast.success("Synced to GHL");
      else if (data?.ghlSyncStatus === "SKIPPED")
        toast.success(json?.message || "GHL sync skipped");
      else toast.error(data?.ghlLastError || json?.message || "GHL sync failed");
    } catch {
      toast.error("Failed to sync lead to GHL");
    } finally {
      setRowLoadingId(null);
    }
  }

  async function deleteLead(id: string, leadType: string) {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "You won't be able to recover this contact!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, delete it!",
    });
    if (!result.isConfirmed) return;

    setRowLoadingId(id);

    try {
      const res = await fetch(
        `${API_BASE}/admin/landing-page-leads/leads/${id}?leadType=${encodeURIComponent(leadType)}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
          body: JSON.stringify({ leadType }),
        },
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.message || "Delete failed");
      }

      setLeads((prev) => prev.filter((l) => l.id !== id));
      setTotal((t) => Math.max(0, t - 1));
      if (editingLead?.id === id) {
        setEditorOpen(false);
        setEditingLead(null);
      }
      fetchStats();
      Swal.fire({
        title: "Deleted!",
        text: "Contact has been deleted successfully.",
        icon: "success",
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err: any) {
      Swal.fire({
        title: "Error!",
        text: err?.message || "Failed to delete contact.",
        icon: "error",
      });
    } finally {
      setRowLoadingId(null);
    }
  }

  function openEditor(lead: Lead, mode: "view" | "edit") {
    setEditingLead(lead);
    setEditorMode(mode);
    setEditError(null);
    setEditForm({
      firstName: lead.firstName || "",
      lastName: lead.lastName || "",
      email: lead.email || "",
      phone: formatPhoneInput(lead.phone || ""),
      company: lead.company || "",
      message: lead.message || "",
      interestedPlanCode: lead.interestedPlanCode || "",
      interestedPlanName: lead.interestedPlanName || "",
      status: lead.status,
      syncGhl: false,
    });
    setEditorOpen(true);
  }

  async function saveEdit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!editingLead) return;
    setEditError(null);

    if (!editForm.email.trim()) {
      setEditError("Email is required.");
      return;
    }

    setEditSaving(true);
    try {
      const payload: Record<string, unknown> = {
        leadType: editingLead.leadType,
        firstName: editForm.firstName.trim() || null,
        lastName: editForm.lastName.trim() || null,
        email: editForm.email.trim(),
        phone: editForm.phone.trim() || null,
        status: editForm.status,
      };

      if (editingLead.leadType === "LOAN_AI_BOOK_DEMO") {
        payload.company = editForm.company.trim() || null;
        payload.message = editForm.message.trim() || null;
        payload.interestedPlanCode = editForm.interestedPlanCode.trim() || null;
        payload.interestedPlanName = editForm.interestedPlanName.trim() || null;
        payload.syncGhl = editForm.syncGhl;
      } else if (editingLead.leadType === "ADMIN_MANUAL") {
        payload.syncGhl = editForm.syncGhl;
      }

      const res = await fetch(
        `${API_BASE}/admin/landing-page-leads/leads/${editingLead.id}`,
        {
          method: "PATCH",
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEditError(json?.message || "Failed to update contact");
        return;
      }

      const updated = json.data as Lead;
      setLeads((prev) =>
        prev.map((l) =>
          l.id === editingLead.id
            ? {
                ...l,
                ...updated,
                leadType: editingLead.leadType,
              }
            : l,
        ),
      );
      setEditorOpen(false);
      setEditingLead(null);
      fetchStats();
      toast.success(
        editForm.syncGhl &&
          (editingLead.leadType === "LOAN_AI_BOOK_DEMO" ||
            editingLead.leadType === "ADMIN_MANUAL")
          ? "Contact updated and GHL sync triggered"
          : "Contact updated",
      );
    } catch {
      setEditError("Network error");
    } finally {
      setEditSaving(false);
    }
  }

  const openAdd = () => {
    setForm({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      source: "Admin",
      status: "NEW",
      campaign: "",
      company: "",
      message: "",
      interestedPlanCode: "",
      interestedPlanName: "",
      syncGhl: true,
    });
    setFormError(null);
    setIsAddOpen(true);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setFormError(null);

    const email = form.email.trim();
    if (!email) {
      setFormError("Email is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError("Enter a valid email address.");
      return;
    }

    const phoneDigits = form.phone.replace(/\D/g, "");
    if (form.phone && phoneDigits.length > 0 && phoneDigits.length < 10) {
      setFormError("Phone must be 10 digits (999-999-9999).");
      return;
    }

    setSubmitting(true);
    try {
      const isBookDemo = form.source === "loan-ai-book-demo";
      const url = isBookDemo
        ? `${API_BASE}/admin/landing-page-leads/loan-ai-book-demo`
        : `${API_BASE}/admin/landing-page-leads/crm/manual-leads`;

      const payload = isBookDemo
        ? {
            firstName: form.firstName.trim() || null,
            lastName: form.lastName.trim() || null,
            email,
            phone: form.phone.trim() || null,
            company: form.company.trim() || null,
            message: form.message.trim() || null,
            interestedPlanCode: form.interestedPlanCode.trim() || null,
            interestedPlanName: form.interestedPlanName.trim() || null,
            status: form.status,
            syncGhl: form.syncGhl,
          }
        : {
            firstName: form.firstName.trim() || null,
            lastName: form.lastName.trim() || null,
            email,
            phone: form.phone.trim() || null,
            source: form.source,
            status: form.status,
            campaign: form.campaign.trim() || null,
            syncGhl: form.syncGhl,
          };

      const res = await fetch(url, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(json?.message || "Failed to create contact");
        return;
      }
      setIsAddOpen(false);
      await fetchLeads(1);
      fetchStats();
      const ghlStatus = json?.data?.ghlSyncStatus;
      if (form.syncGhl && ghlStatus === "SYNCED") {
        toast.success("Contact created and synced to GHL");
      } else if (form.syncGhl && ghlStatus === "FAILED") {
        toast.error(
          json?.data?.ghlLastError ||
            "Contact created but GHL sync failed — use Sync GHL to retry",
        );
      } else if (form.syncGhl) {
        toast.success("Contact created — GHL sync started");
      } else {
        toast.success("Contact created");
      }
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  function gotoPage(page: number) {
    if (page < 1 || page > totalPages) return;
    fetchLeads(page);
  }



  const activeMenuLead = useMemo(
    () => leads.find((lead) => lead.id === openMenuId) || null,
    [leads, openMenuId],
  );

  const inputClass =
    "h-10 w-full rounded-xl border border-border bg-white px-3 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 disabled:cursor-not-allowed disabled:bg-surface disabled:text-text-secondary dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500";

  return (
    <div className="w-full max-w-full space-y-4 overflow-hidden text-text-primary dark:text-slate-100">
      <PageMeta
        title="Contacts"
        description="Manage landing contacts, follow-ups, and GHL sync"
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white">
            <Users className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="ds-page-title !text-[22px]">Contacts</h1>
            <p className="ds-page-subtitle">
              Create, edit, and sync landing contacts with GoHighLevel.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="ds-btn-primary h-9 shrink-0 px-3.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Contact
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
        {[
          { label: "Total contacts", value: stats.totalLeads, icon: Users, tone: "bg-brand-50 text-brand-600" },
          { label: "Converted", value: stats.convertedLeads, icon: UserCheck, tone: "bg-violet-50 text-violet-600" },
          { label: "New", value: stats.newLeads, icon: Activity, tone: "bg-emerald-50 text-emerald-600" },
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
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.tone}`}>
                <card.icon className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 dark:border-slate-800 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <Filter className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-text-primary dark:text-white">Filters</h2>
              <p className="text-xs text-text-secondary">
                {hasActiveFilters ? "Filters are active" : "Showing all contacts"}
              </p>
            </div>
            {hasActiveFilters && (
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-600">
                Active
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-end lg:justify-end">
            <SelectField
              label="Source"
              value={source}
              onChange={(v) => setSource(v as SourceFilter)}
            >
              <option value="">All sources</option>
              <option value="loan-ai-book-demo">Loan AI Book Demo</option>
              <option value="commerciallendingmastery">
                Commercial Lending Mastery
              </option>
              <option value="clmlandingpage">CLM Landing Page</option>
              <option value="Admin">Admin</option>
            </SelectField>

            <SelectField
              label="Status"
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as "" | LeadStatus)}
            >
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, " ")}
                </option>
              ))}
            </SelectField>

            <SelectField
              label="GHL Sync"
              value={ghlFilter}
              onChange={(v) => setGhlFilter(v as "" | GhlSyncStatus)}
            >
              <option value="">All GHL</option>
              {GHL_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </SelectField>

            <label className="flex min-w-[220px] flex-1 flex-col gap-1.5 md:max-w-xs">
              <span className="text-[13px] font-semibold text-text-primary dark:text-slate-200">
                Search
              </span>
              <div className="group relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name, email, phone, company, plan…"
                  className="h-10 w-full rounded-xl border border-border bg-white py-2 pl-9 pr-9 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-text-secondary hover:bg-surface hover:text-text-primary"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </label>

            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => fetchLeads(currentPage)}
                disabled={loading}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-white px-3 text-sm font-medium text-text-secondary transition hover:bg-surface disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-white px-3 text-sm font-medium text-text-secondary transition hover:bg-surface dark:border-slate-700 dark:bg-slate-950"
                >
                  <X className="h-4 w-4" />
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-full overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-col gap-2 border-b border-border px-4 py-3.5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="flex items-center gap-2 text-[13px] text-text-secondary">
            {loading ? <Loader2 size={14} className="animate-spin text-brand-500" /> : null}
            <span>
              Showing{" "}
              <span className="font-semibold text-text-primary dark:text-white">{leads.length}</span>{" "}
              of <span className="font-semibold text-text-primary dark:text-white">{total}</span>{" "}
              contact{total === 1 ? "" : "s"}
              {debouncedQuery ? (
                <>
                  {" "}matching{" "}
                  <span className="font-semibold text-text-primary">“{debouncedQuery}”</span>
                </>
              ) : null}
            </span>
          </p>
          <p className="text-xs tabular-nums text-text-secondary/80">
            Page {currentPage} of {totalPages}
          </p>
        </div>

        {loading && leads.length === 0 ? (
          <div className="overflow-hidden">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="flex animate-pulse items-center gap-4 border-b border-border px-5 py-4 last:border-b-0"
              >
                <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-1/3 rounded bg-slate-100 dark:bg-slate-800" />
                  <div className="h-3 w-1/4 rounded bg-slate-100 dark:bg-slate-800" />
                </div>
                <div className="hidden h-5 w-20 rounded-full bg-slate-100 dark:bg-slate-800 md:block" />
                <div className="h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : leads.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex max-w-sm flex-col items-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
                {hasActiveFilters ? <SearchX className="h-5 w-5" /> : <Users className="h-5 w-5" />}
              </div>
              <h3 className="text-sm font-semibold text-text-primary dark:text-slate-100">
                No contacts found
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                {hasActiveFilters
                  ? "Try clearing filters or adjusting your search."
                  : "New Book Demo and landing contacts will appear here."}
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="ds-btn-primary mt-4 h-9 rounded-lg px-4 text-sm"
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openAdd}
                  className="ds-btn-primary mt-4 h-9 rounded-lg px-4 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Contact
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className={`overflow-x-auto transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}>
              <table className="ds-table w-full table-fixed [&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700! [&_th]:whitespace-nowrap">
                <thead>
                  <tr>
                    <th className="w-[20%]">Lead</th>
                    <th className="hidden md:table-cell w-[14%]">Phone</th>
                    <th className="hidden lg:table-cell w-[13%]">Plan</th>
                    <th className="hidden xl:table-cell w-[16%]">Source</th>
                    <th className="w-[13%]">Status</th>
                    <th className="w-[11%]">GHL</th>
                    <th className="hidden lg:table-cell w-[8%]">Created</th>
                    <th className="w-[7vw] min-w-[56px] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((l) => {
                    const name = [l.firstName, l.lastName].filter(Boolean).join(" ").trim();
                    const displayName = name || "Unnamed lead";
                    const plan = l.interestedPlanName || l.interestedPlanCode;
                    const isSyncable =
                      l.leadType === "LOAN_AI_BOOK_DEMO" || l.leadType === "ADMIN_MANUAL";
                    return (
                      <tr
                        key={l.id}
                        onClick={() => openEditor(l, "view")}
                        className="cursor-pointer"
                      >
                        <td>
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold uppercase text-brand-600">
                              {nameInitials(name)}
                            </span>
                            <div className="min-w-0">
                              <p className="ds-table-title" title={name || l.email}>
                                {displayName}
                              </p>
                              <p className="ds-table-meta" title={l.email}>
                                {l.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="hidden md:table-cell">
                          {l.phone ? (
                            <span className="text-[13px] tabular-nums text-text-secondary">
                              {formatPhoneInput(l.phone)}
                            </span>
                          ) : (
                            <span className="text-xs italic text-text-secondary/70">No phone added</span>
                          )}
                        </td>
                        <td className="hidden lg:table-cell">
                          {plan ? (
                            <span
                              className="inline-flex max-w-full truncate rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                              title={plan}
                            >
                              {plan}
                            </span>
                          ) : (
                            <span className="text-xs italic text-text-secondary/70">No plan selected</span>
                          )}
                        </td>
                        <td className="hidden xl:table-cell">
                          <span className="inline-flex max-w-full truncate rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700">
                            {formatSourceLabel(l.source)}
                          </span>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <select
                            value={l.status}
                            disabled={rowLoadingId === l.id}
                            onChange={(e) =>
                              changeStatus(l.id, e.target.value as LeadStatus, l.leadType)
                            }
                            className={`h-8 max-w-full cursor-pointer appearance-none rounded-full px-2.5 text-[11px] font-semibold ring-1 ring-inset outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${statusTone(l.status)}`}
                            title="Change lead status"
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>
                                {s.replace(/_/g, " ")}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          {isSyncable ? (
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${ghlTone(l.ghlSyncStatus)}`}
                              title={l.ghlLastError || undefined}
                            >
                              {l.ghlSyncStatus || "Pending"}
                            </span>
                          ) : (
                            <span className="text-xs italic text-text-secondary/70">Not applicable</span>
                          )}
                        </td>
                        <td className="ds-table-muted hidden whitespace-nowrap lg:table-cell">
                          {formatDateLong(l.createdAt)}
                        </td>
                        <td className="whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            data-lead-menu-trigger="true"
                            disabled={rowLoadingId === l.id}
                            title="More actions"
                            aria-label="More actions"
                            onClick={(e) => {
                              e.stopPropagation();
                              openRowMenu(l.id, e.currentTarget);
                            }}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition disabled:opacity-50 ${
                              openMenuId === l.id
                                ? "border-brand-200 bg-brand-25 text-brand-600"
                                : "border-transparent text-slate-400 hover:bg-surface hover:text-text-primary"
                            }`}
                          >
                            <MoreVertical size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {activeMenuLead &&
              createPortal(
                <div
                  ref={menuRef}
                  style={{
                    position: "fixed",
                    top: menuPos.top,
                    left: menuPos.left,
                    width: MENU_WIDTH,
                  }}
                  className="z-[9999] overflow-hidden rounded-xl border border-border bg-white py-1 dark:border-slate-700 dark:bg-slate-900"
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenuId(null);
                      openEditor(activeMenuLead, "view");
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-text-primary transition hover:bg-brand-50 hover:text-brand-600"
                  >
                    <Eye size={14} className="text-brand-500" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenuId(null);
                      openEditor(activeMenuLead, "edit");
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-text-primary transition hover:bg-brand-50 hover:text-brand-600"
                  >
                    <Pencil size={14} className="text-brand-500" />
                    Edit
                  </button>
                  {(activeMenuLead.leadType === "LOAN_AI_BOOK_DEMO" ||
                    activeMenuLead.leadType === "ADMIN_MANUAL") && (
                    <button
                      type="button"
                      disabled={rowLoadingId === activeMenuLead.id}
                      onClick={() => {
                        setOpenMenuId(null);
                        retryGhlSync(activeMenuLead.id, activeMenuLead.leadType);
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-brand-600 transition hover:bg-brand-50 disabled:opacity-50"
                    >
                      <RefreshCcw size={14} className="text-brand-500" />
                      {activeMenuLead.ghlSyncStatus === "SYNCED"
                        ? "Re-sync GHL"
                        : "Sync GHL"}
                    </button>
                  )}
                  <div className="my-1 border-t border-border dark:border-slate-800" />
                  <button
                    type="button"
                    disabled={rowLoadingId === activeMenuLead.id}
                    onClick={() => {
                      setOpenMenuId(null);
                      deleteLead(activeMenuLead.id, activeMenuLead.leadType);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-950/40"
                  >
                    <MdDelete size={16} />
                    Delete
                  </button>
                </div>,
                document.body,
              )}

            {totalPages > 1 && (
              <div className="flex flex-col gap-3 border-t border-border px-4 py-3.5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-xs text-text-secondary">
                  Page{" "}
                  <span className="font-semibold text-text-primary dark:text-white">
                    {currentPage}
                  </span>{" "}
                  of {totalPages}
                </p>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPage === 1 || loading}
                    onClick={() => gotoPage(currentPage - 1)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-text-secondary transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  {buildPageList(currentPage, totalPages).map((item, idx) =>
                    item === "…" ? (
                      <span key={`gap-${idx}`} className="px-1 text-xs text-text-secondary">
                        …
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => gotoPage(item)}
                        disabled={loading}
                        className={`h-8 min-w-8 rounded-lg border px-2 text-xs font-semibold tabular-nums transition disabled:opacity-60 ${
                          currentPage === item
                            ? "border-brand-500 bg-brand-500 text-white"
                            : "border-border bg-white text-text-secondary hover:bg-surface dark:border-slate-700 dark:bg-slate-900"
                        }`}
                      >
                        {item}
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    disabled={currentPage === totalPages || loading}
                    onClick={() => gotoPage(currentPage + 1)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-text-secondary transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {isAddOpen && (
        <div
          className="fixed inset-0 z-[500000] flex items-center justify-center bg-black/45 px-4 py-6 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !submitting) setIsAddOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-contact-title"
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4 dark:border-slate-800">
              <div>
                <h2
                  id="create-contact-title"
                  className="text-base font-semibold text-text-primary dark:text-white"
                >
                  Create Contact
                </h2>
                <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                  Add a manual contact to your landing CRM inbox.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setIsAddOpen(false)}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary transition hover:bg-surface hover:text-text-primary disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                      First name
                    </span>
                    <input
                      autoFocus
                      value={form.firstName}
                      onChange={(e) =>
                        setForm({ ...form, firstName: e.target.value })
                      }
                      className={inputClass}
                      placeholder="John"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                      Last name
                    </span>
                    <input
                      value={form.lastName}
                      onChange={(e) =>
                        setForm({ ...form, lastName: e.target.value })
                      }
                      className={inputClass}
                      placeholder="Doe"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                    Email <span className="text-red-500">*</span>
                  </span>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    className={inputClass}
                    placeholder="john@example.com"
                  />
                </label>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                      Phone
                    </span>
                    <input
                      value={form.phone}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          phone: formatPhoneInput(e.target.value),
                        })
                      }
                      className={inputClass}
                      placeholder="999-999-9999"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={12}
                    />
                    <span className="mt-1 block text-xs text-text-secondary">
                      Format: 999-999-9999
                    </span>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                      Status
                    </span>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          status: e.target.value as LeadStatus,
                        })
                      }
                      className={inputClass}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                      Source
                    </span>
                    <select
                      value={form.source}
                      onChange={(e) =>
                        setForm({ ...form, source: e.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="Admin">Admin</option>
                      <option value="loan-ai-book-demo">
                        Loan AI Book Demo
                      </option>
                      <option value="commerciallendingmastery">
                        Commercial Lending Mastery
                      </option>
                      <option value="clmlandingpage">CLM Landing Page</option>
                    </select>
                  </label>
                </div>

                {form.source === "loan-ai-book-demo" ? (
                  <>
                    <label className="block">
                      <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                        Company
                      </span>
                      <input
                        value={form.company}
                        onChange={(e) =>
                          setForm({ ...form, company: e.target.value })
                        }
                        className={inputClass}
                        placeholder="Company name"
                      />
                    </label>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                          Plan code
                        </span>
                        <input
                          value={form.interestedPlanCode}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              interestedPlanCode: e.target.value,
                            })
                          }
                          className={inputClass}
                          placeholder="STARTER"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                          Plan name
                        </span>
                        <input
                          value={form.interestedPlanName}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              interestedPlanName: e.target.value,
                            })
                          }
                          className={inputClass}
                          placeholder="Starter"
                        />
                      </label>
                    </div>
                    <label className="block">
                      <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                        Message
                      </span>
                      <textarea
                        value={form.message}
                        rows={3}
                        onChange={(e) =>
                          setForm({ ...form, message: e.target.value })
                        }
                        className={inputClass}
                        placeholder="Optional note for the demo request"
                      />
                    </label>
                  </>
                ) : (
                  <label className="block">
                    <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                      Campaign{" "}
                      <span className="font-normal text-text-secondary/70">
                        (optional)
                      </span>
                    </span>
                    <input
                      value={form.campaign}
                      onChange={(e) =>
                        setForm({ ...form, campaign: e.target.value })
                      }
                      className={inputClass}
                      placeholder="Spring outreach"
                    />
                  </label>
                )}

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-3 text-[13px] font-medium text-text-primary dark:border-slate-700 dark:bg-slate-800/40">
                  <input
                    type="checkbox"
                    checked={form.syncGhl}
                    onChange={(e) =>
                      setForm({ ...form, syncGhl: e.target.checked })
                    }
                    className="h-4 w-4 shrink-0 accent-[#4C78F5]"
                  />
                  Sync to GHL after create
                </label>

                {formError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                    {formError}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center justify-end gap-3 border-t border-border bg-surface px-5 py-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setIsAddOpen(false)}
                  className="h-10 rounded-xl border border-border bg-white px-4 text-sm font-medium text-text-secondary transition hover:bg-surface disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !form.email.trim()}
                  className="inline-flex h-10 min-w-[132px] items-center justify-center rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? "Creating…" : "Create contact"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editorOpen && editingLead && (
        <div
          className="fixed inset-0 z-[500000] flex items-center justify-center bg-black/45 px-4 py-6 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setEditorOpen(false);
              setEditingLead(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="editor-contact-title"
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4 dark:border-slate-800">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-bold uppercase text-white">
                  {nameInitials(
                    [editingLead.firstName, editingLead.lastName].filter(Boolean).join(" "),
                  )}
                </span>
                <div className="min-w-0">
                  <h2
                    id="editor-contact-title"
                    className="truncate text-base font-semibold text-text-primary dark:text-white"
                  >
                    {editorMode === "view" ? "View Contact" : "Edit Contact"}
                  </h2>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-text-secondary">
                    {formatSourceLabel(editingLead.source)}
                    {editingLead.ghlSyncStatus ? (
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${ghlTone(editingLead.ghlSyncStatus)}`}
                      >
                        GHL {editingLead.ghlSyncStatus}
                      </span>
                    ) : null}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditorOpen(false);
                  setEditingLead(null);
                }}
                aria-label="Close"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-text-secondary transition hover:bg-surface hover:text-text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={saveEdit}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
                <div className="space-y-3.5">
                  <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                    <UserRound className="h-3.5 w-3.5 text-brand-500" />
                    Contact details
                  </h3>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <label>
                      <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                        First Name
                      </span>
                      <input
                        value={editForm.firstName}
                        disabled={editorMode === "view"}
                        onChange={(e) =>
                          setEditForm({ ...editForm, firstName: e.target.value })
                        }
                        className={inputClass}
                        placeholder="John"
                      />
                    </label>
                    <label>
                      <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                        Last Name
                      </span>
                      <input
                        value={editForm.lastName}
                        disabled={editorMode === "view"}
                        onChange={(e) =>
                          setEditForm({ ...editForm, lastName: e.target.value })
                        }
                        className={inputClass}
                        placeholder="Doe"
                      />
                    </label>
                    <label className="sm:col-span-2">
                      <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                        Email <span className="text-red-500">*</span>
                      </span>
                      <input
                        required
                        type="email"
                        value={editForm.email}
                        disabled={editorMode === "view"}
                        onChange={(e) =>
                          setEditForm({ ...editForm, email: e.target.value })
                        }
                        className={inputClass}
                        placeholder="john@example.com"
                      />
                    </label>
                    <label>
                      <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                        Phone
                      </span>
                      <input
                        value={editForm.phone}
                        disabled={editorMode === "view"}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            phone: formatPhoneInput(e.target.value),
                          })
                        }
                        className={inputClass}
                        placeholder="999-999-9999"
                        inputMode="numeric"
                        maxLength={12}
                      />
                    </label>
                    <label>
                      <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                        Status
                      </span>
                      <select
                        value={editForm.status}
                        disabled={editorMode === "view"}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            status: e.target.value as LeadStatus,
                          })
                        }
                        className={`h-10 w-full cursor-pointer rounded-xl border border-border bg-white px-3 text-sm text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 disabled:cursor-not-allowed disabled:bg-surface disabled:text-text-secondary dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 ${statusTone(editForm.status)}`}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>

                {editingLead.leadType === "LOAN_AI_BOOK_DEMO" && (
                  <div className="space-y-3.5">
                    <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                      <Briefcase className="h-3.5 w-3.5 text-brand-500" />
                      Demo request details
                    </h3>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <label className="sm:col-span-2">
                        <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                          Company
                        </span>
                        <input
                          value={editForm.company}
                          disabled={editorMode === "view"}
                          onChange={(e) =>
                            setEditForm({ ...editForm, company: e.target.value })
                          }
                          className={inputClass}
                          placeholder="Company name"
                        />
                      </label>
                      <label>
                        <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                          Plan Code
                        </span>
                        <input
                          value={editForm.interestedPlanCode}
                          disabled={editorMode === "view"}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              interestedPlanCode: e.target.value,
                            })
                          }
                          className={inputClass}
                          placeholder="STARTER"
                        />
                      </label>
                      <label>
                        <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                          Plan Name
                        </span>
                        <input
                          value={editForm.interestedPlanName}
                          disabled={editorMode === "view"}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              interestedPlanName: e.target.value,
                            })
                          }
                          className={inputClass}
                          placeholder="Starter"
                        />
                      </label>
                      <label className="sm:col-span-2">
                        <span className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                          Message
                        </span>
                        <textarea
                          value={editForm.message}
                          disabled={editorMode === "view"}
                          rows={3}
                          onChange={(e) =>
                            setEditForm({ ...editForm, message: e.target.value })
                          }
                          className={`${inputClass} h-auto resize-none py-2.5`}
                          placeholder="Optional note for the demo request"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {(editingLead.leadType === "LOAN_AI_BOOK_DEMO" ||
                  editingLead.leadType === "ADMIN_MANUAL") && (
                  <>
                    {editorMode === "edit" && (
                      <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-3 text-[13px] font-medium text-text-primary dark:border-slate-700 dark:bg-slate-800/40">
                        <input
                          type="checkbox"
                          checked={editForm.syncGhl}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              syncGhl: e.target.checked,
                            })
                          }
                          className="h-4 w-4 shrink-0 accent-[#4C78F5]"
                        />
                        Sync to GHL after save
                      </label>
                    )}
                    {editorMode === "view" && (
                      <div className="space-y-2 rounded-xl border border-border bg-surface p-3.5 text-[13px] dark:border-slate-700 dark:bg-slate-800/40">
                        <p className="flex items-center gap-2">
                          <span className="font-semibold text-text-secondary">GHL status:</span>
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${ghlTone(editingLead.ghlSyncStatus)}`}
                          >
                            {editingLead.ghlSyncStatus || "Pending"}
                          </span>
                        </p>
                        <p className="truncate">
                          <span className="font-semibold text-text-secondary">GHL contact:</span>{" "}
                          {editingLead.ghlContactId || (
                            <span className="italic text-text-secondary/70">Not synced yet</span>
                          )}
                        </p>
                        {editingLead.ghlSyncedAt && (
                          <p className="text-xs text-text-secondary">
                            Last synced {formatDateLong(editingLead.ghlSyncedAt)}
                          </p>
                        )}
                        {editingLead.ghlLastError && (
                          <p className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                            {editingLead.ghlLastError}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}

                {editError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                    {editError}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-border bg-surface px-5 py-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                {editorMode === "view" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditorOpen(false);
                        setEditingLead(null);
                      }}
                      className="h-10 rounded-xl border border-border bg-white px-4 text-sm font-medium text-text-secondary transition hover:bg-surface dark:border-slate-700 dark:bg-slate-950"
                    >
                      Close
                    </button>
                    {(editingLead.leadType === "LOAN_AI_BOOK_DEMO" ||
                      editingLead.leadType === "ADMIN_MANUAL") && (
                      <button
                        type="button"
                        disabled={rowLoadingId === editingLead.id}
                        onClick={() =>
                          retryGhlSync(editingLead.id, editingLead.leadType)
                        }
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-brand-500/30 bg-white px-4 text-sm font-semibold text-brand-600 transition hover:bg-brand-50 disabled:opacity-60 dark:bg-slate-950"
                      >
                        <RefreshCcw className="h-4 w-4" />
                        {editingLead.ghlSyncStatus === "SYNCED" ? "Re-sync GHL" : "Sync GHL"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditorMode("edit")}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition hover:bg-brand-600"
                    >
                      <Pencil className="h-4 w-4" />
                      Edit
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditorMode("view")}
                      className="h-10 rounded-xl border border-border bg-white px-4 text-sm font-medium text-text-secondary transition hover:bg-surface dark:border-slate-700 dark:bg-slate-950"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={editSaving}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {editSaving ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Saving…
                        </>
                      ) : (
                        "Save changes"
                      )}
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
