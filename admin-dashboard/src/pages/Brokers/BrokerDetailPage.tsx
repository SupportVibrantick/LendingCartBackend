import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BROKER_DETAIL_PATH,
  getActiveBrokerId,
  setActiveBrokerId,
} from "../../lib/brokerDetailNavigation";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { openBrokerAssignedApps } from "../../lib/brokerAssignedAppsNavigation";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  Activity,
  ArrowLeft,
  Building2,
  Briefcase,
  CalendarDays,
  History as HistoryIcon,
  Receipt,
  CheckCircle,
  Clock3,
  DollarSign,
  SearchX,
  ContactRound,
  Eye,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Mail,
  MapPin,
  MoreVertical,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Repeat2,
  Search,
  Shield,
  ChevronLeft,
  ChevronRight,
  Trash2,
  User,
  Users,
  UsersRound,
  Wallet,
  X,
} from "lucide-react";
import Swal from "sweetalert2";
import PageMeta from "../../components/common/PageMeta";
import AssignSubscriptionModal from "../../components/subscriptions/AssignSubscriptionModal";
import { useAdminPermissions } from "../../context/AdminPermissionsContext";
import {
  openSubscriberChangePlan,
  openSubscriberPermissions,
} from "../../lib/subscriberNavigation";
import ViewBrokerContactModal from "./ViewBrokerContactModal";
import ViewBrokerClientModal from "./ViewBrokerClientModal";
import { openLoanPipelineDetail } from "../../lib/loanPipelineNavigation";
import ViewBrokerLoanOfficerModal from "./ViewBrokerLoanOfficerModal";
import BrokerLoanOfficerModal from "./BrokerLoanOfficerModal";
import BrokerSubBrokerModal from "./BrokerSubBrokerModal";
import LoanOfficerActivityModal from "./LoanOfficerActivityModal";
import ViewBrokerSubBrokerModal from "./ViewBrokerSubBrokerModal";
import ViewBrokerLenderModal from "./ViewBrokerLenderModal";
import AssignBrokerLenderModal from "./AssignBrokerLenderModal";
import EditBrokerModal, { type Broker as EditBroker } from "./EditBrokerModal";
import {
  CONTACT_ENTITY_TYPES,
  CONTACT_US_STATES,
  formatContactPhone,
  formatContactPhoneValue,
  formatContactZipCode,
  INITIAL_BROKER_CONTACT_FORM,
  isContactPhoneField,
  validateBrokerContactForm,
  type BrokerContactFormErrors,
} from "../../lib/brokerContactForm";
import {
  BROKER_CONTACT_TYPES,
  createBrokerContact,
  deleteBrokerContact,
  deleteBrokerLoanOfficer,
  deleteBrokerSubBroker,
  deleteBrokerClient,
  fetchBrokerApplications,
  fetchBrokerClients,
  fetchBrokerContacts,
  fetchBrokerDetail,
  resolveBrokerOrganizationName,
  resolveBrokerPrimaryAdmin,
  resolveBrokerAdminProfile,
  resolveBrokerWhiteLabel,
  fetchBrokerLenders,
  fetchBrokerLoanOfficers,
  fetchBrokerSubBrokers,
  fetchBrokerSubscription,
  impersonateBrokerClient,
  impersonateBrokerLoanOfficer,
  impersonateBrokerSubBroker,
  removeBrokerLender,
  updateBrokerContact,
  updateBrokerClientStatus,
  updateBrokerLenderStatus,
  updateBrokerLoanOfficerStatus,
  updateBrokerSubBrokerStatus,
  updateBrokerOrganization,
  changeBrokerOrganizationStatus,
  deleteBrokerOrganization,
  type BrokerApplicationRow,
  type BrokerClientRow,
  type BrokerContact,
  type BrokerContactInput,
  type BrokerDetail,
  type BrokerAdminProfile,
  type BrokerLenderAccessRow,
  type BrokerTeamMember,
} from "../../lib/brokerDetailApi";
import { confirmBrokerDelete } from "../../lib/confirmBrokerDelete";
import {
  buildImpersonatePortalUrl,
  navigatePortalTab,
  openBlankPortalTab,
} from "../../lib/impersonatePortal";
import type { SubscriberDetail } from "../../lib/subscriptionApi";
import { formatPrice } from "../../lib/subscriptionApi";

type TabKey =
  | "overview"
  | "contacts"
  | "loan-officers"
  | "Co brokers"
  | "clients"
  | "lenders"
  | "applications"
  | "subscription";

const initialContactForm = INITIAL_BROKER_CONTACT_FORM;

function contactInputClass(hasError?: boolean) {
  return `w-full rounded-xl border bg-white px-3 py-2.5 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/60 focus:ring-2 dark:bg-slate-900 ${
    hasError
      ? "border-red-400 focus:border-red-500 focus:ring-red-500/15 dark:border-red-500"
      : "border-border focus:border-brand-500/60 focus:ring-brand-500/15 dark:border-slate-700"
  }`;
}

function ContactFormField({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-text-primary dark:text-slate-200">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </span>
      {children}
      {error ? <p className="mt-1 text-xs font-medium text-red-600">{error}</p> : null}
    </label>
  );
}

function formatContactType(value?: string | null) {
  if (!value) return "—";
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: "overview", label: "Overview", icon: <Building2 size={13} /> },
  { key: "contacts", label: "Contacts", icon: <ContactRound size={13} /> },
  { key: "loan-officers", label: "Loan Officers", icon: <Briefcase size={13} /> },
  { key: "Co brokers", label: "Co Brokers", icon: <UsersRound size={13} /> },
  { key: "clients", label: "Clients", icon: <Users size={13} /> },
  { key: "lenders", label: "Lenders", icon: <Link2 size={13} /> },
  { key: "applications", label: "Applications", icon: <FileText size={13} /> },
  { key: "subscription", label: "Subscription", icon: <Wallet size={13} /> },
];

