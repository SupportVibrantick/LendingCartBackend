import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, Globe2 } from "lucide-react";
import toast from "react-hot-toast";
import { filterLenderCatalogProducts } from "../../../lib/canonicalLoanProducts";
import {
  getLoanProductMarket,
  groupLoanProductsByCategory,
  sortLoanProductsByCategory,
  type LoanMarket,
} from "../../../lib/loanProductCategories";

const USFlagIcon = ({ className = "h-3.5 w-5" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 16"
    className={`shrink-0 rounded-[2px] shadow-sm ${className}`}
    aria-hidden="true"
  >
    <rect width="24" height="16" fill="#B22234" />
    <path
      d="M0 1.23h24M0 3.69h24M0 6.15h24M0 8.61h24M0 11.07h24M0 13.53h24"
      stroke="#FFFFFF"
      strokeWidth="1.23"
    />
    <rect width="10" height="8.61" fill="#3C3B6E" />
    <circle cx="2" cy="1.8" r="0.45" fill="#FFFFFF" />
    <circle cx="4" cy="1.8" r="0.45" fill="#FFFFFF" />
    <circle cx="6" cy="1.8" r="0.45" fill="#FFFFFF" />
    <circle cx="8" cy="1.8" r="0.45" fill="#FFFFFF" />
    <circle cx="3" cy="3.4" r="0.45" fill="#FFFFFF" />
    <circle cx="5" cy="3.4" r="0.45" fill="#FFFFFF" />
    <circle cx="7" cy="3.4" r="0.45" fill="#FFFFFF" />
    <circle cx="2" cy="5.0" r="0.45" fill="#FFFFFF" />
    <circle cx="4" cy="5.0" r="0.45" fill="#FFFFFF" />
    <circle cx="6" cy="5.0" r="0.45" fill="#FFFFFF" />
    <circle cx="8" cy="5.0" r="0.45" fill="#FFFFFF" />
    <circle cx="3" cy="6.6" r="0.45" fill="#FFFFFF" />
    <circle cx="5" cy="6.6" r="0.45" fill="#FFFFFF" />
    <circle cx="7" cy="6.6" r="0.45" fill="#FFFFFF" />
  </svg>
);

const CanadaFlagIcon = ({ className = "h-3.5 w-5" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 16"
    className={`shrink-0 rounded-[2px] shadow-sm ${className}`}
    aria-hidden="true"
  >
    <rect width="24" height="16" fill="#FFFFFF" />
    <rect width="6" height="16" fill="#D52B1E" />
    <rect x="18" width="6" height="16" fill="#D52B1E" />
    <path
      d="M12 2.8l.9 2.2 1.8-.6-.8 2.2 2 .7-1.1 1.5.8 1.2-2.2.2-.3 1.4-1-.4v2.1h-.2v-2.1l-1 .4-.3-1.4-2.2-.2.8-1.2-1.1-1.5 2-.7-.8-2.2 1.8.6z"
      fill="#D52B1E"
    />
  </svg>
);

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const ITEMS_PER_PAGE = 24;
const SEARCH_DEBOUNCE_MS = 400;

type LoanProduct = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
};

type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

const getColor = (name: string) => {
  const colors = [
    "bg-orange-500",
    "bg-green-500",
    "bg-blue-500",
    "bg-purple-500",
    "bg-pink-500",
    "bg-yellow-500",
    "bg-indigo-500",
    "bg-teal-500",
    "bg-red-500",
    "bg-cyan-500",
  ];

  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }

  const index = Math.abs(hash) % colors.length;
  return colors[index];
};

function getAuthHeaders(
  tokenStorageKey = "admin_token",
): Record<string, string> {
  try {
    const token = sessionStorage.getItem(tokenStorageKey);
    if (token) {
      return {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };
    }
  } catch {
    /* ignore */
  }
  return { "Content-Type": "application/json" };
}

