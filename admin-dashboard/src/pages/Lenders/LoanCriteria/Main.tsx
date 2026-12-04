import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import StepTwo from "./StepTwo";
import StepFive from "./StepFive";
import {
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  Check,
  Search,
  Building2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  getLoanCriteriaFooterMessage,
  mapApiProductToCriteriaForm,
  productUsesEquipmentTypes,
  validateLoanProductCriteriaStep,
} from "../../../lib/loanProductCriteriaFields";
import {
  mapToAdminProductPayload,
  normalizeGroupedSelectionFromApi,
} from "../../../lib/lenderProductAdminPayload";
import {
  mapToCanonicalCatalogId,
  resolveLenderOfferedProductCode,
} from "../../../lib/canonicalLoanProducts";
import { useDebouncedValue } from "../../../hooks/useDebouncedValue";

type FormType = {
  lenderId: string;
  loanPrograms: string[];
  propertyTypes: Record<string, string[]>;
  businessTypes: Record<string, string[]>;
  loanCriteria: Record<string, any>;
  equipmentFinance: string[];
};

type Product = {
  id: string;
  name: string;
  code: string;
};

type LenderOption = {
  id: string;
  name: string;
  email: string;
};

type ExistingLenderProduct = {
  id: string;
  loanProductId?: string | null;
  loanProductCode?: string | null;
  code?: string | null;
  propertyTypes?: unknown;
  businessTypes?: unknown;
  equipmentTypes?: string[];
  documents?: any[];
  loanProduct?: { id?: string; code?: string } | null;
  [key: string]: any;
};

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";

function getAuthHeaders(): Record<string, string> {
  const token = sessionStorage.getItem("admin_token");
  return token
    ? {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      }
    : { "Content-Type": "application/json" };
}

