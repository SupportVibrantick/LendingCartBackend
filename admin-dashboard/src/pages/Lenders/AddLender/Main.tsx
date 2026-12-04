import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import StepTwo from "../LoanCriteria/StepTwo";
import StepFive from "../LoanCriteria/StepFive";
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  UserCog,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  getLoanCriteriaFooterMessage,
  mapApiProductToCriteriaForm,
  validateLoanProductCriteriaStep,
} from "../../../lib/loanProductCriteriaFields";
import { mapToAdminProductPayload } from "../../../lib/lenderProductAdminPayload";
import { resolveLenderOfferedProductCode } from "../../../lib/canonicalLoanProducts";

type FormType = {
  lenderId: string;
  loanPrograms: string[];
  organizationName: string;
  organizationEmail: string;
  organizationPhone: string;
  firstName: string;
  lastName: string;
  adminEmail: string;
  password: string;
  brokerId: string;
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

type InputFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  isPassword?: boolean;
  showPassword?: boolean;
  togglePassword?: () => void;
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
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [hasStep5Errors, setHasStep5Errors] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState<FormType>({
    lenderId: "",
    loanPrograms: [],
    organizationName: "",
    organizationEmail: "",
    organizationPhone: "",
    firstName: "",
    lastName: "",
    adminEmail: "",
    password: "",
    brokerId: "",
    propertyTypes: {},
    businessTypes: {},
    loanCriteria: {},
    equipmentFinance: [],
  });

  const selectedProducts = useMemo(
    () => products.filter((p) => form.loanPrograms.includes(p.id)),
    [products, form.loanPrograms],
  );

  const steps = ["Create Lender", "Loan Programs", "Loan Criteria"];

  const loanCriteriaStepIndex = steps.length - 1;
  const isLastStep = step === steps.length - 1;

  const handlePickProduct = (productId: string) => {
    const product = products.find((p) => p.id === productId);
    const code = resolveLenderOfferedProductCode(product?.code || "");
    const loanCriteria: Record<string, any> = {
      [productId]: mapApiProductToCriteriaForm({
        loanProductCode: code,
        code,
      }),
    };

    setForm((prev) => ({
      ...prev,
      loanPrograms: [productId],
      propertyTypes: {},
      businessTypes: {},
      loanCriteria,
      equipmentFinance: [],
    }));
    setHasStep5Errors(false);
    setStep(2);
  };

  const validateStep0 = () => {
    if (!form.organizationName?.trim()) return "Organization name is required";
    if (!form.organizationEmail?.trim())
      return "Organization email is required";
    if (!isValidEmail(form.organizationEmail))
      return "Please enter a valid organization email";
    if (!form.organizationPhone?.trim()) return "Phone number is required";
    if (cleanPhone(form.organizationPhone).length !== 10)
      return "Phone must be 10 digits (USA format)";
    if (!form.firstName?.trim()) return "First name is required";
    if (!form.lastName?.trim()) return "Last name is required";
    if (!form.adminEmail?.trim()) return "Admin email is required";
    if (!isValidEmail(form.adminEmail))
      return "Please enter a valid admin email";
    if (!form.password?.trim()) return "Password is required";
    if (form.password.length < 8)
      return "Password must be at least 8 characters";
    return null;
  };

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

  const validateStep5 = () =>
    validateLoanProductCriteriaStep(selectedProducts, form.loanCriteria);

  const createLender = async (): Promise<string> => {
    const payload: Record<string, string> = {
      organizationName: form.organizationName.trim(),
      organizationEmail: form.organizationEmail.trim(),
      organizationPhone: cleanPhone(form.organizationPhone),
      adminFirstName: form.firstName?.trim(),
      adminLastName: form.lastName?.trim(),
      adminEmail: form.adminEmail.trim(),
      adminPassword: form.password,
    };

    if (form.brokerId) {
      payload.brokerOrgId = form.brokerId;
    }

    const res = await fetch(`${API_BASE}/admin/lenders/create`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });

    const json = await res.json();

    if (!res.ok) {
      if (Array.isArray(json?.errors) && json.errors.length > 0) {
        const messages = json.errors
          .map((err: { message?: string }) => err.message)
          .filter(Boolean)
          .join("\n");
        const err = new Error(messages || "Validation error") as ApiFieldError;
        err.field = json.errors[0]?.field;
        throw err;
      }

      if (json?.field) {
        const fieldLabels: Record<string, string> = {
          organizationEmail: "Organization Email",
          adminEmail: "Admin Email",
          organizationPhone: "Phone Number",
          organizationName: "Organization Name",
        };
        const label = fieldLabels[json.field] || json.field;
        const err = new Error(
          `${label}: ${json.message}`,
        ) as ApiFieldError;
        err.field = json.field;
        throw err;
      }

      throw new Error(json?.message || "Failed to create lender");
    }

    const createdId = json?.data?.organizationId || json?.data?.id;

    if (!createdId) {
      throw new Error("Lender created but ID missing");
    }

    return createdId;
  };

  const handleSubmit = async () => {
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
      const lenderOrgId = await createLender();
      const product = selectedProducts[0];
      const payload = mapToAdminProductPayload(
        product,
        form,
        form.loanCriteria?.[product.id] || {},
      );

      const res = await fetch(`${API_BASE}/admin/lender-products/create`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          lenderOrgId,
          products: [payload],
        }),
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json.success) {
        throw new Error(json?.message || "Failed to create lender product");
      }

      toast.success("Lender and loan product created successfully");
      navigate("/view-assigned-products");
    } catch (err: any) {
      console.error(err);
      if (err?.message) {
        toast.error(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (step === 0) {
      const error = validateStep0();
      if (error) {
        toast.error(error);
        return;
      }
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

  const getStepContent = () => {
    if (step === 0) {
      return (
        <div className="space-y-5">
          <div>
            <h2 className="text-base font-semibold text-text-primary">
              Lender details
            </h2>
            <p className="mt-0.5 text-sm text-text-secondary">
              Enter organization and admin details, then assign one loan
              program.
            </p>
          </div>

          <section className="rounded-2xl border border-border bg-surface/50 p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Building2 className="h-[18px] w-[18px]" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-text-primary">
                  Organization details
                </h3>
                <p className="text-xs text-text-secondary">
                  Public business information for this lender.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InputField
                label="Organization Name"
                required
                placeholder="e.g. Summit Capital Lending"
                value={form.organizationName}
                onChange={(v) =>
                  setForm((p) => ({ ...p, organizationName: v }))
                }
              />
              <InputField
                label="Organization Email"
                required
                type="email"
                placeholder="contact@company.com"
                value={form.organizationEmail}
                onChange={(v) =>
                  setForm((p) => ({ ...p, organizationEmail: v }))
                }
              />
              <InputField
                label="Phone Number"
                required
                type="tel"
                placeholder="555-123-4567"
                hint="10-digit US number"
                value={form.organizationPhone}
                onChange={(v) =>
                  setForm((p) => ({
                    ...p,
                    organizationPhone: formatPhone(v),
                  }))
                }
              />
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
                  This person will sign in to the lender portal.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InputField
                label="First Name"
                required
                placeholder="First name"
                value={form.firstName}
                onChange={(v) => setForm((p) => ({ ...p, firstName: v }))}
              />
              <InputField
                label="Last Name"
                required
                placeholder="Last name"
                value={form.lastName}
                onChange={(v) => setForm((p) => ({ ...p, lastName: v }))}
              />
              <InputField
                label="Email Address"
                required
                type="email"
                placeholder="admin@company.com"
                value={form.adminEmail}
                onChange={(v) => setForm((p) => ({ ...p, adminEmail: v }))}
              />
              <InputField
                label="Password"
                required
                isPassword
                placeholder="Minimum 8 characters"
                hint="At least 8 characters"
                showPassword={showPassword}
                togglePassword={() => setShowPassword((p) => !p)}
                value={form.password}
                onChange={(v) => setForm((p) => ({ ...p, password: v }))}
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
          onProductsLoad={setProducts}
          pickOneMode
          configuredSelectable
          onPickProduct={handlePickProduct}
          description="Select one loan program to continue."
        />
      );
    }

    if (step === loanCriteriaStepIndex) {
      return (
        <StepFive
          key={`criteria-${form.loanPrograms.join("-")}`}
          authMode="admin"
          mode="create"
          products={selectedProducts}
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

  const step0Invalid =
    !form.organizationName ||
    !form.organizationEmail ||
    !form.organizationPhone ||
    !form.firstName ||
    !form.lastName ||
    !form.adminEmail ||
    !form.password ||
    form.password.length < 8;

  const step5ValidationMessage =
    step === loanCriteriaStepIndex
      ? getLoanCriteriaFooterMessage(
          selectedProducts,
          form.loanCriteria,
          hasStep5Errors,
        )
      : null;

  const nextDisabled =
    submitting ||
    (step === 0 && step0Invalid) ||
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
                    {step === 0 ? "Add Lender" : steps[step]}
                  </h1>
                  <p className="ds-page-subtitle">
                    Step {step + 1} of {steps.length} · {steps[step]}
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
            {isLastStep && step5ValidationMessage && (
              <p className="mt-1 max-w-xl text-sm text-rose-600">
                {step5ValidationMessage}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={step === 0 || submitting}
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
                  ? "Submitting…"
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
  type = "text",
  required = false,
  isPassword = false,
  showPassword = false,
  togglePassword,
  placeholder,
  hint,
}: InputFieldProps) => {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[13px] font-semibold text-text-primary">
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </label>
      <div className="relative">
        <input
          type={isPassword ? (showPassword ? "text" : "password") : type}
          value={value || ""}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-full rounded-xl border border-border bg-white px-3 pr-10 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/60 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15"
        />
        {isPassword && (
          <button
            type="button"
            onClick={togglePassword}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      {hint ? <p className="text-xs text-text-secondary">{hint}</p> : null}
    </div>
  );
};
