import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Globe2 } from "lucide-react";
import toast from "react-hot-toast";
import {
  getLoanProductMarket,
  groupLoanProductsByCategory,
  type LoanMarket,
} from "../../../lib/loanProductCategories";
import { filterLenderCatalogProducts } from "../../../lib/lenderLoanProducts";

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

type LoanProduct = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
};

// Coalesce catalog GETs across React Strict Mode remounts / shared StepTwo mounts.
const inflightCatalogByMode = new Map<string, Promise<LoanProduct[]>>();

async function fetchLoanProductCatalog(
  mode: "admin" | "lender",
): Promise<LoanProduct[]> {
  const existing = inflightCatalogByMode.get(mode);
  if (existing) return existing;

  const request = (async () => {
    const isLenderMode = mode === "lender";
    const endpoint = isLenderMode
      ? `${API_BASE}/common/loan-products/loan-product-code`
      : `${API_BASE}/admin/loan-products/list`;

    const res = await fetch(endpoint, {
      method: "GET",
      headers: getAuthHeaders(isLenderMode ? "lender_token" : "admin_token"),
    });

    if (!res.ok) {
      throw new Error(`Failed to load loan products: ${res.status}`);
    }

    const json = await res.json();
    if (!isLenderMode && !json.success) {
      throw new Error(json.message || "Failed to load loan products");
    }

    const items = (
      isLenderMode ? json.data || json : json.data || []
    ) as any[];

    const mapped: LoanProduct[] = items.map((p) => ({
      id: String(p.id),
      code: p.code,
      name: p.name ?? p.code ?? "",
      description: p.description ?? "",
      isActive: Boolean(p.isActive),
      createdAt: p.createdAt ?? undefined,
    }));

    return isLenderMode ? filterLenderCatalogProducts(mapped) : mapped;
  })().finally(() => {
    inflightCatalogByMode.delete(mode);
  });

  inflightCatalogByMode.set(mode, request);
  return request;
}

