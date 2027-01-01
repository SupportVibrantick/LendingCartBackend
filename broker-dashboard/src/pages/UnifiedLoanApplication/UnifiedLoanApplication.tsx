import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Globe2 } from "lucide-react";
import LoanApplication from "../LoanApplication/LoanApplication";
import CanadianApplication from "../CanadianApplication/LoanApplication";
import type { LoanApplicationProps } from "../LoanApplication/types";

type LendingMarket = "US" | "CA";

const USFlagIcon = ({ className = "h-4 w-5" }: { className?: string }) => (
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

const CanadaFlagIcon = ({ className = "h-4 w-5" }: { className?: string }) => (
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

export default function UnifiedLoanApplication(props: LoanApplicationProps) {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialMarket = (() => {
    const fromQuery = String(searchParams.get("market") || "").toUpperCase();
    if (fromQuery === "CA") return "CA" as LendingMarket;
    if (props.initialSelectedCategory?.startsWith("CA_")) return "CA" as LendingMarket;
    if (props.initialSelectedProduct?.startsWith("CA_")) return "CA" as LendingMarket;
    return "US" as LendingMarket;
  })();

  const [market, setMarket] = useState<LendingMarket>(initialMarket);

  useEffect(() => {
    const fromQuery = String(searchParams.get("market") || "").toUpperCase();
    if (fromQuery === "CA" && market !== "CA") {
      setMarket("CA");
    } else if (fromQuery === "US" && market !== "US") {
      setMarket("US");
    }
  }, [searchParams, market]);

  const handleSelectMarket = (nextMarket: LendingMarket) => {
    if (nextMarket === market) return;
    setMarket(nextMarket);
    const nextParams = new URLSearchParams(searchParams);
    if (nextMarket === "CA") {
      nextParams.set("market", "CA");
    } else {
      nextParams.delete("market");
    }
    setSearchParams(nextParams, { replace: true });
  };

  const showMarketToggle = props.mode !== "update";

  return (
    <div className="w-full">
      {showMarketToggle && (
        <div className="mx-auto mb-3 max-w-full px-0 sm:px-0">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-950">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4C78F5]/10 text-[#4C78F5] dark:bg-sky-500/15 dark:text-sky-300">
                <Globe2 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
                  Select Lending Market
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch between United States (USD) and Canada (CAD) loan programs.
                </p>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Select Lending Market"
              className="inline-flex w-full items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 sm:w-auto dark:border-slate-700 dark:bg-slate-900"
            >
              <button
                type="button"
                role="tab"
                aria-selected={market === "US"}
                onClick={() => handleSelectMarket("US")}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all sm:flex-initial ${
                  market === "US"
                    ? "bg-white text-[#4C78F5] shadow-sm ring-1 ring-[#4C78F5]/25 dark:bg-slate-800 dark:text-sky-300 dark:ring-sky-500/30"
                    : "text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200"
                }`}
              >
                <USFlagIcon />
                <span>United States</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    market === "US"
                      ? "bg-[#4C78F5]/10 text-[#4C78F5] dark:bg-sky-500/20 dark:text-sky-300"
                      : "bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  USD
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={market === "CA"}
                onClick={() => handleSelectMarket("CA")}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all sm:flex-initial ${
                  market === "CA"
                    ? "bg-white text-rose-600 shadow-sm ring-1 ring-rose-500/25 dark:bg-slate-800 dark:text-rose-300 dark:ring-rose-500/30"
                    : "text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200"
                }`}
              >
                <CanadaFlagIcon />
                <span>Canada</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    market === "CA"
                      ? "bg-rose-50 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300"
                      : "bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  CAD
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {market === "CA" ? (
        <CanadianApplication key="CA" {...props} />
      ) : (
        <LoanApplication key="US" {...props} />
      )}
    </div>
  );
}
