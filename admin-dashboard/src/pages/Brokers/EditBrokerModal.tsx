import React, { useEffect, useState } from "react";
import {
  Building2,
  Briefcase,
  Pencil,
  X,
  UserRound,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import {
  LO_US_STATES,
  formatLoPhone,
  formatLoZip,
  normalizeLoWebsiteUrl,
  stripLoWebsitePrefix,
} from "../../lib/brokerLoanOfficerForm";
import type { BrokerAdminProfile } from "../../lib/brokerDetailApi";

export type Broker = {
  id: string;
  name: string;
  email: string;
  phone: string;

  adminId?: string;
  adminFirstName?: string;
  adminLastName?: string;
  adminEmail?: string;
  adminPhone?: string;
  adminPassword?: string;
  adminStatus?: string;
  adminProfile?: BrokerAdminProfile | null;

  status?: string;
  createdAt?: string;
};

type Props = {
  isOpen: boolean;
  broker: Broker | null;
  onClose: () => void;
  onSave: (updated: Broker) => void;
};

const inputClass =
  "h-10 w-full rounded-xl border border-border bg-white px-3 text-sm text-text-primary outline-none transition placeholder:text-text-secondary/60 focus:border-brand-500/60 focus:ring-2 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

function Field({
  label,
  required,
  error,
  hint,
  className = "",
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-semibold text-text-primary dark:text-slate-200">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </span>
      {children}
      {error ? (
        <p className="mt-1 text-xs font-medium text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-text-secondary">{hint}</p>
      ) : null}
    </label>
  );
}

function Section({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
          {icon}
        </span>
        <div>
          <h3 className="text-sm font-semibold text-text-primary dark:text-white">
            {title}
          </h3>
          {subtitle ? (
            <p className="text-xs text-text-secondary">{subtitle}</p>
          ) : null}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function formatUSPhone(value: string) {
  const numbers = value.replace(/\D/g, "").slice(0, 10);
  if (numbers.length <= 3) return numbers;
  if (numbers.length <= 6) {
    return `(${numbers.slice(0, 3)}) ${numbers.slice(3)}`;
  }
  return `(${numbers.slice(0, 3)}) ${numbers.slice(3, 6)}-${numbers.slice(6)}`;
}

export default function EditBrokerModal({ isOpen, broker, onClose, onSave }: Props) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    adminId: "",
    adminStatus: "",
    adminFirstName: "",
    adminLastName: "",
    adminEmail: "",
    adminPhone: "",
    adminPassword: "",
    company: "",
    licenseNumber: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    website: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (broker) {
      const profile = broker.adminProfile;
      setForm({
        name: broker.name || "",
        email: broker.email || "",
        phone: broker.phone || "",
        adminId: broker.adminId || "",
        adminStatus: broker.adminStatus || "",
        adminFirstName: broker.adminFirstName || "",
        adminLastName: broker.adminLastName || "",
        adminEmail: broker.adminEmail || "",
        adminPhone: broker.adminPhone ? formatLoPhone(broker.adminPhone) : "",
        adminPassword: "",
        company: profile?.company || "",
        licenseNumber: profile?.licenseNumber || "",
        address: profile?.address || "",
        city: profile?.city || "",
        state: profile?.state || "",
        zipCode: profile?.zipCode || "",
        website: stripLoWebsitePrefix(profile?.website),
      });
      setErrors({});
      setError(null);
      setShowPassword(false);
    }
  }, [broker]);

  if (!isOpen) return null;

  const clearError = (key: string) => {
    setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const usPhoneRegex = /^(?:\+1\s?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}$/;
    const nameRegex = /^[A-Za-z\s'-]+$/;
    const licenseRegex = /^[A-Za-z0-9-]{4,20}$/;
    const zipRegex = /^\d{5}(-\d{4})?$/;

    if (!form.name.trim()) {
      newErrors.name = "Organization name is required.";
    } else if (form.name.trim().length < 2) {
      newErrors.name = "Minimum 2 characters required.";
    }

    if (!form.email.trim()) {
      newErrors.email = "Organization email is required.";
    } else if (!emailRegex.test(form.email.trim())) {
      newErrors.email = "Enter a valid email address.";
    }

    if (!form.phone.trim()) {
      newErrors.phone = "Organization phone is required.";
    } else if (!usPhoneRegex.test(form.phone.trim())) {
      newErrors.phone = "Enter valid US phone number.";
    }

    if (!form.adminFirstName.trim()) {
      newErrors.adminFirstName = "First name is required.";
    } else if (!nameRegex.test(form.adminFirstName.trim())) {
      newErrors.adminFirstName = "Only letters allowed.";
    }

    if (!form.adminLastName.trim()) {
      newErrors.adminLastName = "Last name is required.";
    } else if (!nameRegex.test(form.adminLastName.trim())) {
      newErrors.adminLastName = "Only letters allowed.";
    }

    if (!form.adminEmail.trim()) {
      newErrors.adminEmail = "Admin email is required.";
    } else if (!emailRegex.test(form.adminEmail.trim())) {
      newErrors.adminEmail = "Enter a valid email address.";
    }

    if (form.adminPhone.trim() && !usPhoneRegex.test(form.adminPhone.trim())) {
      newErrors.adminPhone = "Enter valid US phone number.";
    }

    if (form.licenseNumber.trim() && !licenseRegex.test(form.licenseNumber.trim())) {
      newErrors.licenseNumber = "License must be 4–20 alphanumeric characters.";
    }

    if (form.zipCode.trim() && !zipRegex.test(form.zipCode.trim())) {
      newErrors.zipCode = "Enter valid US ZIP.";
    }

    if (form.website.trim() && !normalizeLoWebsiteUrl(form.website)) {
      newErrors.website = "Enter a valid website URL.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);

    if (!validateForm()) return;

    setSaving(true);

    try {
      const normalizedWebsite = form.website.trim()
        ? normalizeLoWebsiteUrl(form.website)
        : "";

      const updated: Broker = {
        id: broker!.id,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.replace(/\D/g, ""),
        adminId: form.adminId,
        adminStatus: form.adminStatus,
        adminFirstName: form.adminFirstName.trim(),
        adminLastName: form.adminLastName.trim(),
        adminEmail: form.adminEmail.trim(),
        adminPhone: form.adminPhone.replace(/\D/g, ""),
        adminPassword: form.adminPassword.trim(),
        adminProfile: {
          company: form.company.trim() || null,
          licenseNumber: form.licenseNumber.trim() || null,
          address: form.address.trim() || null,
          city: form.city.trim() || null,
          state: form.state.trim() || null,
          zipCode: form.zipCode.trim() || null,
          website: normalizedWebsite || null,
        },
        status: broker?.status,
        createdAt: broker!.createdAt,
      };

      await onSave(updated);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const fieldErrorClass = (key: string) =>
    errors[key]
      ? "!border-red-500 focus:!border-red-500 focus:!ring-red-500/15"
      : "";

  return (
    <div className="fixed inset-0 z-[99999999] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-surface dark:border-slate-700 dark:bg-slate-950">
        <div className="flex items-center justify-between gap-4 border-b border-border bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-white">
              <Pencil size={18} />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-500">
                Broker Database
              </p>
              <h2 className="text-lg font-semibold leading-tight text-text-primary dark:text-white">
                Edit Broker
              </h2>
              <p className="text-[13px] text-text-secondary">
                Update organization, primary admin and professional details.
              </p>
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

        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <Section
              icon={<Building2 size={16} />}
              title="Organization"
              subtitle="Company contact information"
            >
              <Field
                label="Organization name"
                required
                error={errors.name}
                className="sm:col-span-2"
              >
                <input
                  value={form.name}
                  onChange={(e) => {
                    setForm({ ...form, name: e.target.value });
                    clearError("name");
                  }}
                  className={`${inputClass} ${fieldErrorClass("name")}`}
                  autoFocus
                />
              </Field>
              <Field label="Email" required error={errors.email}>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => {
                    setForm({ ...form, email: e.target.value });
                    clearError("email");
                  }}
                  className={`${inputClass} ${fieldErrorClass("email")}`}
                />
              </Field>
              <Field label="Phone" required error={errors.phone}>
                <input
                  value={form.phone}
                  onChange={(e) => {
                    setForm({ ...form, phone: formatUSPhone(e.target.value) });
                    clearError("phone");
                  }}
                  placeholder="(123) 456-7890"
                  className={`${inputClass} ${fieldErrorClass("phone")}`}
                />
              </Field>
            </Section>

            <Section
              icon={<UserRound size={16} />}
              title="Primary admin"
              subtitle="Main login for this broker organization"
            >
              <Field label="First name" required error={errors.adminFirstName}>
                <input
                  value={form.adminFirstName}
                  onChange={(e) => {
                    setForm({ ...form, adminFirstName: e.target.value });
                    clearError("adminFirstName");
                  }}
                  className={`${inputClass} ${fieldErrorClass("adminFirstName")}`}
                />
              </Field>
              <Field label="Last name" required error={errors.adminLastName}>
                <input
                  value={form.adminLastName}
                  onChange={(e) => {
                    setForm({ ...form, adminLastName: e.target.value });
                    clearError("adminLastName");
                  }}
                  className={`${inputClass} ${fieldErrorClass("adminLastName")}`}
                />
              </Field>
              <Field label="Email" required error={errors.adminEmail}>
                <input
                  type="email"
                  value={form.adminEmail}
                  onChange={(e) => {
                    setForm({ ...form, adminEmail: e.target.value });
                    clearError("adminEmail");
                  }}
                  className={`${inputClass} ${fieldErrorClass("adminEmail")}`}
                />
              </Field>
              <Field label="Phone" error={errors.adminPhone}>
                <input
                  type="tel"
                  value={form.adminPhone}
                  onChange={(e) => {
                    setForm({ ...form, adminPhone: formatLoPhone(e.target.value) });
                    clearError("adminPhone");
                  }}
                  placeholder="123-456-7890"
                  className={`${inputClass} ${fieldErrorClass("adminPhone")}`}
                />
              </Field>
              <Field
                label="Password (optional)"
                hint="Leave blank to keep the current password."
                className="sm:col-span-2"
              >
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={form.adminPassword}
                    onChange={(e) =>
                      setForm({ ...form, adminPassword: e.target.value })
                    }
                    className={`${inputClass} pr-11`}
                    placeholder="Enter a new password"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface hover:text-text-primary"
                  >
                    {showPassword ? <Eye size={16} /> : <EyeOff size={16} />}
                  </button>
                </div>
              </Field>
            </Section>

            <Section
              icon={<Briefcase size={16} />}
              title="Professional information"
              subtitle="Optional company and license details"
            >
              <Field label="Company" className="sm:col-span-2">
                <input
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="License number" error={errors.licenseNumber}>
                <input
                  value={form.licenseNumber}
                  onChange={(e) => {
                    setForm({ ...form, licenseNumber: e.target.value });
                    clearError("licenseNumber");
                  }}
                  className={`${inputClass} ${fieldErrorClass("licenseNumber")}`}
                />
              </Field>
              <Field label="Website" error={errors.website}>
                <input
                  value={form.website}
                  onChange={(e) => {
                    setForm({ ...form, website: e.target.value });
                    clearError("website");
                  }}
                  placeholder="example.com"
                  className={`${inputClass} ${fieldErrorClass("website")}`}
                />
              </Field>
              <Field label="Street address" className="sm:col-span-2">
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:col-span-2 sm:grid-cols-3">
                <Field label="City">
                  <input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label="State">
                  <select
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Select state</option>
                    {LO_US_STATES.map((state) => (
                      <option key={state.code} value={state.code}>
                        {state.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="ZIP code" error={errors.zipCode}>
                  <input
                    value={form.zipCode}
                    onChange={(e) => {
                      setForm({ ...form, zipCode: formatLoZip(e.target.value) });
                      clearError("zipCode");
                    }}
                    placeholder="12345"
                    className={`${inputClass} ${fieldErrorClass("zipCode")}`}
                  />
                </Field>
              </div>
            </Section>

            {error && (
              <p className="rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-sm text-red-600 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-400">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-xl border border-border bg-white px-4 text-sm font-semibold text-text-primary transition hover:bg-surface dark:border-slate-700 dark:bg-slate-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-60"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : null}
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
