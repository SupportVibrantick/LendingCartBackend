import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FiCheck, FiPackage, FiX } from "react-icons/fi";
import { getPackageCodeLabel } from "../../lib/packageDisplay";
import {
  assignSubscription,
  fetchPackages,
  formatPrice,
  type BillingCycle,
  type BrokerOption,
  type SubscriptionPackage,
} from "../../lib/subscriptionApi";
import { filterControlClass } from "./SubscriptionUi";

const flatPrimaryBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-60";
const flatSecondaryBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-white px-4 text-sm font-semibold text-text-secondary transition hover:bg-surface disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800";

function packageTierTone(code?: string | null) {
  const c = String(code || "").toUpperCase();
  if (c === "ELITE") {
    return {
      ring: "ring-[#0B3A63] border-[#0B3A63]",
      badge: "bg-[#0B3A63] text-white",
      soft: "bg-[#0B3A63]/8 text-[#0B3A63]",
    };
  }
  if (c === "PRO") {
    return {
      ring: "ring-[#18B6B4] border-[#18B6B4]",
      badge: "bg-[#18B6B4] text-white",
      soft: "bg-[#18B6B4]/10 text-[#0B6B69]",
    };
  }
  return {
    ring: "ring-[#4C78F5] border-[#4C78F5]",
    badge: "bg-[#4C78F5] text-white",
    soft: "bg-[#4C78F5]/10 text-[#4C78F5]",
  };
}

type Props = {
  broker: BrokerOption;
  onClose: () => void;
  onAssigned?: () => void;
};

