import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  Calendar,
  Camera,
  Check,
  Crown,
  Gem,
  Home,
  Mail,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
  User,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import PageMeta from "../components/common/PageMeta";
import { useAdminPermissions } from "../context/AdminPermissionsContext";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_DISPLAY_RE = /^\d{3}-\d{3}-\d{4}$/;

type AdminProfile = {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  profileImage?: string | null;
  status?: string;
  dbRoles?: string[];
  lastLoginAt?: string | null;
  createdAt?: string;
  hasFullAccess?: boolean;
};

function formatRole(role?: string) {
  if (!role) return "Admin";
  return role.replace(/_/g, " ").toUpperCase();
}

function formatLastLogin(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const day = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${day} • ${time}`;
}

function phoneDigits(value?: string | null) {
  return String(value || "")
    .replace(/\D/g, "")
    .replace(/^1(?=\d{10})/, "")
    .slice(0, 10);
}

function formatUsPhoneDisplay(value?: string | null) {
  const digits = phoneDigits(value);
  if (!digits) return "";
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function validateLoginEmail(value: string) {
  const email = value.trim();
  if (!email) return "Login email is required";
  if (!EMAIL_RE.test(email)) return "Enter a valid login email address";
  return "";
}

function validatePhone(value: string) {
  const digits = phoneDigits(value);
  if (!digits) return "";
  if (digits.length !== 10 || !PHONE_DISPLAY_RE.test(formatUsPhoneDisplay(digits))) {
    return "Enter a complete US phone (222-222-2222)";
  }
  return "";
}

function buildAvatarUrl(profileImage?: string | null) {
  if (!profileImage) return null;
  if (/^https?:\/\//i.test(profileImage)) return profileImage;
  return `${API_BASE}${profileImage.startsWith("/") ? "" : "/"}${profileImage}`;
}

function initialsFrom(firstName?: string | null, lastName?: string | null, email?: string | null) {
  const first = String(firstName || "").trim();
  const last = String(lastName || "").trim();
  if (first || last) {
    return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase() || "A";
  }
  return String(email || "A").charAt(0).toUpperCase();
}

function syncAdminSession(user: Partial<AdminProfile>) {
  try {
    const raw = sessionStorage.getItem("admin_user");
    const existing = raw ? JSON.parse(raw) : {};
    const merged = { ...existing, ...user };
    sessionStorage.setItem("admin_user", JSON.stringify(merged));

    const name = `${merged.firstName ?? ""} ${merged.lastName ?? ""}`.trim();
    if (name) sessionStorage.setItem("admin_user_name", name);
    if (merged.email) sessionStorage.setItem("admin_user_email", merged.email);

    window.dispatchEvent(
      new CustomEvent("admin-profile-updated", { detail: merged }),
    );
  } catch {
    /* ignore */
  }
}

export default function UserProfiles() {
  const { hasFullAccess } = useAdminPermissions();
  const [user, setUser] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [emailError, setEmailError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [profileImage, setProfileImage] = useState<File | null>(null);
  const [removeProfileImage, setRemoveProfileImage] = useState(false);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);

  const loadProfile = useCallback(async () => {
    const token = sessionStorage.getItem("admin_token");
    if (!token) return;

    try {
      const res = await fetch(`${API_BASE}/admin/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok || !json.user) {
        throw new Error(json.message || "Failed to load profile");
      }

      setUser(json.user);
      setFirstName(json.user.firstName || "");
      setLastName(json.user.lastName || "");
      setEmail(json.user.email || "");
      setPhone(formatUsPhoneDisplay(json.user.phone));
      setEmailError("");
      setPhoneError("");
      setAvatarLoadFailed(false);
      syncAdminSession(json.user);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Unable to load profile");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [user?.profileImage]);

  const displayName = `${firstName || user?.firstName || ""} ${lastName || user?.lastName || ""}`.trim();
  const roleLabel = formatRole(user?.dbRoles?.[0]);
  const accessLabel = user?.hasFullAccess ?? hasFullAccess ? "Full Access" : "Custom Access";
  const initials = initialsFrom(
    firstName || user?.firstName,
    lastName || user?.lastName,
    email || user?.email,
  );
  const isActive = user?.status === "ACTIVE";

  const isChanged =
    firstName !== (user?.firstName || "") ||
    lastName !== (user?.lastName || "") ||
    email.trim().toLowerCase() !== String(user?.email || "").trim().toLowerCase() ||
    formatUsPhoneDisplay(phone) !== formatUsPhoneDisplay(user?.phone) ||
    Boolean(profileImage) ||
    removeProfileImage;

  const hasSavedProfileImage = Boolean(user?.profileImage) && !removeProfileImage;
  const canRemovePhoto = Boolean(profileImage) || hasSavedProfileImage;

  const remoteAvatarSrc =
    removeProfileImage || avatarLoadFailed
      ? null
      : buildAvatarUrl(user?.profileImage);
  const remoteAvatarSrcFresh = remoteAvatarSrc
    ? `${remoteAvatarSrc}${remoteAvatarSrc.includes("?") ? "&" : "?"}v=${encodeURIComponent(user?.profileImage || "")}`
    : null;

  const previewUrl = useMemo(
    () => (profileImage ? URL.createObjectURL(profileImage) : null),
    [profileImage],
  );

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const avatarSrc = previewUrl || remoteAvatarSrcFresh;

  const handleSave = async () => {
    if (!firstName.trim()) {
      toast.error("First name is required");
      return;
    }

    const nextEmailError = validateLoginEmail(email);
    const nextPhoneError = validatePhone(phone);
    setEmailError(nextEmailError);
    setPhoneError(nextPhoneError);
    if (nextEmailError || nextPhoneError) {
      toast.error(nextEmailError || nextPhoneError);
      return;
    }

    const formData = new FormData();
    formData.append("firstName", firstName.trim());
    formData.append("lastName", lastName.trim());
    formData.append("email", email.trim().toLowerCase());
    formData.append("phone", formatUsPhoneDisplay(phone));
    if (profileImage) {
      formData.append("profileImage", profileImage);
    } else if (removeProfileImage) {
      formData.append("removeProfileImage", "true");
    }

    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/admin/auth/update/profile`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${sessionStorage.getItem("admin_token")}` },
        body: formData,
      });
      const json = await res.json();
      if (!res.ok || json.ok === false) {
        throw new Error(json.message || "Update failed");
      }

      const updated = {
        ...user,
        ...json.user,
        hasFullAccess: user?.hasFullAccess,
        dbRoles: user?.dbRoles,
        lastLoginAt: user?.lastLoginAt,
        createdAt: user?.createdAt,
      };
      setUser(updated);
      setFirstName(updated.firstName || "");
      setLastName(updated.lastName || "");
      setEmail(updated.email || "");
      setPhone(formatUsPhoneDisplay(updated.phone));
      syncAdminSession(updated);
      setEditing(false);
      setProfileImage(null);
      setRemoveProfileImage(false);
      setAvatarLoadFailed(false);
      toast.success(
        updated.email !== user?.email
          ? "Profile updated. Use the new email next time you sign in."
          : "Profile updated successfully",
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    setEditing(false);
    setProfileImage(null);
    setRemoveProfileImage(false);
    setAvatarLoadFailed(false);
    setFirstName(user?.firstName || "");
    setLastName(user?.lastName || "");
    setEmail(user?.email || "");
    setPhone(formatUsPhoneDisplay(user?.phone));
    setEmailError("");
    setPhoneError("");
  };

  if (loading) {
    return (
      <>
        <PageMeta title="Profile | Loan Automation Admin" description="Admin profile" />
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </>
    );
  }

  if (!user) {
    return (
      <>
        <PageMeta title="Profile | Loan Automation Admin" description="Admin profile" />
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-500">Unable to load profile. Please sign in again.</p>
        </div>
      </>
    );
  }

  return (
    <>
      <PageMeta title="Profile | Loan Automation Admin" description="Admin profile" />

      <div className="space-y-4 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3 px-1">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
              Profile
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Manage your account information and settings
            </p>
          </div>
          <nav className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 transition hover:text-[#4C78F5]"
            >
              <Home size={14} />
              Home
            </Link>
            <span className="text-slate-300">›</span>
            <span className="font-medium text-slate-700 dark:text-slate-200">Profile</span>
          </nav>
        </div>

        <section className="overflow-hidden rounded-[22px] bg-gradient-to-r from-[#0b4f86] via-[#0d6f8f] to-[#1aa3a0] px-5 py-5 text-white shadow-sm sm:px-7 sm:py-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <div className="relative shrink-0">
                <div className="flex h-[84px] w-[84px] items-center justify-center overflow-hidden rounded-full border-[3px] border-[#7ee7ff] bg-[#1b6fd1] text-2xl font-semibold shadow-inner">
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={displayName || "Admin"}
                      className="h-full w-full object-cover"
                      onError={() => setAvatarLoadFailed(true)}
                    />
                  ) : (
                    initials
                  )}
                </div>
                {editing && (
                  <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center rounded-full bg-black/50 text-xs text-white opacity-0 transition hover:opacity-100">
                    <Camera size={16} />
                    <span className="mt-1">Change</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setProfileImage(file);
                        setRemoveProfileImage(false);
                        setAvatarLoadFailed(false);
                      }}
                    />
                  </label>
                )}
                {editing && canRemovePhoto && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileImage(null);
                      setRemoveProfileImage(true);
                      setAvatarLoadFailed(false);
                    }}
                    className="absolute -bottom-1 -right-1 inline-flex items-center justify-center rounded-full border border-white bg-rose-500 p-1.5 text-white shadow-md transition hover:bg-rose-600"
                    title="Remove photo"
                    aria-label="Remove profile photo"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>

              <div className="min-w-0">
                <h2 className="truncate text-[26px] font-semibold leading-tight">
                  {displayName || "Admin User"}
                </h2>
                <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-white/90">
                  <span className="font-semibold tracking-wide">{roleLabel}</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                    {accessLabel}
                  </span>
                </p>
                <p className="mt-1.5 flex min-w-0 items-center gap-2 text-sm text-white/90">
                  <Mail size={14} className="shrink-0" />
                  <span className="truncate">{email || user.email}</span>
                </p>
                {editing && removeProfileImage && !profileImage && (
                  <p className="mt-2 text-xs font-medium text-amber-100">
                    Photo will be removed when you save.
                  </p>
                )}
              </div>
            </div>

            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-emerald-600 shadow-sm">
              <span className={`h-2 w-2 rounded-full ${isActive ? "bg-emerald-500" : "bg-slate-400"}`} />
              {isActive ? "Active Account" : user.status || "Unknown"}
            </span>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.9fr)]">
          <section className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e8f0ff] text-[#4C78F5]">
                  <User size={16} />
                </span>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Personal Information
                </h3>
              </div>
              <button
                type="button"
                onClick={() => (editing ? cancelEdit() : setEditing(true))}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                  editing
                    ? "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    : "border-[#4C78F5]/30 bg-white text-[#4C78F5] hover:bg-[#4C78F5]/5"
                }`}
              >
                {editing ? (
                  <>
                    <X size={15} /> Cancel
                  </>
                ) : (
                  <>
                    <Pencil size={15} /> Edit Profile
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <ProfileField
                label="First Name"
                value={firstName}
                editing={editing}
                onChange={setFirstName}
                icon={<User size={16} />}
              />
              <ProfileField
                label="Last Name"
                value={lastName}
                editing={editing}
                onChange={setLastName}
                icon={<User size={16} />}
              />
              <ProfileField
                label="Email Address"
                value={email}
                editing={editing}
                onChange={(value) => {
                  setEmail(value);
                  if (emailError) setEmailError(validateLoginEmail(value));
                }}
                onBlur={() => setEmailError(validateLoginEmail(email))}
                icon={<Mail size={16} />}
                type="email"
                error={editing ? emailError : ""}
                hint={editing ? "This is the email you use to sign in." : undefined}
              />
              <ProfileField
                label="Phone"
                value={editing ? phone : formatUsPhoneDisplay(phone) || "—"}
                editing={editing}
                onChange={(value) => {
                  const next = formatUsPhoneDisplay(value);
                  setPhone(next);
                  if (phoneError) setPhoneError(validatePhone(next));
                }}
                onBlur={() => setPhoneError(validatePhone(phone))}
                icon={<Phone size={16} />}
                type="tel"
                placeholder="222-222-2222"
                maxLength={12}
                error={editing ? phoneError : ""}
              />
            </div>
          </section>

          <section className="flex flex-col items-center justify-center rounded-[22px] border border-slate-200 bg-white px-6 py-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <AccountStatusArt />
            <h3 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
              Account Status
            </h3>
            <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-emerald-600">
              <span className={`h-2 w-2 rounded-full ${isActive ? "bg-emerald-500" : "bg-slate-400"}`} />
              {isActive ? "Active Account" : user.status || "Unknown"}
            </p>
            <p className="mt-3 max-w-[240px] text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              {isActive
                ? "Your account is active and has full access to all features."
                : "Your account is not currently active. Contact a platform owner if you need access restored."}
            </p>
          </section>
        </div>

        <section className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e8f0ff] text-[#4C78F5]">
              <ShieldCheck size={16} />
            </span>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Account Details
            </h3>
          </div>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="grid flex-1 grid-cols-1 gap-5 sm:grid-cols-3">
              <DetailStat
                label="Role"
                value={roleLabel}
                icon={<Crown size={18} />}
                iconClass="bg-amber-50 text-amber-500"
              />
              <DetailStat
                label="Last Login"
                value={formatLastLogin(user.lastLoginAt)}
                icon={<Calendar size={18} />}
                iconClass="bg-sky-50 text-sky-500"
              />
              <DetailStat
                label="Access Level"
                value={accessLabel}
                icon={<Gem size={18} />}
                iconClass="bg-violet-50 text-violet-500"
              />
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={!editing || saving || !isChanged}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#7ea6f7] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4C78F5] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {saving ? (
                "Saving..."
              ) : (
                <>
                  <Check size={16} /> Save Changes
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </>
  );
}

function ProfileField({
  label,
  value,
  editing,
  onChange,
  onBlur,
  icon,
  type = "text",
  placeholder,
  maxLength,
  error,
  hint,
}: {
  label: string;
  value: string;
  editing: boolean;
  onChange: (v: string) => void;
  onBlur?: () => void;
  icon: React.ReactNode;
  type?: string;
  placeholder?: string;
  maxLength?: number;
  error?: string;
  hint?: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-3.5 dark:border-slate-800 dark:bg-slate-950/40">
      <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e8f0ff] text-[#4C78F5]">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        {editing ? (
          <input
            type={type}
            value={value}
            placeholder={placeholder}
            maxLength={maxLength}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onBlur}
            className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm font-semibold text-slate-800 outline-none transition focus:ring-2 dark:bg-slate-900 dark:text-white ${
              error
                ? "border-rose-400 focus:ring-rose-200"
                : "border-slate-200 focus:border-[#4C78F5]/40 focus:ring-[#4C78F5]/15 dark:border-slate-700"
            }`}
          />
        ) : (
          <p className="mt-1 truncate text-sm font-semibold text-slate-800 dark:text-white">
            {value || "—"}
          </p>
        )}
        {hint && !error ? (
          <p className="mt-1 text-[11px] text-slate-400">{hint}</p>
        ) : null}
        {error ? <p className="mt-1 text-[11px] font-medium text-rose-500">{error}</p> : null}
      </div>
    </div>
  );
}

function DetailStat({
  label,
  value,
  icon,
  iconClass,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconClass}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-white">{value}</p>
      </div>
    </div>
  );
}

function AccountStatusArt() {
  return (
    <svg
      width="148"
      height="118"
      viewBox="0 0 148 118"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <ellipse cx="74" cy="104" rx="42" ry="8" fill="#E8F1FF" />
      <path
        d="M28 78c10-18 18-24 28-18 4-16 14-24 26-16"
        stroke="#B9D4FF"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M120 78c-10-18-18-24-28-18-4-16-14-24-26-16"
        stroke="#B9D4FF"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M74 18l28 10v24c0 20-12 34-28 40-16-6-28-20-28-40V28l28-10z"
        fill="#4C78F5"
      />
      <path
        d="M74 26l20 7v18c0 14-8.5 24.5-20 29-11.5-4.5-20-15-20-29V33l20-7z"
        fill="#6B93F7"
      />
      <path
        d="M62 56l8 8 16-18"
        stroke="white"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