type StepTwoProps = {
  value: string[];
  setValue: (value: string[]) => void;
  mode?: "admin" | "lender";
  onProductsLoad?: (products: LoanProduct[]) => void;
  lockedIds?: string[];
  alreadyAddedIds?: string[];
  description?: string;
  /** Click one product to select it (and optionally advance via onPickProduct). */
  pickOneMode?: boolean;
  /** Called after a product is chosen in pickOneMode. */
  onPickProduct?: (productId: string) => void;
  /** Keep already-added products selectable (shows Configured tag). */
  configuredSelectable?: boolean;
};

const StepTwo = ({
  value,
  setValue,
  mode = "admin",
  onProductsLoad,
  lockedIds = [],
  alreadyAddedIds = [],
  description,
  pickOneMode = false,
  onPickProduct,
  configuredSelectable = false,
}: StepTwoProps) => {
  const safeValue = Array.isArray(value) ? value : [];
  const lockedSet = new Set(lockedIds);
  const alreadyAddedSet = new Set(alreadyAddedIds);
  const [products, setProducts] = useState<LoanProduct[]>([]);
  const [productNameById, setProductNameById] = useState<
    Record<string, string>
  >({});
  const [allKnownProducts, setAllKnownProducts] = useState<LoanProduct[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [selectingAll, setSelectingAll] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [marketFilter, setMarketFilter] = useState<LoanMarket>("US");
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: ITEMS_PER_PAGE,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const filterProductsBySearch = useCallback(
    (source: LoanProduct[], searchQuery: string) => {
      const query = searchQuery.trim().toLowerCase();
      if (!query) return source;

      return source.filter(
        (product) =>
          product.name.toLowerCase().includes(query) ||
          product.code.toLowerCase().includes(query) ||
          String(product.description || "")
            .toLowerCase()
            .includes(query),
      );
    },
    [],
  );

  const toggle = (id: string) => {
    if (!configuredSelectable && !pickOneMode && alreadyAddedSet.has(id)) {
      return;
    }

    const current = Array.isArray(value) ? value : [];

    if (lockedSet.has(id) && current.includes(id)) {
      return;
    }

    if (pickOneMode) {
      setValue([id]);
      onPickProduct?.(id);
      return;
    }

    const next = current.includes(id)
      ? current.filter((i: string) => i !== id)
      : [...current, id];

    setValue(next);
  };

  const handleClear = () => {
    if (lockedIds.length > 0) {
      setValue([...lockedIds]);
      return;
    }
    setValue([]);
  };

  const fetchAllLoanProductsForAdmin = useCallback(
    async (searchQuery: string): Promise<LoanProduct[]> => {
      const allProducts: LoanProduct[] = [];
      let page = 1;
      let hasNextPage = true;

      while (hasNextPage) {
        const params = new URLSearchParams({
          page: String(page),
          limit: "100",
        });
        if (searchQuery.trim()) {
          params.set("search", searchQuery.trim());
        }

        const res = await fetch(
          `${API_BASE}/admin/loan-products/list?${params.toString()}`,
          {
            method: "GET",
            headers: getAuthHeaders("admin_token"),
          },
        );

        if (!res.ok) {
          throw new Error("Failed to load loan products");
        }

        const json = await res.json();
        if (!json.success) {
          throw new Error(json.message || "Failed to load loan products");
        }

        const items = (json.data || []) as any[];
        const mapped: LoanProduct[] = items.map((p) => ({
          id: String(p.id),
          code: p.code,
          name: p.name ?? p.code ?? "",
          description: p.description ?? "",
          isActive: Boolean(p.isActive),
          createdAt: p.createdAt ?? undefined,
        }));

        allProducts.push(...filterLenderCatalogProducts(mapped));
        hasNextPage = Boolean(json.pagination?.hasNextPage);
        page += 1;
      }

      return allProducts;
    },
    [],
  );

  const handleSelectAll = async () => {
    try {
      setSelectingAll(true);

      const allProducts =
        mode === "lender"
          ? filterProductsBySearch(allKnownProducts, debouncedSearch)
          : await fetchAllLoanProductsForAdmin(debouncedSearch);

      mergeKnownProducts(allProducts);

      const selectableIds = allProducts
        .filter((product) => !alreadyAddedSet.has(product.id))
        .map((product) => product.id);

      setValue([
        ...new Set([...lockedIds, ...safeValue, ...selectableIds]),
      ]);
    } catch (err) {
      console.error("Failed to select all loan products", err);
      toast.error("Failed to select all loan products");
    } finally {
      setSelectingAll(false);
    }
  };

  const mergeKnownProducts = useCallback(
    (incoming: LoanProduct[]) => {
      setAllKnownProducts((prev) => {
        const byId = new Map(prev.map((p) => [p.id, p]));
        incoming.forEach((p) => byId.set(p.id, p));
        const merged = Array.from(byId.values());
        onProductsLoad?.(merged);
        return merged;
      });

      setProductNameById((prev) => {
        const next = { ...prev };
        incoming.forEach((p) => {
          next[p.id] = p.name;
        });
        return next;
      });
    },
    [onProductsLoad],
  );

  const applyClientPagination = useCallback(
    (source: LoanProduct[], pageNo: number, searchQuery: string) => {
      const filtered = sortLoanProductsByCategory(
        filterProductsBySearch(source, searchQuery),
      );

      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
      const safePage = Math.min(Math.max(1, pageNo), totalPages);
      const start = (safePage - 1) * ITEMS_PER_PAGE;
      const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

      setProducts(pageItems);
      setPagination({
        page: safePage,
        limit: ITEMS_PER_PAGE,
        total,
        totalPages,
        hasNextPage: safePage < totalPages,
        hasPreviousPage: safePage > 1,
      });

      if (safePage !== pageNo) {
        setCurrentPage(safePage);
      }
    },
    [filterProductsBySearch],
  );

  const fetchLoanProducts = useCallback(
    async (pageNo = currentPage, searchQuery = debouncedSearch) => {
      try {
        setLoadingList(true);
        const isLenderMode = mode === "lender";

        if (isLenderMode) {
          const res = await fetch(
            `${API_BASE}/common/loan-products/loan-product-code`,
            {
              method: "GET",
              headers: getAuthHeaders("lender_token"),
            },
          );

          if (!res.ok) {
            console.error("Failed to load loan products:", res.status);
            return;
          }

          const json = await res.json();
          const items = (json.data || json || []) as any[];
          const mapped: LoanProduct[] = items.map((p) => ({
            id: String(p.id),
            code: p.code,
            name: p.name ?? p.code ?? "",
            description: p.description ?? "",
            isActive: Boolean(p.isActive ?? true),
            createdAt: p.createdAt ?? undefined,
          }));

          const finalProducts = filterLenderCatalogProducts(mapped);
          mergeKnownProducts(finalProducts);
          applyClientPagination(finalProducts, pageNo, searchQuery);
          return;
        }

        const allAdminProducts = await fetchAllLoanProductsForAdmin(searchQuery);
        const finalProducts = sortLoanProductsByCategory(allAdminProducts);
        setProducts(finalProducts);
        mergeKnownProducts(finalProducts);

        setPagination({
          page: 1,
          limit: Math.max(finalProducts.length, ITEMS_PER_PAGE),
          total: finalProducts.length,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        });
        setCurrentPage(1);
      } catch (err) {
        console.error("Failed to load loan products", err);
        toast.error("Failed to load loan products");
      } finally {
        setLoadingList(false);
      }
    },
    [
      applyClientPagination,
      currentPage,
      debouncedSearch,
      mergeKnownProducts,
      mode,
    ],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    fetchLoanProducts(currentPage, debouncedSearch);
  }, [currentPage, debouncedSearch, fetchLoanProducts, mode]);

  const showingFrom =
    pagination.total === 0
      ? 0
      : (pagination.page - 1) * pagination.limit + 1;
  const showingTo = Math.min(
    pagination.page * pagination.limit,
    pagination.total,
  );

  const selectedCount = pickOneMode
    ? safeValue.length
    : safeValue.filter((id) => !alreadyAddedSet.has(id)).length;

  const selectedChips = (pickOneMode
    ? safeValue
    : safeValue.filter((id) => !alreadyAddedSet.has(id))
  ).map((id) => ({
    id,
    name:
      productNameById[id] ||
      allKnownProducts.find((p) => p.id === id)?.name ||
      id,
  }));

  const selectableTotal = Math.max(
    0,
    pagination.total -
      (configuredSelectable || pickOneMode ? 0 : alreadyAddedIds.length),
  );
  const allSelectableSelected =
    selectableTotal > 0 && selectedCount >= selectableTotal;
  const hideBulkActions = pickOneMode;

  const usProductCount = useMemo(
    () => products.filter((p) => getLoanProductMarket(p.code) === "US").length,
    [products],
  );
  const caProductCount = useMemo(
    () => products.filter((p) => getLoanProductMarket(p.code) === "CA").length,
    [products],
  );
  const showMarketToggle = usProductCount > 0 && caProductCount > 0;

  const visibleProducts = useMemo(() => {
    if (!showMarketToggle) return products;
    return products.filter(
      (p) => getLoanProductMarket(p.code) === marketFilter,
    );
  }, [products, showMarketToggle, marketFilter]);

  const categorizedProducts = useMemo(
    () => groupLoanProductsByCategory(visibleProducts),
    [visibleProducts],
  );

  return (
    <div className="rounded-2xl border border-border bg-white p-5 sm:p-6">
      {!pickOneMode && selectedChips.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {selectedChips.slice(0, 5).map((p) => (
            <span
              key={p.id}
              className="text-xs bg-gray-100 px-2 py-1 rounded-full"
            >
              {p.name}
            </span>
          ))}

          {selectedChips.length > 5 && (
            <span className="text-xs text-gray-500">
              +{selectedChips.length - 5} more
            </span>
          )}
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-start mb-5">
        <div>
          <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold text-text-primary">
            Loan Programs Offered
            {!pickOneMode && selectedCount > 0 && (
              <span className="text-xs bg-blue-100 text-blue-600 px-2.5 py-0.5 rounded-full font-medium">
                {selectedCount} selected
              </span>
            )}
            {alreadyAddedIds.length > 0 && (
              <span
                className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                  configuredSelectable || pickOneMode
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {alreadyAddedIds.length}{" "}
                {configuredSelectable || pickOneMode
                  ? "configured"
                  : "already assigned"}
              </span>
            )}
          </h2>

          <p className="mt-1 text-[13px] text-text-secondary">
            {description ||
              (pickOneMode
                ? "Select one loan program to continue. Configured programs stay available."
                : alreadyAddedIds.length > 0 && !configuredSelectable
                  ? "Already assigned programs are disabled. Select new programs to add."
                  : lockedIds.length > 0
                    ? "Existing programs stay selected. You can add more programs, but cannot remove current ones."
                    : "Select which loan programs you want to add.")}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:items-end">
          {!hideBulkActions && (
            <div className="flex items-center gap-4 text-sm">
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-blue-600 font-medium hover:underline disabled:text-gray-300"
                disabled={
                  selectableTotal === 0 ||
                  allSelectableSelected ||
                  loadingList ||
                  selectingAll
                }
              >
                {selectingAll ? "Selecting..." : "Select All"}
              </button>

              <button
                type="button"
                onClick={handleClear}
                className="text-red-500 font-medium hover:underline disabled:text-gray-300"
                disabled={!value?.length || value.length === lockedIds.length}
              >
                Clear
              </button>
            </div>
          )}

          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by name, code..."
            className="h-10 w-full rounded-xl border border-border bg-white px-3.5 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 sm:w-72"
          />
        </div>
      </div>

      {showMarketToggle && (
        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <Globe2 className="h-4 w-4 text-blue-600" />
            <span>Select Lending Market</span>
          </div>

          <div
            role="tablist"
            aria-label="Filter loan programs by market"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={marketFilter === "US"}
              onClick={() => setMarketFilter("US")}
              className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                marketFilter === "US"
                  ? "bg-blue-50 text-blue-700 ring-1 ring-blue-500/25"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <USFlagIcon />
              <span>United States</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                USD · {usProductCount}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={marketFilter === "CA"}
              onClick={() => setMarketFilter("CA")}
              className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                marketFilter === "CA"
                  ? "bg-rose-50 text-rose-700 ring-1 ring-rose-500/25"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <CanadaFlagIcon />
              <span>Canada</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                CAD · {caProductCount}
              </span>
            </button>
          </div>
        </div>
      )}

      {loadingList ? (
        <div className="py-10 text-center text-sm text-gray-500">
          Loading products...
        </div>
      ) : products.length === 0 ? (
        <div className="py-10 text-center text-sm text-gray-500">
          {debouncedSearch
            ? `No loan products found for "${debouncedSearch}".`
            : "No loan products found."}
        </div>
      ) : (
        <div className="space-y-6">
          {categorizedProducts.map((category) => (
            <section key={category.key} className="space-y-3">
              <div className="flex items-baseline justify-between gap-2 border-b border-border pb-2">
                <h3 className="text-sm font-semibold text-text-primary">
                  {category.label}
                </h3>
                <p className="rounded-full bg-brand-25 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                  {category.products.length} program
                  {category.products.length === 1 ? "" : "s"}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {category.products.map((item) => {
                  const isConfigured = alreadyAddedSet.has(item.id);
                  const isChecked = safeValue.includes(item.id);
                  const isLocked = lockedSet.has(item.id) && isChecked;
                  const isDisabled =
                    isLocked ||
                    (isConfigured && !configuredSelectable && !pickOneMode);

                  if (pickOneMode) {
                    return (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => toggle(item.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-200 ${
                          isChecked
                            ? "border-brand-500 bg-brand-25 ring-2 ring-brand-500/15"
                            : "border-border bg-white hover:border-brand-300 hover:bg-brand-25"
                        }`}
                      >
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${getColor(
                            item.name,
                          )} ring-2 ring-white`}
                        />
                        <span className="flex-1 text-[13px] font-medium text-text-primary">
                          {item.name}
                        </span>
                        {isConfigured ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Configured
                          </span>
                        ) : null}
                        <ChevronRight
                          size={16}
                          className="shrink-0 text-slate-400"
                        />
                      </button>
                    );
                  }

                  return (
                    <label
                      key={item.id}
                      className={`flex items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 border
  ${
    isDisabled
      ? "cursor-not-allowed border-amber-200 bg-amber-50/70 opacity-80"
      : isLocked
        ? "cursor-not-allowed border-emerald-200 bg-emerald-50/80"
        : "cursor-pointer"
  }
  ${
    isChecked
      ? isLocked
        ? ""
        : "border-brand-500 bg-brand-25"
      : isConfigured && !configuredSelectable
        ? ""
        : "border-border hover:border-brand-300 hover:bg-brand-25"
  }`}
                    >
                      <input
                        type="checkbox"
                        checked={
                          isChecked || (isConfigured && !configuredSelectable)
                        }
                        disabled={isDisabled}
                        onChange={() => toggle(item.id)}
                        className={`${
                          isDisabled
                            ? "cursor-not-allowed opacity-70"
                            : "cursor-pointer"
                        }`}
                      />

                      <span
                        className={`h-2.5 w-2.5 rounded-full ${getColor(
                          item.name,
                        )} ring-2 ring-white`}
                      />

                      <span className="flex-1 text-xs">{item.name}</span>

                      {isConfigured ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            configuredSelectable
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {configuredSelectable
                            ? "Configured"
                            : "Already Assigned"}
                        </span>
                      ) : isLocked ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-700">
                          Active
                        </span>
                      ) : null}
                    </label>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {pagination.total > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-5">
          <p className="text-sm text-gray-500">
            Showing {showingFrom}-{showingTo} of {pagination.total}
          </p>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={!pagination.hasPreviousPage || loadingList}
              className="px-3 py-1.5 text-sm rounded-md border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Prev
            </button>

            {Array.from({ length: pagination.totalPages }).map((_, i) => {
              const page = i + 1;

              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  disabled={loadingList}
                  className={`px-3 py-1.5 text-sm rounded-md border ${
                    currentPage === page
                      ? "bg-brand-500 text-white border-brand-500"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {page}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() =>
                setCurrentPage((p) => Math.min(p + 1, pagination.totalPages))
              }
              disabled={!pagination.hasNextPage || loadingList}
              className="px-3 py-1.5 text-sm rounded-md border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default StepTwo;