export default function Main() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [existingLenderProducts, setExistingLenderProducts] = useState<
    ExistingLenderProduct[]
  >([]);
  const [lenders, setLenders] = useState<LenderOption[]>([]);
  const [selectedLenderInfo, setSelectedLenderInfo] =
    useState<LenderOption | null>(null);
  const [loadingLenders, setLoadingLenders] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [lenderTotal, setLenderTotal] = useState(0);
  const [lenderTotalPages, setLenderTotalPages] = useState(1);
  const [hasStep5Errors, setHasStep5Errors] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState<FormType>({
    lenderId: "",
    loanPrograms: [],
    propertyTypes: {},
    businessTypes: {},
    loanCriteria: {},
    equipmentFinance: [],
  });

  const alreadyAssignedIds = useMemo(() => {
    if (!products.length || !existingLenderProducts.length) return [];

    return [
      ...new Set(
        existingLenderProducts
          .map((item) =>
            mapToCanonicalCatalogId(
              products,
              item.loanProductCode || item.code || item.loanProduct?.code,
              item.loanProductId || item.loanProduct?.id,
            ),
          )
          .filter(Boolean),
      ),
    ] as string[];
  }, [products, existingLenderProducts]);

  const lenderProductByProgramId = useMemo(() => {
    const map: Record<string, ExistingLenderProduct> = {};
    existingLenderProducts.forEach((item) => {
      const programId = mapToCanonicalCatalogId(
        products,
        item.loanProductCode || item.code || item.loanProduct?.code,
        item.loanProductId || item.loanProduct?.id,
      );
      if (programId) {
        map[String(programId)] = item;
      }
    });
    return map;
  }, [existingLenderProducts, products]);

  const selectedProducts = useMemo(
    () => products.filter((p) => form.loanPrograms.includes(p.id)),
    [products, form.loanPrograms],
  );

  const steps = ["Select Lender", "Loan Programs", "Loan Criteria"];

  const loanCriteriaStepIndex = steps.length - 1;
  const isLastStep = step === steps.length - 1;
  const isUpdatingConfigured = selectedProducts.some((p) =>
    Boolean(lenderProductByProgramId[p.id]),
  );

  const validateStep5 = () =>
    validateLoanProductCriteriaStep(selectedProducts, form.loanCriteria);

  const handlePickProduct = (productId: string) => {
    const existing = lenderProductByProgramId[productId];
    const product = products.find((p) => p.id === productId);

    let propertyTypes: Record<string, string[]> = {};
    let businessTypes: Record<string, string[]> = {};
    let equipmentFinance: string[] = [];
    const loanCriteria: Record<string, any> = {};

    if (existing) {
      const code = resolveLenderOfferedProductCode(
        existing.loanProductCode ||
          existing.code ||
          existing.loanProduct?.code ||
          product?.code ||
          "",
      );

      loanCriteria[productId] = mapApiProductToCriteriaForm({
        ...existing,
        loanProductCode: code,
        code,
      });

      propertyTypes = normalizeGroupedSelectionFromApi(
        existing.propertyTypes,
        "type",
      );
      businessTypes = normalizeGroupedSelectionFromApi(
        existing.businessTypes,
        "name",
      );

      if (productUsesEquipmentTypes(code)) {
        equipmentFinance = Array.isArray(existing.equipmentTypes)
          ? existing.equipmentTypes
          : [];
      }
    } else if (productUsesEquipmentTypes(product?.code)) {
      equipmentFinance = [];
    }

    setForm((prev) => ({
      ...prev,
      loanPrograms: [productId],
      propertyTypes,
      businessTypes,
      loanCriteria,
      equipmentFinance,
    }));
    setHasStep5Errors(false);
    setStep(2);
  };

  const fetchLenders = useCallback(
    async (signal?: AbortSignal) => {
      setLoadingLenders(true);

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(pageSize),
        });
        if (debouncedSearch) params.set("search", debouncedSearch);

        const res = await fetch(
          `${API_BASE}/admin/lenders/read?${params.toString()}`,
          { headers: getAuthHeaders(), signal },
        );
        const json = await res.json();

        if (!res.ok || json?.success === false) {
          throw new Error(json?.message || "Failed to load lenders");
        }

        const list = json?.data?.results || [];
        setLenders(
          list.map((o: any) => ({
            id: o.id,
            name: o.organizationName || "",
            email: o.organizationEmail || "",
          })),
        );
        setLenderTotal(Number(json?.data?.total ?? list.length));
        setLenderTotalPages(
          Math.max(1, Number(json?.data?.totalPages) || 1),
        );
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        console.error(err);
        toast.error("Failed to load lenders");
        setLenders([]);
        setLenderTotal(0);
        setLenderTotalPages(1);
      } finally {
        setLoadingLenders(false);
      }
    },
    [page, pageSize, debouncedSearch],
  );

  const handleSubmit = async () => {
    if (!form.lenderId) {
      toast.error("Please select a lender");
      return;
    }

    const step5Error = validateStep5();
    if (step5Error) {
      toast.error(step5Error);
      return;
    }

    if (!selectedProducts.length) {
      toast.error("Please select a loan program");
      return;
    }

    setSubmitting(true);

    try {
      const product = selectedProducts[0];
      const criteria = form.loanCriteria?.[product.id] || {};
      const existing = lenderProductByProgramId[product.id];
      const payload = mapToAdminProductPayload(
        product,
        form,
        criteria,
        existing?.id,
      );

      const res = await fetch(
        existing?.id
          ? `${API_BASE}/admin/lender-products/update`
          : `${API_BASE}/admin/lender-products/create`,
        {
          method: existing?.id ? "PATCH" : "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({
            lenderOrgId: form.lenderId,
            products: [payload],
          }),
        },
      );

      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json.success) {
        throw new Error(
          json?.message ||
            (existing?.id
              ? "Failed to update loan product"
              : "Failed to assign products"),
        );
      }

      toast.success(
        existing?.id
          ? "Loan product updated successfully"
          : "Loan product assigned successfully",
      );
      navigate("/view-assigned-products");
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || "Failed to assign products");
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (isLastStep) {
      handleSubmit();
      return;
    }
    if (step === 1 && form.loanPrograms.length === 1) {
      handlePickProduct(form.loanPrograms[0]);
      return;
    }
    setStep((prev) => prev + 1);
  };

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  useEffect(() => {
    const controller = new AbortController();
    fetchLenders(controller.signal);
    return () => controller.abort();
  }, [fetchLenders]);

  useEffect(() => {
    if (!form.lenderId) {
      setExistingLenderProducts([]);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(
          `${API_BASE}/admin/lender-products/lender/${form.lenderId}`,
          { headers: getAuthHeaders() },
        );
        const json = await res.json().catch(() => ({}));

        if (!res.ok || !json.success) {
          throw new Error(json.message || "Failed to load assigned products");
        }

        if (!cancelled) {
          setExistingLenderProducts(
            (json.data || []) as ExistingLenderProduct[],
          );
        }
      } catch (err: any) {
        console.error(err);
        if (!cancelled) {
          setExistingLenderProducts([]);
          toast.error(err?.message || "Failed to load assigned products");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [form.lenderId]);

  const getPageNumbers = () => {
    const pages: (number | "ellipsis")[] = [];
    if (lenderTotalPages <= 7) {
      for (let i = 1; i <= lenderTotalPages; i += 1) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (page > 3) pages.push("ellipsis");
    const start = Math.max(2, page - 1);
    const end = Math.min(lenderTotalPages - 1, page + 1);
    for (let i = start; i <= end; i += 1) pages.push(i);
    if (page < lenderTotalPages - 2) pages.push("ellipsis");
    pages.push(lenderTotalPages);
    return pages;
  };

  const selectLender = (lender: LenderOption) => {
    setSelectedLenderInfo(lender);
    setForm((p) =>
      p.lenderId === lender.id
        ? p
        : {
            lenderId: lender.id,
            loanPrograms: [],
            propertyTypes: {},
            businessTypes: {},
            loanCriteria: {},
            equipmentFinance: [],
          },
    );
  };

  const getStepContent = () => {
    if (step === 0) {
      const selectedLender =
        selectedLenderInfo?.id === form.lenderId
          ? selectedLenderInfo
          : lenders.find((l) => l.id === form.lenderId) || selectedLenderInfo;
      const showingFrom =
        lenderTotal === 0 ? 0 : (page - 1) * pageSize + 1;
      const showingTo = Math.min(page * pageSize, lenderTotal);

      return (
        <div className="rounded-2xl border border-border bg-white p-5 sm:p-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500">
                <Building2 size={20} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-text-primary">
                  Select Lender
                </h2>
                <p className="text-[13px] text-text-secondary">
                  Choose a lender to assign loan products
                </p>
              </div>
            </div>
            <div className="group relative w-full sm:w-72">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lender by name or email…"
                className="h-10 w-full rounded-xl border border-border bg-white py-2 pl-9 pr-9 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface hover:text-text-primary"
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>
          </div>

          {selectedLender && form.lenderId ? (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-25 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-semibold uppercase text-white">
                  {selectedLender.name.charAt(0)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-brand-700">
                    {selectedLender.name}
                  </p>
                  <p className="truncate text-xs text-text-secondary">
                    {selectedLender.email}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-500 px-2.5 py-1 text-[11px] font-semibold text-white">
                <Check size={12} />
                Selected
              </span>
            </div>
          ) : null}

          {loadingLenders && lenders.length === 0 ? (
            <div className="py-14 text-center text-sm text-text-secondary">
              Loading lenders…
            </div>
          ) : lenders.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {lenders.map((lender) => {
                  const selected = form.lenderId === lender.id;
                  return (
                    <button
                      type="button"
                      key={lender.id}
                      onClick={() => selectLender(lender)}
                      className={`relative flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition ${
                        selected
                          ? "border-brand-500 bg-brand-25 ring-2 ring-brand-500/15"
                          : "border-border bg-white hover:border-brand-300 hover:bg-brand-25"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold uppercase ${
                          selected
                            ? "bg-brand-500 text-white"
                            : "bg-brand-50 text-brand-600"
                        }`}
                      >
                        {lender.name.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-text-primary">
                          {lender.name}
                        </p>
                        <p className="truncate text-xs text-text-secondary">
                          {lender.email}
                        </p>
                      </div>
                      {selected ? (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white">
                          <Check size={12} />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[13px] text-text-secondary">
                  {loadingLenders
                    ? "Loading…"
                    : `Showing ${showingFrom}–${showingTo} of ${lenderTotal}`}
                </p>
                {lenderTotalPages > 1 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1 || loadingLenders}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-text-primary transition hover:bg-surface disabled:opacity-40"
                    >
                      <ChevronLeft size={14} />
                      Prev
                    </button>
                    {getPageNumbers().map((p, index) =>
                      p === "ellipsis" ? (
                        <span
                          key={`ellipsis-${index}`}
                          className="px-1 text-xs text-text-secondary"
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPage(p)}
                          disabled={loadingLenders}
                          className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold transition ${
                            page === p
                              ? "bg-brand-500 text-white"
                              : "border border-border bg-white text-text-primary hover:bg-surface"
                          }`}
                        >
                          {p}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setPage((p) => Math.min(lenderTotalPages, p + 1))
                      }
                      disabled={page === lenderTotalPages || loadingLenders}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-text-primary transition hover:bg-surface disabled:opacity-40"
                    >
                      Next
                      <ChevronRight size={14} />
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <p className="text-sm font-semibold text-text-primary">
                No lenders found
              </p>
              <p className="mt-1 max-w-xs text-xs text-text-secondary">
                {debouncedSearch
                  ? `No lenders match “${debouncedSearch}”.`
                  : "We couldn’t find any lenders."}
              </p>
            </div>
          )}
        </div>
      );
    }

    if (step === 1) {
      return (
        <StepTwo
          mode="admin"
          value={form.loanPrograms}
          setValue={(val) =>
            setForm((p) => ({
              ...p,
              loanPrograms: Array.isArray(val) ? val.slice(0, 1) : [],
            }))
          }
          alreadyAddedIds={alreadyAssignedIds}
          onProductsLoad={setProducts}
          pickOneMode
          configuredSelectable
          onPickProduct={handlePickProduct}
          description="Select one loan program to continue. Configured programs stay available."
        />
      );
    }

    if (step === loanCriteriaStepIndex) {
      return (
        <div className="rounded-2xl border border-border bg-white p-5 sm:p-6">
        <StepFive
          key={`criteria-${form.loanPrograms.join("-")}`}
          authMode="admin"
          mode={isUpdatingConfigured ? "update" : "create"}
          products={selectedProducts}
          lenderProductIdByProgramId={Object.fromEntries(
            Object.entries(lenderProductByProgramId).map(
              ([programId, record]) => [programId, record.id],
            ),
          )}
          value={form.loanCriteria}
          setValue={(val: Record<string, any>) =>
            setForm((p) => ({ ...p, loanCriteria: val }))
          }
          setHasErrors={setHasStep5Errors}
          propertyTypes={form.propertyTypes}
          setPropertyTypes={(val: Record<string, string[]>) =>
            setForm((p) => ({ ...p, propertyTypes: val }))
          }
          businessTypes={form.businessTypes}
          setBusinessTypes={(val: Record<string, string[]>) =>
            setForm((p) => ({ ...p, businessTypes: val }))
          }
          equipmentTypes={form.equipmentFinance}
          setEquipmentTypes={(val: string[]) =>
            setForm((p) => ({ ...p, equipmentFinance: val }))
          }
        />
        </div>
      );
    }

    return null;
  };

  const footerValidationMessage =
    step === loanCriteriaStepIndex
      ? getLoanCriteriaFooterMessage(
          selectedProducts,
          form.loanCriteria,
          hasStep5Errors,
        )
      : null;

  const nextDisabled =
    submitting ||
    (step === 0 && !form.lenderId) ||
    (step === 1 && form.loanPrograms.length === 0) ||
    (step === loanCriteriaStepIndex &&
      (hasStep5Errors || footerValidationMessage !== null));

  const stepSubtitle = [
    "Pick the lender you want to assign products to",
    "Choose the loan program to configure",
    "Define criteria, property and business types",
  ];

  return (
    <div className="w-full space-y-4 bg-transparent pb-4">
      <div className="rounded-2xl border border-border bg-white">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/all-lenders-Organization")}
              aria-label="Back to lenders"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-white text-text-secondary transition hover:bg-surface hover:text-brand-500"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-500">
                Assign Products
              </p>
              <h1 className="truncate text-lg font-semibold leading-tight text-text-primary">
                {selectedProducts[0]?.name && step > 0
                  ? selectedProducts[0].name
                  : steps[step]}
              </h1>
              <p className="truncate text-[13px] text-text-secondary">
                {stepSubtitle[step]}
                {selectedLenderInfo?.name && step > 0
                  ? ` · ${selectedLenderInfo.name}`
                  : ""}
              </p>
            </div>
          </div>
          <span className="hidden shrink-0 rounded-full border border-brand-100 bg-brand-25 px-3 py-1 text-xs font-semibold text-brand-700 sm:inline-flex">
            Step {step + 1} of {steps.length}
          </span>
        </div>

        <div className="flex items-center border-t border-border px-5 py-3.5">
          {steps.map((label, i) => {
            const isActive = step === i;
            const isCompleted = step > i;
            return (
              <div
                key={label}
                className={`flex items-center ${i < steps.length - 1 ? "flex-1" : ""}`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                      isActive
                        ? "bg-brand-500 text-white ring-4 ring-brand-500/15"
                        : isCompleted
                          ? "bg-brand-500 text-white"
                          : "bg-slate-100 text-text-secondary"
                    }`}
                  >
                    {isCompleted ? <Check size={14} /> : i + 1}
                  </span>
                  <span
                    className={`hidden whitespace-nowrap text-[13px] font-semibold sm:inline ${
                      isActive || isCompleted
                        ? "text-text-primary"
                        : "text-text-secondary"
                    }`}
                  >
                    {label}
                  </span>
                </div>
                {i < steps.length - 1 && (
                  <div
                    className={`mx-3 h-0.5 flex-1 rounded-full transition-colors ${
                      step > i ? "bg-brand-500" : "bg-slate-200"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {getStepContent()}

      <div className="sticky bottom-3 z-30 rounded-2xl border border-border bg-white/95 px-5 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div className="text-[13px] text-text-secondary">
            Step{" "}
            <span className="font-semibold text-text-primary">{step + 1}</span>{" "}
            of{" "}
            <span className="font-semibold text-text-primary">
              {steps.length}
            </span>
            {isLastStep && footerValidationMessage && (
              <p className="mt-1 max-w-xl text-sm text-red-600">
                {footerValidationMessage}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={step === 0 || submitting}
              onClick={() => setStep((p) => p - 1)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-white px-4 text-sm font-semibold text-text-primary transition hover:bg-surface disabled:opacity-40"
            >
              <ChevronLeft size={16} />
              Previous
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={nextDisabled}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-brand-500/40"
            >
              {isLastStep
                ? submitting
                  ? isUpdatingConfigured
                    ? "Updating..."
                    : "Submitting..."
                  : isUpdatingConfigured
                    ? "Update"
                    : "Submit"
                : "Next Step"}
              {!isLastStep && <ChevronRight size={16} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
