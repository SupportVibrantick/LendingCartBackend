import type { ReactNode } from "react";
import { FiMail, FiPhone } from "react-icons/fi";
import { StatusBadge } from "./SubscriptionUi";
import { getPackageCodeLabel } from "../../lib/packageDisplay";

type Org = {
  name: string;
  email?: string | null;
  phone?: string | null;
};

type Props = {
  organization: Org;
  packageCode?: string;
  subscriptionStatus?: string | null;
  eyebrow?: string;
  actions?: ReactNode;
};

function tierChip(code?: string) {
  const c = String(code || "").toUpperCase();
  if (c === "ELITE") return "bg-amber-50 text-amber-700 ring-amber-200";
  if (c === "PRO") return "bg-brand-50 text-brand-700 ring-brand-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}

const contactChip =
  "inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1 text-xs font-medium text-text-secondary";

export default function SubscriberPageHeader({
  organization,
  packageCode,
  subscriptionStatus,
  eyebrow = "Subscriber",
  actions,
}: Props) {
  return (
    <div className="mb-4 rounded-2xl border border-border bg-white p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-base font-bold text-brand-600">
            {initials(organization.name)}
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-brand-500">
              {eyebrow}
            </p>
            <h1 className="ds-page-title truncate">{organization.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {organization.email ? (
                <span className={contactChip}>
                  <FiMail size={12} className="shrink-0 text-brand-500" />
                  <span className="truncate">{organization.email}</span>
                </span>
              ) : null}
              {organization.phone ? (
                <span className={contactChip}>
                  <FiPhone size={12} className="shrink-0 text-brand-500" />
                  {organization.phone}
                </span>
              ) : null}
              {packageCode ? (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${tierChip(packageCode)}`}
                >
                  {getPackageCodeLabel(packageCode)}
                </span>
              ) : null}
              {subscriptionStatus ? (
                <StatusBadge status={subscriptionStatus} />
              ) : (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold italic text-slate-500 ring-1 ring-inset ring-slate-200">
                  No plan
                </span>
              )}
            </div>
          </div>
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}
