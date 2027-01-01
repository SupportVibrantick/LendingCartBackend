import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Globe2, Loader2 } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import LoanApplication from "../pages/LoanApplication/LoanApplication";
import CanadianApplication from "../pages/CanadianApplication/LoanApplication";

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

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";

type ResolvedLink = {
  brokerOrgId: string;
  sourcePortal: "BROKER" | "LOAN_OFFICER" | "CO_BROKER" | "LEGACY";
  showCoBrokerBorrowerInformationTab: boolean;
  ref: string | null;
  loanCategories: string[];
  loanTypes: string[];
  packageCode: string | null;
  feeAgreementEnabled: boolean;
};

async function fetchEntitlementsForOrg(
  brokerOrgId: string,
  ref?: string | null,
): Promise<
  Pick<
    ResolvedLink,
    "loanCategories" | "loanTypes" | "packageCode" | "feeAgreementEnabled"
  >
> {
  try {
    const qs = ref
      ? `ref=${encodeURIComponent(ref)}`
      : `brokerOrgId=${encodeURIComponent(brokerOrgId)}`;
    const res = await fetch(
      `${API_BASE}/api/public/broker/applications/entitlements?${qs}`,
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.success) {
      return {
        loanCategories: [],
        loanTypes: [],
        packageCode: null,
        feeAgreementEnabled: false,
      };
    }
    return {
      loanCategories: json.data?.loanCategories || [],
      loanTypes: json.data?.loanTypes || [],
      packageCode: json.data?.packageCode || null,
      feeAgreementEnabled: Boolean(json.data?.feeAgreementEnabled),
    };
  } catch {
    return {
      loanCategories: [],
      loanTypes: [],
      packageCode: null,
      feeAgreementEnabled: false,
    };
  }
}

