import type React from "react";
import {
  Building2,
  Mail,
  MapPin,
  Phone,
  StickyNote,
  X,
} from "lucide-react";
import type { BrokerContact } from "../../lib/brokerDetailApi";

type Props = {
  contact: BrokerContact;
  onClose: () => void;
  formatContactType: (value?: string | null) => string;
  formatDate: (value?: string | null) => string;
};

function Field({
  label,
  value,
  href,
}: {
  label: string;
  value?: React.ReactNode;
  href?: string;
}) {
  const empty = value === undefined || value === null || value === "" || value === "—";
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
        {label}
      </p>
      <div className="mt-1.5 break-words text-[13px] font-semibold text-text-primary dark:text-slate-100">
        {empty ? (
          <span className="text-xs font-medium italic text-text-secondary/70">
            Not provided
          </span>
        ) : href ? (
          <a
            href={href}
            target={href.startsWith("http") ? "_blank" : undefined}
            rel="noopener noreferrer"
            className="text-brand-600 hover:underline"
          >
            {value}
          </a>
        ) : (
          value
        )}
      </div>
    </div>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
          {icon}
        </span>
        <h4 className="text-sm font-semibold text-text-primary dark:text-white">
          {title}
        </h4>
      </div>
      <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function websiteHref(url?: string | null) {
  if (!url) return undefined;
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

export default function ViewBrokerContactModal({
  contact,
  onClose,
  formatContactType,
  formatDate,
}: Props) {
  const fullName =
    [contact.firstName, contact.lastName].filter(Boolean).join(" ") ||
    contact.companyName ||
    "Contact";
  const typeLabel = formatContactType(contact.contactType);

  return (
    <div className="fixed inset-0 z-[999999999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-surface dark:border-slate-700 dark:bg-slate-950">
        <div className="flex items-start justify-between gap-4 border-b border-border bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-500 text-lg font-semibold uppercase text-white">
              {fullName.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-500">
                Contact Details
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-lg font-semibold leading-tight text-text-primary dark:text-white">
                  {fullName}
                </h3>
                {typeLabel !== "—" ? (
                  <span className="inline-flex items-center rounded-full border border-brand-100 bg-brand-25 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
                    {typeLabel}
                  </span>
                ) : null}
              </div>
              {contact.companyName ? (
                <p className="truncate text-[13px] text-text-secondary">
                  {contact.companyName}
                </p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-white text-text-secondary transition hover:bg-surface hover:text-text-primary dark:border-slate-700 dark:bg-slate-900"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <Section icon={<Mail size={16} />} title="Contact information">
            <Field label="First name" value={contact.firstName} />
            <Field label="Last name" value={contact.lastName} />
            <Field
              label="Email"
              value={contact.email}
              href={contact.email ? `mailto:${contact.email}` : undefined}
            />
            <Field
              label="Website"
              value={contact.website}
              href={websiteHref(contact.website)}
            />
          </Section>

          <Section icon={<Phone size={16} />} title="Phone numbers">
            <Field label="Phone" value={contact.phone} href={contact.phone ? `tel:${contact.phone}` : undefined} />
            <Field label="Cell" value={contact.cellNumber} href={contact.cellNumber ? `tel:${contact.cellNumber}` : undefined} />
            <Field label="Toll free" value={contact.tollFree} />
            <Field label="Fax" value={contact.faxNumber} />
          </Section>

          <Section icon={<Building2 size={16} />} title="Company">
            <Field label="Company" value={contact.companyName} />
            <Field label="Entity type" value={contact.entityType} />
            <Field label="State of formation" value={contact.stateOfFormation} />
          </Section>

          <Section icon={<MapPin size={16} />} title="Location">
            <div className="sm:col-span-2">
              <Field label="Address" value={contact.address} />
            </div>
            <Field label="City" value={contact.city} />
            <Field label="State" value={contact.state} />
            <Field label="ZIP code" value={contact.zipCode} />
          </Section>

          <Section icon={<StickyNote size={16} />} title="Notes">
            <div className="sm:col-span-2">
              <Field label="Description" value={contact.description} />
            </div>
          </Section>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[13px] text-text-secondary">
            Added{" "}
            <span className="font-semibold text-text-primary">
              {formatDate(contact.createdAt)}
            </span>
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center rounded-xl border border-border bg-white px-5 text-sm font-semibold text-text-primary transition hover:bg-surface dark:border-slate-700 dark:bg-slate-900"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
