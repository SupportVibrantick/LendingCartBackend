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

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 transition focus:border-[#4B83FF] focus:ring-2 focus:ring-[#4B83FF]/20 dark:border-white/15 dark:bg-white/10 dark:text-white dark:placeholder:text-slate-500";

const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400";

/**
 * Lead-only form (Broker | Lender). Does not create accounts.
 */
export default function LeadCaptureModal({
  open,
  onClose,
  defaultRole = "LENDER",
}) {
  const titleId = useId();
  const [role, setRole] = useState(
    defaultRole === "BROKER" ? "BROKER" : "LENDER",
  );
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRole(defaultRole === "BROKER" ? "BROKER" : "LENDER");
    setForm({ ...emptyForm });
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
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const email = form.email.trim().toLowerCase();
    const phone = form.phone.trim();
    const company = form.company.trim();

    if (!role) {
      toast.error("Please select Broker or Lender");
      return;
    }
    if (!firstName) {
      toast.error("Please enter your first name");
      return;
    }
    if (!email || !EMAIL_RE.test(email)) {
      toast.error("Please enter a valid email");
      return;
    }

    try {
      setLoading(true);
      await submitPricingLead({
        role,
        firstName,
        lastName: lastName || undefined,
        email,
        phone: phone || undefined,
        company: company || undefined,
      });
      toast.success("Thanks — we will be in touch soon.");
      onClose?.();
    } catch (err) {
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
                  onClick={() => setRole(id)}
                  className={`flex cursor-pointer flex-col items-start gap-2 rounded-xl border px-3.5 py-3.5 text-left transition ${
                    selected
                      ? "border-[#4B83FF] bg-[#4B83FF]/10 shadow-[0_0_0_1px_rgba(75,131,255,0.35)] dark:border-[#4B83FF] dark:bg-[#4B83FF]/15"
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

          <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="pricing-lead-first-name" className={labelClass}>
                First name
              </label>
              <input
                id="pricing-lead-first-name"
                type="text"
                autoComplete="given-name"
                required
                value={form.firstName}
                onChange={(e) => setField("firstName", e.target.value)}
                placeholder="Jane"
                className={inputClass}
              />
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
                className={inputClass}
              />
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
              required
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
              placeholder="you@company.com"
              className={inputClass}
            />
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
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => setField("phone", e.target.value)}
                placeholder="+1 555 000 0000"
                className={inputClass}
              />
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
                className={inputClass}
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
