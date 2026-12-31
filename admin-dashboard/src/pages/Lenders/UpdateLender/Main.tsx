import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import StepTwo from "../LoanCriteria/StepTwo";
import StepFive from "../LoanCriteria/StepFive";
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  UserCog,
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
  filterLenderCatalogProducts,
  mapToCanonicalCatalogId,
  resolveLenderOfferedProductCode,
} from "../../../lib/canonicalLoanProducts";
import { US_STATES } from "../../../lib/loanOfficer/loanOfficerShared";

type FormType = {
  lenderId: string;
  loanPrograms: string[];
  organizationName: string;
  organizationEmail: string;
  organizationPhone: string;
  firstName: string;
  lastName: string;
  adminEmail: string;
  lenderType: string;
  website: string;
  nmls: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  fundingSpeedDays: string;
  summary: string;
  brokerId: string;
  propertyTypes: Record<string, string[]>;
  businessTypes: Record<string, string[]>;
  loanCriteria: Record<string, any>;
  equipmentFinance: string[];
  productIdMap: Record<string, string>;
};

type Product = {
  id: string;
  name: string;
  code: string;
};

type InputFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
  type?: string;
  placeholder?: string;
  hint?: string;
};

type ApiFieldError = Error & {
  field?: string;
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
  const { id } = useParams();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [lenderOrgId, setLenderOrgId] = useState<string | null>(null);
  const [hasStep5Errors, setHasStep5Errors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [configuredProgramIds, setConfiguredProgramIds] = useState<string[]>(
    [],
  );
  const [existingByProgramId, setExistingByProgramId] = useState<
    Record<string, any>
  >({});

  const [form, setForm] = useState<FormType>({
    lenderId: "",
    loanPrograms: [],
    organizationName: "",
    organizationEmail: "",
    organizationPhone: "",
    firstName: "",
    lastName: "",
    adminEmail: "",
    lenderType: "",
    website: "",
    nmls: "",
    address: "",
    city: "",
    state: "",
    zip: "",
    fundingSpeedDays: "",
    summary: "",
    brokerId: "",
    propertyTypes: {},
    businessTypes: {},
    loanCriteria: {},
    equipmentFinance: [],
    productIdMap: {},
  });

  const selectedProducts = useMemo(
    () => products.filter((p) => form.loanPrograms.includes(p.id)),
    [products, form.loanPrograms],
  );

  const steps = ["Update Lender", "Loan Programs", "Loan Criteria"];
  const loanCriteriaStepIndex = steps.length - 1;
  const isLastStep = step === steps.length - 1;
  const isUpdatingConfigured = selectedProducts.some((p) =>
    Boolean(form.productIdMap?.[p.id]),
  );

  const isValidEmail = (email: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const formatPhone = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 10);
    const parts = [];
    if (digits.length > 0) parts.push(digits.slice(0, 3));
    if (digits.length >= 4) parts.push(digits.slice(3, 6));
    if (digits.length >= 7) parts.push(digits.slice(6, 10));
    return parts.join("-");
  };

  const cleanPhone = (value: string) => value.replace(/\D/g, "");

  const formatZip = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 9);
    if (digits.length <= 5) return digits;
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  };

  const getStep0Errors = () => {
    const nextErrors: Record<string, string> = {};

    if (!form.organizationName?.trim()) {
      nextErrors.organizationName = "Organization name is required";
    }
    if (!form.organizationEmail?.trim()) {
      nextErrors.organizationEmail = "Organization email is required";
    } else if (!isValidEmail(form.organizationEmail)) {
      nextErrors.organizationEmail = "Please enter a valid organization email";
    }
    if (!form.organizationPhone?.trim()) {
      nextErrors.organizationPhone = "Phone number is required";
    } else if (cleanPhone(form.organizationPhone).length !== 10) {
      nextErrors.organizationPhone = "Phone must be 10 digits (USA format)";
    }
    if (!form.firstName?.trim()) {
      nextErrors.firstName = "First name is required";
    }
    if (!form.lastName?.trim()) {
      nextErrors.lastName = "Last name is required";
    }
    if (!form.adminEmail?.trim()) {
      nextErrors.adminEmail = "Admin email is required";
    } else if (!isValidEmail(form.adminEmail)) {
      nextErrors.adminEmail = "Please enter a valid admin email";
    }
    if (
      form.state.trim() &&
      !US_STATES.some((item) => item.code === form.state.trim().toUpperCase())
    ) {
      nextErrors.state = "Select a valid US state";
    }
    if (form.zip.trim() && !/^\d{5}(-\d{4})?$/.test(form.zip.trim())) {
      nextErrors.zip = "Enter a valid US ZIP (12345 or 12345-6789)";
    }
    if (form.fundingSpeedDays.trim()) {
      const days = Number(form.fundingSpeedDays);
      if (!Number.isInteger(days) || days < 1 || days > 365) {
        nextErrors.fundingSpeedDays =
          "Funding speed must be between 1 and 365 days";
      }
    }

    return nextErrors;
  };

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateStep5 = () =>
    validateLoanProductCriteriaStep(selectedProducts, form.loanCriteria);

  const handlePickProduct = (productId: string) => {
    const existing = existingByProgramId[productId];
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
    } else {
      const code = resolveLenderOfferedProductCode(product?.code || "");
      loanCriteria[productId] = mapApiProductToCriteriaForm({
        loanProductCode: code,
        code,
      });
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

  const updateLender = async (orgId: string) => {
    const payload: Record<string, string | number | null> = {
      organizationName: form.organizationName.trim(),
      organizationEmail: form.organizationEmail.trim().toLowerCase(),
      organizationPhone: cleanPhone(form.organizationPhone),
      adminFirstName: form.firstName.trim(),
      adminLastName: form.lastName.trim(),
      adminEmail: form.adminEmail.trim().toLowerCase(),
      lenderType: form.lenderType.trim() || null,
      website: form.website.trim() || null,
      nmls: form.nmls.trim() || null,
      address: form.address.trim() || null,
      city: form.city.trim() || null,
      state: form.state.trim().toUpperCase() || null,
      zip: form.zip.trim() || null,
      summary: form.summary.trim() || null,
      fundingSpeedDays: form.fundingSpeedDays.trim()
        ? Number(form.fundingSpeedDays)
        : null,
    };

    if (form.brokerId) {
      payload.brokerOrgId = form.brokerId;
    }

    const res = await fetch(`${API_BASE}/admin/lenders/update/${orgId}`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });

    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      const err = new Error(
        json?.message || "Failed to update lender",
      ) as ApiFieldError;
      err.field = json?.field;
      throw err;
    }
  };

  const handleSubmit = async () => {
    const step5Error = validateStep5();
    if (step5Error) {
      toast.error(step5Error);
      return;
    }

    if (!lenderOrgId) {
      toast.error("Lender not found");
      return;
    }

    if (!selectedProducts.length) {
      toast.error("Please select a loan program");
      return;
    }

    setSubmitting(true);

    try {
      await updateLender(lenderOrgId);

      const product = selectedProducts[0];
      const existingId = form.productIdMap?.[product.id];
      const payload = mapToAdminProductPayload(
        product,
        form,
        form.loanCriteria?.[product.id] || {},
        existingId,
      );

      const res = await fetch(`${API_BASE}/admin/lender-products/update`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          lenderOrgId,
          products: [payload],
        }),
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json.success) {
        throw new Error(json?.message || "Failed to update lender product");
      }

      if (Array.isArray(json.data)) {
        setForm((prev) => {
          const nextProductIdMap = { ...prev.productIdMap };

          json.data.forEach((item: any) => {
            const canonicalId = mapToCanonicalCatalogId(
              products,
              item.loanProductCode,
              item.loanProductId,
            );

            if (canonicalId && item.id) {
              nextProductIdMap[canonicalId] = item.id;
            }
          });

          return {
            ...prev,
            productIdMap: nextProductIdMap,
          };
        });
      }

      toast.success(
        existingId
          ? "Lender and loan product updated successfully"
          : "Lender updated and loan product assigned successfully",
      );
      navigate(`/lender-detail/${lenderOrgId}`);
    } catch (err: any) {
      console.error(err);

      if (err?.field) {
        setFieldErrors({ [err.field]: err.message });
        setStep(0);
      }

      toast.error(err?.message || "Failed to update");
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (step === 0) {
      const nextErrors = getStep0Errors();
      if (Object.keys(nextErrors).length > 0) {
        setFieldErrors(nextErrors);
        toast.error(Object.values(nextErrors)[0]);
        return;
      }
      setFieldErrors({});
      setStep(1);
      return;
    }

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

  const fetchLenderById = async (lenderId: string) => {
    const res = await fetch(`${API_BASE}/admin/lenders/read/${lenderId}`, {
      headers: getAuthHeaders(),
    });
    const json = await res.json();

    if (!json?.success || !json?.data?.organization) {
      throw new Error("Lender not found");
    }

    const organization = json.data.organization;
    const adminUser = json.data.adminUser || {};
    const profile = json.data.profile || {};
    const brokerAccess = Array.isArray(json.data.brokerAccess)
      ? json.data.brokerAccess[0]
      : null;

    setForm((prev) => ({
      ...prev,
      lenderId: organization.id,
      organizationName: organization.name || "",
      organizationEmail: organization.email || "",
      organizationPhone: organization.phone
        ? formatPhone(organization.phone)
        : "",
      firstName: adminUser.firstName || "",
      lastName: adminUser.lastName || "",
      adminEmail: adminUser.email || "",
      lenderType: profile.lenderType || "",
      website: profile.website || "",
      nmls: profile.nmls || "",
      address: profile.address || "",
      city: profile.city || "",
      state: profile.state || "",
      zip: profile.zip || "",
      fundingSpeedDays:
        profile.fundingSpeedDays != null
          ? String(profile.fundingSpeedDays)
          : "",
      summary: profile.summary || "",
      brokerId: brokerAccess?.brokerOrgId || "",
    }));

    setLenderOrgId(organization.id);
  };

  const fetchLenderProducts = async (orgId: string) => {
    const [lenderRes, catalogRes] = await Promise.all([
      fetch(`${API_BASE}/admin/lender-products/lender/${orgId}`, {
        headers: getAuthHeaders(),
      }),
      fetch(`${API_BASE}/admin/loan-products/list`, {
        headers: getAuthHeaders(),
      }),
    ]);

    const json = await lenderRes.json();
    const catalogJson = await catalogRes.json();

    if (!json?.success) return;

    const data = json.data || [];
    const catalogProducts: Product[] = filterLenderCatalogProducts(
      ((catalogJson.data || []) as Array<{
        id: string;
        code: string;
        name: string;
      }>).map((item) => ({
        id: String(item.id),
        code: item.code,
        name: item.name,
      })),
    );

    setProducts(catalogProducts);

    const productIdMap: Record<string, string> = {};
    const existingMap: Record<string, any> = {};
    const configuredIds: string[] = [];

    data.forEach((item: any) => {
      const canonicalId = mapToCanonicalCatalogId(
        catalogProducts,
        item.loanProductCode,
        item.loanProductId,
      );

      if (!canonicalId) return;

      productIdMap[canonicalId] = item.id;
      existingMap[canonicalId] = item;
      configuredIds.push(canonicalId);
    });

    setExistingByProgramId(existingMap);
    setConfiguredProgramIds([...new Set(configuredIds)]);
    setForm((prev) => ({
      ...prev,
      loanPrograms: [],
      propertyTypes: {},
      businessTypes: {},
      loanCriteria: {},
      equipmentFinance: [],
      productIdMap,
    }));
  };

  useEffect(() => {
    if (!id) return;

    const load = async () => {
      setLoading(true);
      try {
        await fetchLenderById(id);
        await fetchLenderProducts(id);
      } catch (err: any) {
        console.error(err);
        toast.error(err?.message || "Failed to load lender");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [id]);

  const getStepContent = () => {
    if (loading) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-sm text-text-secondary">
          <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
          Loading lender details…
        </div>
      );
    }

    if (step === 0) {
      return (
        <div className="space-y-5">
          <div>
            <h2 className="text-base font-semibold text-text-primary">
              Company Information
            </h2>
            <p className="mt-0.5 text-sm text-text-secondary">
              Same company details the lender sees in the portal, then configure
              one loan program.
            </p>
          </div>

          <section className="rounded-2xl border border-border bg-surface/50 p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Building2 className="h-[18px] w-[18px]" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-text-primary">
                  Company details
                </h3>
                <p className="text-xs text-text-secondary">
                  Public business information visible to brokers.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InputField
                label="Company Name"
                required
                placeholder="e.g. Summit Capital Lending"
                value={form.organizationName}
                error={fieldErrors.organizationName}
                onChange={(v) => {
                  clearFieldError("organizationName");
                  setForm((p) => ({ ...p, organizationName: v }));
                }}
              />
              <SelectField
                label="Lender Type"
                value={form.lenderType}
                error={fieldErrors.lenderType}
                onChange={(v) => {
                  clearFieldError("lenderType");
                  setForm((p) => ({ ...p, lenderType: v }));
                }}
                options={[
                  { value: "", label: "Select lender type" },
                  { value: "bank", label: "Bank" },
                  { value: "hard_money", label: "Hard Money" },
                  { value: "private", label: "Private Lender" },
                  { value: "credit_union", label: "Credit Union" },
                  { value: "nbfc", label: "NBFC" },
                ]}
              />
              <InputField
                label="Contact Email"
                required
                type="email"
                placeholder="contact@company.com"
                value={form.organizationEmail}
                error={fieldErrors.organizationEmail}
                onChange={(v) => {
                  clearFieldError("organizationEmail");
                  setForm((p) => ({ ...p, organizationEmail: v }));
                }}
              />
              <InputField
                label="Phone Number"
                required
                type="tel"
                placeholder="555-123-4567"
                hint="10-digit US number"
                value={form.organizationPhone}
                error={fieldErrors.organizationPhone}
                onChange={(v) => {
                  clearFieldError("organizationPhone");
                  setForm((p) => ({
                    ...p,
                    organizationPhone: formatPhone(v),
                  }));
                }}
              />
              <InputField
                label="Website"
                placeholder="https://company.com"
                value={form.website}
                error={fieldErrors.website}
                onChange={(v) => {
                  clearFieldError("website");
                  setForm((p) => ({ ...p, website: v }));
                }}
              />
              <InputField
                label="NMLS Number"
                placeholder="NMLS #"
                value={form.nmls}
                error={fieldErrors.nmls}
                onChange={(v) => {
                  clearFieldError("nmls");
                  setForm((p) => ({ ...p, nmls: v }));
                }}
              />
              <InputField
                label="Address"
                placeholder="Street address"
                value={form.address}
                error={fieldErrors.address}
                onChange={(v) => {
                  clearFieldError("address");
                  setForm((p) => ({ ...p, address: v }));
                }}
              />
              <InputField
                label="City"
                value={form.city}
                error={fieldErrors.city}
                onChange={(v) => {
                  clearFieldError("city");
                  setForm((p) => ({ ...p, city: v }));
                }}
              />
              <SelectField
                label="State"
                value={form.state}
                error={fieldErrors.state}
                onChange={(v) => {
                  clearFieldError("state");
                  setForm((p) => ({ ...p, state: v }));
                }}
                options={[
                  { value: "", label: "Select state" },
                  ...US_STATES.map((item) => ({
                    value: item.code,
                    label: item.code,
                  })),
                ]}
              />
              <InputField
                label="ZIP"
                placeholder="12345 or 12345-6789"
                value={form.zip}
                error={fieldErrors.zip}
                onChange={(v) => {
                  clearFieldError("zip");
                  setForm((p) => ({ ...p, zip: formatZip(v) }));
                }}
              />
              <InputField
                label="Typical Funding Speed (days)"
                type="number"
                value={form.fundingSpeedDays}
                error={fieldErrors.fundingSpeedDays}
                onChange={(v) => {
                  clearFieldError("fundingSpeedDays");
                  setForm((p) => ({ ...p, fundingSpeedDays: v }));
                }}
              />
              <div className="sm:col-span-2">
                <label className="text-[13px] font-semibold text-text-primary">
                  Notes / Business Summary
                </label>
                <textarea
                  rows={4}
                  placeholder="Describe the lending company, focus, and value proposition..."
                  value={form.summary}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, summary: e.target.value }))
                  }
                  className="mt-1.5 min-h-[96px] w-full rounded-xl border border-border bg-white px-3 py-2.5 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/60 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15"
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-surface/50 p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <UserCog className="h-[18px] w-[18px]" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-text-primary">
                  Admin details
                </h3>
                <p className="text-xs text-text-secondary">
                  This person signs in to the lender portal.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InputField
                label="First Name"
                required
                placeholder="First name"
                value={form.firstName}
                error={fieldErrors.firstName}
                onChange={(v) => {
                  clearFieldError("firstName");
                  setForm((p) => ({ ...p, firstName: v }));
                }}
              />
              <InputField
                label="Last Name"
                required
                placeholder="Last name"
                value={form.lastName}
                error={fieldErrors.lastName}
                onChange={(v) => {
                  clearFieldError("lastName");
                  setForm((p) => ({ ...p, lastName: v }));
                }}
              />
              <InputField
                label="Email Address"
                required
                type="email"
                placeholder="admin@company.com"
                value={form.adminEmail}
                error={fieldErrors.adminEmail}
                onChange={(v) => {
                  clearFieldError("adminEmail");
                  setForm((p) => ({ ...p, adminEmail: v }));
                }}
              />
            </div>
          </section>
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
          alreadyAddedIds={configuredProgramIds}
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
        <StepFive
          key={`criteria-${form.loanPrograms.join("-")}`}
          authMode="admin"
          mode={isUpdatingConfigured ? "update" : "create"}
          products={selectedProducts}
          lenderProductIdByProgramId={form.productIdMap}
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
      );
    }

    return null;
  };

  const step0Errors = getStep0Errors();
  const step0ValidationMessage =
    step === 0 ? Object.values(step0Errors)[0] || null : null;

  const step5ValidationMessage =
    step === loanCriteriaStepIndex
      ? getLoanCriteriaFooterMessage(
          selectedProducts,
          form.loanCriteria,
          hasStep5Errors,
        )
      : null;

  const nextDisabled =
    loading ||
    submitting ||
    (step === 1 && form.loanPrograms.length === 0) ||
    (step === loanCriteriaStepIndex &&
      (hasStep5Errors || step5ValidationMessage !== null));

  const percent = Math.round(((step + 1) / steps.length) * 100);

  return (
    <div className="w-full max-w-full space-y-4 pb-4 text-text-primary">
      <div className="rounded-2xl border border-border bg-white px-5 py-4 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/all-lenders-Organization")}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-white text-text-primary transition hover:bg-surface"
              aria-label="Back to lenders"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              {selectedProducts[0]?.name && step > 0 ? (
                <>
                  <h1 className="ds-page-title !text-[22px] truncate">
                    {selectedProducts[0].name}
                  </h1>
                  <p className="ds-page-subtitle truncate">
                    {steps[step]} · Step {step + 1} of {steps.length}
                    {form.organizationName
                      ? ` · ${form.organizationName}`
                      : ""}
                  </p>
                </>
              ) : (
                <>
                  <h1 className="ds-page-title !text-[22px]">
                    {step === 0 ? "Update Lender" : steps[step]}
                  </h1>
                  <p className="ds-page-subtitle truncate">
                    Step {step + 1} of {steps.length}
                    {form.organizationName && step === 0
                      ? ` · ${form.organizationName}`
                      : ` · ${steps[step]}`}
                  </p>
                </>
              )}
            </div>
          </div>
          <span className="hidden shrink-0 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 sm:inline-flex">
            {percent}% complete
          </span>
        </div>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-surface">
          <div
            className="h-full rounded-full bg-brand-500 transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>

        <ol className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          {steps.map((label, i) => {
            const isActive = step === i;
            const isCompleted = step > i;

            return (
              <li key={label} className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                      isActive
                        ? "bg-brand-500 text-white"
                        : isCompleted
                          ? "bg-emerald-500 text-white"
                          : "bg-surface text-text-secondary ring-1 ring-inset ring-border"
                    }`}
                  >
                    {isCompleted ? <Check size={14} strokeWidth={3} /> : i + 1}
                  </span>
                  <span
                    className={`text-sm font-medium ${
                      isActive
                        ? "text-text-primary"
                        : isCompleted
                          ? "text-emerald-600"
                          : "text-text-secondary"
                    }`}
                  >
                    {label}
                  </span>
                </div>
                {i < steps.length - 1 && (
                  <span
                    className={`h-px w-8 sm:w-12 ${
                      step > i ? "bg-emerald-400" : "bg-border"
                    }`}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="rounded-2xl border border-border bg-white p-5 sm:p-6">
        {getStepContent()}
      </div>

      <div className="rounded-2xl border border-border bg-white px-5 py-3.5 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-text-secondary">
            Step{" "}
            <span className="font-semibold text-text-primary">{step + 1}</span>{" "}
            of{" "}
            <span className="font-semibold text-text-primary">
              {steps.length}
            </span>
            {step === 1 && configuredProgramIds.length > 0 ? (
              <span className="ml-2 font-medium text-emerald-600">
                {configuredProgramIds.length} configured
              </span>
            ) : null}
            {step === 0 && step0ValidationMessage && (
              <p className="mt-1 max-w-xl text-sm text-rose-600">
                {step0ValidationMessage}
              </p>
            )}
            {isLastStep && step5ValidationMessage && (
              <p className="mt-1 max-w-xl text-sm text-rose-600">
                {step5ValidationMessage}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={step === 0 || submitting || loading}
              onClick={() => setStep((p) => p - 1)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-white px-4 text-sm font-medium text-text-primary transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={16} />
              Previous
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={nextDisabled}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {submitting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : null}
              {isLastStep
                ? submitting
                  ? isUpdatingConfigured
                    ? "Updating…"
                    : "Submitting…"
                  : isUpdatingConfigured
                    ? "Update"
                    : "Submit"
                : "Next Step"}
              {!isLastStep && !submitting && <ChevronRight size={16} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const InputField = ({
  label,
  value,
  onChange,
  required = false,
  error,
  type = "text",
  placeholder,
  hint,
}: InputFieldProps) => {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[13px] font-semibold text-text-primary">
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </label>
      <input
        type={type}
        value={value || ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`h-10 w-full rounded-xl border bg-white px-3 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/60 focus:ring-2 ${
          error
            ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15"
            : "border-border focus:border-brand-500/50 focus:ring-brand-500/15"
        }`}
      />
      {error ? (
        <p className="text-xs text-rose-600">{error}</p>
      ) : hint ? (
        <p className="text-xs text-text-secondary">{hint}</p>
      ) : null}
    </div>
  );
};

const SelectField = ({
  label,
  value,
  onChange,
  options,
  required = false,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  required?: boolean;
  error?: string;
}) => {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[13px] font-semibold text-text-primary">
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </label>
      <select
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className={`h-10 w-full rounded-xl border bg-white px-3 text-sm text-text-primary outline-none transition focus:ring-2 ${
          error
            ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15"
            : "border-border focus:border-brand-500/50 focus:ring-brand-500/15"
        }`}
      >
        {options.map((option) => (
          <option key={option.value || "empty"} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? <p className="text-xs text-rose-600">{error}</p> : null}
    </div>
  );
};
