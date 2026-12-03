import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ClipboardCheck,
  Handshake,
  MailCheck,
  PhoneCall,
  Sparkles,
} from "lucide-react";
import Logo from "./Logo";
import Footer from "./Footer";

const STEPS = {
  BROKER: [
    {
      Icon: MailCheck,
      title: "We review your application",
      text: "Our onboarding team looks at your brokerage and the deals you want to fund.",
    },
    {
      Icon: PhoneCall,
      title: "A specialist calls you",
      text: "Expect a call or email within one business day to walk you through the platform.",
    },
    {
      Icon: Handshake,
      title: "Start closing faster",
      text: "Get set up and begin sending organized deals to lenders — no more chasing.",
    },
  ],
  LENDER: [
    {
      Icon: ClipboardCheck,
      title: "We review your application",
      text: "Our team goes over your lending programs and the deal types you fund.",
    },
    {
      Icon: PhoneCall,
      title: "A specialist calls you",
      text: "Expect a call or email within one business day to explain how onboarding works.",
    },
    {
      Icon: Handshake,
      title: "Receive quality deals",
      text: "Join completely free and start receiving clean, ready-to-review loan files.",
    },
  ],
};

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay, ease: "easeOut" },
});

/**
 * Shown after a broker / lender lead is submitted.
 * @param {{ lead?: { firstName?: string, email?: string, role?: "BROKER" | "LENDER" } | null, onBack: () => void }} props
 */
export default function ThankYouPage({ lead, onBack }) {
  const role = lead?.role === "LENDER" ? "LENDER" : "BROKER";
  const steps = STEPS[role];
  const firstName = lead?.firstName?.trim();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200/80 bg-slate-50/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo size="sm" className="shrink-0" />
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowLeft size={15} aria-hidden />
            Back to home
          </button>
        </div>
      </header>

      <main className="relative flex-1 overflow-hidden px-4 py-12 sm:px-6 sm:py-16">
        <div
          className="pointer-events-none absolute left-1/2 top-0 h-[360px] w-[720px] -translate-x-1/2 rounded-full bg-[#4B83FF]/15 blur-[110px]"
          aria-hidden
        />

        <div className="relative mx-auto max-w-3xl text-center">
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 220, damping: 16 }}
            className="relative mx-auto flex h-24 w-24 items-center justify-center"
          >
            <span className="absolute inset-0 rounded-full bg-emerald-400/20" />
            <span className="absolute inset-2 rounded-full bg-emerald-400/25" />
            <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_14px_34px_-10px_rgba(16,185,129,0.7)]">
              <Check size={32} strokeWidth={3} aria-hidden />
            </span>
          </motion.div>

          <motion.p
            {...fadeUp(0.1)}
            className="mt-7 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700"
          >
            <Sparkles size={12} aria-hidden />
            {role === "LENDER" ? "Lender application received" : "Broker application received"}
          </motion.p>

          <motion.h1
            {...fadeUp(0.18)}
            className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl"
          >
            {firstName
              ? `Congratulations, ${firstName}!`
              : "Congratulations!"}
          </motion.h1>

          <motion.p
            {...fadeUp(0.26)}
            className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg"
          >
            You&apos;re all set. Thank you for choosing{" "}
            <span className="font-semibold text-slate-900">Loan Automation</span>
            {role === "LENDER"
              ? " and joining our lender network"
              : " to grow your brokerage"}
            . Our team will reach out shortly with your next steps — no further
            action needed from your side.
          </motion.p>

          {lead?.email ? (
            <motion.p
              {...fadeUp(0.32)}
              className="mx-auto mt-4 inline-flex max-w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 shadow-sm"
            >
              <MailCheck size={16} className="shrink-0 text-[#4B83FF]" aria-hidden />
              <span className="truncate">
                Keep an eye on your inbox — we&apos;ll write to{" "}
                <span className="font-semibold text-slate-900">{lead.email}</span>
              </span>
            </motion.p>
          ) : null}

          <motion.div
            {...fadeUp(0.4)}
            className="mt-12 rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-[0_18px_50px_-30px_rgba(15,23,42,0.35)] sm:p-7"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4B83FF]">
              Here&apos;s what happens next
            </p>
            <ol className="mt-4 grid gap-5 sm:grid-cols-3 sm:gap-6">
              {steps.map(({ Icon, title, text }, index) => (
                <li key={title} className="flex gap-3 sm:flex-col">
                  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#4B83FF]/10 text-[#4B83FF]">
                    <Icon size={20} aria-hidden />
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-white">
                      {index + 1}
                    </span>
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{title}</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-slate-500">
                      {text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </motion.div>

          <motion.div
            {...fadeUp(0.48)}
            className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <button
              type="button"
              onClick={onBack}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4B83FF] px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_-8px_rgba(75,131,255,0.55)] transition hover:bg-[#3d73ef] sm:w-auto"
            >
              <ArrowLeft size={16} aria-hidden />
              Back to home
            </button>
            <a
              href="https://loanautomation.ai"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100 sm:w-auto"
            >
              Visit loanautomation.ai
              <ArrowUpRight size={16} aria-hidden />
            </a>
          </motion.div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
