import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Banknote,
  Briefcase,
  Building2,
  Calendar,
  ChevronDown,
  FileText,
  Globe,
  Handshake,
  Layers,
  Loader2,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  RefreshCw,
  SearchX,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import {
  buildLoanProductDetailFields,
  formatLoanProductCode,
  formatLoanProductName,
  groupLoanProductDetailFields,
  resolveProductCode,
} from "../../lib/loanProductListDisplay";
import {
  productUsesAcceptedPropertyTypes,
  productUsesBusinessTypes,
  productUsesEquipmentTypes,
} from "../../lib/loanProductCriteriaFields";
import { resolveLenderOfferedProductCode } from "../../lib/canonicalLoanProducts";
import { toGroupedTypeArray } from "../../lib/lenderProductAdminPayload";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const TH = "[&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700!";

/* ----------------------------- types ----------------------------- */

type LenderUser = {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  status?: string | null;
  lastLoginAt?: string | null;
  createdAt?: string | null;
  roles: string[];
};

type LenderProfile = {
  summary?: string | null;
  loanTypes?: string[];
  minFunding?: number | null;
  maxFunding?: number | null;
  statesSupported?: string | null;
  industries?: string | null;
  fundingSpeedDays?: number | null;
  profileStatus?: string | null;
  isVisible?: boolean;
  lendingCriteria?: string | null;
  lendingGuidelines?: string | null;
  creditRequirements?: string | null;
  propertyRequirements?: string | null;
  website?: string | null;
  nmls?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  lenderType?: string | null;
};

type BrokerAccess = {
  brokerOrgId: string;
  brokerName?: string | null;
  brokerEmail?: string | null;
  source?: string | null;
  isActive: boolean;
  createdAt?: string | null;
};

type RecentApplication = {
  id: string;
  lenderStatus?: string | null;
  sentAt?: string | null;
  applicationNumber?: string | null;
  loanProductCode?: string | null;
  amountRequested?: number | null;
  loanStatus?: string | null;
};

type LenderDetail = {
  organization: {
    id: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    status?: string | null;
    createdAt?: string | null;
    updatedAt?: string | null;
    isDeleted?: boolean;
    deletedAt?: string | null;
  };
  adminUser: LenderUser | null;
  users: LenderUser[];
  profile: LenderProfile | null;
  branding: { brandName?: string | null; logoUrl?: string | null } | null;
  brokerAccess: BrokerAccess[];
  stats: {
    totalProducts: number;
    activeProducts: number;
    applicationsReceived: number;
    applicationsByStatus: Record<string, number>;
  };
  recentApplications: RecentApplication[];
};

type ProductDocument = {
  id?: string;
  documentTypeId?: string;
  documentName?: string | null;
  documentCode?: string | null;
  name?: string | null;
  isRequired?: boolean;
};

type AssignedProduct = {
  id: string;
  loanProductCode?: string;
  loanProduct?: { name?: string; code?: string; description?: string };
  isActive: boolean;
  createdAt?: string;
  statesSupported?: string[];
  businessTypes?: Array<{ name?: string; subTypes?: string[] }>;
  propertyTypes?: Array<{ type?: string; subTypes?: string[] }>;
  equipmentTypes?: string[];
  documents?: ProductDocument[];
  [key: string]: unknown;
};

type TabKey = "overview" | "products" | "applications" | "team";

/* ----------------------------- helpers ----------------------------- */

