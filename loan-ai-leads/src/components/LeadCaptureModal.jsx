import { useEffect, useId, useState } from "react";
import toast from "react-hot-toast";
import {
  ArrowRight,
  Briefcase,
  Landmark,
  Loader2,
  X,
} from "lucide-react";
import { submitPricingLead } from "../lib/api";

const ROLES = [
  {
    id: "BROKER",
    label: "Broker",
    hint: "Loan officers & brokerages",
    Icon: Briefcase,
  },
  {
    id: "LENDER",
    label: "Lender",
    hint: "Lenders & capital partners",
    Icon: Landmark,
  },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const emptyForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  company: "",
};

const emptyErrors = {
  role: "",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
};

const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400";

const errorClass = "mt-1.5 text-xs font-medium text-red-600 dark:text-red-400";

function inputClass(hasError) {
  return `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 transition dark:bg-white/10 dark:text-white dark:placeholder:text-slate-500 ${
    hasError
      ? "border-red-500 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 dark:border-red-500"
      : "border-slate-200 focus:border-[#4B83FF] focus:ring-2 focus:ring-[#4B83FF]/20 dark:border-white/15"
  }`;
}

/** Digits only, max 10 (US). */
function phoneDigits(value) {
  return String(value || "")
    .replace(/\D/g, "")
    .replace(/^1(?=\d{10})/, "")
    .slice(0, 10);
}