function statusBadge(status?: string) {
  const base =
    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide border";
  switch (status) {
    case "ACTIVE":
      return `${base} bg-emerald-50 text-emerald-700 border-emerald-200`;
    case "DISABLED":
    case "INACTIVE":
      return `${base} bg-amber-50 text-amber-700 border-amber-200`;
    case "SUSPENDED":
      return `${base} bg-red-50 text-red-700 border-red-200`;
    default:
      return `${base} bg-slate-100 text-slate-600 border-border`;
  }
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatLenderSource(value?: string | null) {
  if (!value) return "—";
  return value
    .split("_")
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(" ");
}

function formatLastLogin(value?: string | null) {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Never";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatActivityRelative(value?: string | null) {
  if (!value) return "No activity";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No activity";
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return "Just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const APP_STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "DRAFT", label: "Draft" },
  { value: "CLIENT_PENDING", label: "Client Pending" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "IN_REVIEW", label: "In Review" },
  { value: "APPROVED", label: "Approved" },
  { value: "DECLINED", label: "Rejected" },
];

function formatAppStatusLabel(status?: string | null) {
  if (!status) return "Unknown";
  if (["APPROVED", "LENDER_APPROVED", "AUTO_APPROVED"].includes(status)) return "Approved";
  if (status === "FUNDED") return "Funded";
  if (["DECLINED", "REJECTED", "LENDER_DECLINED", "AUTO_DECLINED"].includes(status)) return "Rejected";
  return status.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function appStatusTone(status?: string | null) {
  switch ((status || "").toLowerCase()) {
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
    case "declined":
    case "rejected":
    case "auto_declined":
    case "withdrawn":
    case "lender_declined":
      return "bg-rose-100 text-rose-700 ring-rose-200";
    case "approved":
    case "auto_approved":
    case "lender_approved":
    case "completed":
    case "funded":
      return "bg-emerald-100 text-emerald-700 ring-emerald-200";
    case "incomplete":
    case "superseded":
    case "suspended":
      return "bg-orange-100 text-orange-700 ring-orange-200";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
}

function formatCompactMoney(value?: number | null) {
  const num = Number(value) || 0;
  if (!Number.isFinite(num) || num <= 0) return "$0";
  if (num >= 1e9) return `$${(num / 1e9).toFixed(1).replace(/\.0$/, "")}B`;
  if (num >= 1e6) return `$${(num / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
  if (num >= 1e3) return `$${(num / 1e3).toFixed(1).replace(/\.0$/, "")}K`;
  return `$${num.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function nameInitials(name?: string | null) {
  const cleaned = name?.trim();
  if (!cleaned || cleaned === "N/A" || cleaned === "Client") return "?";
  return cleaned
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function subscriptionTone(status?: string | null) {
  switch (status) {
    case "ACTIVE":
    case "PAID":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "TRIAL":
      return "bg-sky-50 text-sky-700 ring-sky-200";
    case "PAST_DUE":
    case "PENDING":
      return "bg-amber-50 text-amber-700 ring-amber-200";
    case "CANCELLED":
    case "EXPIRED":
    case "FAILED":
      return "bg-rose-50 text-rose-700 ring-rose-200";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
}

function subscriptionLabel(status?: string | null) {
  if (!status) return "Unknown";
  return status.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function daysUntil(value?: string | null) {
  if (!value) return null;
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return null;
  return Math.ceil((time - Date.now()) / 86_400_000);
}

function personName(first?: string | null, last?: string | null, email?: string) {
  const name = [first, last].filter(Boolean).join(" ").trim();
  return name || email || "—";
}

function formatOverviewStateName(code?: string | null) {
  if (!code) return undefined;
  return CONTACT_US_STATES.find((state) => state.code === code)?.name || code;
}

function formatOverviewWebsite(url?: string | null) {
  if (!url) return undefined;
  const display = url.replace(/^https?:\/\/(www\.)?/i, "");
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="text-brand-500 hover:underline break-all dark:text-indigo-400"
    >
      {display}
    </a>
  );
}

function formatProfessionalAddress(profile?: BrokerAdminProfile | null) {
  if (!profile) return undefined;
  const cityLine = [
    profile.city,
    formatOverviewStateName(profile.state),
    profile.zipCode,
  ]
    .filter(Boolean)
    .join(", ");
  const parts = [profile.address, cityLine].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}

function clientName(row: BrokerClientRow) {
  return row.displayName || row.legalName || row.primaryContact?.email || "—";
}

function formatProductCode(code?: string | null) {
  if (!code) return "—";
  return code
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function DetailCell({
  label,
  value,
  icon,
}: {
  label: string;
  value?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  const empty =
    value === undefined || value === null || value === "" || value === "—";
  return (
    <div className="rounded-xl border border-border bg-surface px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
        {label}
      </p>
      <div className="mt-1.5 flex items-center gap-2 break-words text-[13px] font-semibold text-text-primary dark:text-slate-100">
        {icon}
        {empty ? (
          <span className="text-xs font-medium italic text-text-secondary/70">
            Not provided
          </span>
        ) : (
          <span>{value}</span>
        )}
      </div>
    </div>
  );
}

function OverviewSection({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          {icon ? (
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
              {icon}
            </span>
          ) : null}
          <h2 className="text-sm font-semibold text-text-primary dark:text-white">
            {title}
          </h2>
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function OverviewSubsection({ label, accent }: { label: string; accent: string }) {
  return (
    <div className="col-span-full flex items-center gap-2 pb-0.5 pt-3 first:pt-0">
      <div className={`h-4 w-1 rounded-full ${accent}`} />
      <h3 className="text-xs font-bold uppercase tracking-wider text-text-primary dark:text-slate-200">
        {label}
      </h3>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}

function buildPageList(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | "ellipsis")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

const CONTACT_PAGE_SIZES = [5, 10, 20, 50];

/** Keeps a fixed-position dropdown fully inside the viewport (slides up when near the bottom). */
function useKeepMenuInViewport(
  ref: React.RefObject<HTMLDivElement | null>,
  activeId: string | null,
  pos: { top: number; left: number },
  setPos: (next: { top: number; left: number }) => void,
) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !activeId) return;
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    let top = pos.top;
    let left = pos.left;
    if (rect.bottom > vh - 8) top = Math.max(8, vh - rect.height - 8);
    if (rect.right > vw - 8) left = Math.max(8, vw - rect.width - 8);
    if (rect.left < 8) left = 8;
    if (top !== pos.top || left !== pos.left) setPos({ top, left });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, pos.top, pos.left]);
}

function TablePagination({
  page,
  totalPages,
  total,
  limit,
  loading,
  noun,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  loading: boolean;
  noun: string;
  onPage: (next: number) => void;
}) {
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return (
    <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-text-secondary">
        Showing{" "}
        <span className="font-semibold text-text-primary">
          {from}–{to}
        </span>{" "}
        of <span className="font-semibold text-text-primary">{total}</span> {noun}
        {total === 1 ? "" : "s"}
      </p>
      {totalPages > 1 ? (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => onPage(Math.max(page - 1, 1))}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-text-primary transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
          >
            <ChevronLeft size={16} />
            Prev
          </button>
          {buildPageList(page, totalPages).map((p, index) =>
            p === "ellipsis" ? (
              <span key={`e-${index}`} className="px-1.5 text-sm text-text-secondary">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                disabled={loading}
                onClick={() => onPage(p)}
                className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2.5 text-xs font-semibold transition ${
                  p === page
                    ? "bg-brand-500 text-white"
                    : "border border-border bg-white text-text-primary hover:bg-surface dark:border-slate-700 dark:bg-slate-900"
                }`}
              >
                {p}
              </button>
            ),
          )}
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => onPage(Math.min(page + 1, totalPages))}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-text-primary transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function EmptyTab({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
        <FileText size={22} />
      </div>
      <p className="max-w-sm text-sm text-text-secondary">{message}</p>
    </div>
  );
}

export default function BrokerDetailPage() {
  const location = useLocation();
  const brokerId = useMemo(() => {
    const fromState = (location.state as { brokerId?: string } | null)?.brokerId;
    if (fromState) {
      setActiveBrokerId(fromState);
      return fromState;
    }
    return getActiveBrokerId();
  }, [location.state]);
  const navigate = useNavigate();
  const { can } = useAdminPermissions();
  const canManageSubscribers = can("MANAGE_SUBSCRIBERS");
  const [assignPlanOpen, setAssignPlanOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    const tab = (location.state as { tab?: TabKey } | null)?.tab;
    return tab ?? "overview";
  });

  const openLoanOfficerDeals = (row: BrokerTeamMember) => {
    if (!brokerId) return;
    openBrokerAssignedApps(navigate, {
      brokerId,
      kind: "loan-officer",
      personId: row.id,
      personName: personName(row.firstName, row.lastName, row.email),
      personEmail: row.email,
      returnTab: "loan-officers",
    });
  };

  const openSubBrokerApps = (row: BrokerTeamMember) => {
    if (!brokerId) return;
    openBrokerAssignedApps(navigate, {
      brokerId,
      kind: "sub-broker",
      personId: row.id,
      personName: personName(row.firstName, row.lastName, row.email),
      personEmail: row.email,
      returnTab: "Co brokers",
    });
  };

  const openClientApps = (row: BrokerClientRow) => {
    if (!brokerId) return;
    openBrokerAssignedApps(navigate, {
      brokerId,
      kind: "client",
      personId: row.id,
      personName: row.displayName || row.legalName || row.primaryContact?.email || "Client",
      personEmail: row.primaryContact?.email,
      returnTab: "clients",
    });
  };
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [broker, setBroker] = useState<BrokerDetail | null>(null);
  const [loanOfficers, setLoanOfficers] = useState<BrokerTeamMember[]>([]);
  const [subBrokers, setSubBrokers] = useState<BrokerTeamMember[]>([]);
  const [clients, setClients] = useState<BrokerClientRow[]>([]);
  const [applications, setApplications] = useState<BrokerApplicationRow[]>([]);
  const [appSearch, setAppSearch] = useState("");
  const [debouncedAppSearch, setDebouncedAppSearch] = useState("");
  const [appPage, setAppPage] = useState(1);
  const [appLimit, setAppLimit] = useState(10);
  const appLimitRef = useRef(appLimit);
  appLimitRef.current = appLimit;
  const appRequestRef = useRef(0);
  const [appStatus, setAppStatus] = useState("");
  const [appStatusCounts, setAppStatusCounts] = useState<Record<string, number>>({});
  const [appCountsTotal, setAppCountsTotal] = useState(0);
  const [appInReviewCount, setAppInReviewCount] = useState(0);
  const [appApprovedCount, setAppApprovedCount] = useState(0);
  const [appTotal, setAppTotal] = useState(0);
  const [appTotalPages, setAppTotalPages] = useState(1);
  const [appTotalAmount, setAppTotalAmount] = useState(0);
  const [applicationsLoading, setApplicationsLoading] = useState(false);
  const [subscription, setSubscription] = useState<SubscriberDetail | null>(null);
  const [tabLoading, setTabLoading] = useState(false);
  const [contacts, setContacts] = useState<BrokerContact[]>([]);
  const [contactSearch, setContactSearch] = useState("");
  const [debouncedContactSearch, setDebouncedContactSearch] = useState("");
  const [contactPage, setContactPage] = useState(1);
  const [contactLimit, setContactLimit] = useState(10);
  const contactLimitRef = useRef(contactLimit);
  contactLimitRef.current = contactLimit;
  const contactRequestRef = useRef(0);
  const [contactTotal, setContactTotal] = useState(0);
  const [contactTotalPages, setContactTotalPages] = useState(1);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactModalMode, setContactModalMode] = useState<"create" | "edit">("create");
  const [contactForm, setContactForm] = useState<BrokerContactInput>(initialContactForm);
  const [contactFormErrors, setContactFormErrors] = useState<BrokerContactFormErrors>({});
  const [contactFormError, setContactFormError] = useState("");
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [contactSaving, setContactSaving] = useState(false);
  const [editingBroker, setEditingBroker] = useState<EditBroker | null>(null);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [viewContact, setViewContact] = useState<BrokerContact | null>(null);
  const [activeContactMenuId, setActiveContactMenuId] = useState<string | null>(null);
  const [contactMenuPos, setContactMenuPos] = useState({ top: 0, left: 0 });
  const contactMenuRef = useRef<HTMLDivElement | null>(null);

  const [loSearch, setLoSearch] = useState("");
  const [debouncedLoSearch, setDebouncedLoSearch] = useState("");
  const [loPage, setLoPage] = useState(1);
  const [loLimit, setLoLimit] = useState(10);
  const loLimitRef = useRef(loLimit);
  loLimitRef.current = loLimit;
  const loRequestRef = useRef(0);
  const [loTotal, setLoTotal] = useState(0);
  const [loTotalPages, setLoTotalPages] = useState(1);
  const [loLoading, setLoLoading] = useState(false);
  const [loModalOpen, setLoModalOpen] = useState(false);
  const [loModalMode, setLoModalMode] = useState<"create" | "edit">("create");
  const [editingLoId, setEditingLoId] = useState<string | null>(null);
  const [viewLoanOfficer, setViewLoanOfficer] = useState<BrokerTeamMember | null>(null);
  const [loActivityOpen, setLoActivityOpen] = useState(false);
  const [loActivityOfficer, setLoActivityOfficer] = useState<BrokerTeamMember | null>(null);
  const [activeLoMenuId, setActiveLoMenuId] = useState<string | null>(null);
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);
  const [loMenuPos, setLoMenuPos] = useState({ top: 0, left: 0 });
  const loMenuRef = useRef<HTMLDivElement | null>(null);

  const [sbSearch, setSbSearch] = useState("");
  const [debouncedSbSearch, setDebouncedSbSearch] = useState("");
  const [sbPage, setSbPage] = useState(1);
  const [sbLimit, setSbLimit] = useState(10);
  const sbLimitRef = useRef(sbLimit);
  sbLimitRef.current = sbLimit;
  const sbRequestRef = useRef(0);
  const [sbTotal, setSbTotal] = useState(0);
  const [sbTotalPages, setSbTotalPages] = useState(1);
  const [sbLoading, setSbLoading] = useState(false);
  const [sbModalOpen, setSbModalOpen] = useState(false);
  const [sbModalMode, setSbModalMode] = useState<"create" | "edit">("create");
  const [editingSbId, setEditingSbId] = useState<string | null>(null);
  const [viewSubBroker, setViewSubBroker] = useState<BrokerTeamMember | null>(null);
  const [activeSbMenuId, setActiveSbMenuId] = useState<string | null>(null);
  const [sbMenuPos, setSbMenuPos] = useState({ top: 0, left: 0 });
  const sbMenuRef = useRef<HTMLDivElement | null>(null);

  const [clientSearch, setClientSearch] = useState("");
  const [debouncedClientSearch, setDebouncedClientSearch] = useState("");
  const [clientPage, setClientPage] = useState(1);
  const [clientLimit, setClientLimit] = useState(10);
  const clientLimitRef = useRef(clientLimit);
  clientLimitRef.current = clientLimit;
  const clientRequestRef = useRef(0);
  const [clientTotal, setClientTotal] = useState(0);
  const [clientTotalPages, setClientTotalPages] = useState(1);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [viewClient, setViewClient] = useState<BrokerClientRow | null>(null);
  const openApplicationDetail = (applicationId: string) => {
    openLoanPipelineDetail(navigate, applicationId, {
      path: BROKER_DETAIL_PATH,
      label: "Back to Broker Applications",
      state: { brokerId, tab: "applications" },
    });
  };
  const [activeClientMenuId, setActiveClientMenuId] = useState<string | null>(null);
  const [clientMenuPos, setClientMenuPos] = useState({ top: 0, left: 0 });
  const clientMenuRef = useRef<HTMLDivElement | null>(null);

  const [lenderSearch, setLenderSearch] = useState("");
  const [debouncedLenderSearch, setDebouncedLenderSearch] = useState("");
  const [lenderPage, setLenderPage] = useState(1);
  const [lenderLimit] = useState(10);
  const [lenderTotal, setLenderTotal] = useState(0);
  const [lenderTotalPages, setLenderTotalPages] = useState(1);
  const [lendersLoading, setLendersLoading] = useState(false);
  const [lenders, setLenders] = useState<BrokerLenderAccessRow[]>([]);
  const [viewLender, setViewLender] = useState<BrokerLenderAccessRow | null>(null);
  const [assignLenderOpen, setAssignLenderOpen] = useState(false);
  const [activeLenderMenuId, setActiveLenderMenuId] = useState<string | null>(null);
  const [lenderMenuPos, setLenderMenuPos] = useState({ top: 0, left: 0 });
  const lenderMenuRef = useRef<HTMLDivElement | null>(null);

  useKeepMenuInViewport(contactMenuRef, activeContactMenuId, contactMenuPos, setContactMenuPos);
  useKeepMenuInViewport(loMenuRef, activeLoMenuId, loMenuPos, setLoMenuPos);
  useKeepMenuInViewport(sbMenuRef, activeSbMenuId, sbMenuPos, setSbMenuPos);
  useKeepMenuInViewport(clientMenuRef, activeClientMenuId, clientMenuPos, setClientMenuPos);
  useKeepMenuInViewport(lenderMenuRef, activeLenderMenuId, lenderMenuPos, setLenderMenuPos);

  const activeMenuLoanOfficer = useMemo(
    () => loanOfficers.find((row) => row.id === activeLoMenuId) || null,
    [activeLoMenuId, loanOfficers],
  );

  const closeLoMenu = useCallback(() => {
    setActiveLoMenuId(null);
  }, []);

  const activeMenuSubBroker = useMemo(
    () => subBrokers.find((row) => row.id === activeSbMenuId) || null,
    [activeSbMenuId, subBrokers],
  );

  const closeSbMenu = useCallback(() => {
    setActiveSbMenuId(null);
  }, []);

  const activeMenuClient = useMemo(
    () => clients.find((row) => row.id === activeClientMenuId) || null,
    [activeClientMenuId, clients],
  );

  const closeClientMenu = useCallback(() => {
    setActiveClientMenuId(null);
  }, []);

  const activeMenuLender = useMemo(
    () => lenders.find((row) => row.id === activeLenderMenuId) || null,
    [activeLenderMenuId, lenders],
  );

  const closeLenderMenu = useCallback(() => {
    setActiveLenderMenuId(null);
  }, []);

  useEffect(() => {
    if (!activeLenderMenuId) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        lenderMenuRef.current?.contains(target) ||
        (target instanceof Element && target.closest("[data-lender-menu-trigger]"))
      ) {
        return;
      }
      closeLenderMenu();
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeLenderMenu();
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [activeLenderMenuId, closeLenderMenu]);

  useEffect(() => {
    if (!activeClientMenuId) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        clientMenuRef.current?.contains(target) ||
        (target instanceof Element && target.closest("[data-client-menu-trigger]"))
      ) {
        return;
      }
      closeClientMenu();
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeClientMenu();
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [activeClientMenuId, closeClientMenu]);

  useEffect(() => {
    if (!activeSbMenuId) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        sbMenuRef.current?.contains(target) ||
        (target instanceof Element && target.closest("[data-sb-menu-trigger]"))
      ) {
        return;
      }
      closeSbMenu();
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeSbMenu();
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [activeSbMenuId, closeSbMenu]);

  useEffect(() => {
    if (!activeLoMenuId) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        loMenuRef.current?.contains(target) ||
        (target instanceof Element && target.closest("[data-lo-menu-trigger]"))
      ) {
        return;
      }
      closeLoMenu();
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeLoMenu();
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [activeLoMenuId, closeLoMenu]);

  const closeContactMenu = useCallback(() => {
    setActiveContactMenuId(null);
  }, []);

  const activeMenuContact = useMemo(
    () => contacts.find((contact) => contact.id === activeContactMenuId) || null,
    [activeContactMenuId, contacts],
  );

  useEffect(() => {
    if (!activeContactMenuId) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        contactMenuRef.current?.contains(target) ||
        (target instanceof Element && target.closest("[data-contact-menu-trigger]"))
      ) {
        return;
      }
      closeContactMenu();
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeContactMenu();
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [activeContactMenuId, closeContactMenu]);

  const loadContacts = useCallback(
    async (page = 1, search = "") => {
      if (!brokerId) return;

      const requestId = ++contactRequestRef.current;
      setContactsLoading(true);
      try {
        const json = await fetchBrokerContacts(brokerId, page, search, contactLimitRef.current);
        if (requestId !== contactRequestRef.current) return;
        setContacts(json.data || []);
        setContactTotal(json.meta?.total ?? json.data?.length ?? 0);
        setContactTotalPages(json.meta?.totalPages ?? 1);
        setContactPage(json.meta?.page ?? page);
      } catch (err: any) {
        if (requestId !== contactRequestRef.current) return;
        toast.error(err.message || "Failed to load contacts");
      } finally {
        if (requestId === contactRequestRef.current) setContactsLoading(false);
      }
    },
    [brokerId],
  );

  const loadLoanOfficers = useCallback(
    async (page = 1, search = "") => {
      if (!brokerId) return;

      const requestId = ++loRequestRef.current;
      setLoLoading(true);
      try {
        const json = await fetchBrokerLoanOfficers(brokerId, page, search, loLimitRef.current);
        if (requestId !== loRequestRef.current) return;
        setLoanOfficers(json.data || []);
        setLoTotal(json.meta?.total ?? json.data?.length ?? 0);
        setLoTotalPages(json.meta?.totalPages ?? 1);
        setLoPage(json.meta?.page ?? page);
      } catch (err: any) {
        if (requestId !== loRequestRef.current) return;
        toast.error(err.message || "Failed to load loan officers");
      } finally {
        if (requestId === loRequestRef.current) setLoLoading(false);
      }
    },
    [brokerId],
  );

  const loadSubBrokers = useCallback(
    async (page = 1, search = "") => {
      if (!brokerId) return;

      const requestId = ++sbRequestRef.current;
      setSbLoading(true);
      try {
        const json = await fetchBrokerSubBrokers(brokerId, page, search, sbLimitRef.current);
        if (requestId !== sbRequestRef.current) return;
        setSubBrokers(json.data || []);
        setSbTotal(json.meta?.total ?? json.data?.length ?? 0);
        setSbTotalPages(json.meta?.totalPages ?? 1);
        setSbPage(json.meta?.page ?? page);
      } catch (err: any) {
        if (requestId !== sbRequestRef.current) return;
        toast.error(err.message || "Failed to load Co brokers");
      } finally {
        if (requestId === sbRequestRef.current) setSbLoading(false);
      }
    },
    [brokerId],
  );

  const loadClients = useCallback(
    async (page = 1, search = "") => {
      if (!brokerId) return;

      const requestId = ++clientRequestRef.current;
      setClientsLoading(true);
      try {
        const json = await fetchBrokerClients(brokerId, page, search, clientLimitRef.current);
        if (requestId !== clientRequestRef.current) return;
        setClients(json.data || []);
        setClientTotal(json.meta?.total ?? json.data?.length ?? 0);
        setClientTotalPages(json.meta?.totalPages ?? 1);
        setClientPage(json.meta?.page ?? page);
      } catch (err: any) {
        if (requestId !== clientRequestRef.current) return;
        toast.error(err.message || "Failed to load clients");
      } finally {
        if (requestId === clientRequestRef.current) setClientsLoading(false);
      }
    },
    [brokerId],
  );

  const loadLenders = useCallback(
    async (page = 1, search = "") => {
      if (!brokerId) return;

      setLendersLoading(true);
      try {
        const json = await fetchBrokerLenders(brokerId, page, search, lenderLimit);
        setLenders(json.data || []);
        setLenderTotal(json.meta?.total ?? json.data?.length ?? 0);
        setLenderTotalPages(json.meta?.totalPages ?? 1);
        setLenderPage(json.meta?.page ?? page);
      } catch (err: any) {
        toast.error(err.message || "Failed to load lenders");
      } finally {
        setLendersLoading(false);
      }
    },
    [brokerId, lenderLimit],
  );

  const loadApplications = useCallback(
    async (page = 1, search = "", status = "") => {
      if (!brokerId) return;

      const requestId = ++appRequestRef.current;
      setApplicationsLoading(true);
      try {
        const json = await fetchBrokerApplications(brokerId, {
          page,
          limit: appLimitRef.current,
          search,
          status,
        });
        if (requestId !== appRequestRef.current) return;
        const pagination = json.pagination ?? json.meta;
        setApplications(json.data || []);
        setAppTotal(pagination?.total ?? json.total ?? json.data?.length ?? 0);
        setAppTotalPages(pagination?.totalPages ?? 1);
        setAppPage(pagination?.page ?? page);
        setAppTotalAmount(json.summary?.totalAmount ?? 0);
        setAppStatusCounts(json.summary?.statusCounts || {});
        setAppCountsTotal(json.summary?.countsTotal ?? pagination?.total ?? json.data?.length ?? 0);
        setAppInReviewCount(json.summary?.inReviewCount ?? 0);
        setAppApprovedCount(json.summary?.approvedCount ?? 0);
      } catch (err: any) {
        if (requestId !== appRequestRef.current) return;
        toast.error(err.message || "Failed to load applications");
      } finally {
        if (requestId === appRequestRef.current) setApplicationsLoading(false);
      }
    },
    [brokerId],
  );

  const loadCore = useCallback(async () => {
    if (!brokerId) return;
    const json = await fetchBrokerDetail(brokerId);
    setBroker(json.data);
  }, [brokerId]);

  const loadTabData = useCallback(
    async (tab: TabKey) => {
      if (!brokerId) return;

      setTabLoading(true);
      try {
        if (tab === "subscription") {
          const json = await fetchBrokerSubscription(brokerId);
          setSubscription(json.success ? (json.data ?? null) : null);
        }
      } catch (err: any) {
        toast.error(err.message || "Failed to load tab data");
      } finally {
        setTabLoading(false);
      }
    },
    [brokerId],
  );

  const loadAll = useCallback(async () => {
    if (!brokerId) return;
    try {
      setRefreshing(true);
      await loadCore();
      await Promise.all([
        loadContacts(1, ""),
        loadLoanOfficers(1, ""),
        loadSubBrokers(1, ""),
        loadClients(1, ""),
        loadLenders(1, ""),
        loadApplications(1, ""),
        loadTabData("subscription"),
      ]);
    } catch (err: any) {
      toast.error(err.message || "Failed to load broker details");
      setBroker(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [brokerId, loadCore, loadContacts, loadLoanOfficers, loadSubBrokers, loadClients, loadLenders, loadApplications, loadTabData]);

  useEffect(() => {
    setLoading(true);
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (loading) return;
    if (["overview", "lenders", "contacts", "loan-officers", "Co brokers", "clients", "applications"].includes(activeTab)) return;
    loadTabData(activeTab);
  }, [activeTab, loadTabData, loading]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedContactSearch(contactSearch.trim());
      setContactPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [contactSearch]);

  useEffect(() => {
    if (loading || activeTab !== "contacts" || !brokerId) return;
    loadContacts(contactPage, debouncedContactSearch);
  }, [activeTab, loading, brokerId, contactPage, contactLimit, debouncedContactSearch, loadContacts]);

  useEffect(() => {
    if (loading || activeTab !== "loan-officers" || !brokerId) return;
    loadLoanOfficers(loPage, debouncedLoSearch);
  }, [activeTab, loading, brokerId, loPage, loLimit, debouncedLoSearch, loadLoanOfficers]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSbSearch(sbSearch.trim());
      setSbPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [sbSearch]);

  useEffect(() => {
    if (loading || activeTab !== "Co brokers" || !brokerId) return;
    loadSubBrokers(sbPage, debouncedSbSearch);
  }, [activeTab, loading, brokerId, sbPage, sbLimit, debouncedSbSearch, loadSubBrokers]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedClientSearch(clientSearch.trim());
      setClientPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [clientSearch]);

  useEffect(() => {
    if (loading || activeTab !== "clients" || !brokerId) return;
    loadClients(clientPage, debouncedClientSearch);
  }, [activeTab, loading, brokerId, clientPage, clientLimit, debouncedClientSearch, loadClients]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedLenderSearch(lenderSearch.trim());
      setLenderPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [lenderSearch]);

  useEffect(() => {
    if (loading || activeTab !== "lenders" || !brokerId) return;
    loadLenders(lenderPage, debouncedLenderSearch);
  }, [activeTab, loading, brokerId, lenderPage, debouncedLenderSearch, loadLenders]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedAppSearch(appSearch.trim());
      setAppPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [appSearch]);

  useEffect(() => {
    if (loading || activeTab !== "applications" || !brokerId) return;
    loadApplications(appPage, debouncedAppSearch, appStatus);
  }, [activeTab, loading, brokerId, appPage, appLimit, appStatus, debouncedAppSearch, loadApplications]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedLoSearch(loSearch.trim());
      setLoPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [loSearch]);

  const overviewStats = useMemo(
    () => [
      { label: "Contacts", value: contactTotal, tab: "contacts" as TabKey, icon: <ContactRound size={14} /> },
      { label: "Loan officers", value: loTotal, tab: "loan-officers" as TabKey, icon: <Briefcase size={14} /> },
      { label: "Co Brokers", value: sbTotal, tab: "Co brokers" as TabKey, icon: <UsersRound size={14} /> },
      { label: "Clients", value: clientTotal, tab: "clients" as TabKey, icon: <Users size={14} /> },
      {
        label: "Lenders",
        value: lenderTotal,
        tab: "lenders" as TabKey,
        icon: <Link2 size={14} />,
      },
      { label: "Applications", value: appTotal, tab: "applications" as TabKey, icon: <FileText size={14} /> },
    ],
    [appTotal, clientTotal, contactTotal, lenderTotal, loTotal, sbTotal],
  );

  const updateContactField = <K extends keyof BrokerContactInput>(key: K, value: BrokerContactInput[K]) => {
    let nextValue = value;

    if (typeof value === "string") {
      if (isContactPhoneField(key)) {
        nextValue = formatContactPhone(value) as BrokerContactInput[K];
      } else if (key === "zipCode") {
        nextValue = formatContactZipCode(value) as BrokerContactInput[K];
      }
    }

    setContactForm((prev) => ({ ...prev, [key]: nextValue }));
    setContactFormErrors((prev) => ({ ...prev, [key]: undefined }));
    setContactFormError("");
  };

  const openCreateContactModal = () => {
    setContactModalMode("create");
    setEditingContactId(null);
    setContactForm(initialContactForm);
    setContactFormErrors({});
    setContactFormError("");
    setContactModalOpen(true);
  };

  const openEditContactModal = (contact: BrokerContact) => {
    setContactModalMode("edit");
    setEditingContactId(contact.id);
    setContactForm({
      contactType: (contact.contactType as BrokerContactInput["contactType"]) || "LENDER",
      firstName: contact.firstName || "",
      lastName: contact.lastName || "",
      email: contact.email || "",
      companyName: contact.companyName || "",
      website: contact.website || "",
      phone: formatContactPhoneValue(contact.phone),
      tollFree: formatContactPhoneValue(contact.tollFree),
      cellNumber: formatContactPhoneValue(contact.cellNumber),
      faxNumber: formatContactPhoneValue(contact.faxNumber),
      address: contact.address || "",
      city: contact.city || "",
      state: contact.state || "",
      zipCode: contact.zipCode || "",
      stateOfFormation: contact.stateOfFormation || "",
      entityType: contact.entityType || "",
      description: contact.description || "",
    });
    setContactFormErrors({});
    setContactFormError("");
    setContactModalOpen(true);
  };

  const closeContactModal = () => {
    setContactModalOpen(false);
    setEditingContactId(null);
    setContactForm(initialContactForm);
    setContactFormErrors({});
    setContactFormError("");
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brokerId) return;

    const validationErrors = validateBrokerContactForm(contactForm);
    if (Object.keys(validationErrors).length > 0) {
      setContactFormErrors(validationErrors);
      setContactFormError("Please fix the highlighted fields.");
      return;
    }

    try {
      setContactSaving(true);
      setContactFormError("");

      const payload: BrokerContactInput = {
        contactType: contactForm.contactType,
        firstName: contactForm.firstName?.trim() || "",
        lastName: contactForm.lastName?.trim() || "",
        email: contactForm.email?.trim() || "",
        companyName: contactForm.companyName?.trim() || "",
        website: contactForm.website?.trim() || "",
        phone: contactForm.phone?.trim() || "",
        tollFree: contactForm.tollFree?.trim() || "",
        cellNumber: contactForm.cellNumber?.trim() || "",
        faxNumber: contactForm.faxNumber?.trim() || "",
        address: contactForm.address?.trim() || "",
        city: contactForm.city?.trim() || "",
        state: contactForm.state?.trim() || "",
        zipCode: contactForm.zipCode?.trim() || "",
        stateOfFormation: contactForm.stateOfFormation?.trim() || "",
        entityType: contactForm.entityType?.trim() || "",
        description: contactForm.description?.trim() || "",
      };

      if (contactModalMode === "create") {
        await createBrokerContact(brokerId, payload);
        toast.success("Contact created");
      } else if (editingContactId) {
        await updateBrokerContact(brokerId, editingContactId, payload);
        toast.success("Contact updated");
      }

      closeContactModal();
      await loadContacts(contactPage, debouncedContactSearch);
    } catch (err: any) {
      setContactFormError(err.message || "Failed to save contact");
    } finally {
      setContactSaving(false);
    }
  };

  const handleDeleteContact = async (contact: BrokerContact) => {
    if (!brokerId) return;

    const result = await Swal.fire({
      title: "Delete contact?",
      text: `${personName(contact.firstName, contact.lastName, contact.email || contact.companyName || undefined)} will be removed from this broker.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Delete",
    });

    if (!result.isConfirmed) return;

    try {
      await deleteBrokerContact(brokerId, contact.id);
      toast.success("Contact deleted");
      await loadContacts(contactPage, debouncedContactSearch);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete contact");
    }
  };

  const openCreateLoModal = () => {
    setLoModalMode("create");
    setEditingLoId(null);
    setLoModalOpen(true);
  };

  const openEditLoModal = (officer: BrokerTeamMember) => {
    setLoModalMode("edit");
    setEditingLoId(officer.id);
    setLoModalOpen(true);
  };

  const closeLoModal = () => {
    setLoModalOpen(false);
    setEditingLoId(null);
  };

  const openLoActivity = (officer?: BrokerTeamMember | null) => {
    setLoActivityOfficer(officer ?? null);
    setLoActivityOpen(true);
  };

  const closeLoActivity = () => {
    setLoActivityOpen(false);
    setLoActivityOfficer(null);
  };

  const handleToggleLoStatus = async (officer: BrokerTeamMember) => {
    const active = officer.status === "ACTIVE";
    const next = active ? "DISABLED" : "ACTIVE";

    const result = await Swal.fire({
      title: active ? "Disable loan officer?" : "Activate loan officer?",
      text: `${personName(officer.firstName, officer.lastName, officer.email)} will be marked as ${next}.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#2563eb",
      cancelButtonColor: "#6b7280",
    });
    if (!result.isConfirmed) return;

    try {
      await updateBrokerLoanOfficerStatus(officer.id, next);
      toast.success(`Loan officer is now ${next}`);
      await loadLoanOfficers(loPage, debouncedLoSearch);
    } catch (err: any) {
      toast.error(err.message || "Failed to update status");
    }
  };

  const handleDeleteLoanOfficer = async (officer: BrokerTeamMember) => {
    const result = await Swal.fire({
      title: "Delete loan officer?",
      text: `${personName(officer.firstName, officer.lastName, officer.email)} will be removed from this broker.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Delete",
    });
    if (!result.isConfirmed) return;

    try {
      await deleteBrokerLoanOfficer(officer.id);
      toast.success("Loan officer deleted");
      await loadLoanOfficers(loPage, debouncedLoSearch);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete loan officer");
    }
  };

  const handleAccessLoanOfficerPortal = async (officer: BrokerTeamMember) => {
    if (!brokerId) {
      toast.error("Broker not found");
      return;
    }
    if (officer.status !== "ACTIVE") {
      toast.error("Only active loan officers can be accessed");
      return;
    }

    const newTab = openBlankPortalTab();
    if (!newTab) {
      toast.error(
        "Popup blocked. Allow popups to open the loan officer portal in a new tab.",
      );
      return;
    }

    try {
      setImpersonatingId(officer.id);
      closeLoMenu();

      const json = await impersonateBrokerLoanOfficer(brokerId, officer.id);
      const params: Record<string, string> = {
        token: json.token,
        user: JSON.stringify(json.user),
        redirectTo: json.redirectTo || "/loan-officer/dashboard",
      };
      if (json.permissions?.length) {
        params.permissions = JSON.stringify(json.permissions);
      }

      navigatePortalTab(
        newTab,
        buildImpersonatePortalUrl("/loan-officer/impersonate", params),
      );

      toast.success(
        `Opened portal for ${personName(officer.firstName, officer.lastName, officer.email)}`,
      );
    } catch (err: any) {
      newTab.close();
      toast.error(err.message || "Failed to open loan officer portal");
    } finally {
      setImpersonatingId(null);
    }
  };

  const handleAccessSubBrokerPortal = async (subBroker: BrokerTeamMember) => {
    if (!brokerId) {
      toast.error("Broker not found");
      return;
    }
    if (subBroker.status !== "ACTIVE") {
      toast.error("Only active co-brokers can be accessed");
      return;
    }

    const newTab = openBlankPortalTab();
    if (!newTab) {
      toast.error(
        "Popup blocked. Allow popups to open the co-broker portal in a new tab.",
      );
      return;
    }

    try {
      setImpersonatingId(subBroker.id);
      closeSbMenu();

      const json = await impersonateBrokerSubBroker(brokerId, subBroker.id);
      const params: Record<string, string> = {
        token: json.token,
        user: JSON.stringify(json.user),
        redirectTo: json.redirectTo || "/sub-broker/dashboard",
      };
      if (json.branding) {
        params.branding = JSON.stringify(json.branding);
      }

      navigatePortalTab(
        newTab,
        buildImpersonatePortalUrl("/sub-broker/impersonate", params),
      );

      toast.success(
        `Opened portal for ${personName(subBroker.firstName, subBroker.lastName, subBroker.email)}`,
      );
    } catch (err: any) {
      newTab.close();
      toast.error(err.message || "Failed to open co-broker portal");
    } finally {
      setImpersonatingId(null);
    }
  };

  const handleAccessClientPortal = async (client: BrokerClientRow) => {
    if (!brokerId) {
      toast.error("Broker not found");
      return;
    }
    if (client.isActive === false) {
      toast.error("Only active clients can be accessed");
      return;
    }

    const newTab = openBlankPortalTab();
    if (!newTab) {
      toast.error(
        "Popup blocked. Allow popups to open the client portal in a new tab.",
      );
      return;
    }

    try {
      setImpersonatingId(client.id);
      closeClientMenu();

      const json = await impersonateBrokerClient(brokerId, client.id);
      navigatePortalTab(
        newTab,
        buildImpersonatePortalUrl("/client-portal/impersonate", {
          token: json.token,
          user: JSON.stringify(json.user),
          redirectTo: json.redirectTo || "/client-portal",
        }),
      );

      toast.success(`Opened portal for ${clientName(client)}`);
    } catch (err: any) {
      newTab.close();
      toast.error(err.message || "Failed to open client portal");
    } finally {
      setImpersonatingId(null);
    }
  };

  const openCreateSbModal = () => {
    setSbModalMode("create");
    setEditingSbId(null);
    setSbModalOpen(true);
  };

  const openEditSbModal = (subBroker: BrokerTeamMember) => {
    setSbModalMode("edit");
    setEditingSbId(subBroker.id);
    setSbModalOpen(true);
  };

  const closeSbModal = () => {
    setSbModalOpen(false);
    setEditingSbId(null);
  };

  const handleToggleSbStatus = async (subBroker: BrokerTeamMember) => {
    if (!brokerId) return;
    const active = subBroker.status === "ACTIVE";
    const next = active ? "DISABLED" : "ACTIVE";

    const result = await Swal.fire({
      title: active ? "Disable Co broker?" : "Activate Co broker?",
      text: `${personName(subBroker.firstName, subBroker.lastName, subBroker.email)} will be marked as ${next}.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#2563eb",
      cancelButtonColor: "#6b7280",
    });
    if (!result.isConfirmed) return;

    try {
      await updateBrokerSubBrokerStatus(brokerId, subBroker.id, next);
      toast.success(`Co broker is now ${next}`);
      await loadSubBrokers(sbPage, debouncedSbSearch);
    } catch (err: any) {
      toast.error(err.message || "Failed to update status");
    }
  };

  const handleDeleteSubBroker = async (subBroker: BrokerTeamMember) => {
    if (!brokerId) return;

    const result = await Swal.fire({
      title: "Delete Co broker?",
      text: `${personName(subBroker.firstName, subBroker.lastName, subBroker.email)} will be removed from this broker.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Delete",
    });
    if (!result.isConfirmed) return;

    try {
      await deleteBrokerSubBroker(brokerId, subBroker.id);
      toast.success("Co broker deleted");
      await loadSubBrokers(sbPage, debouncedSbSearch);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete Co broker");
    }
  };

  const handleToggleClientStatus = async (client: BrokerClientRow) => {
    const active = client.isActive === true;
    const next = !active;

    const result = await Swal.fire({
      title: active ? "Suspend client?" : "Activate client?",
      text: `${clientName(client)} will be marked as ${next ? "active" : "inactive"}.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#2563eb",
      cancelButtonColor: "#6b7280",
    });
    if (!result.isConfirmed) return;

    try {
      await updateBrokerClientStatus(client.id, next);
      toast.success(next ? "Client activated" : "Client suspended");
      await loadClients(clientPage, debouncedClientSearch);
    } catch (err: any) {
      toast.error(err.message || "Failed to update client status");
    }
  };

  const handleDeleteClient = async (client: BrokerClientRow) => {
    const result = await Swal.fire({
      title: "Remove client?",
      text: `${clientName(client)} will be soft-deleted from the platform.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Delete",
    });
    if (!result.isConfirmed) return;

    try {
      await deleteBrokerClient(client.id);
      toast.success("Client removed");
      await loadClients(clientPage, debouncedClientSearch);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete client");
    }
  };

  const handleToggleLenderStatus = async (access: BrokerLenderAccessRow) => {
    if (!brokerId) return;

    const active = access.isActive === true;
    const next = !active;

    const result = await Swal.fire({
      title: active ? "Disconnect lender?" : "Reconnect lender?",
      text: `${access.lender?.name || "This lender"} will be marked as ${next ? "connected" : "disconnected"}.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#2563eb",
      cancelButtonColor: "#6b7280",
    });
    if (!result.isConfirmed) return;

    try {
      await updateBrokerLenderStatus(brokerId, access.id, next);
      toast.success(next ? "Lender connected" : "Lender disconnected");
      await loadLenders(lenderPage, debouncedLenderSearch);
      await loadCore();
    } catch (err: any) {
      toast.error(err.message || "Failed to update lender connection");
    }
  };

  const handleRemoveLender = async (access: BrokerLenderAccessRow) => {
    if (!brokerId) return;

    const result = await Swal.fire({
      title: "Remove lender?",
      text: `${access.lender?.name || "This lender"} will be removed from this broker.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Remove",
    });
    if (!result.isConfirmed) return;

    try {
      await removeBrokerLender(brokerId, access.id);
      toast.success("Lender removed");
      await loadLenders(lenderPage, debouncedLenderSearch);
      await loadCore();
    } catch (err: any) {
      toast.error(err.message || "Failed to remove lender");
    }
  };

  const openEditBroker = () => {
    if (!broker) return;
    const admin = resolveBrokerPrimaryAdmin(broker);
    setEditingBroker({
      id: broker.id,
      name: resolveBrokerOrganizationName(broker),
      email: broker.email || "",
      phone: broker.phone || "",
      status: broker.status,
      adminId: admin?.id,
      adminFirstName: admin?.firstName || "",
      adminLastName: admin?.lastName || "",
      adminEmail: admin?.email || "",
      adminPhone: admin?.phone || "",
      adminStatus: admin?.status || "",
      adminProfile: resolveBrokerAdminProfile(broker),
      createdAt: broker.createdAt,
    });
  };

  const handleEditBrokerSave = async (updated: EditBroker) => {
    if (!brokerId) return;

    try {
      await updateBrokerOrganization(brokerId, {
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        status: updated.status,
        admin: {
          id: updated.adminId,
          firstName: updated.adminFirstName,
          lastName: updated.adminLastName,
          email: updated.adminEmail,
          phone: updated.adminPhone || "",
          password: updated.adminPassword?.trim() || undefined,
          status: updated.adminStatus,
          profile: updated.adminProfile || undefined,
        },
      });
      toast.success("Broker updated");
      setEditingBroker(null);
      await loadCore();
    } catch (err: any) {
      toast.error(err.message || "Failed to update broker");
    }
  };

  const handleDeleteBroker = async () => {
    if (!brokerId || !broker) return;
    const confirmed = await confirmBrokerDelete(
      resolveBrokerOrganizationName(broker),
      90,
    );
    if (!confirmed) return;

    try {
      setStatusUpdating(true);
      await deleteBrokerOrganization(brokerId);
      toast.success("Broker deleted. Data is kept for 90 days.");
      navigate("/all-brokers-database");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete broker");
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleChangeBrokerStatus = async () => {
    if (!brokerId || !broker) return;

    const cur = (broker.status || "INACTIVE").toUpperCase();
    const next = cur === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    const result = await Swal.fire({
      title: "Change status?",
      text: `Mark this broker as ${next}?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#2563eb",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, change it",
    });
    if (!result.isConfirmed) return;

    try {
      setStatusUpdating(true);
      await changeBrokerOrganizationStatus(
        brokerId,
        next as "ACTIVE" | "INACTIVE" | "SUSPENDED",
      );
      toast.success(`Broker is now ${next}`);
      await loadCore();
    } catch (err: any) {
      toast.error(err.message || "Failed to update status");
    } finally {
      setStatusUpdating(false);
    }
  };

  if (!brokerId) {
    return <Navigate to="/all-brokers-database" replace />;
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Loading broker details...
      </div>
    );
  }

  if (!broker) {
    return (
      <div className="px-6 py-20 text-center">
        <p className="text-slate-500 mb-4">Broker not found</p>
        <Link to="/all-brokers-database" className="text-brand-500 font-semibold">
          Back to brokers
        </Link>
      </div>
    );
  }

  const primaryAdmin = resolveBrokerPrimaryAdmin(broker);
  const adminProfile = resolveBrokerAdminProfile(broker);

  const renderOverview = () => {
    const activeSubscription = subscription?.subscription;
    const whiteLabel = resolveBrokerWhiteLabel(broker);
    const affiliateLinks = broker.affiliateLinks || [];
    const subscriptionPrice =
      activeSubscription?.billingCycle === "YEARLY"
        ? activeSubscription.package.priceYearly
        : activeSubscription?.package.priceMonthly;

    return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {overviewStats.map((stat) => (
          <button
            key={stat.label}
            type="button"
            onClick={() => setActiveTab(stat.tab)}
            className="group flex items-center gap-3 rounded-2xl border border-border bg-white p-4 text-left transition hover:border-brand-500/40 hover:bg-brand-25 dark:border-slate-800 dark:bg-slate-900"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 transition group-hover:bg-white">
              {stat.icon}
            </span>
            <span className="min-w-0">
              <span className="block text-2xl font-bold leading-none tabular-nums text-text-primary dark:text-white">
                {stat.value}
              </span>
              <span className="mt-1.5 block truncate text-xs font-semibold text-text-secondary">
                {stat.label}
              </span>
            </span>
          </button>
        ))}
      </div>

      <OverviewSection
        title="Broker Details"
        icon={<Building2 size={14} className="text-brand-500" />}
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className={statusBadge(broker.status)}>{broker.status}</span>
          <span className="text-xs text-text-secondary">
            Updated {formatDate(broker.updatedAt)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <OverviewSubsection label="Organization" accent="bg-brand-500" />
          <DetailCell label="Organization name" value={resolveBrokerOrganizationName(broker)} />
          <DetailCell
            label="Organization email"
            value={broker.email}
            icon={<Mail size={12} className="shrink-0 text-slate-400" />}
          />
          <DetailCell
            label="Organization phone"
            value={broker.phone ? formatContactPhoneValue(broker.phone) : undefined}
            icon={<Phone size={12} className="shrink-0 text-slate-400" />}
          />
          <DetailCell label="Organization status" value={broker.status} />
          <DetailCell label="Created" value={formatDate(broker.createdAt)} />
          <DetailCell label="Last updated" value={formatDate(broker.updatedAt)} />

          <OverviewSubsection label="Primary Administrator" accent="bg-emerald-500" />
          <DetailCell
            label="Admin name"
            value={personName(primaryAdmin?.firstName, primaryAdmin?.lastName, primaryAdmin?.email)}
            icon={<User size={12} className="shrink-0 text-slate-400" />}
          />
          <DetailCell
            label="Admin email"
            value={primaryAdmin?.email}
            icon={<Mail size={12} className="shrink-0 text-slate-400" />}
          />
          <DetailCell
            label="Admin phone"
            value={
              primaryAdmin?.phone ? formatContactPhoneValue(primaryAdmin.phone) : undefined
            }
            icon={<Phone size={12} className="shrink-0 text-slate-400" />}
          />
          <DetailCell label="Admin status" value={primaryAdmin?.status} />
          <DetailCell label="Member since" value={formatDate(primaryAdmin?.createdAt)} />
          <DetailCell label="Admin last updated" value={formatDate(primaryAdmin?.updatedAt)} />

          <OverviewSubsection label="Professional Information" accent="bg-teal-500" />
          <DetailCell label="Company" value={adminProfile?.company} />
          <DetailCell label="License number" value={adminProfile?.licenseNumber} />
          <DetailCell
            label="Website"
            value={formatOverviewWebsite(adminProfile?.website)}
            icon={<ExternalLink size={12} className="shrink-0 text-slate-400" />}
          />
          <DetailCell label="Street address" value={adminProfile?.address} />
          <DetailCell label="City" value={adminProfile?.city} />
          <DetailCell
            label="State"
            value={formatOverviewStateName(adminProfile?.state)}
          />
          <DetailCell label="ZIP code" value={adminProfile?.zipCode} />
          <DetailCell
            label="Full address"
            value={formatProfessionalAddress(adminProfile)}
          />

          <OverviewSubsection label="Platform Summary" accent="bg-amber-500" />
          <DetailCell label="Team members" value={broker.counts?.admins ?? broker.admins?.length ?? 0} />
          <DetailCell label="Contacts" value={contactTotal} />
          <DetailCell label="Loan officers" value={loTotal} />
          <DetailCell label="Co Brokers" value={sbTotal} />
          <DetailCell label="Clients" value={clientTotal} />
          <DetailCell label="Connected lenders" value={broker.counts?.lenderAccess ?? lenderTotal} />
          <DetailCell label="Applications" value={appTotal} />
          <DetailCell
            label="Application volume"
            value={
              appTotalAmount > 0
                ? new Intl.NumberFormat("en-US", {
                    style: "currency",
                    currency: "USD",
                    maximumFractionDigits: 0,
                  }).format(appTotalAmount)
                : "—"
            }
          />
          <DetailCell label="Affiliate links" value={broker.counts?.affiliateLinks ?? affiliateLinks.length} />

          <OverviewSubsection label="Subscription" accent="bg-violet-500" />
          <DetailCell label="Current plan" value={activeSubscription?.package?.name} />
          <DetailCell label="Plan code" value={activeSubscription?.package?.code} />
          <DetailCell label="Subscription status" value={activeSubscription?.status} />
          <DetailCell label="Billing cycle" value={activeSubscription?.billingCycle} />
          <DetailCell
            label="Plan price"
            value={
              subscriptionPrice != null
                ? `${formatPrice(subscriptionPrice)} / ${
                    activeSubscription?.billingCycle === "YEARLY" ? "year" : "month"
                  }`
                : undefined
            }
            icon={<Wallet size={12} className="shrink-0 text-slate-400" />}
          />
          <DetailCell
            label="Current period starts"
            value={formatDate(activeSubscription?.currentPeriodStart)}
          />
          <DetailCell
            label="Current period ends"
            value={formatDate(activeSubscription?.currentPeriodEnd)}
          />
          <DetailCell
            label="Trial ends"
            value={
              activeSubscription?.trialEndsAt
                ? formatDate(activeSubscription.trialEndsAt)
                : "—"
            }
          />
          <DetailCell
            label="Cancel at period end"
            value={
              activeSubscription
                ? activeSubscription.cancelAtPeriodEnd
                  ? "Yes"
                  : "No"
                : undefined
            }
          />
        </div>
      </OverviewSection>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <OverviewSection
          title="White Label"
          icon={<Building2 size={14} className="text-brand-500" />}
        >
          {!whiteLabel ? (
            <p className="text-xs text-slate-500">White-label branding is not configured.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <DetailCell label="Brand name" value={whiteLabel.brandName} />
              <DetailCell label="Platform subdomain" value={whiteLabel.platformSubdomain} />
              <DetailCell label="Custom domain" value={whiteLabel.customDomain} />
              <DetailCell
                label="Domain verified"
                value={whiteLabel.domainVerified ? "Yes" : "No"}
              />
              <DetailCell label="SSL status" value={whiteLabel.sslStatus} />
              <DetailCell label="Primary color" value={whiteLabel.primaryColor} />
              <DetailCell label="Secondary color" value={whiteLabel.secondaryColor} />
              <DetailCell label="Support email" value={whiteLabel.supportEmail} />
              <DetailCell
                label="Full white label"
                value={whiteLabel.fullWhiteLabel ? "Enabled" : "Disabled"}
              />
              <DetailCell
                label="Show brand on approval"
                value={whiteLabel.showBrokerBrandOnApproval ? "Yes" : "No"}
              />
            </div>
          )}
        </OverviewSection>

        <OverviewSection
          title="Affiliate Links"
          icon={<ExternalLink size={14} className="text-brand-500" />}
        >
          {affiliateLinks.length === 0 ? (
            <p className="text-xs text-slate-500">No affiliate links created for this broker.</p>
          ) : (
            <div className="space-y-2">
              {affiliateLinks.map((link: any) => (
                <div
                  key={link.id}
                  className="flex flex-col gap-1 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                      {link.code}
                    </p>
                    <p className="text-xs text-slate-500">
                      {link.targetType?.replace(/_/g, " ") || "—"}
                    </p>
                  </div>
                  <span className={statusBadge(link.isActive ? "ACTIVE" : "INACTIVE")}>
                    {link.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </OverviewSection>
      </div>
    </div>
    );
  };

  const renderContacts = () => {
    const from = contactTotal === 0 ? 0 : (contactPage - 1) * contactLimit + 1;
    const to = Math.min(contactPage * contactLimit, contactTotal);

    const typeBadge = (type?: string | null) => {
      const label = formatContactType(type);
      if (label === "—") {
        return <span className="text-xs italic text-text-secondary/70">Not set</span>;
      }
      return (
        <span className="inline-flex items-center rounded-full border border-brand-100 bg-brand-25 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
          {label}
        </span>
      );
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="group relative w-full sm:w-80">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500"
              />
              <input
                type="text"
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder="Search by name, email or company…"
                className="h-10 w-full rounded-xl border border-border bg-white py-2 pl-9 pr-9 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950"
              />
              {contactSearch ? (
                <button
                  type="button"
                  onClick={() => setContactSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface hover:text-text-primary"
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>
            <p className="flex items-center gap-2 text-[13px] text-text-secondary">
              {contactsLoading ? (
                <Loader2 size={14} className="animate-spin text-brand-500" />
              ) : null}
              <span>
                <span className="font-semibold text-text-primary">{contactTotal}</span>{" "}
                contact{contactTotal === 1 ? "" : "s"}
                {debouncedContactSearch ? (
                  <>
                    {" "}matching{" "}
                    <span className="font-semibold text-text-primary">
                      “{debouncedContactSearch}”
                    </span>
                  </>
                ) : null}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-text-secondary">
              Rows per page
              <select
                value={contactLimit}
                onChange={(e) => {
                  setContactLimit(Number(e.target.value));
                  setContactPage(1);
                }}
                className="h-10 cursor-pointer rounded-xl border border-border bg-white px-3 text-sm font-semibold text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950"
              >
                {CONTACT_PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
        <button
          type="button"
          onClick={openCreateContactModal}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition hover:bg-brand-600"
        >
              <Plus size={15} />
          Add Contact
        </button>
          </div>
      </div>

        {contactsLoading && !contacts.length ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
            {Array.from({ length: Math.min(contactLimit, 5) }).map((_, i) => (
              <div
                key={i}
                className="flex animate-pulse items-center gap-4 border-b border-border px-5 py-4 last:border-b-0"
              >
                <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-1/4 rounded bg-slate-100 dark:bg-slate-800" />
                  <div className="h-3 w-1/6 rounded bg-slate-100 dark:bg-slate-800" />
        </div>
                <div className="hidden h-3.5 w-1/5 rounded bg-slate-100 dark:bg-slate-800 md:block" />
                <div className="h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800" />
      </div>
            ))}
        </div>
      ) : !contacts.length ? (
        <EmptyTab
          message={
            debouncedContactSearch
              ? `No contacts found for "${debouncedContactSearch}".`
              : "No contacts yet. Add a broker organization contact."
          }
        />
      ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
            <div
              className={`overflow-x-auto transition-opacity ${contactsLoading ? "opacity-60" : "opacity-100"}`}
            >
            <table className="ds-table [&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700! [&_th]:whitespace-nowrap">
              <thead>
                <tr>
                    <th>Contact</th>
                    <th className="hidden md:table-cell">Email &amp; Phone</th>
                    <th>Type</th>
                    <th className="hidden lg:table-cell">Location</th>
                    <th className="hidden lg:table-cell">Added</th>
                    <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                  {contacts.map((contact) => {
                    const name = personName(
                      contact.firstName,
                      contact.lastName,
                      contact.email || undefined,
                    );
                    const phone = contact.phone || contact.cellNumber;
                    const location = [contact.city, contact.state]
                      .filter(Boolean)
                      .join(", ");
                    return (
                  <tr
                    key={contact.id}
                        onClick={() => setViewContact(contact)}
                        className="cursor-pointer"
                      >
                        <td>
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold uppercase text-brand-600">
                              {name.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <p className="ds-table-title max-w-[220px]" title={name}>
                                {name}
                              </p>
                              <p className="ds-table-meta max-w-[220px]">
                                {contact.companyName || "No company"}
                              </p>
                            </div>
                          </div>
                    </td>
                        <td className="hidden md:table-cell">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Mail size={13} className="shrink-0 text-brand-400" />
                              {contact.email ? (
                                <span
                                  className="max-w-[240px] truncate text-sm text-text-primary"
                                  title={contact.email}
                                >
                                  {contact.email}
                                </span>
                              ) : (
                                <span className="text-xs italic text-text-secondary/70">
                                  No email
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <Phone size={13} className="shrink-0 text-brand-400" />
                              {phone ? (
                                <span className="text-[13px] text-text-secondary">
                                  {phone}
                                </span>
                              ) : (
                                <span className="text-xs italic text-text-secondary/70">
                                  No phone added
                                </span>
                              )}
                            </div>
                          </div>
                    </td>
                        <td>{typeBadge(contact.contactType)}</td>
                        <td className="hidden lg:table-cell">
                          {location ? (
                            <span className="text-sm text-text-secondary">{location}</span>
                          ) : (
                            <span className="text-xs italic text-text-secondary/70">
                              Not provided
                            </span>
                          )}
                    </td>
                        <td className="hidden lg:table-cell">
                          <span className="text-sm text-text-secondary">
                      {formatDate(contact.createdAt)}
                          </span>
                    </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end">
                      <button
                        type="button"
                        data-contact-menu-trigger
                        data-id={contact.id}
                        title="More actions"
                              aria-label="More actions"
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          setContactMenuPos({
                            top: rect.bottom + 4,
                                  left: rect.right - 192,
                          });
                          setActiveContactMenuId(
                            activeContactMenuId === contact.id ? null : contact.id,
                          );
                        }}
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                                activeContactMenuId === contact.id
                                  ? "border-brand-200 bg-brand-25 text-brand-600"
                                  : "border-transparent text-slate-400 hover:bg-surface hover:text-text-primary"
                              }`}
                            >
                              <MoreVertical size={16} />
                      </button>
                          </div>
                    </td>
                  </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

            <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-text-secondary">
                Showing{" "}
                <span className="font-semibold text-text-primary">
                  {from}–{to}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-text-primary">{contactTotal}</span>{" "}
                contact{contactTotal === 1 ? "" : "s"}
              </p>

              {contactTotalPages > 1 ? (
                <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={contactPage <= 1 || contactsLoading}
                  onClick={() => setContactPage((p) => Math.max(p - 1, 1))}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-text-primary transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                >
                    <ChevronLeft size={16} />
                  Prev
                </button>
                  {buildPageList(contactPage, contactTotalPages).map((p, index) =>
                    p === "ellipsis" ? (
                      <span
                        key={`e-${index}`}
                        className="px-1.5 text-sm text-text-secondary"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        disabled={contactsLoading}
                        onClick={() => setContactPage(p)}
                        className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2.5 text-xs font-semibold transition ${
                          p === contactPage
                            ? "bg-brand-500 text-white"
                            : "border border-border bg-white text-text-primary hover:bg-surface dark:border-slate-700 dark:bg-slate-900"
                        }`}
                      >
                        {p}
                      </button>
                    ),
                  )}
                <button
                  type="button"
                  disabled={contactPage >= contactTotalPages || contactsLoading}
                    onClick={() =>
                      setContactPage((p) => Math.min(p + 1, contactTotalPages))
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-text-primary transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                >
                  Next
                    <ChevronRight size={16} />
                </button>
              </div>
              ) : null}
            </div>
        </div>
      )}
    </div>
  );
  };

  const renderLoanOfficers = () => (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-3 dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="group relative w-full sm:w-80">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500"
            />
            <input
              type="text"
              value={loSearch}
              onChange={(e) => setLoSearch(e.target.value)}
              placeholder="Search by name or email…"
              className="h-10 w-full rounded-xl border border-border bg-white py-2 pl-9 pr-9 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950"
            />
            {loSearch ? (
              <button
                type="button"
                onClick={() => setLoSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface hover:text-text-primary"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>
          <p className="flex items-center gap-2 text-[13px] text-text-secondary">
            {loLoading ? <Loader2 size={14} className="animate-spin text-brand-500" /> : null}
            <span>
              <span className="font-semibold text-text-primary">{loTotal}</span> loan officer
              {loTotal === 1 ? "" : "s"}
              {debouncedLoSearch ? (
                <>
                  {" "}matching{" "}
                  <span className="font-semibold text-text-primary">“{debouncedLoSearch}”</span>
                </>
              ) : null}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-text-secondary">
            Rows per page
            <select
              value={loLimit}
              onChange={(e) => {
                setLoLimit(Number(e.target.value));
                setLoPage(1);
              }}
              className="h-10 cursor-pointer rounded-xl border border-border bg-white px-3 text-sm font-semibold text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950"
            >
              {CONTACT_PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => openLoActivity()}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-white px-3.5 text-sm font-semibold text-text-primary transition hover:border-brand-500/40 hover:bg-brand-25 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-950"
          >
            <Activity size={15} />
            LO Activity
          </button>
          <button
            type="button"
            onClick={openCreateLoModal}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition hover:bg-brand-600"
          >
            <Plus size={15} />
            Add Loan Officer
          </button>
        </div>
      </div>

      {loLoading && !loanOfficers.length ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
          {Array.from({ length: Math.min(loLimit, 5) }).map((_, i) => (
            <div
              key={i}
              className="flex animate-pulse items-center gap-4 border-b border-border px-5 py-4 last:border-b-0"
            >
              <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-1/4 rounded bg-slate-100 dark:bg-slate-800" />
                <div className="h-3 w-1/5 rounded bg-slate-100 dark:bg-slate-800" />
        </div>
              <div className="hidden h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800 md:block" />
              <div className="h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800" />
      </div>
          ))}
        </div>
      ) : !loanOfficers.length ? (
        <EmptyTab
          message={
            debouncedLoSearch
              ? `No loan officers found for "${debouncedLoSearch}".`
              : "No loan officers yet. Add a loan officer for this broker."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className={`overflow-x-auto transition-opacity ${loLoading ? "opacity-60" : "opacity-100"}`}>
            <table className="ds-table [&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700! [&_th]:whitespace-nowrap">
              <thead>
                <tr>
                  <th>Loan officer</th>
                  <th className="hidden lg:table-cell">Phone</th>
                  <th title="Click a deal count to view applications">Deals</th>
                  <th className="hidden md:table-cell" title="Click to view loan officer activity">
                      Activity
                  </th>
                  <th>Status</th>
                  <th className="hidden xl:table-cell">Last login</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loanOfficers.map((row) => {
                  const name = personName(row.firstName, row.lastName, row.email);
                  return (
                    <tr key={row.id} onClick={() => setViewLoanOfficer(row)} className="cursor-pointer">
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold uppercase text-brand-600">
                            {name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="ds-table-title max-w-[220px]" title={name}>
                              {name}
                            </p>
                            <p className="ds-table-meta max-w-[240px]" title={row.email}>
                              {row.email || "No email"}
                            </p>
                          </div>
                        </div>
                    </td>
                      <td className="hidden lg:table-cell">
                        <div className="flex items-center gap-2">
                          <Phone size={13} className="shrink-0 text-brand-400" />
                          {row.phone ? (
                            <span className="text-[13px] text-text-secondary">{row.phone}</span>
                          ) : (
                            <span className="text-xs italic text-text-secondary/70">No phone added</span>
                          )}
                        </div>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => openLoanOfficerDeals(row)}
                        title="View assigned applications"
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[13px] font-semibold transition ${
                          (row.assignedDeals ?? 0) > 0
                              ? "border-brand-100 bg-brand-25 text-brand-700 hover:border-brand-300 hover:bg-brand-50"
                              : "border-border bg-surface text-text-secondary hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                        }`}
                      >
                          <Briefcase size={13} className="shrink-0" />
                        {row.assignedDeals ?? 0}
                          <ExternalLink size={11} className="shrink-0 opacity-60" />
                      </button>
                    </td>
                      <td className="hidden md:table-cell" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => openLoActivity(row)}
                        title="View loan officer activity"
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[13px] font-semibold transition ${
                          row.lastActivityAt
                              ? "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300"
                              : "border-border bg-surface text-text-secondary hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                        }`}
                      >
                          <Activity size={13} className="shrink-0" />
                        {formatActivityRelative(row.lastActivityAt)}
                          <ExternalLink size={11} className="shrink-0 opacity-60" />
                      </button>
                    </td>
                      <td>
                        <span className={statusBadge(row.status)}>
                          {row.status === "ACTIVE" ? (
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          ) : null}
                          {row.status}
                        </span>
                    </td>
                      <td className="hidden xl:table-cell">
                        {row.lastLoginAt ? (
                          <span className="text-sm text-text-secondary">{formatLastLogin(row.lastLoginAt)}</span>
                        ) : (
                          <span className="text-xs italic text-text-secondary/70">Never logged in</span>
                        )}
                    </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end">
                      <button
                        type="button"
                        data-lo-menu-trigger
                            data-id={row.id}
                        title="More actions"
                            aria-label="More actions"
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                              setLoMenuPos({ top: rect.bottom + 4, left: rect.right - 192 });
                          setActiveLoMenuId(activeLoMenuId === row.id ? null : row.id);
                        }}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                              activeLoMenuId === row.id
                                ? "border-brand-200 bg-brand-25 text-brand-600"
                                : "border-transparent text-slate-400 hover:bg-surface hover:text-text-primary"
                            }`}
                          >
                            <MoreVertical size={16} />
                      </button>
                        </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <TablePagination
            page={loPage}
            totalPages={loTotalPages}
            total={loTotal}
            limit={loLimit}
            loading={loLoading}
            noun="loan officer"
            onPage={setLoPage}
          />
        </div>
      )}
    </div>
  );

  const renderSubBrokers = () => (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-3 dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="group relative w-full sm:w-80">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500"
            />
            <input
              type="text"
              value={sbSearch}
              onChange={(e) => setSbSearch(e.target.value)}
              placeholder="Search by name or email…"
              className="h-10 w-full rounded-xl border border-border bg-white py-2 pl-9 pr-9 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950"
            />
            {sbSearch ? (
                <button
                  type="button"
                onClick={() => setSbSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface hover:text-text-primary"
              >
                <X size={14} />
                </button>
            ) : null}
              </div>
          <p className="flex items-center gap-2 text-[13px] text-text-secondary">
            {sbLoading ? <Loader2 size={14} className="animate-spin text-brand-500" /> : null}
            <span>
              <span className="font-semibold text-text-primary">{sbTotal}</span> co-broker
              {sbTotal === 1 ? "" : "s"}
              {debouncedSbSearch ? (
                <>
                  {" "}matching{" "}
                  <span className="font-semibold text-text-primary">“{debouncedSbSearch}”</span>
                </>
              ) : null}
            </span>
          </p>
            </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-text-secondary">
            Rows per page
            <select
              value={sbLimit}
              onChange={(e) => {
                setSbLimit(Number(e.target.value));
                setSbPage(1);
              }}
              className="h-10 cursor-pointer rounded-xl border border-border bg-white px-3 text-sm font-semibold text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950"
            >
              {CONTACT_PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        <button
          type="button"
          onClick={openCreateSbModal}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition hover:bg-brand-600"
        >
            <Plus size={15} />
          Add Co broker
        </button>
        </div>
      </div>

      {sbLoading && !subBrokers.length ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
          {Array.from({ length: Math.min(sbLimit, 5) }).map((_, i) => (
            <div
              key={i}
              className="flex animate-pulse items-center gap-4 border-b border-border px-5 py-4 last:border-b-0"
            >
              <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-1/4 rounded bg-slate-100 dark:bg-slate-800" />
                <div className="h-3 w-1/5 rounded bg-slate-100 dark:bg-slate-800" />
        </div>
              <div className="hidden h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800 md:block" />
              <div className="h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800" />
      </div>
          ))}
        </div>
      ) : !subBrokers.length ? (
        <EmptyTab
          message={
            debouncedSbSearch
              ? `No Co brokers found for "${debouncedSbSearch}".`
              : "No Co brokers yet. Add a Co broker for this broker."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className={`overflow-x-auto transition-opacity ${sbLoading ? "opacity-60" : "opacity-100"}`}>
            <table className="ds-table [&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700! [&_th]:whitespace-nowrap">
              <thead>
                <tr>
                  <th>Co broker</th>
                  <th className="hidden lg:table-cell">Phone</th>
                  <th title="Click a count to view assigned applications">Assigned apps</th>
                  <th>Status</th>
                  <th className="hidden md:table-cell">Joined</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {subBrokers.map((row) => {
                  const name = personName(row.firstName, row.lastName, row.email);
                  return (
                    <tr key={row.id} onClick={() => setViewSubBroker(row)} className="cursor-pointer">
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold uppercase text-brand-600">
                            {name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="ds-table-title max-w-[220px]" title={name}>
                              {name}
                            </p>
                            <p className="ds-table-meta max-w-[240px]" title={row.email}>
                              {row.email || "No email"}
                            </p>
                          </div>
                        </div>
                    </td>
                      <td className="hidden lg:table-cell">
                        <div className="flex items-center gap-2">
                          <Phone size={13} className="shrink-0 text-brand-400" />
                          {row.phone ? (
                            <span className="text-[13px] text-text-secondary">{row.phone}</span>
                          ) : (
                            <span className="text-xs italic text-text-secondary/70">No phone added</span>
                          )}
                        </div>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => openSubBrokerApps(row)}
                        title="View assigned applications"
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[13px] font-semibold transition ${
                          (row.assignedApplications ?? 0) > 0
                              ? "border-brand-100 bg-brand-25 text-brand-700 hover:border-brand-300 hover:bg-brand-50"
                              : "border-border bg-surface text-text-secondary hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                        }`}
                      >
                          <FileText size={13} className="shrink-0" />
                        {row.assignedApplications ?? 0}
                          <ExternalLink size={11} className="shrink-0 opacity-60" />
                      </button>
                    </td>
                      <td>
                        <span className={statusBadge(row.status)}>
                          {row.status === "ACTIVE" ? (
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          ) : null}
                          {row.status}
                        </span>
                    </td>
                      <td className="hidden md:table-cell">
                        <span className="text-sm text-text-secondary">{formatDate(row.createdAt)}</span>
                    </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end">
                      <button
                        type="button"
                        data-sb-menu-trigger
                            data-id={row.id}
                        title="More actions"
                            aria-label="More actions"
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                              setSbMenuPos({ top: rect.bottom + 4, left: rect.right - 192 });
                          setActiveSbMenuId(activeSbMenuId === row.id ? null : row.id);
                        }}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                              activeSbMenuId === row.id
                                ? "border-brand-200 bg-brand-25 text-brand-600"
                                : "border-transparent text-slate-400 hover:bg-surface hover:text-text-primary"
                            }`}
                          >
                            <MoreVertical size={16} />
                      </button>
                        </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <TablePagination
            page={sbPage}
            totalPages={sbTotalPages}
            total={sbTotal}
            limit={sbLimit}
            loading={sbLoading}
            noun="co-broker"
            onPage={setSbPage}
          />
        </div>
      )}
    </div>
  );

  const renderClients = () => (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-3 dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="group relative w-full sm:w-80">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500"
            />
          <input
              type="text"
            value={clientSearch}
            onChange={(e) => setClientSearch(e.target.value)}
              placeholder="Search by name or email…"
              className="h-10 w-full rounded-xl border border-border bg-white py-2 pl-9 pr-9 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950"
            />
            {clientSearch ? (
              <button
                type="button"
                onClick={() => setClientSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface hover:text-text-primary"
              >
                <X size={14} />
              </button>
            ) : null}
        </div>
          <p className="flex items-center gap-2 text-[13px] text-text-secondary">
            {clientsLoading ? <Loader2 size={14} className="animate-spin text-brand-500" /> : null}
            <span>
              <span className="font-semibold text-text-primary">{clientTotal}</span> client
              {clientTotal === 1 ? "" : "s"}
              {debouncedClientSearch ? (
                <>
                  {" "}matching{" "}
                  <span className="font-semibold text-text-primary">“{debouncedClientSearch}”</span>
                </>
              ) : null}
            </span>
        </p>
      </div>

        <label className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-text-secondary">
          Rows per page
          <select
            value={clientLimit}
            onChange={(e) => {
              setClientLimit(Number(e.target.value));
              setClientPage(1);
            }}
            className="h-10 cursor-pointer rounded-xl border border-border bg-white px-3 text-sm font-semibold text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950"
          >
            {CONTACT_PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      {clientsLoading && !clients.length ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
          {Array.from({ length: Math.min(clientLimit, 5) }).map((_, i) => (
            <div
              key={i}
              className="flex animate-pulse items-center gap-4 border-b border-border px-5 py-4 last:border-b-0"
            >
              <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-slate-800" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-1/4 rounded bg-slate-100 dark:bg-slate-800" />
                <div className="h-3 w-1/5 rounded bg-slate-100 dark:bg-slate-800" />
              </div>
              <div className="hidden h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800 md:block" />
              <div className="h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      ) : !clients.length ? (
        <EmptyTab
          message={
            debouncedClientSearch
              ? `No clients found for "${debouncedClientSearch}".`
              : "No clients yet for this broker."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className={`overflow-x-auto transition-opacity ${clientsLoading ? "opacity-60" : "opacity-100"}`}>
            <table className="ds-table [&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700! [&_th]:whitespace-nowrap">
              <thead>
                <tr>
                  <th>Client</th>
                  <th className="hidden md:table-cell">Entity</th>
                  <th title="Click a count to view applications">Applications</th>
                  <th>Status</th>
                  <th className="hidden lg:table-cell">Created</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((row) => {
                  const name = clientName(row);
                  const email = row.primaryContact?.email;
                  const phone = row.primaryContact?.phone;
                  return (
                    <tr key={row.id} onClick={() => setViewClient(row)} className="cursor-pointer">
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold uppercase text-brand-600">
                            {name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="ds-table-title max-w-[220px]" title={name}>
                              {name}
                            </p>
                            <p className="ds-table-meta max-w-[260px]" title={email || phone || ""}>
                              {email || phone || "No contact added"}
                            </p>
                          </div>
                        </div>
                    </td>
                      <td className="hidden md:table-cell">
                        {row.entityLabel ? (
                          <span className="inline-flex items-center gap-1.5 text-[13px] text-text-secondary">
                            <Building2 size={13} className="shrink-0 text-brand-400" />
                            {row.entityLabel}
                          </span>
                        ) : (
                          <span className="text-xs italic text-text-secondary/70">No entity added</span>
                        )}
                    </td>
                      <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => openClientApps(row)}
                        title="View client applications"
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[13px] font-semibold transition ${
                          (row.applicationsCount ?? 0) > 0
                              ? "border-brand-100 bg-brand-25 text-brand-700 hover:border-brand-300 hover:bg-brand-50"
                              : "border-border bg-surface text-text-secondary hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                        }`}
                      >
                          <FileText size={13} className="shrink-0" />
                        {row.applicationsCount ?? 0}
                          <ExternalLink size={11} className="shrink-0 opacity-60" />
                      </button>
                    </td>
                      <td>
                      <span className={statusBadge(row.isActive ? "ACTIVE" : "INACTIVE")}>
                          {row.isActive ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> : null}
                        {row.isActive ? "ACTIVE" : "INACTIVE"}
                      </span>
                    </td>
                      <td className="hidden lg:table-cell">
                        <span className="text-sm text-text-secondary">{formatDate(row.createdAt)}</span>
                    </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end">
                      <button
                        type="button"
                        data-client-menu-trigger
                            data-id={row.id}
                        title="More actions"
                            aria-label="More actions"
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                              setClientMenuPos({ top: rect.bottom + 4, left: rect.right - 192 });
                          setActiveClientMenuId(activeClientMenuId === row.id ? null : row.id);
                        }}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                              activeClientMenuId === row.id
                                ? "border-brand-200 bg-brand-25 text-brand-600"
                                : "border-transparent text-slate-400 hover:bg-surface hover:text-text-primary"
                            }`}
                          >
                            <MoreVertical size={16} />
                      </button>
                        </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <TablePagination
            page={clientPage}
            totalPages={clientTotalPages}
            total={clientTotal}
            limit={clientLimit}
            loading={clientsLoading}
            noun="client"
            onPage={setClientPage}
          />
        </div>
      )}
    </div>
  );

  const renderLenders = () => (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          Manage lenders connected to this broker organization.
        </p>
        <button
          type="button"
          onClick={() => setAssignLenderOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-brand-600"
        >
          <Plus size={13} />
          Assign Lender
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={lenderSearch}
            onChange={(e) => setLenderSearch(e.target.value)}
            placeholder="Search lender name or email..."
            className="w-full rounded-lg border border-border bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <p className="text-xs text-slate-400">
          {lenderTotal} lender{lenderTotal === 1 ? "" : "s"}
          {debouncedLenderSearch ? ` matching "${debouncedLenderSearch}"` : ""}
        </p>
      </div>

      {lendersLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-border py-16 text-xs text-slate-500 dark:border-slate-800">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading lenders...
        </div>
      ) : !lenders.length ? (
        <EmptyTab
          message={
            debouncedLenderSearch
              ? `No lenders found for "${debouncedLenderSearch}".`
              : "No lenders assigned to this broker yet."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="ds-table [&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700! [&_th]:whitespace-nowrap">
              <thead>
                <tr>
                  {["Lender", "Email", "Source", "Lender Status", "Connected", "Linked", "Actions"].map((header) => (
                    <th key={header} className="px-3 py-2.5 whitespace-nowrap">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lenders.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5 font-medium text-slate-800 dark:text-slate-100">
                      {row.lender?.name || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                      {row.lender?.email || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                      {formatLenderSource(row.source)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={statusBadge(row.lender?.status)}>
                        {row.lender?.status || "—"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={statusBadge(row.isActive ? "ACTIVE" : "INACTIVE")}>
                        {row.isActive ? "Yes" : "No"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                      {formatDate(row.createdAt)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        data-lender-menu-trigger
                        title="More actions"
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          setLenderMenuPos({ top: rect.bottom + 4, left: rect.right - 192 });
                          setActiveLenderMenuId(activeLenderMenuId === row.id ? null : row.id);
                        }}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                      >
                        <MoreVertical size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {lenderTotalPages > 1 && (
            <div className="flex flex-col gap-2 border-t border-slate-100 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
              <p className="text-xs text-slate-500">
                Page {lenderPage} of {lenderTotalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={lenderPage <= 1 || lendersLoading}
                  onClick={() => setLenderPage((p) => Math.max(p - 1, 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[13px] font-semibold text-slate-600 disabled:opacity-40 dark:border-slate-700"
                >
                  <ChevronLeft size={13} />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={lenderPage >= lenderTotalPages || lendersLoading}
                  onClick={() => setLenderPage((p) => Math.min(p + 1, lenderTotalPages))}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[13px] font-semibold text-slate-600 disabled:opacity-40 dark:border-slate-700"
                >
                  Next
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderApplications = () => {
    const hasAppFilters = Boolean(debouncedAppSearch || appStatus);
    const clearAppFilters = () => {
      setAppSearch("");
      setAppStatus("");
      setAppPage(1);
    };

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
          {[
            {
              label: "Total Volume",
              value: formatCompactMoney(appTotalAmount),
              icon: DollarSign,
              tone: "bg-emerald-50 text-emerald-600",
            },
            {
              label: "Needs Review",
              value: appInReviewCount,
              icon: Clock3,
              tone: "bg-amber-50 text-amber-600",
            },
            {
              label: "Approved",
              value: appApprovedCount,
              icon: CheckCircle,
              tone: "bg-brand-50 text-brand-600",
            },
            {
              label: "All Applications",
              value: appCountsTotal,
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
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.tone}`}>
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
                <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500" />
          <input
                  placeholder="Search application #, borrower, product…"
            value={appSearch}
            onChange={(e) => setAppSearch(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-white py-2 pl-10 pr-9 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                {appSearch ? (
                  <button
                    type="button"
                    onClick={() => setAppSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-text-secondary hover:bg-surface hover:text-text-primary"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                ) : null}
        </div>

              <button
                type="button"
                onClick={() => loadApplications(appPage, debouncedAppSearch, appStatus)}
                disabled={applicationsLoading}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-white px-3 text-sm font-medium text-text-secondary transition hover:bg-surface disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950"
                title="Refresh"
              >
                <RefreshCw size={14} className={applicationsLoading ? "animate-spin" : ""} />
                Refresh
              </button>
      </div>

            <label className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-text-secondary">
              Rows per page
              <select
                value={appLimit}
                onChange={(e) => {
                  setAppLimit(Number(e.target.value));
                  setAppPage(1);
                }}
                className="h-10 cursor-pointer rounded-xl border border-border bg-white px-3 text-sm font-semibold text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {CONTACT_PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
        </div>

          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border px-4 py-2.5 sm:px-5 dark:border-slate-800">
            <span className="mr-1 shrink-0 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
              Status
            </span>
            {APP_STATUS_FILTERS.map(({ value, label }) => {
              const count = value ? appStatusCounts[value] || 0 : appCountsTotal;
              const active = appStatus === value;
              return (
                <button
                  key={value || "all"}
                  type="button"
                  onClick={() => {
                    setAppStatus(value);
                    setAppPage(1);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "bg-brand-500 text-white"
                      : "border border-border bg-white text-text-secondary hover:border-brand-500/40 hover:text-brand-500 dark:border-slate-700 dark:bg-slate-950"
                  }`}
                >
                  {label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                      active ? "bg-white/20" : "bg-slate-100 text-text-secondary dark:bg-slate-800"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
            {hasAppFilters ? (
              <button
                type="button"
                onClick={clearAppFilters}
                className="ml-1 shrink-0 text-xs font-semibold text-brand-500 hover:underline"
              >
                Clear
              </button>
            ) : null}
          </div>

          <div className={`overflow-x-auto transition-opacity ${applicationsLoading && applications.length ? "opacity-60" : "opacity-100"}`}>
            <table className="ds-table w-full">
              <thead>
                <tr>
                  <th>Deal</th>
                  <th className="hidden lg:table-cell">Program</th>
                  <th>Amount</th>
                  <th>Stage</th>
                  <th>Lenders</th>
                  <th className="hidden lg:table-cell">Received</th>
                  <th className="!text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {applicationsLoading && applications.length === 0 ? (
                  Array.from({ length: Math.min(appLimit, 6) }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 7 }).map((__, cell) => (
                        <td key={cell} className={cell === 1 || cell === 5 ? "hidden lg:table-cell" : undefined}>
                          <div className="h-4 animate-pulse rounded bg-surface dark:bg-slate-800" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : applications.length > 0 ? (
                  applications.map((row) => {
                    const programLabel = formatProductCode(row.loanProductCode);
                    const programMissing = !row.loanProductCode;
                    const lenderList = row.lenders || [];
                    const borrower = row.borrowerName || "";
                    return (
                  <tr
                    key={row.applicationId}
                        className="cursor-pointer"
                    onClick={() => openApplicationDetail(row.applicationId)}
                  >
                        <td>
                          <div className="flex items-center gap-3">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-500 text-[11px] font-bold tracking-wide text-white">
                              {nameInitials(borrower)}
                            </span>
                            <div className="min-w-0 max-w-[220px]">
                              <p className="ds-table-title">{borrower || "Untitled"}</p>
                              <p className="ds-table-meta">{row.applicationNumber || row.applicationId}</p>
                              {!programMissing ? (
                                <p className="mt-0.5 truncate text-[11px] text-text-secondary lg:hidden">
                                  {programLabel}
                                </p>
                        ) : null}
                        </div>
                      </div>
                    </td>
                        <td className="hidden lg:table-cell" title={programMissing ? undefined : programLabel}>
                          {programMissing ? (
                            <span className="text-[12px] font-medium italic text-text-secondary/70">Not set</span>
                          ) : (
                            <span className="inline-flex max-w-[200px] truncate rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {programLabel}
                      </span>
                          )}
                    </td>
                        <td>
                          {row.amountRequested != null && Number(row.amountRequested) > 0 ? (
                            <span className="ds-table-amount">{formatCompactMoney(Number(row.amountRequested))}</span>
                          ) : (
                            <span className="text-[12px] font-medium italic text-text-secondary/70">Not set</span>
                          )}
                    </td>
                        <td>
                          <span
                            className={`inline-flex max-w-full items-center truncate rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${appStatusTone(row.status)}`}
                            title={formatAppStatusLabel(row.status)}
                          >
                            {formatAppStatusLabel(row.status)}
                          </span>
                    </td>
                        <td>
                          {lenderList.length === 0 ? (
                            <span className="text-[12px] font-medium italic text-text-secondary/70">Not sent</span>
                          ) : (
                            <div
                              className="flex min-w-0 items-center gap-1.5"
                              title={lenderList.map((l) => l.lenderName).filter(Boolean).join(", ")}
                            >
                              <Building2 className="h-3.5 w-3.5 shrink-0 text-brand-500" />
                              <span className="max-w-[140px] truncate text-[13px] font-medium text-text-primary">
                                {lenderList[0].lenderName || "Lender"}
                              </span>
                              {lenderList.length > 1 ? (
                                <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-500/10 px-1.5 text-[10px] font-semibold text-brand-500">
                                  +{lenderList.length - 1}
                                </span>
                              ) : null}
                            </div>
                          )}
                        </td>
                        <td className="ds-table-muted hidden whitespace-nowrap lg:table-cell">
                      {formatDate(row.createdAt)}
                    </td>
                        <td className="text-right" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                            title="Open application"
                            aria-label="Open application"
                            onClick={() => openApplicationDetail(row.applicationId)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-text-secondary transition hover:border-brand-500/40 hover:bg-brand-25 hover:text-brand-600"
                          >
                            <Eye size={15} />
                </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="px-6 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center">
                        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
                          {hasAppFilters ? <SearchX className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                        </div>
                        <h3 className="text-sm font-semibold text-text-primary dark:text-slate-100">
                          {hasAppFilters ? "No matches for this filter" : "No applications yet"}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                          {hasAppFilters
                            ? "Try another search term or clear the active filter."
                            : "Applications will appear here once this broker creates them."}
                        </p>
                        {hasAppFilters ? (
                <button
                  type="button"
                            onClick={clearAppFilters}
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
            </div>

          {appTotal > 0 ? (
            <TablePagination
              page={appPage}
              totalPages={appTotalPages}
              total={appTotal}
              limit={appLimit}
              loading={applicationsLoading}
              noun="application"
              onPage={setAppPage}
            />
          ) : null}
        </div>
    </div>
  );
  };

  const renderSubscription = () => {
    if (!subscription?.subscription) {
      return (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
            <Wallet size={22} />
          </div>
          <p className="mb-1 text-base font-semibold text-text-primary dark:text-white">
            No active subscription
          </p>
          <p className="mb-5 max-w-sm text-sm text-text-secondary">
            Assign a plan to unlock broker portal access, permissions, and billing for this organization.
          </p>
          {canManageSubscribers ? (
            <button
              type="button"
              onClick={() => setAssignPlanOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition hover:bg-brand-600"
            >
              <Plus size={16} />
              Assign plan
            </button>
          ) : null}
        </div>
      );
    }

    const sub = subscription.subscription;
    const yearly = sub.billingCycle === "YEARLY";
    const price = yearly ? sub.package.priceYearly : sub.package.priceMonthly;
    const daysLeft = daysUntil(sub.currentPeriodEnd);
    const trialDaysLeft = sub.status === "TRIAL" ? daysUntil(sub.trialEndsAt) : null;
    const periodStart = new Date(sub.currentPeriodStart).getTime();
    const periodEnd = new Date(sub.currentPeriodEnd).getTime();
    const periodPct =
      Number.isFinite(periodStart) && Number.isFinite(periodEnd) && periodEnd > periodStart
        ? Math.min(100, Math.max(0, ((Date.now() - periodStart) / (periodEnd - periodStart)) * 100))
        : 0;
    const usageMetrics = subscription.orgUsageLimits?.metrics || [];
    const invoices = sub.invoices || [];
    const history = subscription.history || [];
    const enabledCount = subscription.orgFeatures?.enabledFeatures?.length ?? sub.enabledFeatures?.length ?? 0;

    const stats = [
      {
        label: "Billing cycle",
        value: yearly ? "Yearly" : "Monthly",
        icon: Wallet,
        tone: "bg-brand-50 text-brand-600",
      },
      {
        label: "Started",
        value: formatDate(sub.currentPeriodStart),
        icon: CalendarDays,
        tone: "bg-sky-50 text-sky-600",
      },
      {
        label: sub.cancelAtPeriodEnd ? "Ends on" : "Renews on",
        value: formatDate(sub.currentPeriodEnd),
        icon: CalendarDays,
        tone: sub.cancelAtPeriodEnd ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600",
      },
      {
        label: "Trial ends",
        value: sub.trialEndsAt ? formatDate(sub.trialEndsAt) : "No trial",
        icon: Clock3,
        tone: "bg-amber-50 text-amber-600",
      },
    ];

    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-900">
          <div>
            <p className="text-sm font-semibold text-text-primary dark:text-white">
              Plan management
            </p>
            <p className="text-xs text-text-secondary">
              Change this broker&apos;s package or edit enabled permissions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (!brokerId) return;
                openSubscriberPermissions(navigate, brokerId);
              }}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-white px-3.5 text-sm font-semibold text-text-primary transition hover:bg-surface dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
            >
              <Shield size={15} className="text-brand-500" />
              Permissions
            </button>
            {canManageSubscribers ? (
              <button
                type="button"
                onClick={() => {
                  if (!brokerId) return;
                  openSubscriberChangePlan(navigate, brokerId);
                }}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-brand-500 px-3.5 text-sm font-semibold text-white transition hover:bg-brand-600"
              >
                <Repeat2 size={15} />
                Change plan
              </button>
            ) : null}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white">
                <Wallet size={22} />
            </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                  Current plan
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-text-primary dark:text-white">{sub.package.name}</h2>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${subscriptionTone(sub.status)}`}
                  >
                    {sub.status === "ACTIVE" ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> : null}
                    {subscriptionLabel(sub.status)}
            </span>
                  {sub.cancelAtPeriodEnd ? (
                    <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
                      Cancels at period end
                    </span>
                  ) : null}
          </div>
                <p className="mt-1 text-xs text-text-secondary">
                  Plan code <span className="font-semibold text-text-primary">{sub.package.code}</span>
                  {enabledCount > 0 ? (
                    <>
                      {" "}· <span className="font-semibold text-text-primary">{enabledCount}</span> features enabled
                    </>
                  ) : null}
                </p>
                {sub.package.description ? (
                  <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-text-secondary">
                    {sub.package.description}
                  </p>
                ) : null}
              </div>
        </div>

            <div className="shrink-0 sm:text-right">
              <p className="text-3xl font-extrabold leading-none tabular-nums text-brand-500">
                {formatPrice(price)}
              </p>
              <p className="mt-1 text-xs font-medium text-text-secondary">per {yearly ? "year" : "month"}</p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-border bg-surface px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-text-primary dark:text-slate-100">Current billing period</span>
              <span className="text-text-secondary">
                {daysLeft == null
                  ? "—"
                  : daysLeft > 0
                    ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`
                    : daysLeft === 0
                      ? "Ends today"
                      : `Ended ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? "" : "s"} ago`}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className={`h-full rounded-full ${daysLeft != null && daysLeft <= 3 ? "bg-amber-500" : "bg-brand-500"}`}
                style={{ width: `${periodPct}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-text-secondary">
              <span>{formatDate(sub.currentPeriodStart)}</span>
              <span>{formatDate(sub.currentPeriodEnd)}</span>
            </div>
            {trialDaysLeft != null ? (
              <p className="mt-2 text-xs font-medium text-sky-700">
                Trial {trialDaysLeft > 0 ? `ends in ${trialDaysLeft} day${trialDaysLeft === 1 ? "" : "s"}` : "has ended"}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {stats.map((card) => (
            <div
              key={card.label}
              className="rounded-xl border border-border bg-white px-3.5 py-3 dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                    {card.label}
                  </p>
                  <p className="mt-1 truncate text-sm font-bold leading-none text-text-primary dark:text-white">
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

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <div className="space-y-4 lg:col-span-3">
            {usageMetrics.length > 0 ? (
              <div className="rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center gap-2 border-b border-border px-5 py-3.5 dark:border-slate-800">
                  <Activity size={15} className="text-brand-500" />
                  <h3 className="text-sm font-semibold text-text-primary dark:text-white">Plan usage</h3>
                </div>
                <div className="divide-y divide-border dark:divide-slate-800">
                  {usageMetrics.map((metric) => {
                    const limit = metric.limitValue;
                    const pct = limit && limit > 0 ? Math.min(100, (metric.usedValue / limit) * 100) : 0;
                    const over = limit != null && limit > 0 && metric.usedValue >= limit;
                    return (
                      <div key={metric.metric} className="px-5 py-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-[13px] font-medium text-text-primary dark:text-slate-100">
                            {metric.label}
                            {metric.isCustom ? (
                              <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-600">
                                Custom limit
                              </span>
                            ) : null}
                          </p>
                          <p className="text-[13px] tabular-nums text-text-secondary">
                            <span className="font-semibold text-text-primary dark:text-white">{metric.usedValue}</span>
                            {" / "}
                            {limit == null ? "Unlimited" : limit}
                          </p>
                        </div>
                        {limit != null ? (
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full ${over ? "bg-rose-500" : pct >= 80 ? "bg-amber-500" : "bg-brand-500"}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center gap-2 border-b border-border px-5 py-3.5 dark:border-slate-800">
                <Receipt size={15} className="text-brand-500" />
                <h3 className="text-sm font-semibold text-text-primary dark:text-white">Invoices</h3>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-text-secondary dark:bg-slate-800">
                  {invoices.length}
                </span>
              </div>
              {invoices.length === 0 ? (
                <p className="px-5 py-8 text-center text-[13px] text-text-secondary">No invoices generated yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="ds-table w-full [&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700! [&_th]:whitespace-nowrap">
                    <thead>
                      <tr>
                        <th>Invoice</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th className="hidden md:table-cell">Due</th>
                        <th className="hidden md:table-cell">Paid</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.slice(0, 10).map((invoice) => (
                        <tr key={invoice.id}>
                          <td>
                            <p className="ds-table-title">{invoice.invoiceNumber}</p>
                            <p className="ds-table-meta">
                              {formatDate(invoice.periodStart)} – {formatDate(invoice.periodEnd)}
                            </p>
                          </td>
                          <td>
                            <span className="ds-table-amount">{formatPrice(invoice.amount)}</span>
                          </td>
                          <td>
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${subscriptionTone(invoice.status)}`}
                            >
                              {subscriptionLabel(invoice.status)}
                            </span>
                          </td>
                          <td className="ds-table-muted hidden whitespace-nowrap md:table-cell">
                            {formatDate(invoice.dueDate)}
                          </td>
                          <td className="ds-table-muted hidden whitespace-nowrap md:table-cell">
                            {invoice.paidAt ? (
                              formatDate(invoice.paidAt)
                            ) : (
                              <span className="text-xs italic text-text-secondary/70">Not paid</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center gap-2 border-b border-border px-5 py-3.5 dark:border-slate-800">
                <HistoryIcon size={15} className="text-brand-500" />
                <h3 className="text-sm font-semibold text-text-primary dark:text-white">Plan history</h3>
              </div>
              {history.length === 0 ? (
                <p className="px-5 py-8 text-center text-[13px] text-text-secondary">No subscription history yet.</p>
              ) : (
                <ol className="space-y-0 px-5 py-4">
                  {history.slice(0, 8).map((item, index, list) => (
                    <li key={item.id} className="relative flex gap-3 pb-4 last:pb-0">
                      {index < list.length - 1 ? (
                        <span className="absolute left-[5px] top-4 h-full w-px bg-border dark:bg-slate-700" />
                      ) : null}
                      <span
                        className={`relative mt-1 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-white ring-1 ${
                          index === 0 ? "bg-brand-500 ring-brand-500" : "bg-slate-300 ring-slate-300"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13px] font-semibold text-text-primary dark:text-slate-100">
                            {item.package.name}
                          </p>
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${subscriptionTone(item.status)}`}
                          >
                            {subscriptionLabel(item.status)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-text-secondary">
                          {formatDate(item.createdAt)} · {item.billingCycle === "YEARLY" ? "Yearly" : "Monthly"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderTabContent = () => {
    if (tabLoading && !["overview", "lenders", "contacts", "loan-officers", "Co brokers", "clients", "applications"].includes(activeTab)) {
      return (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading {TABS.find((tab) => tab.key === activeTab)?.label.toLowerCase()}...
        </div>
      );
    }

    switch (activeTab) {
      case "overview":
        return renderOverview();
      case "contacts":
        return renderContacts();
      case "loan-officers":
        return renderLoanOfficers();
      case "Co brokers":
        return renderSubBrokers();
      case "clients":
        return renderClients();
      case "lenders":
        return renderLenders();
      case "applications":
        return renderApplications();
      case "subscription":
        return renderSubscription();
      default:
        return null;
    }
  };

  return (
    <>
      <PageMeta
        title={`${resolveBrokerOrganizationName(broker)} | Broker Details`}
        description="Broker organization details"
      />

      <div className="w-full space-y-4 pb-6 text-slate-900 dark:text-slate-100">
        <Link
          to="/all-brokers-database"
          className="inline-flex h-9 w-fit items-center gap-2 rounded-xl border border-border bg-white px-3 text-[13px] font-semibold text-text-primary transition hover:bg-surface hover:text-brand-500 dark:border-slate-700 dark:bg-slate-900"
        >
          <ArrowLeft size={14} />
          Back to brokers
        </Link>

        <div className="rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-500 text-white">
                <Building2 size={26} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-500">
                  Broker Organization
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-semibold leading-tight tracking-tight text-text-primary dark:text-white">
                    {resolveBrokerOrganizationName(broker)}
                  </h1>
                  <span className={statusBadge(broker.status)}>
                    {broker.status === "ACTIVE" ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    ) : null}
                    {broker.status}
                  </span>
                </div>
                {adminProfile?.company ? (
                  <p className="mt-1 text-[13px] font-medium text-text-secondary">
                    {adminProfile.company}
                    {adminProfile.licenseNumber
                      ? ` · License ${adminProfile.licenseNumber}`
                      : ""}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-[13px] text-text-secondary">
                    <Mail size={13} className="text-brand-400" />
                    {broker.email || "No email"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-[13px] text-text-secondary">
                    <Phone size={13} className="text-brand-400" />
                    {broker.phone
                      ? formatContactPhoneValue(broker.phone)
                      : "No phone added"}
                  </span>
                  {primaryAdmin ? (
                    <span
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-[13px] text-text-secondary"
                      title={`Primary admin${primaryAdmin.email ? ` · ${primaryAdmin.email}` : ""}`}
                    >
                      <User size={13} className="text-brand-400" />
                      Admin:{" "}
                      <span className="font-semibold text-text-primary">
                        {personName(
                          primaryAdmin.firstName,
                          primaryAdmin.lastName,
                          primaryAdmin.email,
                        )}
                      </span>
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={loadAll}
                disabled={refreshing}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-[13px] font-semibold text-text-primary transition hover:bg-surface disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
              >
                <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
                Refresh
              </button>
              <button
                type="button"
                onClick={openEditBroker}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-[13px] font-semibold text-text-primary transition hover:bg-surface dark:border-slate-700 dark:bg-slate-900"
              >
                <Pencil size={14} />
                Edit
              </button>
              <button
                type="button"
                onClick={handleChangeBrokerStatus}
                disabled={statusUpdating}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-500 px-3.5 text-[13px] font-semibold text-white transition hover:bg-brand-600 disabled:opacity-60"
              >
                {statusUpdating ? "Updating..." : "Change status"}
              </button>
              <button
                type="button"
                onClick={handleDeleteBroker}
                disabled={statusUpdating}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-[13px] font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60 dark:border-red-500/30 dark:bg-slate-900"
              >
                <Trash2 size={14} />
                Delete
              </button>
            </div>
          </div>

          <div className="scrollbar-hide flex gap-1 overflow-x-auto border-t border-border p-2">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              const count =
                tab.key === "contacts"
                  ? contactTotal
                  : tab.key === "loan-officers"
                    ? loTotal
                    : tab.key === "Co brokers"
                      ? sbTotal
                      : tab.key === "clients"
                        ? clientTotal
                        : tab.key === "lenders"
                          ? lenderTotal
                          : tab.key === "applications"
                            ? appTotal
                            : null;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-[13px] font-semibold transition ${
                    isActive
                      ? "bg-brand-500 text-white"
                      : "text-text-secondary hover:bg-surface hover:text-text-primary dark:text-slate-400 dark:hover:bg-slate-800"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {count !== null ? (
                    <span
                      className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 text-text-secondary dark:bg-slate-800"
                      }`}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {renderTabContent()}
      </div>

      {editingBroker && (
        <EditBrokerModal
          isOpen={Boolean(editingBroker)}
          broker={editingBroker}
          onClose={() => setEditingBroker(null)}
          onSave={handleEditBrokerSave}
        />
      )}

      {activeMenuContact &&
        activeContactMenuId &&
        createPortal(
          <div
            ref={contactMenuRef}
            style={{ position: "fixed", top: contactMenuPos.top, left: contactMenuPos.left }}
            className="z-[1250] w-48 overflow-hidden rounded-xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
              <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">
                {personName(
                  activeMenuContact.firstName,
                  activeMenuContact.lastName,
                  activeMenuContact.email || undefined,
                )}
              </p>
              <p className="truncate text-xs text-slate-500">
                {activeMenuContact.email || activeMenuContact.companyName || "—"}
              </p>
            </div>

            <div className="py-0.5">
              <button
                type="button"
                onClick={() => {
                  closeContactMenu();
                  setViewContact(activeMenuContact);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Eye size={13} className="text-brand-500" />
                View details
              </button>
              <button
                type="button"
                onClick={() => {
                  closeContactMenu();
                  openEditContactModal(activeMenuContact);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Pencil size={13} className="text-amber-600" />
                Edit
              </button>
            </div>

            <div className="border-t border-slate-100 py-0.5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  closeContactMenu();
                  handleDeleteContact(activeMenuContact);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-red-600 transition hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 size={13} />
                Delete
              </button>
            </div>
          </div>,
          document.body,
        )}

      {viewContact && (
        <ViewBrokerContactModal
          contact={viewContact}
          onClose={() => setViewContact(null)}
          formatContactType={formatContactType}
          formatDate={formatDate}
        />
      )}

      {activeMenuLoanOfficer &&
        activeLoMenuId &&
        createPortal(
          <div
            ref={loMenuRef}
            style={{ position: "fixed", top: loMenuPos.top, left: loMenuPos.left }}
            className="z-[1250] w-48 overflow-hidden rounded-xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
              <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">
                {personName(
                  activeMenuLoanOfficer.firstName,
                  activeMenuLoanOfficer.lastName,
                  activeMenuLoanOfficer.email,
                )}
              </p>
              <p className="truncate text-xs text-slate-500">{activeMenuLoanOfficer.email || "—"}</p>
            </div>
            <div className="py-0.5">
              <button
                type="button"
                disabled={
                  activeMenuLoanOfficer.status !== "ACTIVE" ||
                  impersonatingId === activeMenuLoanOfficer.id
                }
                onClick={() => {
                  void handleAccessLoanOfficerPortal(activeMenuLoanOfficer);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ExternalLink size={13} className="text-cyan-600" />
                {impersonatingId === activeMenuLoanOfficer.id
                  ? "Opening portal..."
                  : "Access portal"}
              </button>
              <button
                type="button"
                onClick={() => {
                  closeLoMenu();
                  setViewLoanOfficer(activeMenuLoanOfficer);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Eye size={13} className="text-brand-500" />
                View details
              </button>
              <button
                type="button"
                onClick={() => {
                  closeLoMenu();
                  openEditLoModal(activeMenuLoanOfficer);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Pencil size={13} className="text-amber-600" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => {
                  closeLoMenu();
                  openLoActivity(activeMenuLoanOfficer);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Activity size={13} className="text-violet-600" />
                View activity
              </button>
              <button
                type="button"
                onClick={() => {
                  closeLoMenu();
                  handleToggleLoStatus(activeMenuLoanOfficer);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Briefcase size={13} className="text-emerald-600" />
                {activeMenuLoanOfficer.status === "ACTIVE" ? "Disable" : "Activate"}
              </button>
            </div>
            <div className="border-t border-slate-100 py-0.5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  closeLoMenu();
                  handleDeleteLoanOfficer(activeMenuLoanOfficer);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-red-600 transition hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 size={13} />
                Delete
              </button>
            </div>
          </div>,
          document.body,
        )}

      {activeMenuSubBroker &&
        activeSbMenuId &&
        createPortal(
          <div
            ref={sbMenuRef}
            style={{ position: "fixed", top: sbMenuPos.top, left: sbMenuPos.left }}
            className="z-[1250] w-48 overflow-hidden rounded-xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
              <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">
                {personName(
                  activeMenuSubBroker.firstName,
                  activeMenuSubBroker.lastName,
                  activeMenuSubBroker.email,
                )}
              </p>
              <p className="truncate text-xs text-slate-500">{activeMenuSubBroker.email || "—"}</p>
            </div>
            <div className="py-0.5">
              <button
                type="button"
                disabled={
                  activeMenuSubBroker.status !== "ACTIVE" ||
                  impersonatingId === activeMenuSubBroker.id
                }
                onClick={() => {
                  void handleAccessSubBrokerPortal(activeMenuSubBroker);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ExternalLink size={13} className="text-cyan-600" />
                {impersonatingId === activeMenuSubBroker.id
                  ? "Opening portal..."
                  : "Access portal"}
              </button>
              <button
                type="button"
                onClick={() => {
                  closeSbMenu();
                  setViewSubBroker(activeMenuSubBroker);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Eye size={13} className="text-brand-500" />
                View details
              </button>
              <button
                type="button"
                onClick={() => {
                  closeSbMenu();
                  openEditSbModal(activeMenuSubBroker);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Pencil size={13} className="text-amber-600" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => {
                  closeSbMenu();
                  handleToggleSbStatus(activeMenuSubBroker);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <UsersRound size={13} className="text-emerald-600" />
                {activeMenuSubBroker.status === "ACTIVE" ? "Disable" : "Activate"}
              </button>
            </div>
            <div className="border-t border-slate-100 py-0.5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  closeSbMenu();
                  handleDeleteSubBroker(activeMenuSubBroker);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-red-600 transition hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 size={13} />
                Delete
              </button>
            </div>
          </div>,
          document.body,
        )}

      {activeMenuClient &&
        activeClientMenuId &&
        createPortal(
          <div
            ref={clientMenuRef}
            style={{ position: "fixed", top: clientMenuPos.top, left: clientMenuPos.left }}
            className="z-[1250] w-48 overflow-hidden rounded-xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
              <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">
                {clientName(activeMenuClient)}
              </p>
              <p className="truncate text-xs text-slate-500">
                {activeMenuClient.primaryContact?.email || "No email"}
              </p>
            </div>
            <div className="py-0.5">
              <button
                type="button"
                disabled={
                  activeMenuClient.isActive === false ||
                  impersonatingId === activeMenuClient.id
                }
                onClick={() => {
                  void handleAccessClientPortal(activeMenuClient);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ExternalLink size={13} className="text-cyan-600" />
                {impersonatingId === activeMenuClient.id
                  ? "Opening portal..."
                  : "Access portal"}
              </button>
              <button
                type="button"
                onClick={() => {
                  closeClientMenu();
                  setViewClient(activeMenuClient);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Eye size={13} className="text-brand-500" />
                View details
              </button>
              <button
                type="button"
                onClick={() => {
                  closeClientMenu();
                  openClientApps(activeMenuClient);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <FileText size={13} className="text-cyan-600" />
                View applications
              </button>
              <button
                type="button"
                onClick={() => {
                  closeClientMenu();
                  handleToggleClientStatus(activeMenuClient);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Users size={13} className="text-emerald-600" />
                {activeMenuClient.isActive ? "Suspend" : "Activate"}
              </button>
            </div>
            <div className="border-t border-slate-100 py-0.5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  closeClientMenu();
                  handleDeleteClient(activeMenuClient);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-red-600 transition hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 size={13} />
                Delete
              </button>
            </div>
          </div>,
          document.body,
        )}

      {activeMenuLender &&
        activeLenderMenuId &&
        createPortal(
          <div
            ref={lenderMenuRef}
            style={{ position: "fixed", top: lenderMenuPos.top, left: lenderMenuPos.left }}
            className="z-[1250] w-48 overflow-hidden rounded-xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
              <p className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">
                {activeMenuLender.lender?.name || "Lender"}
              </p>
              <p className="truncate text-xs text-slate-500">
                {activeMenuLender.lender?.email || "—"}
              </p>
            </div>
            <div className="py-0.5">
              <button
                type="button"
                onClick={() => {
                  closeLenderMenu();
                  setViewLender(activeMenuLender);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Eye size={13} className="text-brand-500" />
                View details
              </button>
              <button
                type="button"
                onClick={() => {
                  closeLenderMenu();
                  handleToggleLenderStatus(activeMenuLender);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Link2 size={13} className="text-emerald-600" />
                {activeMenuLender.isActive ? "Disconnect" : "Reconnect"}
              </button>
            </div>
            <div className="border-t border-slate-100 py-0.5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  closeLenderMenu();
                  handleRemoveLender(activeMenuLender);
                }}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-[13px] font-medium text-red-600 transition hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 size={13} />
                Remove
              </button>
            </div>
          </div>,
          document.body,
        )}

      {loActivityOpen && brokerId && (
        <LoanOfficerActivityModal
          brokerId={brokerId}
          initialOfficerId={loActivityOfficer?.id}
          initialOfficerName={
            loActivityOfficer
              ? personName(
                  loActivityOfficer.firstName,
                  loActivityOfficer.lastName,
                  loActivityOfficer.email,
                )
              : undefined
          }
          onClose={closeLoActivity}
        />
      )}

      {viewClient && brokerId && (
        <ViewBrokerClientModal
          brokerId={brokerId}
          client={viewClient}
          onClose={() => setViewClient(null)}
          formatDate={formatDate}
        />
      )}

      {viewLender && brokerId && (
        <ViewBrokerLenderModal
          brokerId={brokerId}
          access={viewLender}
          onClose={() => setViewLender(null)}
          formatDate={formatDate}
          formatSource={formatLenderSource}
        />
      )}

      {assignPlanOpen && brokerId && broker ? (
        <AssignSubscriptionModal
          broker={{
            id: brokerId,
            name: resolveBrokerOrganizationName(broker),
            email: broker.email || undefined,
          }}
          onClose={() => setAssignPlanOpen(false)}
          onAssigned={() => {
            void loadTabData("subscription");
          }}
        />
      ) : null}

      {assignLenderOpen && brokerId && (
        <AssignBrokerLenderModal
          brokerId={brokerId}
          onClose={() => setAssignLenderOpen(false)}
          onAssigned={async () => {
            await loadLenders(lenderPage, debouncedLenderSearch);
            await loadCore();
          }}
        />
      )}

      {viewLoanOfficer && brokerId && (
        <ViewBrokerLoanOfficerModal
          brokerId={brokerId}
          officer={viewLoanOfficer}
          onClose={() => setViewLoanOfficer(null)}
          formatDate={formatDate}
          formatLastLogin={formatLastLogin}
        />
      )}

      {brokerId ? (
        <BrokerLoanOfficerModal
          isOpen={loModalOpen}
          mode={loModalMode}
          brokerId={brokerId}
          officerId={editingLoId}
          onClose={closeLoModal}
          onSaved={() => loadLoanOfficers(loPage, debouncedLoSearch)}
        />
      ) : null}

      {viewSubBroker && brokerId && (
        <ViewBrokerSubBrokerModal
          brokerId={brokerId}
          subBroker={viewSubBroker}
          onClose={() => setViewSubBroker(null)}
          formatDate={formatDate}
          formatLastLogin={formatLastLogin}
        />
      )}

      {brokerId ? (
        <BrokerSubBrokerModal
          isOpen={sbModalOpen}
          mode={sbModalMode}
          brokerId={brokerId}
          subBrokerId={editingSbId}
          onClose={closeSbModal}
          onSaved={() => loadSubBrokers(sbPage, debouncedSbSearch)}
        />
      ) : null}

      {contactModalOpen && (
        <div className="fixed inset-0 z-[999999999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-surface dark:border-slate-700 dark:bg-slate-950">
            <div className="flex items-center justify-between gap-4 border-b border-border bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-white">
                  {contactModalMode === "create" ? <Plus size={18} /> : <Pencil size={18} />}
                </div>
              <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-500">
                    Broker Contacts
                  </p>
                  <h3 className="text-lg font-semibold leading-tight text-text-primary dark:text-white">
                  {contactModalMode === "create" ? "Add Contact" : "Edit Contact"}
                </h3>
                  <p className="text-[13px] text-text-secondary">
                  Broker organization contact record.
                </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeContactModal}
                aria-label="Close"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-white text-text-secondary transition hover:bg-surface hover:text-text-primary dark:border-slate-700 dark:bg-slate-900"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveContact} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {contactFormError ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-600 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400">
                  {contactFormError}
                </div>
              ) : null}

              <section className="rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-3 border-b border-border px-4 py-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
                    <ContactRound size={16} />
                  </span>
                  <div>
                    <h4 className="text-sm font-semibold text-text-primary dark:text-white">Contact information</h4>
                    <p className="text-xs text-text-secondary">Who this contact is</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
                <ContactFormField label="Contact type" required error={contactFormErrors.contactType}>
                  <select
                    value={contactForm.contactType}
                    onChange={(e) =>
                      updateContactField("contactType", e.target.value as BrokerContactInput["contactType"])
                    }
                    className={contactInputClass(Boolean(contactFormErrors.contactType))}
                  >
                    {BROKER_CONTACT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {formatContactType(type)}
                      </option>
                    ))}
                  </select>
                </ContactFormField>
                <ContactFormField label="First name" required error={contactFormErrors.firstName}>
                  <input
                    value={contactForm.firstName || ""}
                    onChange={(e) => updateContactField("firstName", e.target.value)}
                    placeholder="Enter first name"
                    className={contactInputClass(Boolean(contactFormErrors.firstName))}
                  />
                </ContactFormField>
                <ContactFormField label="Last name" required error={contactFormErrors.lastName}>
                  <input
                    value={contactForm.lastName || ""}
                    onChange={(e) => updateContactField("lastName", e.target.value)}
                    placeholder="Enter last name"
                    className={contactInputClass(Boolean(contactFormErrors.lastName))}
                  />
                </ContactFormField>
                <ContactFormField label="Email" required error={contactFormErrors.email}>
                  <input
                    type="email"
                    value={contactForm.email || ""}
                    onChange={(e) => updateContactField("email", e.target.value)}
                    placeholder="Enter email"
                    className={contactInputClass(Boolean(contactFormErrors.email))}
                  />
                </ContactFormField>
                <ContactFormField label="Company name" required error={contactFormErrors.companyName}>
                  <input
                    value={contactForm.companyName || ""}
                    onChange={(e) => updateContactField("companyName", e.target.value)}
                    placeholder="Enter company name"
                    className={contactInputClass(Boolean(contactFormErrors.companyName))}
                  />
                </ContactFormField>
                <ContactFormField label="Website" required error={contactFormErrors.website}>
                  <input
                    value={contactForm.website || ""}
                    onChange={(e) => updateContactField("website", e.target.value)}
                    placeholder="Enter website"
                    className={contactInputClass(Boolean(contactFormErrors.website))}
                  />
                </ContactFormField>
                </div>
              </section>

              <section className="rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-3 border-b border-border px-4 py-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
                    <Phone size={16} />
                  </span>
                  <div>
                    <h4 className="text-sm font-semibold text-text-primary dark:text-white">Phone numbers</h4>
                    <p className="text-xs text-text-secondary">How to reach them</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
                <ContactFormField label="Phone" required error={contactFormErrors.phone}>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={contactForm.phone || ""}
                    onChange={(e) => updateContactField("phone", e.target.value)}
                    placeholder="123-456-7890"
                    className={contactInputClass(Boolean(contactFormErrors.phone))}
                  />
                </ContactFormField>
                <ContactFormField label="Cell number" required error={contactFormErrors.cellNumber}>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={contactForm.cellNumber || ""}
                    onChange={(e) => updateContactField("cellNumber", e.target.value)}
                    placeholder="Enter cell number"
                    className={contactInputClass(Boolean(contactFormErrors.cellNumber))}
                  />
                </ContactFormField>
                <ContactFormField label="Toll free" required error={contactFormErrors.tollFree}>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={contactForm.tollFree || ""}
                    onChange={(e) => updateContactField("tollFree", e.target.value)}
                    placeholder="Enter toll free"
                    className={contactInputClass(Boolean(contactFormErrors.tollFree))}
                  />
                </ContactFormField>
                <ContactFormField label="Fax number" required error={contactFormErrors.faxNumber}>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={contactForm.faxNumber || ""}
                    onChange={(e) => updateContactField("faxNumber", e.target.value)}
                    placeholder="Enter fax number"
                    className={contactInputClass(Boolean(contactFormErrors.faxNumber))}
                  />
                </ContactFormField>
                </div>
              </section>

              <section className="rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-3 border-b border-border px-4 py-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
                    <MapPin size={16} />
                  </span>
                  <div>
                    <h4 className="text-sm font-semibold text-text-primary dark:text-white">Location</h4>
                    <p className="text-xs text-text-secondary">Mailing address</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
                <ContactFormField label="Address" required error={contactFormErrors.address}>
                  <input
                    value={contactForm.address || ""}
                    onChange={(e) => updateContactField("address", e.target.value)}
                    placeholder="Enter address"
                    className={contactInputClass(Boolean(contactFormErrors.address))}
                  />
                </ContactFormField>
                <ContactFormField label="City" required error={contactFormErrors.city}>
                  <input
                    value={contactForm.city || ""}
                    onChange={(e) => updateContactField("city", e.target.value)}
                    placeholder="Enter city"
                    className={contactInputClass(Boolean(contactFormErrors.city))}
                  />
                </ContactFormField>
                <ContactFormField label="State" required error={contactFormErrors.state}>
                  <select
                    value={contactForm.state || ""}
                    onChange={(e) => updateContactField("state", e.target.value)}
                    className={contactInputClass(Boolean(contactFormErrors.state))}
                  >
                    <option value="">Select</option>
                    {CONTACT_US_STATES.map((state) => (
                      <option key={state.code} value={state.code}>
                        {state.name}
                      </option>
                    ))}
                  </select>
                </ContactFormField>
                <ContactFormField label="Zip code" required error={contactFormErrors.zipCode}>
                  <input
                    inputMode="numeric"
                    value={contactForm.zipCode || ""}
                    onChange={(e) => updateContactField("zipCode", e.target.value)}
                    placeholder="Enter zip code"
                    className={contactInputClass(Boolean(contactFormErrors.zipCode))}
                  />
                </ContactFormField>
                </div>
              </section>

              <section className="rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-3 border-b border-border px-4 py-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
                    <Building2 size={16} />
                  </span>
                  <div>
                    <h4 className="text-sm font-semibold text-text-primary dark:text-white">Business details</h4>
                    <p className="text-xs text-text-secondary">Entity information</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
                <ContactFormField label="State of formation" required error={contactFormErrors.stateOfFormation}>
                  <select
                    value={contactForm.stateOfFormation || ""}
                    onChange={(e) => updateContactField("stateOfFormation", e.target.value)}
                    className={contactInputClass(Boolean(contactFormErrors.stateOfFormation))}
                  >
                    <option value="">Select</option>
                    {CONTACT_US_STATES.map((state) => (
                      <option key={state.code} value={state.code}>
                        {state.name}
                      </option>
                    ))}
                  </select>
                </ContactFormField>
                <ContactFormField label="Entity type" required error={contactFormErrors.entityType}>
                  <select
                    value={contactForm.entityType || ""}
                    onChange={(e) => updateContactField("entityType", e.target.value)}
                    className={contactInputClass(Boolean(contactFormErrors.entityType))}
                  >
                    <option value="">Select</option>
                    {CONTACT_ENTITY_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </ContactFormField>
                </div>
              </section>
                <section className="rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-3 border-b border-border px-4 py-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
                      <FileText size={16} />
                    </span>
                    <div>
                      <h4 className="text-sm font-semibold text-text-primary dark:text-white">Notes</h4>
                      <p className="text-xs text-text-secondary">Optional description</p>
                    </div>
                  </div>
                  <div className="p-4">
                  <ContactFormField label="Description" error={contactFormErrors.description}>
                    <textarea
                      value={contactForm.description || ""}
                      onChange={(e) => updateContactField("description", e.target.value)}
                      rows={4}
                      placeholder="Enter description"
                      className={contactInputClass(Boolean(contactFormErrors.description))}
                    />
                  </ContactFormField>
                </div>
                </section>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={closeContactModal}
                  className="inline-flex h-10 items-center rounded-xl border border-border bg-white px-4 text-sm font-semibold text-text-primary transition hover:bg-surface dark:border-slate-700 dark:bg-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={contactSaving}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-60"
                >
                  {contactSaving ? <Loader2 size={15} className="animate-spin" /> : null}
                  {contactSaving
                    ? "Saving..."
                    : contactModalMode === "create"
                      ? "Create Contact"
                      : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