export default function GetLoanPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [submitted, setSubmitted] = useState(false);
  const [resolving, setResolving] = useState(true);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [resolved, setResolved] = useState<ResolvedLink | null>(null);

  const market: LendingMarket = useMemo(() => {
    const raw = String(searchParams.get("market") || "").trim().toUpperCase();
    return raw === "CA" ? "CA" : "US";
  }, [searchParams]);

  const handleSelectMarket = (nextMarket: LendingMarket) => {
    if (nextMarket === market) return;
    const nextParams = new URLSearchParams(searchParams);
    if (nextMarket === "CA") {
      nextParams.set("market", "CA");
    } else {
      nextParams.delete("market");
    }
    setSearchParams(nextParams, { replace: true });
  };

  const refParam = useMemo(
    () => searchParams.get("ref")?.trim() || null,
    [searchParams],
  );
  const brokerParam = useMemo(
    () =>
      searchParams.get("broker")?.trim() ||
      searchParams.get("brokerOrgId")?.trim() ||
      null,
    [searchParams],
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setResolving(true);
      setResolveError(null);

      try {
        if (refParam) {
          const res = await fetch(
            `${API_BASE}/api/public/broker/applications/link?ref=${encodeURIComponent(refParam)}`,
          );
          const json = await res.json().catch(() => ({}));
          if (!res.ok || !json?.success) {
            throw new Error(
              json?.message || "This application link is invalid or expired",
            );
          }

          const brokerOrgId =
            json.data.brokerOrganizationId || json.data.brokerOrgId;

          // Always load entitlements from the dedicated endpoint so plan
          // filters work even if /link was served from a stale process.
          const entitlements = await fetchEntitlementsForOrg(
            brokerOrgId,
            refParam,
          );

          if (cancelled) return;
          setResolved({
            brokerOrgId,
            sourcePortal: json.data.sourcePortal,
            showCoBrokerBorrowerInformationTab: Boolean(
              json.data.showCoBrokerBorrowerInformationTab,
            ),
            ref: refParam,
            loanCategories:
              entitlements.loanCategories.length > 0
                ? entitlements.loanCategories
                : json.data.loanCategories || [],
            loanTypes:
              entitlements.loanTypes.length > 0
                ? entitlements.loanTypes
                : json.data.loanTypes || [],
            packageCode:
              entitlements.packageCode || json.data.packageCode || null,
            feeAgreementEnabled:
              entitlements.feeAgreementEnabled ||
              Boolean(json.data.feeAgreementEnabled),
          });
          return;
        }

        if (brokerParam) {
          const entitlements = await fetchEntitlementsForOrg(brokerParam);
          if (cancelled) return;
          setResolved({
            brokerOrgId: brokerParam,
            sourcePortal: "LEGACY",
            showCoBrokerBorrowerInformationTab: false,
            ref: null,
            ...entitlements,
          });
          return;
        }

        if (!cancelled) {
          setResolved(null);
          setResolveError(
            "This page requires a valid broker link. Please use the link your broker sent you.",
          );
        }
      } catch (err) {
        if (!cancelled) {
          setResolved(null);
          setResolveError(
            err instanceof Error ? err.message : "Failed to load application link",
          );
        }
      } finally {
        if (!cancelled) setResolving(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [refParam, brokerParam]);

  if (submitted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900">
            Application Submitted
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Thank you. Your loan application has been received. A broker will
            review it and contact you with next steps.
          </p>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-[#4C78F5] px-5 text-sm font-semibold text-white transition hover:bg-[#3B66E0]"
          >
            Submit Another Application
          </button>
        </div>
      </div>
    );
  }

  if (resolving) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
        <div className="inline-flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading application form...
        </div>
      </div>
    );
  }

  if (!resolved?.brokerOrgId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
        <div className="w-full max-w-lg rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <AlertCircle className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900">
            Invalid Application Link
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {resolveError ||
              "This page requires a valid broker link. Please use the link your broker sent you, or contact them for a new one."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-3 py-5 font-[Inter,system-ui,sans-serif] sm:px-5 sm:py-6">
      <div className="mx-auto w-full max-w-6xl">
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C78F5]">
                {market === "CA" ? "Canadian loan application" : "Loan application"}
              </p>
              {market === "CA" && (
                <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                  Canada · CAD
                </span>
              )}
            </div>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">
              {market === "CA"
                ? "Apply for Canadian financing"
                : "Apply for financing"}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Complete each step below. Your progress is saved on this device.
            </p>
          </div>

          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
              <Globe2 className="h-3 w-3" />
              Lending Market
            </div>
            <div
              role="tablist"
              aria-label="Select Lending Market"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={market === "US"}
                onClick={() => handleSelectMarket("US")}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  market === "US"
                    ? "bg-white text-[#4C78F5] shadow-sm ring-1 ring-[#4C78F5]/25"
                    : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
                }`}
              >
                <USFlagIcon />
                <span>US</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    market === "US"
                      ? "bg-[#4C78F5]/10 text-[#4C78F5]"
                      : "bg-slate-200/70 text-slate-500"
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
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  market === "CA"
                    ? "bg-white text-rose-600 shadow-sm ring-1 ring-rose-500/25"
                    : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
                }`}
              >
                <CanadaFlagIcon />
                <span>Canada</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    market === "CA"
                      ? "bg-rose-50 text-rose-600"
                      : "bg-slate-200/70 text-slate-500"
                  }`}
                >
                  CAD
                </span>
              </button>
            </div>
          </div>
        </div>
        {market === "CA" ? (
          <CanadianApplication
            key="CA"
            embedded
            publicEmbed
            brokerOrgId={resolved.brokerOrgId}
            publicLinkRef={resolved.ref}
            publicSourcePortal={
              (resolved.sourcePortal?.toLowerCase() as any) || null
            }
            showCoBrokerBorrowerInformationTab={
              resolved.showCoBrokerBorrowerInformationTab
            }
            allowedLoanCategories={resolved.loanCategories}
            allowedLoanTypes={resolved.loanTypes}
            feeAgreementEnabled={resolved.feeAgreementEnabled}
            onPublicSubmitSuccess={() => setSubmitted(true)}
          />
        ) : (
          <LoanApplication
            key="US"
            embedded
            publicEmbed
            brokerOrgId={resolved.brokerOrgId}
            publicLinkRef={resolved.ref}
            publicSourcePortal={
              (resolved.sourcePortal?.toLowerCase() as any) || null
            }
            showCoBrokerBorrowerInformationTab={
              resolved.showCoBrokerBorrowerInformationTab
            }
            allowedLoanCategories={resolved.loanCategories}
            allowedLoanTypes={resolved.loanTypes}
            feeAgreementEnabled={resolved.feeAgreementEnabled}
            onPublicSubmitSuccess={() => setSubmitted(true)}
          />
        )}
      </div>
    </div>
  );
}