const getColor = (name: string) => {
  const colors = [
    "bg-orange-500",
    "bg-green-500",
    "bg-blue-500",
    "bg-purple-500",
    "bg-pink-500",
    "bg-yellow-500",
    "bg-indigo-500",
    "bg-brand-500",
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
  restrictToProductIds?: string[];
  singleProductMode?: boolean;
  /** Click one product to select it (and optionally advance via onPickProduct). */
  pickOneMode?: boolean;
  /** Called after a product is chosen in pickOneMode. */
  onPickProduct?: (productId: string) => void;
  /** Keep already-added products selectable (shows Configured tag). */
  configuredSelectable?: boolean;
  prefetchedProducts?: LoanProduct[];
};

const StepTwo = ({
  value,
  setValue,
  mode = "admin",
  onProductsLoad,
  lockedIds = [],
  alreadyAddedIds = [],
  description,
  restrictToProductIds,
  singleProductMode = false,
  pickOneMode = false,
  onPickProduct,
  configuredSelectable = false,
  prefetchedProducts,
}: StepTwoProps) => {
  const safeValue = Array.isArray(value) ? value : [];
  const lockedSet = new Set(lockedIds);
  const alreadyAddedSet = new Set(alreadyAddedIds);
  const [products, setProducts] = useState<LoanProduct[]>([]);
  const [marketFilter, setMarketFilter] = useState<LoanMarket>("US");

  const restrictSet = new Set(restrictToProductIds || []);
  const scopedProducts = restrictToProductIds?.length
    ? products.filter((product) => restrictSet.has(product.id))
    : products;

  const usProductCount = useMemo(
    () =>
      scopedProducts.filter((p) => getLoanProductMarket(p.code) === "US")
        .length,
    [scopedProducts],
  );
  const caProductCount = useMemo(
    () =>
      scopedProducts.filter((p) => getLoanProductMarket(p.code) === "CA")
        .length,
    [scopedProducts],
  );

  // Only show the market toggle when both US and Canadian programs exist.
  const showMarketToggle = usProductCount > 0 && caProductCount > 0;

  const visibleProducts = useMemo(() => {
    if (!showMarketToggle) return scopedProducts;
    return scopedProducts.filter(
      (product) => getLoanProductMarket(product.code) === marketFilter,
    );
  }, [scopedProducts, showMarketToggle, marketFilter]);

  const selectableProducts = visibleProducts.filter(
    (product) =>
      configuredSelectable || pickOneMode
        ? true
        : !alreadyAddedSet.has(product.id),
  );

  const categorizedProducts = useMemo(
    () => groupLoanProductsByCategory(visibleProducts),
    [visibleProducts],
  );

  const toggle = (id: string) => {
    if (!configuredSelectable && !pickOneMode && alreadyAddedSet.has(id)) {
      return;
    }

    const current = Array.isArray(value) ? value : [];

    if (lockedSet.has(id) && current.includes(id)) {
      return;
    }

    if (pickOneMode || singleProductMode) {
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

  const handleSelectAll = () => {
    const nextIds = [
      ...new Set([
        ...lockedIds,
        ...selectableProducts
          .filter((p) =>
            configuredSelectable ? true : !alreadyAddedSet.has(p.id),
          )
          .map((p) => p.id),
      ]),
    ];
    setValue(nextIds);
  };

  useEffect(() => {
    if (prefetchedProducts?.length) {
      setProducts(prefetchedProducts);
      onProductsLoad?.(prefetchedProducts);
      return;
    }

    let active = true;

    (async () => {
      try {
        const finalProducts = await fetchLoanProductCatalog(mode);
        if (!active) return;
        setProducts(finalProducts);
        onProductsLoad?.(finalProducts);
      } catch (err) {
        if (!active) return;
        console.error("Failed to load loan products", err);
        toast.error("Failed to load loan products");
      }
    })();

    return () => {
      active = false;
    };
  }, [mode, prefetchedProducts]);

  const hideBulkActions = singleProductMode || pickOneMode;

  return (
    <div className={pickOneMode ? "space-y-4" : "rounded-2xl border border-border bg-white p-5 dark:border-slate-700 dark:bg-slate-900"}>
      {!pickOneMode && value?.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {products
            .filter((p) => value.includes(p.id))
            .slice(0, 5)
            .map((p) => (
              <span
                key={p.id}
                className="rounded-full bg-surface px-2 py-1 text-xs text-text-secondary"
              >
                {p.name}
              </span>
            ))}

          {value.length > 5 && (
            <span className="text-xs text-text-secondary">
              +{value.length - 5} more
            </span>
          )}
        </div>
      )}

      <div className="mb-4 flex items-start justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-[16px] font-semibold text-text-primary dark:text-white">
            Loan Programs Offered
            {!pickOneMode && value?.length > 0 && (
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-600">
                {value.length} selected
              </span>
            )}
          </h2>

          <p className="mt-0.5 text-[13px] text-text-secondary">
            {description ||
              (pickOneMode
                ? "Select one loan program to continue. Configured programs stay available."
                : singleProductMode
                  ? "You are updating this loan program only."
                  : alreadyAddedIds.length > 0 && !configuredSelectable
                    ? "Already added programs are disabled. Select new programs to add."
                    : lockedIds.length > 0
                      ? "Existing programs stay selected. You can add more programs, but cannot remove current ones."
                      : "Select which loan programs you want to add.")}
          </p>
        </div>

        {!hideBulkActions && (
          <div className="flex items-center gap-4 text-sm mt-1">
            <button
              type="button"
              onClick={handleSelectAll}
              className="text-blue-600 font-medium hover:underline disabled:text-gray-300"
              disabled={
                selectableProducts.length === 0 ||
                selectableProducts.every((p) => safeValue.includes(p.id))
              }
            >
              Select All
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
      </div>

      {showMarketToggle && (
        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-800/40">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <Globe2 className="h-4 w-4 text-blue-600 dark:text-sky-400" />
            <span>Select Lending Market</span>
          </div>

          <div
            role="tablist"
            aria-label="Filter loan programs by market"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
          >
            <button
              type="button"
              role="tab"
              aria-selected={marketFilter === "US"}
              onClick={() => setMarketFilter("US")}
              className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                marketFilter === "US"
                  ? "bg-blue-50 text-blue-700 ring-1 ring-blue-500/25 dark:bg-sky-500/15 dark:text-sky-300"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
              }`}
            >
              <USFlagIcon />
              <span>United States</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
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
                  ? "bg-rose-50 text-rose-700 ring-1 ring-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
              }`}
            >
              <CanadaFlagIcon />
              <span>Canada</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                CAD · {caProductCount}
              </span>
            </button>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {categorizedProducts.map((category) => (
          <section key={category.key} className="space-y-3">
            <div className="border-b border-slate-200 pb-2">
              <h3 className="text-sm font-semibold text-slate-800">
                {category.label}
              </h3>
              <p className="text-[11px] text-slate-500">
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
                      className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                        isChecked
                          ? "border-blue-500 bg-blue-50 shadow-sm scale-[1.01]"
                          : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${getColor(
                          item.name,
                        )} shadow-sm ring-2 ring-white`}
                      />
                      <span className="flex-1 text-xs font-medium text-slate-800">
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
        ? "shadow-sm"
        : "border-blue-500 bg-blue-50 shadow-sm scale-[1.01]"
      : isConfigured && !configuredSelectable
        ? ""
        : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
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
                      )} shadow-sm ring-2 ring-white`}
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
                        {configuredSelectable ? "Configured" : "Already Added"}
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
    </div>
  );
};

export default StepTwo;
