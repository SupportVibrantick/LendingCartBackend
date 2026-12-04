import type { ReactNode } from "react";
import { FiChevronLeft, FiChevronRight, FiSearch, FiX } from "react-icons/fi";
import { STATUS_COLORS } from "../../lib/subscriptionApi";

/** Tailwind override so `.ds-table` headers match the brand-tinted table style. */
export const SUBSCRIPTION_TABLE_TH =
  "[&_th]:bg-brand-25! [&_thead]:bg-brand-25! [&_th]:text-brand-700!";

export function SubscriptionPageShell({ children }: { children: ReactNode }) {
  return (
    <div className="w-full min-w-0 text-text-primary dark:text-slate-100">
      {children}
    </div>
  );
}

export function SubscriptionPageHeader({
  title,
  description,
  actions,
}: {
  /** Kept for backwards compatibility with older pages; no longer rendered. */
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="ds-page-title">{title}</h1>
        {description ? <p className="ds-page-subtitle">{description}</p> : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

type KpiTone = "brand" | "success" | "warning" | "neutral" | "sky";

const KPI_TONES: Record<KpiTone, string> = {
  brand: "bg-brand-50 text-brand-600",
  success: "bg-emerald-50 text-emerald-600",
  warning: "bg-amber-50 text-amber-600",
  sky: "bg-sky-50 text-sky-600",
  neutral: "bg-slate-100 text-slate-600",
};

/** Compact KPI card — same look as the Loan Pipeline KPI row. */
export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "brand",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: ReactNode;
  tone?: KpiTone;
}) {
  return (
    <div className="rounded-xl border border-border bg-white px-3.5 py-3 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
            {label}
          </p>
          <p className="mt-1 truncate text-xl font-bold tabular-nums leading-none text-text-primary dark:text-white">
            {value}
          </p>
          {hint ? (
            <p className="mt-1 truncate text-[11px] text-text-secondary">{hint}</p>
          ) : null}
        </div>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${KPI_TONES[tone]}`}
        >
          {icon}
        </span>
      </div>
    </div>
  );
}

export function StatGrid({
  children,
  columns = 3,
}: {
  children: ReactNode;
  columns?: 3 | 4;
}) {
  return (
    <div
      className={`mb-4 grid grid-cols-2 gap-2.5 ${
        columns === 4 ? "md:grid-cols-4" : "md:grid-cols-3"
      }`}
    >
      {children}
    </div>
  );
}

export function StatusBadge({ status }: { status?: string | null }) {
  if (!status) {
    return (
      <span className="text-[12px] font-medium italic text-text-secondary/70">
        No status
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ring-current/20 ${
        STATUS_COLORS[status] ||
        "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-400"
      }`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-text-primary dark:text-slate-100">
        {title}
      </h3>
      {description ? (
        <p className="mx-auto mt-1.5 mb-4 max-w-md text-sm leading-relaxed text-text-secondary">
          {description}
        </p>
      ) : null}
      {action}
    </div>
  );
}

export function TableSkeleton({
  columns,
  rows = 6,
}: {
  columns: number;
  rows?: number;
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <tr key={rowIdx}>
          {Array.from({ length: columns }).map((__, colIdx) => (
            <td key={colIdx}>
              <div className="h-4 w-full max-w-[9rem] animate-pulse rounded bg-surface dark:bg-slate-800" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/** Empty-table row used inside `<tbody>`. */
export function TableEmptyRow({
  colSpan,
  icon,
  title,
  description,
}: {
  colSpan: number;
  icon: ReactNode;
  title: string;
  description?: string;
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-6 py-14 text-center">
        <div className="mx-auto flex max-w-sm flex-col items-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
            {icon}
          </div>
          <h3 className="text-sm font-semibold text-text-primary dark:text-slate-100">
            {title}
          </h3>
          {description ? (
            <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
              {description}
            </p>
          ) : null}
        </div>
      </td>
    </tr>
  );
}

/** Table + toolbar card wrapper. */
export function TableCard({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-white dark:border-slate-700 dark:bg-slate-900">
      {children}
    </div>
  );
}

export function PaginationBar({
  page,
  totalPages,
  total,
  noun = "items",
  limit,
  onPageChange,
  embedded = false,
}: {
  page: number;
  totalPages: number;
  total: number;
  noun?: string;
  limit?: number;
  onPageChange: (page: number) => void;
  /** Render as the footer of a TableCard (no top margin, top border). */
  embedded?: boolean;
}) {
  if (totalPages <= 1) return null;

  const showRange = typeof limit === "number" && limit > 0;

  return (
    <div
      className={`flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between ${
        embedded
          ? "border-t border-border px-4 py-3.5 sm:px-5 dark:border-slate-800"
          : "mt-4"
      }`}
    >
      <p className="text-xs text-text-secondary">
        {showRange ? (
          <>
            Showing{" "}
            <span className="font-semibold text-text-primary dark:text-white">
              {(page - 1) * limit + 1}–{Math.min(page * limit, total)}
            </span>{" "}
            of {total} {noun}
          </>
        ) : (
          <>
            Page{" "}
            <span className="font-semibold text-text-primary dark:text-white">
              {page}
            </span>{" "}
            of {totalPages} · {total} {noun}
          </>
        )}
      </p>
      <div className="flex items-center gap-2">
        <span className="hidden text-xs text-text-secondary sm:inline">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="ds-btn-secondary inline-flex h-9 items-center gap-1 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-40"
        >
          <FiChevronLeft size={14} />
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="ds-btn-primary inline-flex h-9 items-center gap-1 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <FiChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

export function FilterBar({
  children,
  embedded = false,
}: {
  children: ReactNode;
  /** Render as the toolbar row of a TableCard. */
  embedded?: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-2.5 lg:flex-row lg:items-center ${
        embedded
          ? "border-b border-border px-4 py-3.5 sm:px-5 dark:border-slate-800"
          : "mb-4"
      }`}
    >
      {children}
    </div>
  );
}

/** Search input with leading icon + clear button. */
export function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="group relative w-full lg:max-w-md lg:flex-1">
      <FiSearch
        size={16}
        className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500"
      />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-xl border border-border bg-white py-2 pr-9 pl-10 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/70 focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-text-secondary hover:bg-surface hover:text-text-primary"
          aria-label="Clear search"
        >
          <FiX size={14} />
        </button>
      ) : null}
    </div>
  );
}

export const filterControlClass =
  "rounded-xl border border-border bg-white px-3 py-2.5 text-sm text-text-primary outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

/** Same as `filterControlClass`, with a fixed height for toolbar selects. */
export const toolbarSelectClass = `h-10 cursor-pointer ${filterControlClass} py-0 font-medium`;

export const primaryBtnClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 active:scale-[0.98] disabled:opacity-60";

export const secondaryBtnClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-semibold text-text-secondary transition hover:bg-surface disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800";