function authHeaders(): Record<string, string> {
  const token = sessionStorage.getItem("admin_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function formatDate(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${formatDate(value)}, ${d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

function formatCurrency(amount?: number | null) {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return "";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

function humanize(value?: string | null) {
  if (!value) return "";
  return value
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function splitList(value?: string | null): string[] {
  if (!value) return [];
  return value
    .split(/[,;\n]/)
    .map((v) => v.trim())
    .filter(Boolean);
}

function normalizeArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.filter(Boolean).map(String);
  if (typeof val === "string" && val.trim()) {
    return val
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

function initials(name?: string | null) {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
}

function statusTone(status?: string | null) {
  switch (status) {
    case "ACTIVE":
    case "APPROVED":
    case "COMPLETED":
      return "bg-emerald-50 text-emerald-600 ring-emerald-200";
    case "INVITED":
    case "SENT":
    case "IN_REVIEW":
    case "INCOMPLETE":
      return "bg-amber-50 text-amber-600 ring-amber-200";
    case "DECLINED":
    case "DISABLED":
      return "bg-rose-50 text-rose-600 ring-rose-200";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
}

function mapDocuments(raw: unknown): ProductDocument[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((doc: Record<string, unknown>) => {
      const documentTypeId =
        (doc.documentTypeId as string) ||
        (doc.documentType as { id?: string } | undefined)?.id ||
        (doc.id as string);
      if (!documentTypeId) return null;
      const documentName =
        (doc.documentName as string) ||
        (doc.documentType as { name?: string } | undefined)?.name ||
        (doc.name as string) ||
        null;
      return {
        id: documentTypeId,
        documentTypeId,
        documentName,
        documentCode:
          (doc.documentCode as string) ||
          (doc.documentType as { code?: string } | undefined)?.code ||
          null,
        name: documentName,
        isRequired: doc.isRequired as boolean | undefined,
      };
    })
    .filter(Boolean) as ProductDocument[];
}

function mapProductRow(raw: Record<string, unknown>): AssignedProduct {
  const loanProduct = raw.loanProduct as AssignedProduct["loanProduct"];
  const code = (raw.loanProductCode as string) || loanProduct?.code || "";
  return {
    ...raw,
    id: String(raw.id),
    loanProductCode: resolveLenderOfferedProductCode(code),
    loanProduct,
    isActive: Boolean(raw.isActive),
    createdAt: raw.createdAt as string | undefined,
    statesSupported: normalizeArray(raw.statesSupported),
    businessTypes: toGroupedTypeArray(raw.businessTypes, "name"),
    propertyTypes: toGroupedTypeArray(raw.propertyTypes, "type"),
    equipmentTypes: normalizeArray(raw.equipmentTypes),
    documents: mapDocuments(raw.documents ?? raw.lenderDocumentRequirements),
  };
}

/* ----------------------------- small UI ----------------------------- */

function Badge({ status, label }: { status?: string | null; label?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${statusTone(
        status,
      )}`}
    >
      {label ?? (humanize(status) || "Unknown")}
    </span>
  );
}

function Card({
  title,
  subtitle,
  icon: Icon,
  iconWrap = "bg-brand-50 text-brand-600",
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  icon: typeof Building2;
  iconWrap?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900 ${className}`}
    >
      <div className="flex items-center gap-3 border-b border-border px-5 py-3.5 dark:border-slate-800">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconWrap}`}
        >
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-text-primary dark:text-white">
            {title}
          </h2>
          {subtitle ? (
            <p className="text-xs text-text-secondary">{subtitle}</p>
          ) : null}
        </div>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  value,
  icon: Icon,
  empty = "Not provided",
  href,
  wide,
}: {
  label: string;
  value?: React.ReactNode;
  icon?: typeof Mail;
  empty?: string;
  href?: string;
  wide?: boolean;
}) {
  const has = value !== null && value !== undefined && value !== "";
  return (
    <div className={`min-w-0 ${wide ? "sm:col-span-2" : ""}`}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
        {label}
      </p>
      <div className="mt-1 flex items-start gap-2 text-sm">
        {Icon ? (
          <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-secondary" />
        ) : null}
        {has ? (
          href ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="min-w-0 break-words font-medium text-brand-600 hover:underline"
            >
              {value}
            </a>
          ) : (
            <span className="min-w-0 break-words font-medium text-text-primary dark:text-slate-100">
              {value}
            </span>
          )
        ) : (
          <span className="text-text-secondary">{empty}</span>
        )}
      </div>
    </div>
  );
}

function TextBlock({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
        {label}
      </p>
      {value?.trim() ? (
        <p className="mt-1 whitespace-pre-wrap rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-text-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
          {value}
        </p>
      ) : (
        <p className="mt-1 text-sm text-text-secondary">Not provided</p>
      )}
    </div>
  );
}

function Chips({
  items,
  tone = "bg-surface text-text-primary ring-border",
  empty,
}: {
  items: string[];
  tone?: string;
  empty: string;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-text-secondary">{empty}</p>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span
          key={item}
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tone}`}
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function SubSection({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-border px-4 py-4 dark:border-slate-700">
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
        {title}
        {typeof count === "number" ? ` (${count})` : ""}
      </p>
      {children}
    </div>
  );
}

function ProductCard({
  product,
  expanded,
  onToggle,
}: {
  product: AssignedProduct;
  expanded: boolean;
  onToggle: () => void;
}) {
  const programName = formatLoanProductName(product);
  const programCode = formatLoanProductCode(product);
  const criteria = buildLoanProductDetailFields(product, (n) =>
    formatCurrency(n),
  );
  const states = product.statesSupported || [];
  const businessTypes = product.businessTypes || [];
  const propertyTypes = product.propertyTypes || [];
  const equipmentTypes = product.equipmentTypes || [];
  const documents = product.documents || [];
  const code = resolveProductCode(product);
  const assigned = formatDate(product.createdAt);

  return (
    <article className="overflow-hidden rounded-xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface"
      >
        <div className="flex min-w-0 items-start gap-3">
          <ChevronDown
            size={18}
            className={`mt-0.5 shrink-0 text-text-secondary transition-transform duration-200 ${
              expanded ? "rotate-180" : ""
            }`}
          />
          <div className="min-w-0">
            <p className="font-semibold text-text-primary dark:text-white">
              {programName !== "-" ? programName : programCode}
            </p>
            <p className="mt-0.5 text-[11px] uppercase tracking-wide text-text-secondary">
              {programCode}
            </p>
            {!expanded ? (
              <p className="mt-1 text-xs text-text-secondary">
                {[
                  `${criteria.length} criteria`,
                  states.length ? `${states.length} states` : null,
                  propertyTypes.length
                    ? `${propertyTypes.length} property types`
                    : null,
                  businessTypes.length
                    ? `${businessTypes.length} business types`
                    : null,
                  documents.length ? `${documents.length} documents` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : product.loanProduct?.description ? (
              <p className="mt-1 text-xs text-text-secondary">
                {product.loanProduct.description}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <Badge
            status={product.isActive ? "ACTIVE" : "INACTIVE"}
            label={product.isActive ? "Active" : "Inactive"}
          />
          {assigned ? (
            <span className="text-[11px] text-text-secondary">
              Assigned {assigned}
            </span>
          ) : null}
        </div>
      </button>

      {expanded ? (
        <div className="border-t border-border dark:border-slate-700">
          <SubSection title="Loan criteria" count={criteria.length}>
            {criteria.length ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {groupLoanProductDetailFields(criteria).map((group) => {
                  const renderField = (field: (typeof criteria)[number]) => {
                    const display =
                      field.value === null ||
                      field.value === undefined ||
                      field.value === ""
                        ? "Not set"
                        : String(field.value);
                    const isYes =
                      field.fieldType === "toggle" && display === "Yes";
                    return (
                      <div
                        key={field.key}
                        className={`space-y-1 ${
                          field.fullWidth ? "sm:col-span-2 lg:col-span-3" : ""
                        }`}
                      >
                        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                          {field.label}
                        </p>
                        <div
                          className={`whitespace-pre-wrap rounded-lg border px-3 py-2 text-xs ${
                            isYes
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-border bg-surface text-text-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                          }`}
                        >
                          {display}
                        </div>
                      </div>
                    );
                  };

                  if (group.type === "termPair") {
                    return (
                      <div
                        key={`${group.min.key}-${group.max.key}`}
                        className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2"
                      >
                        {renderField(group.min)}
                        {renderField(group.max)}
                      </div>
                    );
                  }

                  return renderField(group.field);
                })}
              </div>
            ) : (
              <p className="text-sm text-text-secondary">
                No loan criteria configured for this program.
              </p>
            )}
          </SubSection>

          <SubSection title="States supported" count={states.length}>
            <Chips
              items={states}
              empty="No states configured for this program."
            />
          </SubSection>

          {productUsesBusinessTypes(code) && (
            <SubSection title="Business types" count={businessTypes.length}>
              {businessTypes.length ? (
                <div className="flex flex-wrap gap-2">
                  {businessTypes.map((item, idx) => (
                    <div
                      key={`${item.name}-${idx}`}
                      className="rounded-lg border border-brand-100 bg-brand-25 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-brand-700">
                        {item.name}
                      </span>
                      {item.subTypes?.length ? (
                        <span className="ml-1 text-text-secondary">
                          ({item.subTypes.join(", ")})
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-text-secondary">
                  No business types configured.
                </p>
              )}
            </SubSection>
          )}

          {productUsesAcceptedPropertyTypes(code) && (
            <SubSection
              title="Property types accepted"
              count={propertyTypes.length}
            >
              {propertyTypes.length ? (
                <div className="flex flex-wrap gap-2">
                  {propertyTypes.map((item, idx) => (
                    <div
                      key={`${item.type}-${idx}`}
                      className="rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-emerald-700">
                        {item.type}
                      </span>
                      {item.subTypes?.length ? (
                        <span className="ml-1 text-text-secondary">
                          ({item.subTypes.join(", ")})
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-text-secondary">
                  No property types configured.
                </p>
              )}
            </SubSection>
          )}

          {productUsesEquipmentTypes(code) && (
            <SubSection title="Equipment types" count={equipmentTypes.length}>
              <Chips
                items={equipmentTypes}
                tone="bg-violet-50 text-violet-600 ring-violet-200"
                empty="No equipment types configured."
              />
            </SubSection>
          )}

          <SubSection title="Documents" count={documents.length}>
            {documents.length ? (
              <div className="flex flex-wrap gap-2">
                {documents.map((doc) => (
                  <span
                    key={doc.documentTypeId || doc.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-100 bg-amber-50 px-3 py-1.5 text-xs text-amber-900"
                  >
                    <FileText size={12} className="shrink-0 opacity-70" />
                    {doc.documentName ||
                      doc.name ||
                      doc.documentCode ||
                      "Document"}
                    <span className="text-[10px] text-amber-700/80">
                      {doc.isRequired === false ? "(optional)" : "(required)"}
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-text-secondary">
                No documents configured for this program.
              </p>
            )}
          </SubSection>
        </div>
      ) : null}
    </article>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-surface text-text-secondary">
        <SearchX className="h-6 w-6" />
      </div>
      <p className="text-sm font-medium text-text-primary">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-text-secondary">{text}</p>
    </div>
  );
}

/* ----------------------------- page ----------------------------- */

export default function LenderDetailPage() {
  const { lenderId } = useParams<{ lenderId: string }>();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<LenderDetail | null>(null);
  const [products, setProducts] = useState<AssignedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<TabKey>("overview");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const load = useCallback(
    async (silent = false) => {
      if (!lenderId) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const [detailRes, productsRes] = await Promise.all([
          fetch(`${API_BASE}/admin/lenders/read/${lenderId}`, {
            headers: authHeaders(),
          }),
          fetch(`${API_BASE}/admin/lender-products/lender/${lenderId}`, {
            headers: authHeaders(),
          }),
        ]);

        if (detailRes.status === 404) {
          setNotFound(true);
          setDetail(null);
          return;
        }
        if (!detailRes.ok) throw new Error("Failed to load lender details");

        const detailJson = await detailRes.json();
        setDetail(detailJson?.data ?? null);
        setNotFound(false);

        if (productsRes.ok) {
          const productsJson = await productsRes.json();
          const list = Array.isArray(productsJson?.data)
            ? productsJson.data
            : [];
          setProducts(
            list.map((p: Record<string, unknown>) => mapProductRow(p)),
          );
        } else {
          setProducts([]);
        }
      } catch (err) {
        console.error("Failed to load lender detail", err);
        toast.error(
          err instanceof Error ? err.message : "Failed to load lender details",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [lenderId],
  );

  useEffect(() => {
    setExpanded(new Set());
    setTab("overview");
    load();
  }, [load]);

  const totalDocuments = useMemo(
    () => products.reduce((sum, p) => sum + (p.documents?.length || 0), 0),
    [products],
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-32 text-sm text-text-secondary">
        <Loader2 className="h-8 w-8 animate-spin text-brand-500" />
        Loading lender details…
      </div>
    );
  }

  if (notFound || !detail) {
    return (
      <div className="w-full max-w-full space-y-4">
        <button
          type="button"
          onClick={() => navigate("/all-lenders-Organization")}
          className="ds-btn-secondary h-9 px-3 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to lenders
        </button>
        <div className="rounded-2xl border border-border bg-white">
          <EmptyState
            title="Lender not found"
            text="This lender may have been deleted or the link is incorrect."
          />
        </div>
      </div>
    );
  }

  const { organization: org, adminUser, users, profile, branding } = detail;
  const stats = detail.stats;
  const adminName = [adminUser?.firstName, adminUser?.lastName]
    .filter(Boolean)
    .join(" ");
  const location = [profile?.city, profile?.state, profile?.zip]
    .filter(Boolean)
    .join(", ");
  const fundingRange =
    profile?.minFunding != null || profile?.maxFunding != null
      ? `${formatCurrency(profile?.minFunding) || "Any"} to ${
          formatCurrency(profile?.maxFunding) || "Any"
        }`
      : "";
  const statusEntries = Object.entries(stats.applicationsByStatus || {});

  const tabs: { key: TabKey; label: string; count?: number; icon: typeof Package }[] =
    [
      { key: "overview", label: "Overview", icon: Building2 },
      {
        key: "products",
        label: "Loan products",
        count: stats.totalProducts,
        icon: Package,
      },
      {
        key: "applications",
        label: "Applications",
        count: stats.applicationsReceived,
        icon: Briefcase,
      },
      { key: "team", label: "Team & access", count: users.length, icon: Users },
    ];

  const statCards = [
    {
      label: "Assigned products",
      value: stats.totalProducts,
      hint: `${stats.activeProducts} active`,
      icon: Package,
      iconWrap: "bg-brand-50 text-brand-600",
    },
    {
      label: "Configured documents",
      value: totalDocuments,
      hint: "Across all programs",
      icon: FileText,
      iconWrap: "bg-amber-50 text-amber-600",
    },
    {
      label: "Applications received",
      value: stats.applicationsReceived,
      hint: `${stats.applicationsByStatus?.APPROVED ?? 0} approved`,
      icon: Briefcase,
      iconWrap: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Connected brokers",
      value: detail.brokerAccess.filter((a) => a.isActive).length,
      hint: "With active access",
      icon: Handshake,
      iconWrap: "bg-violet-50 text-violet-600",
    },
  ];

  return (
    <>
      <PageMeta
        title={`${org.name} | Lender`}
        description="Complete lender profile"
      />

      <div className="w-full max-w-full space-y-4 text-text-primary dark:text-slate-100">
        {/* Header */}
        <div className="rounded-2xl border border-border bg-white px-5 py-4 dark:border-slate-700 dark:bg-slate-900 sm:px-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-3.5">
              <button
                type="button"
                onClick={() => navigate("/all-lenders-Organization")}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-white transition hover:bg-surface"
                aria-label="Back to lenders"
              >
                <ArrowLeft size={18} />
              </button>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-500 text-base font-bold text-white">
                {initials(org.name)}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="ds-page-title !text-[22px] truncate">
                    {org.name}
                  </h1>
                  <Badge
                    status={org.status}
                    label={org.status === "ACTIVE" ? "Active" : "Inactive"}
                  />
                  {org.isDeleted ? (
                    <Badge status="DECLINED" label="Archived" />
                  ) : null}
                </div>
                <p className="ds-page-subtitle truncate">
                  {profile?.lenderType ? `${profile.lenderType} · ` : ""}
                  {formatDate(org.createdAt)
                    ? `Joined ${formatDate(org.createdAt)}`
                    : "Join date unavailable"}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => load(true)}
                disabled={refreshing}
                className="ds-btn-secondary h-9 px-3 text-xs disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
              <button
                type="button"
                onClick={() => navigate(`/update-lender/${org.id}`)}
                className="ds-btn-primary h-9 px-3.5 text-xs"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit lender
              </button>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {statCards.map(({ label, value, hint, icon: Icon, iconWrap }) => (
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
                <p className="truncate text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                  {label}
                </p>
                <p className="text-xl font-bold tabular-nums leading-tight">
                  {value}
                </p>
                <p className="truncate text-[11px] text-text-secondary">
                  {hint}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900">
          {tabs.map(({ key, label, count, icon: Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-brand-500 text-white"
                    : "text-text-secondary hover:bg-surface hover:text-text-primary"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
                {typeof count === "number" ? (
                  <span
                    className={`rounded-full px-1.5 text-[11px] font-semibold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-surface text-text-secondary"
                    }`}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Overview */}
        {tab === "overview" ? (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card
              title="Organization"
              subtitle="Business contact information"
              icon={Building2}
            >
              <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                <Field label="Organization name" value={org.name} />
                <Field label="Brand name" value={branding?.brandName} />
                <Field
                  label="Email"
                  icon={Mail}
                  value={org.email}
                  empty="No email added"
                />
                <Field
                  label="Phone"
                  icon={Phone}
                  value={org.phone}
                  empty="No phone added"
                />
                <Field
                  label="Status"
                  value={
                    <Badge
                      status={org.status}
                      label={org.status === "ACTIVE" ? "Active" : "Inactive"}
                    />
                  }
                />
                <Field
                  label="Created"
                  icon={Calendar}
                  value={formatDateTime(org.createdAt)}
                />
                <Field
                  label="Last updated"
                  icon={Calendar}
                  value={formatDateTime(org.updatedAt)}
                />
              </div>
            </Card>

            <Card
              title="Admin user"
              subtitle="Primary lender portal login"
              icon={User}
              iconWrap="bg-violet-50 text-violet-600"
            >
              {adminUser ? (
                <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                  <Field
                    label="Name"
                    value={adminName}
                    empty="Name not set"
                  />
                  <Field
                    label="Email"
                    icon={Mail}
                    value={adminUser.email}
                    empty="No email added"
                  />
                  <Field
                    label="Phone"
                    icon={Phone}
                    value={adminUser.phone}
                    empty="No phone added"
                  />
                  <Field
                    label="Status"
                    value={<Badge status={adminUser.status} />}
                  />
                  <Field
                    label="Last login"
                    icon={Calendar}
                    value={formatDateTime(adminUser.lastLoginAt)}
                    empty="Never logged in"
                  />
                  <Field
                    label="Account created"
                    icon={Calendar}
                    value={formatDateTime(adminUser.createdAt)}
                  />
                </div>
              ) : (
                <p className="text-sm text-text-secondary">
                  No admin user is linked to this lender.
                </p>
              )}
            </Card>

            <Card
              title="Lender profile"
              subtitle="Public-facing lender information"
              icon={Banknote}
              iconWrap="bg-emerald-50 text-emerald-600"
              className="xl:col-span-2"
            >
              {profile ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Field
                      label="Lender type"
                      value={profile.lenderType}
                      empty="Type not set"
                    />
                    <Field
                      label="Profile status"
                      value={<Badge status={profile.profileStatus} />}
                    />
                    <Field
                      label="Visible to brokers"
                      value={profile.isVisible ? "Yes" : "No"}
                    />
                    <Field label="NMLS" value={profile.nmls} />
                    <Field
                      label="Website"
                      icon={Globe}
                      value={profile.website}
                      href={
                        profile.website
                          ? profile.website.startsWith("http")
                            ? profile.website
                            : `https://${profile.website}`
                          : undefined
                      }
                    />
                    <Field
                      label="Funding range"
                      value={fundingRange}
                      empty="Not specified"
                    />
                    <Field
                      label="Funding speed"
                      value={
                        profile.fundingSpeedDays != null
                          ? `${profile.fundingSpeedDays} days`
                          : ""
                      }
                      empty="Not specified"
                    />
                    <Field
                      label="Address"
                      icon={MapPin}
                      value={[profile.address, location]
                        .filter(Boolean)
                        .join(", ")}
                      empty="No address added"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <div>
                      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                        Loan types
                      </p>
                      <Chips
                        items={(profile.loanTypes || []).map((t) => humanize(t))}
                        tone="bg-brand-50 text-brand-700 ring-brand-200"
                        empty="No loan types selected"
                      />
                    </div>
                    <div>
                      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                        Industries
                      </p>
                      <Chips
                        items={splitList(profile.industries)}
                        tone="bg-violet-50 text-violet-600 ring-violet-200"
                        empty="No industries listed"
                      />
                    </div>
                    <div className="lg:col-span-2">
                      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                        States supported
                      </p>
                      <Chips
                        items={splitList(profile.statesSupported)}
                        empty="No states listed"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <TextBlock label="Summary" value={profile.summary} />
                    <TextBlock
                      label="Lending criteria"
                      value={profile.lendingCriteria}
                    />
                    <TextBlock
                      label="Lending guidelines"
                      value={profile.lendingGuidelines}
                    />
                    <TextBlock
                      label="Credit requirements"
                      value={profile.creditRequirements}
                    />
                    <TextBlock
                      label="Property requirements"
                      value={profile.propertyRequirements}
                    />
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="No lender profile yet"
                  text="This lender has not completed their profile in the lender portal."
                />
              )}
            </Card>
          </div>
        ) : null}

        {/* Products */}
        {tab === "products" ? (
          <Card
            title={`Assigned loan products (${products.length})`}
            subtitle="Programs, criteria and required documents"
            icon={Package}
          >
            {products.length === 0 ? (
              <EmptyState
                title="No loan products assigned"
                text="Assign a loan program to this lender from the Edit Lender flow."
              />
            ) : (
              <div className="space-y-3">
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setExpanded(new Set(products.map((p) => p.id)))
                    }
                    className="ds-btn-secondary h-8 px-3 text-xs"
                  >
                    Expand all
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpanded(new Set())}
                    className="ds-btn-secondary h-8 px-3 text-xs"
                  >
                    Collapse all
                  </button>
                </div>
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    expanded={expanded.has(product.id)}
                    onToggle={() =>
                      setExpanded((prev) => {
                        const next = new Set(prev);
                        if (next.has(product.id)) next.delete(product.id);
                        else next.add(product.id);
                        return next;
                      })
                    }
                  />
                ))}
              </div>
            )}
          </Card>
        ) : null}

        {/* Applications */}
        {tab === "applications" ? (
          <Card
            title="Applications received"
            subtitle="Deals sent to this lender by brokers"
            icon={Briefcase}
            iconWrap="bg-emerald-50 text-emerald-600"
          >
            {stats.applicationsReceived === 0 ? (
              <EmptyState
                title="No applications yet"
                text="Applications sent to this lender will show up here."
              />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {statusEntries.map(([status, count]) => (
                    <span
                      key={status}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusTone(
                        status,
                      )}`}
                    >
                      {humanize(status)}
                      <span className="tabular-nums">{count}</span>
                    </span>
                  ))}
                </div>

                <div className="overflow-hidden rounded-xl border border-border">
                  <table className={`ds-table w-full table-fixed ${TH}`}>
                    <thead>
                      <tr>
                        <th className="w-[22%]">Application</th>
                        <th className="w-[26%]">Program</th>
                        <th className="w-[16%]">Amount</th>
                        <th className="w-[18%]">Lender status</th>
                        <th className="w-[18%]">Sent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {detail.recentApplications.map((app) => (
                        <tr key={app.id}>
                          <td>
                            <p className="ds-table-title">
                              {app.applicationNumber || "Draft application"}
                            </p>
                            <p className="ds-table-meta">
                              {humanize(app.loanStatus) || "Status unavailable"}
                            </p>
                          </td>
                          <td>
                            <p className="ds-table-title">
                              {humanize(app.loanProductCode) ||
                                "Program not set"}
                            </p>
                          </td>
                          <td>
                            {app.amountRequested != null ? (
                              <span className="ds-table-amount">
                                {formatCurrency(app.amountRequested)}
                              </span>
                            ) : (
                              <span className="ds-table-muted">
                                Not specified
                              </span>
                            )}
                          </td>
                          <td>
                            <Badge status={app.lenderStatus} />
                          </td>
                          <td>
                            {formatDate(app.sentAt) ? (
                              <span className="text-sm">
                                {formatDate(app.sentAt)}
                              </span>
                            ) : (
                              <span className="ds-table-muted">Not sent</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {stats.applicationsReceived > detail.recentApplications.length ? (
                  <p className="text-xs text-text-secondary">
                    Showing the {detail.recentApplications.length} most recent
                    of {stats.applicationsReceived} applications.
                  </p>
                ) : null}
              </div>
            )}
          </Card>
        ) : null}

        {/* Team & access */}
        {tab === "team" ? (
          <div className="space-y-4">
            <Card
              title={`Team members (${users.length})`}
              subtitle="Everyone with a login for this lender"
              icon={Users}
              iconWrap="bg-violet-50 text-violet-600"
            >
              {users.length === 0 ? (
                <EmptyState
                  title="No users found"
                  text="This lender has no active user accounts."
                />
              ) : (
                <div className="overflow-hidden rounded-xl border border-border">
                  <table className={`ds-table w-full table-fixed ${TH}`}>
                    <thead>
                      <tr>
                        <th className="w-[30%]">User</th>
                        <th className="w-[16%]">Role</th>
                        <th className="w-[16%]">Phone</th>
                        <th className="w-[12%]">Status</th>
                        <th className="w-[26%]">Last login</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {users.map((u) => {
                        const name = [u.firstName, u.lastName]
                          .filter(Boolean)
                          .join(" ");
                        return (
                          <tr key={u.id}>
                            <td>
                              <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
                                  {initials(name || u.email)}
                                </span>
                                <div className="min-w-0">
                                  <p className="ds-table-title">
                                    {name || "Name not set"}
                                  </p>
                                  <p className="ds-table-meta">
                                    {u.email || "No email"}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="truncate text-sm">
                                {u.roles.length
                                  ? u.roles.map((r) => humanize(r)).join(", ")
                                  : "No role"}
                              </span>
                            </td>
                            <td>
                              {u.phone ? (
                                <span className="truncate text-sm">
                                  {u.phone}
                                </span>
                              ) : (
                                <span className="ds-table-muted">
                                  No phone added
                                </span>
                              )}
                            </td>
                            <td>
                              <Badge status={u.status} />
                            </td>
                            <td>
                              {formatDateTime(u.lastLoginAt) ? (
                                <span className="text-sm">
                                  {formatDateTime(u.lastLoginAt)}
                                </span>
                              ) : (
                                <span className="ds-table-muted">
                                  Never logged in
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card
              title={`Broker access (${detail.brokerAccess.length})`}
              subtitle="Brokers who can send deals to this lender"
              icon={ShieldCheck}
              iconWrap="bg-emerald-50 text-emerald-600"
            >
              {detail.brokerAccess.length === 0 ? (
                <EmptyState
                  title="No broker access"
                  text="No brokers are linked to this lender yet."
                />
              ) : (
                <div className="overflow-hidden rounded-xl border border-border">
                  <table className={`ds-table w-full table-fixed ${TH}`}>
                    <thead>
                      <tr>
                        <th className="w-[34%]">Broker</th>
                        <th className="w-[24%]">Source</th>
                        <th className="w-[16%]">Access</th>
                        <th className="w-[26%]">Granted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {detail.brokerAccess.map((a) => (
                        <tr key={`${a.brokerOrgId}-${a.createdAt}`}>
                          <td>
                            <p className="ds-table-title">
                              {a.brokerName || "Unnamed broker"}
                            </p>
                            <p className="ds-table-meta">
                              {a.brokerEmail || "No email"}
                            </p>
                          </td>
                          <td>
                            <span className="inline-flex items-center gap-1.5 text-sm">
                              <Layers className="h-3.5 w-3.5 text-text-secondary" />
                              {humanize(a.source) || "Source unknown"}
                            </span>
                          </td>
                          <td>
                            <Badge
                              status={a.isActive ? "ACTIVE" : "INACTIVE"}
                              label={a.isActive ? "Active" : "Revoked"}
                            />
                          </td>
                          <td>
                            <span className="text-sm">
                              {formatDate(a.createdAt) || "Date unavailable"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        ) : null}
      </div>
    </>
  );
}
