import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Mail, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { ADMIN_API_BASE } from "../../lib/adminApi";

const API_BASE = ADMIN_API_BASE;

const inputWrap = (hasError: boolean) =>
  `flex items-center gap-3 rounded-xl border px-4 py-3.5 transition focus-within:ring-2 focus-within:ring-[#4C78F5]/25 ${
    hasError
      ? "border-red-300 bg-red-50 dark:border-red-500/50 dark:bg-red-950/20"
      : "border-[#E2E8F0] bg-[#F7F9FC] focus-within:border-[#4C78F5] focus-within:bg-white dark:border-gray-700 dark:bg-gray-900 dark:focus-within:border-[#4C78F5] dark:focus-within:bg-gray-900"
  }`;

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = email.trim();

    if (!cleanEmail) {
      setEmailError("Email is required");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setEmailError("Please enter a valid email address");
      return;
    }

    setEmailError(undefined);
    setIsSubmitting(true);
    const toastId = toast.loading("Sending reset link...");

    try {
      const res = await fetch(`${API_BASE}/admin/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.success) {
        throw new Error(json?.message || "Unable to send reset link");
      }

      setEmailSent(true);
      toast.success(json.message || "Check your email for a reset link", {
        id: toastId,
      });
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Unable to send reset link",
        { id: toastId },
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full font-[Inter,ui-sans-serif,system-ui,sans-serif] antialiased">
      <div className="mb-8 flex items-center gap-3 lg:hidden">
        <img
          src="/loanAutomation.jpeg"
          alt="Loan Automation"
          className="h-12 w-12 rounded-full object-cover ring-2 ring-[#4C78F5]/20"
        />
        <div>
          <p className="text-lg font-semibold text-[#4C78F5]">
            Loan Automation
          </p>
          <p className="text-[10px] font-medium uppercase tracking-wider text-[#94A3B8]">
            Admin Dashboard
          </p>
        </div>
      </div>

      <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-[#4C78F5]/20 bg-[#4C78F5]/10 px-3 py-1 text-xs font-semibold text-[#4C78F5]">
        <ShieldCheck size={12} />
        Admin recovery
      </span>

      {emailSent ? (
        <>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#111827] dark:text-white">
            Check your email
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[#64748B] dark:text-gray-400">
            If an account exists for{" "}
            <span className="font-medium text-[#334155] dark:text-gray-200">
              {email.trim()}
            </span>
            , we sent a reset link. It expires in about 1 hour.
          </p>
          <Link
            to="/signin"
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#4C78F5] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#4C78F5]/25 transition hover:bg-[#3B66E0]"
          >
            Back to sign in
            <ArrowRight size={16} />
          </Link>
        </>
      ) : (
        <>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#111827] dark:text-white">
            Forgot password?
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[#64748B] dark:text-gray-400">
            Enter your admin email and we'll send a secure link to set a new
            password.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
            <div>
              <label className="mb-2 block text-sm font-medium text-[#334155] dark:text-gray-300">
                Email address
              </label>
              <div className={inputWrap(Boolean(emailError))}>
                <Mail
                  size={18}
                  className={emailError ? "text-red-400" : "text-[#94A3B8]"}
                />
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailError(undefined);
                  }}
                  className="w-full bg-transparent text-sm text-[#111827] outline-none placeholder:text-[#94A3B8] dark:text-white"
                />
              </div>
              {emailError ? (
                <p className="mt-1.5 text-xs font-medium text-red-500">
                  {emailError}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#4C78F5] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#4C78F5]/25 transition hover:bg-[#3B66E0] hover:shadow-[#4C78F5]/35 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Sending...
                </>
              ) : (
                <>
                  Send reset link
                  <ArrowRight
                    size={18}
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </>
              )}
            </button>
          </form>

          <Link
            to="/signin"
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#4C78F5] transition hover:text-[#3B66E0]"
          >
            <ArrowLeft size={14} />
            Back to sign in
          </Link>
        </>
      )}

      <p className="mt-8 text-center text-xs text-[#94A3B8]">
        Developed by Vibrantick Inc
      </p>
    </div>
  );
}
