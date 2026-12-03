import { useEffect, useState } from "react";
import { ArrowRight, Briefcase, Landmark, Menu, X } from "lucide-react";
import Logo from "./components/Logo";
import LandingContent from "./components/LandingContent";
import Footer from "./components/Footer";
import LeadCaptureModal from "./components/LeadCaptureModal";
import ThankYouPage from "./components/ThankYouPage";

const THANK_YOU_HASH = "#/thank-you";
const LEAD_STORAGE_KEY = "loan-ai-leads:last-lead";

function readStoredLead() {
  try {
    return JSON.parse(sessionStorage.getItem(LEAD_STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

const NAV_LINKS = [
  { name: "How it Works", hash: "#how-it-works" },
  { name: "Features", hash: "#features" },
  { name: "Loan Types", hash: "#loan-types" },
];

export default function App() {
  const [open, setOpen] = useState(false);
  const [defaultRole, setDefaultRole] = useState("BROKER");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeHash, setActiveHash] = useState("");

  const openForm = (role = "BROKER") => {
    setDefaultRole(role === "LENDER" ? "LENDER" : "BROKER");
    setOpen(true);
    setMobileOpen(false);
  };

  useEffect(() => {
    const syncHash = () => setActiveHash(window.location.hash);
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const isThankYou = activeHash.startsWith(THANK_YOU_HASH);

  const handleLeadSuccess = (lead) => {
    try {
      sessionStorage.setItem(LEAD_STORAGE_KEY, JSON.stringify(lead));
    } catch {
      // storage unavailable — page still renders generically
    }
    setOpen(false);
    window.location.hash = THANK_YOU_HASH.slice(1);
  };

  const goHome = () => {
    window.location.hash = "";
  };

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [isThankYou]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  if (isThankYou) {
    return <ThankYouPage lead={readStoredLead()} onBack={goHome} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="fixed top-0 left-0 z-50 w-full border-b border-slate-200/80 bg-slate-50/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo size="sm" className="shrink-0" />

          <nav className="hidden items-center gap-6 lg:flex lg:gap-8">
            {NAV_LINKS.map((item) => {
              const active = activeHash === item.hash;
              return (
                <a
                  key={item.hash}
                  href={item.hash}
                  className={`group relative inline-flex cursor-pointer items-center px-1 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "text-slate-900"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {item.name}
                  <span
                    className={`absolute left-0 -bottom-0.5 h-0.5 rounded-full bg-linear-to-r from-blue-400 to-indigo-400 transition-all duration-300 ${
                      active ? "w-full" : "w-0 group-hover:w-full"
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => openForm("BROKER")}
              className="hidden cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 sm:inline-flex"
            >
              Broker lead
            </button>
            <button
              type="button"
              onClick={() => openForm("LENDER")}
              className="cursor-pointer rounded-xl bg-[#4B83FF] px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 transition hover:bg-[#3d73ef] hover:scale-[1.02]"
            >
              Get started
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100 lg:hidden"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white/95 backdrop-blur-xl lg:hidden">
            <nav className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 sm:px-6">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.hash}
                  href={item.hash}
                  onClick={() => setMobileOpen(false)}
                  className="cursor-pointer rounded-xl px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                >
                  {item.name}
                </a>
              ))}
              <button
                type="button"
                onClick={() => openForm("BROKER")}
                className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
              >
                <Briefcase size={16} aria-hidden />
                Broker lead form
              </button>
              <button
                type="button"
                onClick={() => openForm("LENDER")}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4B83FF] px-4 py-3 text-sm font-semibold text-white"
              >
                <Landmark size={16} aria-hidden />
                Lender lead form
                <ArrowRight size={16} aria-hidden />
              </button>
            </nav>
          </div>
        )}
      </header>

      <div className="pt-16">
        <LandingContent onOpenLead={openForm} />

        <section className="px-6 pb-16 md:pb-20">
          <div className="mx-auto max-w-6xl overflow-hidden rounded-2xl border border-slate-200/80 bg-linear-to-br from-[#0b1a3a] via-[#122852] to-[#1a3a6e] text-left shadow-[0_18px_50px_-28px_rgba(15,23,42,0.45)]">
            <div className="relative px-5 py-7 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-8 sm:py-8">
              <div
                className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#4B83FF]/25 blur-[70px]"
                aria-hidden
              />
              <div className="relative min-w-0">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7BA6FF]">
                  For lenders
                </p>
                <p className="text-base font-medium leading-snug text-white sm:text-lg">
                  Are you a lender?{" "}
                  <span className="font-semibold text-emerald-400">
                    Loan Automation is free for lenders to join.
                  </span>
                </p>
                <p className="mt-2 text-sm text-teal-100/90">
                  Broker looking to grow? Share your details — we&apos;ll follow
                  up. No account required.
                </p>
              </div>
              <div className="relative mt-5 flex shrink-0 flex-col gap-2 sm:mt-0 sm:items-end">
                <button
                  type="button"
                  onClick={() => openForm("LENDER")}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4B83FF] px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_-8px_rgba(75,131,255,0.55)] transition hover:bg-[#3d73ef] hover:scale-[1.02]"
                >
                  Join as a lender
                  <ArrowRight size={16} aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => openForm("BROKER")}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-orange-300 transition hover:text-orange-200"
                >
                  Broker lead form
                  <ArrowRight size={14} aria-hidden />
                </button>
              </div>
            </div>
          </div>
        </section>

        <Footer />
      </div>

      <LeadCaptureModal
        open={open}
        onClose={() => setOpen(false)}
        onSuccess={handleLeadSuccess}
        defaultRole={defaultRole}
      />
    </div>
  );
}
