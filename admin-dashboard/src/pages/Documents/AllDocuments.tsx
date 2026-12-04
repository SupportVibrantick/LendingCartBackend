import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers3,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  SearchX,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import Swal from "sweetalert2";
import { filterLenderCatalogProducts } from "../../lib/canonicalLoanProducts";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const DEFAULT_PAGE_SIZE = 8;
const PAGE_SIZE_OPTIONS = [4, 8, 12, 16, 20] as const;
const SEARCH_DEBOUNCE_MS = 400;

type LoanProduct = {
  id: string;
  code: string;
  name: string;
  isActive?: boolean;
};

type Document = {
  id: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  isRequired?: boolean;
  isCustom?: boolean;
  source?: "ADMIN" | "LENDER" | "BROKER";
  createdByOrgId?: string | null;
  createdByOrgName?: string | null;
  createdByOrgType?: string | null;
  requirementId?: string | null;
  loanProductId?: string | null;
  loanProductCode?: string | null;
  loanProductName?: string | null;
  createdAt?: string;
};

type DocumentForm = {
  loanProductId: string;
  name: string;
  description: string;
  isRequired: boolean;
};

type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type StatusFilter = "all" | "active" | "inactive";
type SourceFilter = "all" | "admin" | "lender" | "broker";

const EMPTY_FORM: DocumentForm = {
  loanProductId: "",
  name: "",
  description: "",
  isRequired: true,
};

function getAuthHeaders(options?: { json?: boolean }): Record<string, string> {
  const headers: Record<string, string> = {};
  if (options?.json !== false) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const token = sessionStorage.getItem("admin_token");
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    /* ignore */
  }

  return headers;
}

function getSwalTheme() {
  const isDark = document.documentElement.classList.contains("dark");
  return {
    background: isDark ? "#1e293b" : "#ffffff",
    color: isDark ? "#e2e8f0" : "#1e293b",
    customClass: { popup: "rounded-2xl" },
  };
}

function formatDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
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

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function AllDocuments() {
  const [products, setProducts] = useState<LoanProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingSource, setEditingSource] = useState<
    "ADMIN" | "LENDER" | "BROKER" | null
  >(null);
  const [editingOrgName, setEditingOrgName] = useState<string | null>(null);
  const [form, setForm] = useState<DocumentForm>(EMPTY_FORM);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("admin");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const menuRef = useRef<HTMLDivElement | null>(null);
  const MENU_WIDTH = 192;
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: DEFAULT_PAGE_SIZE,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const selectedProduct = useMemo(
    () => products.find((product) => product.id === selectedProductId) || null,
    [products, selectedProductId],
  );

  const formProduct = useMemo(
    () => products.find((product) => product.id === form.loanProductId) || null,
    [products, form.loanProductId],
  );

  const activeOnPage = useMemo(
    () => documents.filter((doc) => doc.isActive).length,
    [documents],
  );
  const requiredOnPage = useMemo(
    () => documents.filter((doc) => doc.isRequired).length,
    [documents],
  );
  const inactiveOnPage = useMemo(
    () => documents.filter((doc) => !doc.isActive).length,
    [documents],
  );

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setEditingSource(null);
    setEditingOrgName(null);
    setForm(EMPTY_FORM);
  };

  const openCreateForm = () => {
    if (!products.length) {
      toast.error("No loan programs available");
      return;
    }
    setEditingId(null);
    setEditingSource(null);
    setEditingOrgName(null);
    setForm({
      ...EMPTY_FORM,
      loanProductId: selectedProductId || products[0]?.id || "",
    });
    setFormOpen(true);
  };

  const openEditForm = (doc: Document) => {
    setEditingId(doc.id);
    setEditingSource(doc.source || "ADMIN");
    setEditingOrgName(doc.createdByOrgName || null);
    setForm({
      loanProductId: doc.loanProductId || selectedProductId || "",
      name: doc.name,
      description: doc.description || "",
      isRequired: doc.isRequired ?? true,
    });
    setFormOpen(true);
  };

  const fetchProducts = useCallback(async () => {
    try {
      setLoadingProducts(true);
      // Same catalog endpoint + filter as lender Add Loan Product
      const res = await fetch(
        `${API_BASE}/common/loan-products/loan-product-code`,
        { headers: getAuthHeaders({ json: false }) },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        toast.error(json.message || "Failed to load loan programs");
        return;
      }

      const list = filterLenderCatalogProducts(
        ((json.data || []) as LoanProduct[]).filter(
          (item) => item?.id && item?.code,
        ),
      );
      setProducts(list);

      setSelectedProductId((prev) => {
        if (!prev) return "";
        if (list.some((product) => product.id === prev)) {
          return prev;
        }
        return "";
      });
    } catch (error) {
      console.error(error);
      toast.error("Failed to load loan programs");
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const fetchDocuments = useCallback(
    async (
      pageNo = 1,
      searchQuery = "",
      productId = "",
      signal?: AbortSignal,
    ) => {
      try {
        setLoadingList(true);

        const params = new URLSearchParams({
          page: String(pageNo),
          limit: String(pageSize),
        });

        if (productId) {
          params.set("loanProductId", productId);
        }

        if (searchQuery.trim()) {
          params.set("search", searchQuery.trim());
        }
        if (statusFilter === "active") params.set("isActive", "true");
        if (statusFilter === "inactive") params.set("isActive", "false");
        if (sourceFilter !== "all") params.set("source", sourceFilter);

        const res = await fetch(
          `${API_BASE}/admin/document-types/read?${params.toString()}`,
          {
            headers: getAuthHeaders({ json: false }),
            signal,
          },
        );

        if (signal?.aborted) return;

        const json = await res.json();
        if (!res.ok || !json.success) {
          toast.error(json.message || "Failed to load documents");
          return;
        }

        const total = Number(json.meta?.total || 0);
        const limit = Number(json.meta?.limit || pageSize);
        const page = Number(json.meta?.page || pageNo);
        const totalPages = Math.max(1, Math.ceil(total / limit));

        setDocuments(
          (json.data || []).map((item: Document) => ({
            id: String(item.id),
            name: item.name ?? "",
            description: item.description ?? "",
            isActive: Boolean(item.isActive),
            isRequired: Boolean(item.isRequired ?? true),
            isCustom: Boolean(item.isCustom),
            source:
              item.source ||
              (item.isCustom
                ? item.createdByOrgType === "BROKER"
                  ? "BROKER"
                  : "LENDER"
                : "ADMIN"),
            createdByOrgId: item.createdByOrgId || null,
            createdByOrgName: item.createdByOrgName || null,
            createdByOrgType: item.createdByOrgType || null,
            requirementId: item.requirementId || null,
            loanProductId: item.loanProductId || productId || null,
            loanProductCode: item.loanProductCode || null,
            loanProductName: item.loanProductName || null,
            createdAt: item.createdAt,
          })),
        );

        setPagination({
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1,
        });
        setCurrentPage((prev) => (prev === page ? prev : page));
      } catch (error) {
        if ((error as { name?: string })?.name === "AbortError") return;
        console.error(error);
        toast.error("Failed to load documents");
      } finally {
        if (!signal?.aborted) {
          setLoadingList(false);
        }
      }
    },
    [statusFilter, sourceFilter, pageSize],
  );

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setCurrentPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, sourceFilter, selectedProductId, pageSize]);

  useEffect(() => {
    closeForm();
  }, [selectedProductId]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchDocuments(
      currentPage,
      debouncedSearch,
      selectedProductId,
      controller.signal,
    );
    return () => controller.abort();
  }, [
    currentPage,
    debouncedSearch,
    selectedProductId,
    statusFilter,
    sourceFilter,
    pageSize,
    fetchDocuments,
  ]);

  useEffect(() => {
    if (!openMenuId) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest?.("[data-doc-menu-trigger]")) return;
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

  const openRowMenu = (docKey: string, anchor: HTMLElement) => {
    const rect = anchor.getBoundingClientRect();
    const estimatedHeight = 150;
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
    setOpenMenuId((prev) => (prev === docKey ? null : docKey));
  };

  const activeMenuDoc = useMemo(() => {
    if (!openMenuId) return null;
    return (
      documents.find(
        (doc) =>
          (doc.requirementId || `${doc.id}-${doc.loanProductId}`) ===
          openMenuId,
      ) || null
    );
  }, [documents, openMenuId]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const targetProductId = form.loanProductId || selectedProductId;

    if (!targetProductId) {
      toast.error("Please select a loan program");
      return;
    }

    if (!form.name.trim()) {
      toast.error("Document name is required");
      return;
    }

    try {
      setSaving(true);

      const res = await fetch(
        editingId
          ? `${API_BASE}/admin/document-types/update`
          : `${API_BASE}/admin/document-types/create`,
        {
          method: editingId ? "PUT" : "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify(
            editingId
              ? {
                  id: editingId,
                  name: form.name.trim(),
                  description: form.description.trim(),
                  loanProductId: targetProductId,
                  isRequired: form.isRequired,
                }
              : {
                  name: form.name.trim(),
                  description: form.description.trim(),
                  loanProductId: targetProductId,
                  isRequired: form.isRequired,
                },
          ),
        },
      );

      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Save failed");
        return;
      }

      toast.success(editingId ? "Document updated" : "Document created");
      closeForm();

      // Switch list filter to the product the document was saved against
      if (targetProductId !== selectedProductId) {
        setSelectedProductId(targetProductId);
        setCurrentPage(1);
      } else {
        await fetchDocuments(
          editingId ? currentPage : 1,
          debouncedSearch,
          targetProductId,
        );
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to save document");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (doc: Document) => {
    const activating = !doc.isActive;
    const result = await Swal.fire({
      title: activating ? "Activate this document?" : "Deactivate this document?",
      icon: activating ? "question" : "warning",
      iconColor: activating ? "#4C78F5" : "#d97706",
      html: `
        <div style="text-align:left;font-size:14px;line-height:1.5;color:#334155">
          <p style="margin:0 0 10px">
            ${activating ? "Make" : "Mark"} <strong style="color:#0f172a">${escapeHtml(doc.name)}</strong>
            ${activating ? "available again as a loan requirement?" : "as inactive?"}
          </p>
          <p style="margin:0;color:#475569">
            ${
              activating
                ? "It will be listed again for the loan program it belongs to."
                : "It may stop appearing as a requirement for the loan program. You can activate it again at any time."
            }
          </p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonColor: activating ? "#4C78F5" : "#d97706",
      cancelButtonColor: "#6b7280",
      confirmButtonText: activating ? "Yes, activate" : "Yes, deactivate",
      cancelButtonText: "Cancel",
      reverseButtons: true,
      focusCancel: true,
      ...getSwalTheme(),
    });

    if (!result.isConfirmed) return;

    try {
      setTogglingId(doc.id);

      const res = await fetch(`${API_BASE}/admin/document-types/status`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          id: doc.id,
          isActive: !doc.isActive,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Status update failed");
        return;
      }

      toast.success(`Document marked as ${doc.isActive ? "inactive" : "active"}`);
      await fetchDocuments(currentPage, debouncedSearch, selectedProductId);
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (doc: Document) => {
    const productId = doc.loanProductId || selectedProductId;
    if (!productId) {
      toast.error("Loan program missing for this document");
      return;
    }

    const productLabel =
      doc.loanProductName ||
      selectedProduct?.name ||
      products.find((product) => product.id === productId)?.name ||
      "this product";

    const result = await Swal.fire({
      title: "Remove document?",
      html: `Remove <strong>${doc.name}</strong> from <strong>${productLabel}</strong>?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, remove",
      cancelButtonText: "Cancel",
      ...getSwalTheme(),
    });

    if (!result.isConfirmed) return;

    try {
      setDeletingId(doc.requirementId || doc.id);

      const res = await fetch(`${API_BASE}/admin/document-types/delete`, {
        method: "DELETE",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          id: doc.id,
          loanProductId: productId,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        await Swal.fire({
          icon: "error",
          title: "Delete failed",
          text: json.message || "Failed to delete document",
          ...getSwalTheme(),
        });
        return;
      }

      if (editingId === doc.id) closeForm();

      const nextPage =
        documents.length === 1 && currentPage > 1
          ? currentPage - 1
          : currentPage;

      await fetchDocuments(nextPage, debouncedSearch, selectedProductId);

      await Swal.fire({
        icon: "success",
        title: "Removed",
        text: `"${doc.name}" has been removed from this product.`,
        timer: 1500,
        showConfirmButton: false,
        ...getSwalTheme(),
      });
    } catch (error) {
      console.error(error);
      toast.error("Failed to delete document");
    } finally {
      setDeletingId(null);
    }
  };

  const showingFrom =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const showingTo = Math.min(
    pagination.page * pagination.limit,
    pagination.total,
  );

  const hasFilters = Boolean(
    debouncedSearch || statusFilter !== "all" || sourceFilter !== "admin" || selectedProductId,
  );
  const resetFilters = () => {
    setSearchInput("");
    setStatusFilter("all");
    setSourceFilter("admin");
    setSelectedProductId("");
    setCurrentPage(1);
  };

  const selectClass =
    "h-10 w-full cursor-pointer rounded-xl border border-border bg-white px-3 text-sm text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";
  const fieldClass =
    "h-10 w-full rounded-xl border border-border bg-white px-3 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";
  const labelClass = "mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200";

  const tableCols = selectedProductId ? 7 : 8;

  return (
    <div className="w-full max-w-full min-w-0 space-y-4 overflow-hidden text-text-primary dark:text-slate-100">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="ds-page-title !text-[22px]">Document Management</h1>
            <p className="ds-page-subtitle">
              Configure required documents for each loan program across admin, lender and broker sources.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fetchDocuments(currentPage, debouncedSearch, selectedProductId)}
            disabled={loadingList}
            className="ds-btn-secondary h-9 px-3 text-xs disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            disabled={loadingProducts || products.length === 0}
            className="ds-btn-primary h-9 px-3.5 text-xs disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            Add document
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {[
          { label: "Total documents", value: pagination.total, icon: Layers3, tone: "bg-sky-50 text-sky-600" },
          { label: "Active on this page", value: activeOnPage, icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-600" },
          { label: "Required on this page", value: requiredOnPage, icon: ShieldCheck, tone: "bg-violet-50 text-violet-600" },
          { label: "Inactive on this page", value: inactiveOnPage, icon: Ban, tone: "bg-amber-50 text-amber-600" },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-xl border border-border bg-white px-3.5 py-3 dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                    {stat.label}
                  </p>
                  <p className="mt-1 truncate text-xl font-bold tabular-nums leading-none text-text-primary dark:text-white">
                    {loadingList && !documents.length ? (
                      <span className="inline-block h-5 w-8 animate-pulse rounded bg-surface align-middle dark:bg-slate-800" />
                    ) : (
                      stat.value
                    )}
                  </p>
                </div>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${stat.tone}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="max-w-full overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
        <div className="space-y-3 border-b border-border px-4 py-3.5 dark:border-slate-800 sm:px-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-text-primary dark:text-white">
                {selectedProduct ? `Documents · ${selectedProduct.name}` : "Documents · All loan programs"}
              </h2>
              <p className="mt-0.5 flex items-center gap-2 text-xs text-text-secondary">
                {loadingList ? <Loader2 size={12} className="animate-spin text-brand-500" /> : null}
                <span>
                  <span className="font-semibold text-text-primary dark:text-white">{pagination.total}</span>{" "}
                  document{pagination.total === 1 ? "" : "s"}
                  {debouncedSearch ? " matching your search" : " in catalog"}
                </span>
              </p>
            </div>
            {hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="self-start text-xs font-semibold text-brand-500 hover:underline sm:self-auto"
              >
                Reset filters
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_auto] xl:items-center">
            <select
              aria-label="Loan program"
              value={selectedProductId}
              onChange={(event) => setSelectedProductId(event.target.value)}
              disabled={loadingProducts}
              className={selectClass}
            >
              <option value="">All loan programs</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>

            <div className="group relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500" />
              <input
                type="text"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search by document name…"
                className={`${fieldClass} pl-9 pr-9`}
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-text-secondary hover:bg-surface hover:text-text-primary"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <select
              aria-label="Source"
              value={sourceFilter}
              onChange={(event) => setSourceFilter(event.target.value as SourceFilter)}
              className={selectClass}
            >
              <option value="admin">Admin documents</option>
              <option value="lender">Lender documents</option>
              <option value="broker">Broker documents</option>
              <option value="all">All sources</option>
            </select>

            <select
              aria-label="Status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              className={selectClass}
            >
              <option value="all">All status</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>

            <label className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-text-secondary">
              Rows per page
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setCurrentPage(1);
                }}
                className="h-10 cursor-pointer rounded-xl border border-border bg-white px-3 text-sm font-semibold text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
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

        <div className={`overflow-x-auto transition-opacity ${loadingList && documents.length ? "opacity-60" : "opacity-100"}`}>
          <table className="ds-table w-full table-fixed [&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700! [&_th]:whitespace-nowrap">
            <thead>
              <tr>
                {!selectedProductId ? <th className="w-[18%]">Loan program</th> : null}
                <th className="w-[16%]">Document</th>
                <th className="w-[12%]">Created by</th>
                <th className="hidden lg:table-cell">Description</th>
                <th className="w-[10%]">Required</th>
                <th className="w-[12%]">Status</th>
                <th className="hidden md:table-cell w-[11%]">Created</th>
                <th className="w-[7vw] min-w-[56px] text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loadingList && documents.length === 0 ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: tableCols }).map((__, cell) => (
                      <td key={cell}>
                        <div className="h-4 animate-pulse rounded bg-surface dark:bg-slate-800" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : documents.length === 0 ? (
                <tr>
                  <td colSpan={tableCols} className="px-6 py-14 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center">
                      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
                        {hasFilters ? <SearchX className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                      </div>
                      <h3 className="text-sm font-semibold text-text-primary dark:text-slate-100">
                        {hasFilters
                          ? "No documents match these filters"
                          : "No documents configured"}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                        {hasFilters
                          ? "Try adjusting your search or filters."
                          : "Use Add document to create the first one."}
                      </p>
                      {hasFilters ? (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="ds-btn-primary mt-4 h-9 rounded-lg px-4 text-sm"
                        >
                          Reset filters
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={openCreateForm}
                          disabled={loadingProducts || products.length === 0}
                          className="ds-btn-primary mt-4 h-9 rounded-lg px-4 text-sm disabled:opacity-60"
                        >
                          <Plus className="h-4 w-4" />
                          Add document
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                documents.map((doc) => {
                  const docKey = doc.requirementId || `${doc.id}-${doc.loanProductId}`;
                  const isBrokerDoc = doc.source === "BROKER";
                  const isLenderDoc = doc.source === "LENDER";
                  const isExternalDoc = isBrokerDoc || isLenderDoc;
                  const productLabel =
                    doc.loanProductName ||
                    products.find(
                      (product) =>
                        product.id === doc.loanProductId || product.code === doc.loanProductCode,
                    )?.name ||
                    "";
                  const description = (doc.description || "").trim();
                  const created = formatDate(doc.createdAt);

                  return (
                    <tr key={docKey}>
                      {!selectedProductId ? (
                        <td>
                          {productLabel ? (
                            <p className="ds-table-title truncate" title={productLabel}>
                              {productLabel}
                            </p>
                          ) : (
                            <span className="text-xs italic text-text-secondary/70">Not linked</span>
                          )}
                          {doc.loanProductCode ? (
                            <p className="mt-0.5">
                              <span className="inline-flex max-w-full truncate rounded-md bg-surface px-1.5 py-0.5 font-mono text-[10.5px] text-text-secondary dark:bg-slate-800">
                                {doc.loanProductCode}
                              </span>
                            </p>
                          ) : null}
                        </td>
                      ) : null}
                      <td>
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                            <FileText className="h-4 w-4" />
                          </span>
                          <p className="ds-table-title truncate" title={doc.name}>
                            {doc.name}
                          </p>
                        </div>
                      </td>
                      <td>
                        <div className="space-y-1">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
                              isBrokerDoc
                                ? "bg-amber-50 text-amber-700 ring-amber-200"
                                : isLenderDoc
                                  ? "bg-violet-50 text-violet-700 ring-violet-200"
                                  : "bg-sky-50 text-sky-700 ring-sky-200"
                            }`}
                          >
                            {isBrokerDoc ? "Broker" : isLenderDoc ? "Lender" : "Admin"}
                          </span>
                          {isExternalDoc && doc.createdByOrgName ? (
                            <p
                              className="max-w-[160px] truncate text-[11px] text-text-secondary"
                              title={doc.createdByOrgName}
                            >
                              {doc.createdByOrgName}
                            </p>
                          ) : null}
                        </div>
                      </td>
                      <td className="hidden lg:table-cell truncate">
                        {description && description !== doc.name ? (
                          <p className="truncate text-[13px] text-text-secondary" title={description}>
                            {description}
                          </p>
                        ) : (
                          <span className="text-xs italic text-text-secondary/70">
                            {description ? "Same as document name" : "No description added"}
                          </span>
                        )}
                      </td>
                      <td>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
                            doc.isRequired
                              ? "bg-brand-50 text-brand-700 ring-brand-200"
                              : "bg-slate-100 text-slate-600 ring-slate-200"
                          }`}
                        >
                          {doc.isRequired ? "Required" : "Optional"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            if (!togglingId) handleToggleStatus(doc);
                          }}
                          disabled={togglingId === doc.id}
                          title={doc.isActive ? "Click to deactivate" : "Click to activate"}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60 ${
                            doc.isActive
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                              : "bg-amber-50 text-amber-700 ring-amber-200"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${doc.isActive ? "bg-emerald-500" : "bg-amber-500"}`}
                          />
                          {togglingId === doc.id ? "Updating…" : doc.isActive ? "Active" : "Inactive"}
                        </button>
                      </td>
                      <td className="ds-table-muted hidden whitespace-nowrap md:table-cell">
                        {created || <span className="text-xs italic text-text-secondary/70">Not available</span>}
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <button
                          type="button"
                          data-doc-menu-trigger="true"
                          disabled={deletingId === (doc.requirementId || doc.id)}
                          title="More actions"
                          aria-label="More actions"
                          aria-expanded={openMenuId === docKey}
                          onClick={(event) => {
                            event.stopPropagation();
                            openRowMenu(docKey, event.currentTarget);
                          }}
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition disabled:opacity-50 ${
                            openMenuId === docKey
                              ? "border-brand-200 bg-brand-25 text-brand-600"
                              : "border-transparent text-slate-400 hover:bg-surface hover:text-text-primary"
                          }`}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {activeMenuDoc &&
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
              onMouseDown={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  openEditForm(activeMenuDoc);
                }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-text-primary transition hover:bg-brand-50 hover:text-brand-600"
              >
                <Pencil className="h-3.5 w-3.5 text-brand-500" />
                Edit
              </button>
              <button
                type="button"
                disabled={togglingId === activeMenuDoc.id}
                onClick={() => {
                  setOpenMenuId(null);
                  handleToggleStatus(activeMenuDoc);
                }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-text-primary transition hover:bg-brand-50 hover:text-brand-600 disabled:opacity-60"
              >
                <Power className="h-3.5 w-3.5 text-brand-500" />
                {activeMenuDoc.isActive ? "Deactivate" : "Activate"}
              </button>
              <div className="my-1 border-t border-border dark:border-slate-800" />
              <button
                type="button"
                disabled={deletingId === (activeMenuDoc.requirementId || activeMenuDoc.id)}
                onClick={() => {
                  setOpenMenuId(null);
                  handleDelete(activeMenuDoc);
                }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60 dark:hover:bg-red-950/40"
              >
                {deletingId === (activeMenuDoc.requirementId || activeMenuDoc.id) ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Remove
              </button>
            </div>,
            document.body,
          )}

        {pagination.total > 0 ? (
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3.5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-xs text-text-secondary">
              Showing{" "}
              <span className="font-semibold text-text-primary dark:text-white">
                {showingFrom}–{showingTo}
              </span>{" "}
              of <span className="font-semibold text-text-primary dark:text-white">{pagination.total}</span>
            </p>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.max(page - 1, 1))}
                disabled={!pagination.hasPreviousPage || loadingList}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-text-secondary transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>

              {buildPageList(pagination.page, pagination.totalPages).map((item, idx) =>
                item === "…" ? (
                  <span key={`gap-${idx}`} className="px-1 text-xs text-text-secondary">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCurrentPage(item)}
                    disabled={loadingList}
                    className={`h-8 min-w-8 rounded-lg border px-2 text-xs font-semibold tabular-nums transition disabled:opacity-60 ${
                      pagination.page === item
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
                onClick={() => setCurrentPage((page) => Math.min(page + 1, pagination.totalPages))}
                disabled={!pagination.hasNextPage || loadingList}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-text-secondary transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Create / Edit modal */}
      {formOpen ? (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close dialog backdrop"
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => {
              if (!saving) closeForm();
            }}
          />

          <div className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4 dark:border-slate-800">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <FileText className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-text-primary dark:text-white">
                    {editingId ? "Edit document" : "Add document"}
                  </h3>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    {editingId && editingSource === "BROKER"
                      ? `Updating broker document${editingOrgName ? ` · ${editingOrgName}` : ""}`
                      : editingId && editingSource === "LENDER"
                        ? `Updating lender document${editingOrgName ? ` · ${editingOrgName}` : ""}`
                        : formProduct
                          ? `${editingId ? "Update" : "Create"} document for ${formProduct.name}`
                          : "Choose a loan program and fill in the document details"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-text-secondary transition hover:bg-surface disabled:opacity-50 dark:border-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
                <div>
                  <label className={labelClass}>Loan program</label>
                  <select
                    value={form.loanProductId}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, loanProductId: event.target.value }))
                    }
                    disabled={saving || !!editingId || products.length === 0}
                    className={selectClass}
                  >
                    <option value="">Select loan program</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                  {!editingId && formProduct ? (
                    <p className="mt-1.5 text-xs text-text-secondary">
                      Code:{" "}
                      <span className="rounded-md bg-surface px-1.5 py-0.5 font-mono text-[10.5px] text-text-primary dark:bg-slate-800">
                        {formProduct.code}
                      </span>
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className={labelClass}>Document name</label>
                  <input
                    autoFocus
                    value={form.name}
                    onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                    placeholder="e.g. Bank Statements, Appraisal Report"
                    disabled={saving}
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Description</label>
                  <textarea
                    rows={4}
                    value={form.description}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, description: event.target.value }))
                    }
                    placeholder="Optional guidance for admins and lenders"
                    disabled={saving}
                    className={`${fieldClass} h-auto resize-none py-2.5`}
                  />
                </div>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 dark:border-slate-700 dark:bg-slate-800/40">
                  <div>
                    <p className="text-[13px] font-semibold text-text-primary dark:text-slate-100">
                      Required document
                    </p>
                    <p className="text-xs text-text-secondary">
                      Borrowers must provide this for the selected loan program.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.isRequired}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, isRequired: event.target.checked }))
                    }
                    disabled={saving}
                    className="h-4 w-4 shrink-0 accent-[#4C78F5]"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3.5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="h-10 rounded-xl border border-border px-4 text-sm font-medium text-text-secondary transition hover:bg-surface disabled:opacity-50 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : editingId ? (
                    "Save changes"
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Create document
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
