import { useState } from "react";
import { ArrowRight } from "lucide-react";
import LeadCaptureModal from "./LeadCaptureModal";

/**
 * Lead CTA above pricing — styled to match loan-ai landing (blue / slate / emerald).
 * Opens lead form only — does not create accounts.
 */
export default function PricingLeadBanner() {
  const [open, setOpen] = useState(false);
  const [defaultRole, setDefaultRole] = useState("LENDER");

  const openForm = (role) => {
    setDefaultRole(role);
    setOpen(true);
  };

  return (
    <>
      <div className="mb-12 overflow-hidden rounded-2xl border border-slate-200/80 bg-white text-left shadow-[0_18px_50px_-28px_rgba(15,23,42,0.35)] dark:border-white/10 dark:bg-white/[0.04] dark:shadow-none">
        <div className="relative overflow-hidden bg-linear-to-br from-[#0b1a3a] via-[#122852] to-[#1a3a6e] px-5 py-6 sm:px-7 sm:py-7">
          <div
            className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#4B83FF]/25 blur-[70px]"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -bottom-20 left-10 h-40 w-40 rounded-full bg-emerald-400/15 blur-[60px]"
            aria-hidden
          />

          <div className="relative flex flex-col items-stretch gap-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
            <div className="min-w-0">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7BA6FF]">
                For lenders
              </p>
              <p className="text-base font-medium leading-snug text-white sm:text-lg">
                Are you a lender?{" "}
                <span className="font-semibold text-emerald-400">
                  Loan Automation is free for lenders to join.
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => openForm("LENDER")}
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4B83FF] px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_-8px_rgba(75,131,255,0.55)] transition hover:bg-[#3d73ef] hover:scale-[1.02]"
            >
              Join as a lender
              <ArrowRight size={16} aria-hidden />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/90 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7 dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Broker looking to grow? Share your details — we&apos;ll follow up.
            No account required.
          </p>
          <button
            type="button"
            onClick={() => openForm("BROKER")}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 self-start text-sm font-semibold text-[#4B83FF] transition hover:text-[#3d73ef] sm:self-auto"
          >
            Broker lead form
            <ArrowRight size={14} aria-hidden />
          </button>
        </div>
      </div>

      <LeadCaptureModal
        open={open}
        onClose={() => setOpen(false)}
        defaultRole={defaultRole}
      />
    </>
  );
}