/** UI format: 222-222-2222 */
function formatUsPhoneDisplay(value) {
  const d = phoneDigits(value);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

/** API / GHL: +12222222222 when complete */
function toE164Us(value) {
  const d = phoneDigits(value);
  if (d.length !== 10) return null;
  return `+1${d}`;
}

function validateForm(role, form) {
  const next = { ...emptyErrors };
  let ok = true;

  if (!role) {
    next.role = "Please select Broker or Lender";
    ok = false;
  }

  if (!form.firstName.trim()) {
    next.firstName = "First name is required";
    ok = false;
  }

  if (!form.lastName.trim()) {
    next.lastName = "Last name is required";
    ok = false;
  }

  const email = form.email.trim().toLowerCase();
  if (!email) {
    next.email = "Work email is required";
    ok = false;
  } else if (!EMAIL_RE.test(email)) {
    next.email = "Enter a valid email address";
    ok = false;
  }

  const digits = phoneDigits(form.phone);
  if (digits.length > 0 && digits.length < 10) {
    next.phone = "Enter a complete US phone (222-222-2222)";
    ok = false;
  }

  return { ok, errors: next };
}

/**
 * Lead-only form (Broker | Lender). Does not create accounts.
 */
export default function LeadCaptureModal({
  open,
  onClose,
  onSuccess,
  defaultRole = "LENDER",
}) {
  const titleId = useId();
  const [role, setRole] = useState(
    defaultRole === "BROKER" ? "BROKER" : "LENDER",
  );
  const [form, setForm] = useState({ ...emptyForm });
  const [errors, setErrors] = useState({ ...emptyErrors });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRole(defaultRole === "BROKER" ? "BROKER" : "LENDER");
    setForm({ ...emptyForm });
    setErrors({ ...emptyErrors });
    setLoading(false);
  }, [open, defaultRole]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: "" } : prev));
  };

  const handlePhoneChange = (raw) => {
    setField("phone", formatUsPhoneDisplay(raw));
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    const { ok, errors: nextErrors } = validateForm(role, form);
    setErrors(nextErrors);
    if (!ok) return;

    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const email = form.email.trim().toLowerCase();
    const phoneE164 = toE164Us(form.phone);
    const company = form.company.trim();

    try {
      setLoading(true);
      await submitPricingLead({
        role,
        firstName,
        lastName,
        email,
        phone: phoneE164 || undefined,
        company: company || undefined,
        source: "loan-ai-leads-landing",
      });
      if (onSuccess) {
        onSuccess({ role, firstName, lastName, email });
      } else {
        toast.success("Thanks — we will be in touch soon.");
        onClose?.();
      }
    } catch (err) {
      if (err?.field === "email") {
        setErrors((prev) => ({
          ...prev,
          email: err.message || "This email cannot be used for this role",
        }));
      }
      toast.error(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        className="absolute inset-0 cursor-pointer bg-slate-950/55 backdrop-blur-[3px]"
        aria-label="Close"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_80px_-20px_rgba(15,23,42,0.45)] dark:border-white/10 dark:bg-[#0b1020]">
        <div className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-[#4B83FF] via-emerald-400 to-[#4B83FF]" />

        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="max-h-[min(90vh,720px)] overflow-y-auto px-6 pb-6 pt-8 sm:px-8 sm:pb-8"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4B83FF]">
            Get started
          </p>
          <h2
            id={titleId}
            className="mt-1.5 pr-8 text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Tell us about you
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Choose your role and share your details. No account is created —
            our team will follow up.
          </p>

          <p className={`${labelClass} mt-6`}>I am a</p>
          <div className="grid grid-cols-2 gap-3">
            {ROLES.map(({ id, label, hint, Icon }) => {
              const selected = role === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setRole(id);
                    setErrors((prev) =>
                      prev.role ? { ...prev, role: "" } : prev,
                    );
                  }}
                  className={`flex cursor-pointer flex-col items-start gap-2 rounded-xl border px-3.5 py-3.5 text-left transition ${
                    selected
                      ? "border-[#4B83FF] bg-[#4B83FF]/10 shadow-[0_0_0_1px_rgba(75,131,255,0.35)] dark:border-[#4B83FF] dark:bg-[#4B83FF]/15"
                      : errors.role
                        ? "border-red-400 bg-slate-50 dark:border-red-500/60 dark:bg-white/[0.04]"
                        : "border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-white/20"
                  }`}
                  aria-pressed={selected}
                >
                  <Icon
                    size={22}
                    className={
                      selected ? "text-[#4B83FF]" : "text-slate-400"
                    }
                    aria-hidden
                  />
                  <span
                    className={`text-sm font-semibold ${
                      selected
                        ? "text-[#2f5fd4] dark:text-[#9bb8ff]"
                        : "text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {label}
                  </span>
                  <span className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    {hint}
                  </span>
                </button>
              );
            })}
          </div>
          {errors.role ? <p className={errorClass}>{errors.role}</p> : null}

          <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="pricing-lead-first-name" className={labelClass}>
                First name
              </label>
              <input
                id="pricing-lead-first-name"
                type="text"
                autoComplete="given-name"
                value={form.firstName}
                onChange={(e) => setField("firstName", e.target.value)}
                placeholder="Jane"
                aria-invalid={Boolean(errors.firstName)}
                className={inputClass(Boolean(errors.firstName))}
              />
              {errors.firstName ? (
                <p className={errorClass}>{errors.firstName}</p>
              ) : null}
            </div>
            <div>
              <label htmlFor="pricing-lead-last-name" className={labelClass}>
                Last name
              </label>
              <input
                id="pricing-lead-last-name"
                type="text"
                autoComplete="family-name"
                value={form.lastName}
                onChange={(e) => setField("lastName", e.target.value)}
                placeholder="Smith"
                aria-invalid={Boolean(errors.lastName)}
                className={inputClass(Boolean(errors.lastName))}
              />
              {errors.lastName ? (
                <p className={errorClass}>{errors.lastName}</p>
              ) : null}
            </div>
          </div>

          <div className="mt-3.5">
            <label htmlFor="pricing-lead-email" className={labelClass}>
              Work email
            </label>
            <input
              id="pricing-lead-email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
              placeholder="you@company.com"
              aria-invalid={Boolean(errors.email)}
              className={inputClass(Boolean(errors.email))}
            />
            {errors.email ? <p className={errorClass}>{errors.email}</p> : null}
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="pricing-lead-phone" className={labelClass}>
                Phone{" "}
                <span className="font-normal normal-case tracking-normal text-slate-400">
                  (optional)
                </span>
              </label>
              <input
                id="pricing-lead-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={form.phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                placeholder="222-222-2222"
                maxLength={12}
                aria-invalid={Boolean(errors.phone)}
                className={inputClass(Boolean(errors.phone))}
              />
              {errors.phone ? (
                <p className={errorClass}>{errors.phone}</p>
              ) : null}
            </div>
            <div>
              <label htmlFor="pricing-lead-company" className={labelClass}>
                Company{" "}
                <span className="font-normal normal-case tracking-normal text-slate-400">
                  (optional)
                </span>
              </label>
              <input
                id="pricing-lead-company"
                type="text"
                autoComplete="organization"
                value={form.company}
                onChange={(e) => setField("company", e.target.value)}
                placeholder="Your firm"
                className={inputClass(false)}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4B83FF] px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_-8px_rgba(75,131,255,0.55)] transition hover:bg-[#3d73ef] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Submitting…
              </>
            ) : (
              <>
                Submit
                <ArrowRight size={18} />
              </>
            )}
          </button>

          <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
            No credit card · No account required
          </p>
        </form>
      </div>
    </div>
  );
}