export default function AssignSubscriptionModal({
  broker,
  onClose,
  onAssigned,
}: Props) {
  const [packages, setPackages] = useState<SubscriptionPackage[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [form, setForm] = useState({
    packageId: "",
    billingCycle: "MONTHLY" as BillingCycle,
    trialDays: "0",
    notes: "",
    generateInvoice: false,
  });

  useEffect(() => {
    let cancelled = false;
    setLoadingPackages(true);
    fetchPackages({ limit: 50, isActive: true })
      .then((json) => {
        if (cancelled) return;
        if (!json.success) {
          toast.error(json.message || "Failed to load packages");
          return;
        }
        const list = json.data || [];
        setPackages(list);
        setForm((prev) => ({
          ...prev,
          packageId: prev.packageId || list[0]?.id || "",
        }));
      })
      .catch(() => {
        if (!cancelled) toast.error("Failed to load packages");
      })
      .finally(() => {
        if (!cancelled) setLoadingPackages(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedPkg = packages.find((p) => p.id === form.packageId);
  const assignPrice = useMemo(() => {
    if (!selectedPkg) return null;
    return form.billingCycle === "YEARLY"
      ? selectedPkg.priceYearly
      : selectedPkg.priceMonthly;
  }, [form.billingCycle, selectedPkg]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broker.id || !form.packageId) {
      toast.error("Organization and package are required");
      return;
    }
    try {
      setAssigning(true);
      const json = await assignSubscription({
        organizationId: broker.id,
        packageId: form.packageId,
        billingCycle: form.billingCycle,
        trialDays: Number(form.trialDays) || 0,
        notes: form.notes || undefined,
        generateInvoice: form.generateInvoice,
      });
      if (!json.success) {
        toast.error(json.message || "Assign failed");
        return;
      }
      toast.success("Subscription assigned");
      onAssigned?.();
      onClose();
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
      />
      <form
        onSubmit={handleAssign}
        className="relative flex max-h-[min(920px,92vh)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-br from-[#0B3A63] via-[#4C78F5] to-[#18B6B4] px-6 py-5 text-white dark:border-slate-800">
          <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-12 right-10 h-28 w-28 rounded-full bg-white/10" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                <FiPackage size={18} />
              </span>
              <div>
                <h2 className="text-lg font-bold tracking-tight">
                  Assign Subscription
                </h2>
                <p className="mt-0.5 text-xs text-white/75">
                  Grant a plan to this broker organization.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-white/80 transition hover:bg-white/15 hover:text-white"
              aria-label="Close dialog"
            >
              <FiX size={18} />
            </button>
          </div>
        </div>

        <div className="space-y-5 overflow-y-auto px-6 py-5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Broker
            </label>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/60">
              <p className="font-semibold text-slate-900 dark:text-white">
                {broker.name}
              </p>
              {broker.email ? (
                <p className="mt-0.5 text-xs text-slate-500">{broker.email}</p>
              ) : null}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Package
            </label>
            {loadingPackages ? (
              <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700">
                Loading packages…
              </p>
            ) : packages.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700">
                No active packages available.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-3">
                {packages.map((pkg) => {
                  const selected = form.packageId === pkg.id;
                  const tone = packageTierTone(pkg.code);
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({ ...f, packageId: pkg.id }))
                      }
                      className={`relative rounded-2xl border px-3 py-3 text-left transition ${
                        selected
                          ? `${tone.ring} ring-2 bg-white dark:bg-slate-800`
                          : "border-slate-200 bg-slate-50/80 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/40"
                      }`}
                    >
                      {selected ? (
                        <span
                          className={`absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full ${tone.badge}`}
                        >
                          <FiCheck size={11} strokeWidth={3} />
                        </span>
                      ) : null}
                      <span
                        className={`inline-flex rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${tone.soft}`}
                      >
                        {getPackageCodeLabel(pkg.code)}
                      </span>
                      <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                        {pkg.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatPrice(pkg.priceMonthly)}
                        <span className="text-slate-400">/mo</span>
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Billing cycle
            </label>
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
              {(["MONTHLY", "YEARLY"] as BillingCycle[]).map((cycle) => {
                const active = form.billingCycle === cycle;
                return (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() =>
                      setForm((f) => ({ ...f, billingCycle: cycle }))
                    }
                    className={`rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      active
                        ? "bg-white text-[#4C78F5] dark:bg-slate-900 dark:text-[#5BA3D9]"
                        : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                    }`}
                  >
                    {cycle === "YEARLY" ? "Yearly" : "Monthly"}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Trial days
              </label>
              <input
                type="number"
                min="0"
                value={form.trialDays}
                onChange={(e) =>
                  setForm((f) => ({ ...f, trialDays: e.target.value }))
                }
                className={`w-full ${filterControlClass}`}
              />
            </div>
            <div className="flex flex-col justify-end">
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800/50">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Price
                </p>
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  {assignPrice != null ? formatPrice(assignPrice) : "—"}
                  <span className="ml-1 text-xs font-medium text-slate-400">
                    /{form.billingCycle === "YEARLY" ? "yr" : "mo"}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Notes{" "}
              <span className="font-normal normal-case tracking-normal">
                (optional)
              </span>
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Internal note for this assignment..."
              className={`w-full resize-none ${filterControlClass}`}
            />
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 px-3.5 py-3 dark:border-slate-700 dark:bg-slate-800/40">
            <input
              type="checkbox"
              checked={form.generateInvoice}
              onChange={(e) =>
                setForm((f) => ({ ...f, generateInvoice: e.target.checked }))
              }
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#4C78F5] focus:ring-[#4C78F5]"
            />
            <span>
              <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">
                Generate invoice
              </span>
              <span className="mt-0.5 block text-xs text-slate-500">
                Create a billing invoice when this plan is assigned.
              </span>
            </span>
          </label>
        </div>

        <div className="flex gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-4 dark:border-slate-800 dark:bg-slate-900/80">
          <button type="button" onClick={onClose} className={`flex-1 ${flatSecondaryBtn}`}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={assigning || loadingPackages || !form.packageId}
            className={`flex-1 ${flatPrimaryBtn}`}
          >
            {assigning ? "Assigning..." : "Assign plan"}
          </button>
        </div>
      </form>
    </div>
  );
}
