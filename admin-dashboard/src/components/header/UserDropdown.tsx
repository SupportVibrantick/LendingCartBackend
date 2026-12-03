import { useState, useEffect } from "react";
import { ChevronDown, KeyRound, LogOut, UserRound } from "lucide-react";
import { DropdownItem } from "../ui/dropdown/DropdownItem";
import { Dropdown } from "../ui/dropdown/Dropdown";
import { useNavigate } from "react-router-dom";
import { logoutAdminSession } from "../../lib/adminSession";
import { useAdminPermissions } from "../../context/AdminPermissionsContext";
import ChangePasswordModal from "./ChangePasswordModal";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";

type AdminSessionUser = {
  firstName?: string | null;
  lastName?: string | null;
  name?: string;
  email?: string;
  profileImage?: string | null;
};

function buildAvatarUrl(profileImage?: string | null) {
  if (!profileImage) return null;
  if (/^https?:\/\//i.test(profileImage)) return profileImage;
  return `${API_BASE}${profileImage.startsWith("/") ? "" : "/"}${profileImage}`;
}

function resolveDisplayName(user: AdminSessionUser) {
  if (user?.firstName || user?.lastName) {
    return `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
  }
  if (user?.name) return user.name;
  if (user?.email) return user.email.split("@")[0];
  return "Admin";
}

function toTitleCase(value: string) {
  return value
    .toLowerCase()
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "A";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function Avatar({
  src,
  name,
  size,
}: {
  src: string | null;
  name: string;
  size: "sm" | "lg";
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const box = size === "sm" ? "h-7 w-7 text-[11px]" : "h-10 w-10 text-sm";

  if (src && !failed) {
    return (
      <span
        className={`${box} shrink-0 overflow-hidden rounded-full bg-brand-500/10 ring-2 ring-brand-500/10`}
      >
        <img
          src={src}
          alt={name}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      className={`${box} inline-flex shrink-0 items-center justify-center rounded-full bg-brand-500 font-bold tracking-wide text-white`}
    >
      {getInitials(name)}
    </span>
  );
}

export default function UserDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [displayName, setDisplayName] = useState("Admin");
  const [displayEmail, setDisplayEmail] = useState("");
  const [avatarSrc, setAvatarSrc] = useState<string | null>(null);
  const navigate = useNavigate();
  const { hasFullAccess } = useAdminPermissions();

  useEffect(() => {
    function persistSession(user: AdminSessionUser & Record<string, unknown>) {
      try {
        const raw = sessionStorage.getItem("admin_user");
        const existing = raw ? JSON.parse(raw) : {};
        const merged = { ...existing, ...user };
        sessionStorage.setItem("admin_user", JSON.stringify(merged));
        const name = resolveDisplayName(merged);
        if (name) sessionStorage.setItem("admin_user_name", name);
        if (merged.email) sessionStorage.setItem("admin_user_email", merged.email);
      } catch {
        /* ignore */
      }
    }

    function applyUser(user: AdminSessionUser) {
      setDisplayName(toTitleCase(resolveDisplayName(user)) || "Admin");
      setDisplayEmail(user?.email || "");

      const remote = buildAvatarUrl(user?.profileImage);
      setAvatarSrc(
        remote
          ? `${remote}${remote.includes("?") ? "&" : "?"}v=${encodeURIComponent(user.profileImage || "")}`
          : null,
      );
    }

    try {
      const raw = sessionStorage.getItem("admin_user");
      if (raw) {
        applyUser(JSON.parse(raw));
      } else {
        const tokenName = sessionStorage.getItem("admin_user_name");
        const tokenEmail = sessionStorage.getItem("admin_user_email");
        if (tokenName) setDisplayName(toTitleCase(tokenName));
        if (tokenEmail) setDisplayEmail(tokenEmail);
      }
    } catch {
      /* ignore */
    }

    const refreshFromApi = async () => {
      const token = sessionStorage.getItem("admin_token");
      if (!token) return;

      try {
        const res = await fetch(`${API_BASE}/admin/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        if (!res.ok || !json?.user) return;

        persistSession(json.user);
        applyUser(json.user);
        window.dispatchEvent(
          new CustomEvent("admin-profile-updated", { detail: json.user }),
        );
      } catch {
        /* keep sessionStorage fallback */
      }
    };

    void refreshFromApi();

    const onProfileUpdated = (e: Event) => {
      const detail = (e as CustomEvent<AdminSessionUser>).detail;
      if (detail) applyUser(detail);
    };

    window.addEventListener("admin-profile-updated", onProfileUpdated);
    return () =>
      window.removeEventListener("admin-profile-updated", onProfileUpdated);
  }, []);

  function closeDropdown() {
    setIsOpen(false);
  }

  async function handleLogout() {
    try {
      await logoutAdminSession();
    } catch {
      // ignore storage / network errors
    } finally {
      closeDropdown();
      navigate("/signin");
    }
  }

  const roleLabel = hasFullAccess ? "Super Admin" : "Admin";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className={`dropdown-toggle inline-flex h-9 items-center gap-2 rounded-lg border bg-white pl-1 pr-2 text-text-primary transition ${
          isOpen
            ? "border-brand-500/40 bg-brand-500/5"
            : "border-border hover:border-brand-500/30 hover:bg-surface"
        } dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100`}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <Avatar src={avatarSrc} name={displayName} size="sm" />
        <span className="hidden max-w-[120px] truncate text-[13px] font-semibold sm:block">
          {displayName}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-text-secondary transition-transform duration-200 ${
            isOpen ? "rotate-180 text-brand-500" : ""
          }`}
          aria-hidden
        />
      </button>

      <Dropdown
        isOpen={isOpen}
        onClose={closeDropdown}
        className="absolute right-0 mt-2 flex w-[280px] flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-none dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="border-b border-border px-3.5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <Avatar src={avatarSrc} name={displayName} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-text-primary dark:text-white">
                {displayName}
              </p>
              {displayEmail ? (
                <p className="mt-0.5 truncate text-[12px] text-text-secondary">
                  {displayEmail}
                </p>
              ) : null}
              <p className="mt-1 truncate text-[11px] font-medium text-brand-500">
                Loan Automation · {roleLabel}
              </p>
            </div>
          </div>
        </div>

        <ul className="flex flex-col gap-0.5 p-2">
          <li>
            <DropdownItem
              onItemClick={closeDropdown}
              tag="a"
              to="/profile"
              className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium text-text-primary transition hover:bg-brand-500/5 hover:text-brand-500 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/10 text-brand-500">
                <UserRound className="h-4 w-4" />
              </span>
              Edit profile
            </DropdownItem>
          </li>
          <li>
            <button
              type="button"
              onClick={() => {
                closeDropdown();
                setPasswordOpen(true);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-text-primary transition hover:bg-brand-500/5 hover:text-brand-500 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/10 text-brand-500">
                <KeyRound className="h-4 w-4" />
              </span>
              Change password
            </button>
          </li>
        </ul>

        <div className="border-t border-border p-2 dark:border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
              <LogOut className="h-4 w-4" />
            </span>
            Sign out
          </button>
        </div>
      </Dropdown>

      <ChangePasswordModal
        isOpen={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />
    </div>
  );
}
