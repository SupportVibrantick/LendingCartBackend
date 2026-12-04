// src/pages/LoanProducts/AllLoanProducts.tsx
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Power,
  SearchX,
  Layers3,
  MoreVertical,
  Package,
  Pencil,
  RefreshCw,
  Search,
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
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
};

type LoanProductForm = {
  code: string;
  name: string;
  description: string;
};

type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

// same as BrokersPage
function getAuthHeaders(options?: {
  json?: boolean;
}): Record<string, string> {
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

const AllLoanProducts: React.FC = () => {
  const [products, setProducts] = useState<LoanProduct[]>([]);
  const [loanProductOptions, setLoanProductOptions] = useState<
    { id: string; code: string; name: string }[]
  >([]);
  const [loadingList, setLoadingList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [form, setForm] = useState<LoanProductForm>({
    code: "",
    name: "",
    description: "",
  });

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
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

  // ===== Helpers =====
  const formatDate = (value?: string) => {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const resetForm = () => {
    setEditingProductId(null);
    setForm({
      code: "",
      name: "",
      description: "",
    });
  };

  // ===== API Calls =====
  const fetchLoanProducts = useCallback(
    async (pageNo = currentPage, searchQuery = debouncedSearch) => {
      try {
        setLoadingList(true);

        const params = new URLSearchParams({
          page: String(pageNo),
          limit: String(pageSize),
        });
        if (searchQuery.trim()) {
          params.set("search", searchQuery.trim());
        }

        const res = await fetch(
          `${API_BASE}/admin/loan-products/list?${params.toString()}`,
          {
            method: "GET",
            headers: getAuthHeaders(),
          },
        );

        if (!res.ok) {
          console.error("Failed to load loan products:", res.status);
          toast.error("Failed to load loan products");
          return;
        }

        const json = await res.json();
        if (!json.success) {
          console.error("Failed to load loan products:", json.message);
          toast.error(json.message || "Failed to load loan products");
          return;
        }

        const items = (json.data || []) as any[];
        const mapped: LoanProduct[] = items.map((p) => ({
          id: String(p.id),
          code: p.code,
          name: p.name ?? "",
          description: p.description ?? "",
          isActive: Boolean(p.isActive),
          createdAt: p.createdAt ?? undefined,
        }));

        setProducts(mapped);

        const meta = json.pagination || {};
        const total = Number(meta.total) || mapped.length;
        const limit = Number(meta.limit) || pageSize;
        const page = Number(meta.page) || pageNo;
        const totalPages = Math.max(
          1,
          Number(meta.totalPages) || Math.ceil(total / limit) || 1,
        );

        setPagination({
          page,
          limit,
          total,
          totalPages,
          hasNextPage: Boolean(meta.hasNextPage ?? page < totalPages),
          hasPreviousPage: Boolean(meta.hasPreviousPage ?? page > 1),
        });

        if (page !== pageNo) {
          setCurrentPage(page);
        }
      } catch (err) {
        console.error("Failed to load loan products", err);
        toast.error("Failed to load loan products");
      } finally {
        setLoadingList(false);
      }
    },
    [currentPage, debouncedSearch, pageSize],
  );

  const fetchLoanProductCodes = async () => {
    try {
      const res = await fetch(
        `${API_BASE}/common/loan-products/loan-product-code`,
      );

      const json = await res.json();

      if (json?.success) {
        setLoanProductOptions(
          filterLenderCatalogProducts(
            (json.data || []).map(
              (item: { id: string; code: string; name: string }) => ({
                id: String(item.id),
                code: item.code,
                name: item.name,
              }),
            ),
          ),
        );
      }
    } catch (error) {
      console.error("Failed to load loan product codes", error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code || !form.name) {
      toast.error("Code and Name are required.");
      return;
    }

    try {
      setSaving(true);

      if (editingProductId) {
        // PATCH /admin/loan-products/update/:id
        const res = await fetch(
          `${API_BASE}/admin/loan-products/update/${editingProductId}`,
          {
            method: "PATCH",
            headers: getAuthHeaders(),
            body: JSON.stringify({
              name: form.name.trim(),
              description: form.description.trim(),
            }),
          },
        );

        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          toast.error(json.message || "Failed to update product");
          return;
        }

        toast.success(json.message || "Loan product updated successfully");
      } else {
        const res = await fetch(`${API_BASE}/admin/loan-products/create`, {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({
            code: form.code,
            name: form.name.trim(),
            description: form.description.trim() || undefined,
          }),
        });

        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          toast.error(json.message || "Failed to create product");
          return;
        }

        toast.success(json.message || "Loan product created successfully");
      }

      await fetchLoanProducts(currentPage, debouncedSearch);
      resetForm();
    } catch (err) {
      console.error("Error saving loan product", err);
      toast.error("Error saving loan product");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (product: LoanProduct) => {
    setEditingProductId(product.id);
    setForm({
      code: product.code, // code not editable in backend, so field disabled
      name: product.name,
      description: product.description || "",
    });
  };

  const handleToggleStatus = async (product: LoanProduct) => {
    const activating = !product.isActive;
    const safeName = String(product.name || product.code)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

    const result = await Swal.fire({
      title: activating ? "Activate this product?" : "Deactivate this product?",
      icon: activating ? "question" : "warning",
      iconColor: activating ? "#4C78F5" : "#d97706",
      html: `
        <div style="text-align:left;font-size:14px;line-height:1.5;color:#334155">
          <p style="margin:0 0 10px">
            ${activating ? "Make" : "Mark"} <strong style="color:#0f172a">${safeName}</strong>
            ${activating ? "available again across lenders and applications?" : "as inactive?"}
          </p>
          <p style="margin:0;color:#475569">
            ${
              activating
                ? "Lenders will be able to offer this product again."
                : "It may stop appearing for lenders and new applications. You can activate it again at any time."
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
    });

    if (!result.isConfirmed) return;

    try {
      setTogglingId(product.id);

      // Correct path: PATCH /admin/loan-products/:id/status
      const res = await fetch(
        `${API_BASE}/admin/loan-products/status/${product.id}/status`,
        {
          method: "PATCH",
          headers: getAuthHeaders(),
          body: JSON.stringify({ isActive: !product.isActive }),
        },
      );

      const json = await res.json();
      if (!res.ok || !json.success) {
        console.error(
          "Failed to update product status:",
          json.message || res.status,
        );
        toast.error(json.message || "Failed to update product status");
        return;
      }

      await fetchLoanProducts(currentPage, debouncedSearch);
      toast.success(
        activating ? "Loan product activated" : "Loan product deactivated",
      );
    } catch (err) {
      console.error("Failed to toggle product status", err);
      toast.error("Failed to update product status");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (product: LoanProduct) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: `Deleting loan product "${product.name}" will permanently remove it. This action cannot be undone.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, delete it!",
    });

    if (!result.isConfirmed) return;

    try {
      setDeletingId(product.id);

      const res = await fetch(
        `${API_BASE}/admin/loan-products/delete/${product.id}`,
        {
          method: "DELETE",
          headers: getAuthHeaders({ json: false }),
        },
      );

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        await Swal.fire({
          icon: "error",
          title: "Delete failed",
          text: json.message || "Failed to delete loan product",
        });
        return;
      }

      if (editingProductId === product.id) {
        resetForm();
      }

      await fetchLoanProducts(currentPage, debouncedSearch);

      await Swal.fire({
        icon: "success",
        title: "Deleted!",
        text: json.message || "Loan product deleted successfully.",
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error("Failed to delete loan product", err);
      await Swal.fire({
        icon: "error",
        title: "Delete failed",
        text: "Failed to delete loan product",
      });
    } finally {
      setDeletingId(null);
    }
  };

  // ===== Effects =====
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    fetchLoanProducts(currentPage, debouncedSearch);
  }, [currentPage, debouncedSearch, pageSize, fetchLoanProducts]);

  useEffect(() => {
    fetchLoanProductCodes();
  }, []);

  useEffect(() => {
    if (!openMenuId) return;

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest?.("[data-product-menu-trigger]")) return;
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

  const openRowMenu = (productId: string, anchor: HTMLElement) => {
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
    setOpenMenuId((prev) => (prev === productId ? null : productId));
  };

  const activeMenuProduct = useMemo(
    () => products.find((p) => p.id === openMenuId) || null,
    [products, openMenuId],
  );

  const showingFrom =
    pagination.total === 0
      ? 0
      : (pagination.page - 1) * pagination.limit + 1;
  const showingTo = Math.min(
    pagination.page * pagination.limit,
    pagination.total,
  );

  const pageActiveCount = useMemo(
    () => products.filter((p) => p.isActive).length,
    [products],
  );
  const pageInactiveCount = useMemo(
    () => products.filter((p) => !p.isActive).length,
    [products],
  );

  const inputClass =
    "h-10 w-full rounded-xl border border-border bg-white px-3 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 disabled:cursor-not-allowed disabled:bg-surface disabled:text-text-secondary dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

  const hasSearch = Boolean(debouncedSearch);

  // ===== UI =====
  return (
    <div className="w-full max-w-full min-w-0 space-y-4 overflow-hidden text-text-primary dark:text-slate-100">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white">
            <Package className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="ds-page-title !text-[22px]">Loan Products</h1>
            <p className="ds-page-subtitle">
              Manage global loan products available across lenders and applications.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => fetchLoanProducts(currentPage, debouncedSearch)}
          disabled={loadingList}
          className="ds-btn-secondary h-9 shrink-0 px-3 text-xs disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {[
          {
            label: "Total products",
            value: pagination.total,
            icon: Layers3,
            tone: "bg-sky-50 text-sky-600",
          },
          {
            label: "Active on this page",
            value: pageActiveCount,
            icon: CheckCircle2,
            tone: "bg-emerald-50 text-emerald-600",
          },
          {
            label: "Inactive on this page",
            value: pageInactiveCount,
            icon: Ban,
            tone: "bg-amber-50 text-amber-600",
          },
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
                    {loadingList && !products.length ? (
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* LEFT – Create / Edit */}
        <div className="self-start overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
          <div className="border-b border-border px-5 py-3.5 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-text-primary dark:text-white">
              {editingProductId ? "Edit loan product" : "Add loan product"}
            </h2>
            <p className="mt-0.5 text-xs text-text-secondary">
              {editingProductId
                ? "Update the name and description of this product."
                : "Define a product lenders can offer on applications."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-5">
            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                Product code
              </label>
              <select
                className={`${inputClass} cursor-pointer`}
                value={form.code}
                onChange={(e) => {
                  const selected = loanProductOptions.find((item) => item.code === e.target.value);
                  setForm((f) => ({
                    ...f,
                    code: e.target.value,
                    name: selected?.name || "",
                  }));
                }}
                disabled={!!editingProductId || saving}
              >
                <option value="">Select a code</option>
                {loanProductOptions.map((opt) => (
                  <option key={opt.id} value={opt.code}>
                    {opt.name}
                  </option>
                ))}
              </select>
              {editingProductId && (
                <p className="mt-1.5 text-xs text-text-secondary">
                  Code cannot be changed for existing products.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                Name
              </label>
              <input
                type="text"
                className={inputClass}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. SBA Loan, DSCR Loan"
                disabled={saving}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-text-primary dark:text-slate-200">
                Description
              </label>
              <textarea
                className={`${inputClass} h-auto resize-none py-2.5`}
                rows={3}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Short description of this loan product"
                disabled={saving}
              />
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving
                  ? editingProductId
                    ? "Saving..."
                    : "Creating..."
                  : editingProductId
                    ? "Save changes"
                    : "Create product"}
              </button>

              {editingProductId && (
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={saving}
                  className="h-10 rounded-xl border border-border px-4 text-sm font-medium text-text-secondary transition hover:bg-surface disabled:opacity-60 dark:border-slate-700"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* RIGHT – Products table */}
        <div className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 dark:border-slate-800 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-text-primary dark:text-white">All loan products</h2>
              <p className="mt-0.5 text-xs text-text-secondary">
                Platform-wide catalog configured by Super Admin.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
              <div className="group relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search products…"
                  className="h-10 w-full rounded-xl border border-border bg-white py-2 pl-9 pr-9 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setCurrentPage(1);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-text-secondary hover:bg-surface hover:text-text-primary"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <label className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-text-secondary">
                Rows per page
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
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

          <div className={`overflow-x-auto transition-opacity ${loadingList && products.length ? "opacity-60" : "opacity-100"}`}>
            <table className="ds-table w-full table-fixed [&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700! [&_th]:whitespace-nowrap">
              <thead>
                <tr>
                  <th className="w-[26%]">Product</th>
                  <th className="hidden md:table-cell">Description</th>
                  <th className="w-[12%]">Status</th>
                  <th className="hidden sm:table-cell w-[12%]">Created</th>
                  <th className="w-[7vw] min-w-[56px] text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loadingList && products.length === 0 ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 5 }).map((__, cell) => (
                        <td
                          key={cell}
                          className={
                            cell === 1 ? "hidden md:table-cell" : cell === 3 ? "hidden sm:table-cell" : undefined
                          }
                        >
                          <div className="h-4 animate-pulse rounded bg-surface dark:bg-slate-800" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : products.length === 0 ? (
                  <tr>
                    <td className="px-6 py-14 text-center" colSpan={5}>
                      <div className="mx-auto flex max-w-sm flex-col items-center">
                        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
                          {hasSearch ? <SearchX className="h-5 w-5" /> : <Package className="h-5 w-5" />}
                        </div>
                        <h3 className="text-sm font-semibold text-text-primary dark:text-slate-100">
                          {hasSearch ? "No results found" : "No loan products yet"}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                          {hasSearch
                            ? `Nothing matched "${debouncedSearch}". Try a different search.`
                            : "Create your first product using the form."}
                        </p>
                        {hasSearch && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchInput("");
                              setCurrentPage(1);
                            }}
                            className="ds-btn-primary mt-4 h-9 rounded-lg px-4 text-sm"
                          >
                            Clear search
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  products.map((p) => {
                    const created = formatDate(p.createdAt);
                    const description = (p.description || "").trim();
                    return (
                      <tr key={p.id}>
                        <td>
                          <p className="ds-table-title truncate" title={p.name}>
                            {p.name}
                          </p>
                          <p className="mt-0.5">
                            <span className="inline-flex max-w-full truncate rounded-md bg-surface px-1.5 py-0.5 font-mono text-[10.5px] text-text-secondary dark:bg-slate-800">
                              {p.code}
                            </span>
                          </p>
                        </td>
                        <td className="hidden md:table-cell truncate">
                          {description ? (
                            <p
                              className="truncate text-[13px] text-text-secondary"
                              title={description}
                            >
                              {description}
                            </p>
                          ) : (
                            <span className="text-xs italic text-text-secondary/70">No description added</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              if (!togglingId) handleToggleStatus(p);
                            }}
                            disabled={togglingId === p.id}
                            title={p.isActive ? "Click to deactivate" : "Click to activate"}
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60 ${
                              p.isActive
                                ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                                : "bg-amber-50 text-amber-700 ring-amber-200"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${p.isActive ? "bg-emerald-500" : "bg-amber-500"}`}
                            />
                            {togglingId === p.id ? "Updating…" : p.isActive ? "Active" : "Inactive"}
                          </button>
                        </td>
                        <td className="ds-table-muted hidden whitespace-nowrap sm:table-cell">
                          {created || <span className="text-xs italic text-text-secondary/70">Not available</span>}
                        </td>
                        <td className="whitespace-nowrap text-right">
                          <button
                            type="button"
                            data-product-menu-trigger="true"
                            disabled={deletingId === p.id}
                            title="More actions"
                            aria-label="More actions"
                            onClick={(e) => {
                              e.stopPropagation();
                              openRowMenu(p.id, e.currentTarget);
                            }}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition disabled:opacity-50 ${
                              openMenuId === p.id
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

          {activeMenuProduct &&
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
                    handleEdit(activeMenuProduct);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-text-primary transition hover:bg-brand-50 hover:text-brand-600"
                >
                  <Pencil className="h-3.5 w-3.5 text-brand-500" />
                  Edit
                </button>
                <button
                  type="button"
                  disabled={togglingId === activeMenuProduct.id}
                  onClick={() => {
                    setOpenMenuId(null);
                    handleToggleStatus(activeMenuProduct);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-text-primary transition hover:bg-brand-50 hover:text-brand-600 disabled:opacity-60"
                >
                  <Power className="h-3.5 w-3.5 text-brand-500" />
                  {activeMenuProduct.isActive ? "Deactivate" : "Activate"}
                </button>
                <div className="my-1 border-t border-border dark:border-slate-800" />
                <button
                  type="button"
                  disabled={deletingId === activeMenuProduct.id}
                  onClick={() => {
                    setOpenMenuId(null);
                    handleDelete(activeMenuProduct);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>,
              document.body,
            )}

          {pagination.total > 0 && (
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
                  onClick={() => setCurrentPage((pg) => Math.max(pg - 1, 1))}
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
                      className={`h-8 min-w-8 rounded-lg border px-2 text-xs font-semibold tabular-nums transition ${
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
                  onClick={() => setCurrentPage((pg) => Math.min(pg + 1, pagination.totalPages))}
                  disabled={!pagination.hasNextPage || loadingList}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-text-secondary transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AllLoanProducts;
