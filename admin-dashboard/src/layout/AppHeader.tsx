import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { CalendarClock, Menu, MoreHorizontal, X } from "lucide-react";
import { useSidebar } from "../context/SidebarContext";
import { ThemeToggleButton } from "../components/common/ThemeToggleButton";
import NotificationDropdown from "../components/header/NotificationDropdown";
import UserDropdown from "../components/header/UserDropdown";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";

type AdminHeaderUser = {
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
  email?: string | null;
};

function resolveDisplayName(user: AdminHeaderUser | null) {
  if (!user) return "Admin";
  if (user.firstName || user.lastName) {
    return `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
  }
  if (user.name) return user.name;
  if (user.email) return user.email.split("@")[0];
  return "Admin";
}

function toTitleCase(value?: string) {
  if (!value) return "";
  return value
    .toLowerCase()
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function resolvePageTitle(pathname: string) {
  if (pathname === "/" || pathname === "") return "Dashboard";
  if (pathname.startsWith("/loan-pipeline")) return "Loan Pipeline";
  if (
    pathname.startsWith("/all-brokers") ||
    pathname.startsWith("/broker-detail") ||
    pathname.startsWith("/brokers/")
  )
    return "Broker Database";
  if (
    pathname.startsWith("/all-lenders") ||
    pathname.startsWith("/add-lender") ||
    pathname.startsWith("/lender-detail") ||
    pathname.startsWith("/update-lender")
  )
    return "Lender Database";
  if (
    pathname.startsWith("/all-loan-products") ||
    pathname.startsWith("/lender-") ||
    pathname.startsWith("/assigned-products") ||
    pathname.startsWith("/view-assigned-products")
  )
    return "Loan Products";
  if (pathname.startsWith("/all-documents")) return "Document Types";
  if (pathname.startsWith("/all-super-admins")) return "Admin Users";
  if (pathname.startsWith("/all-landing-pages-leads")) return "Contacts";
  if (pathname.startsWith("/email-marketing")) return "Email Marketing";
  if (
    pathname.startsWith("/all-subscriptions") ||
    pathname.startsWith("/subscription-") ||
    pathname.startsWith("/loan-ai-signups")
  )
    return "Subscriptions";
  if (pathname.startsWith("/system-settings")) return "System Settings";
  if (pathname.startsWith("/platform-reports")) return "Reports & Analytics";
  if (pathname.startsWith("/admin-logs")) return "Dashboard Logs";
  if (pathname.startsWith("/broker-portal")) return "Broker Portal";
  if (pathname.startsWith("/lender-portal")) return "Lender Portal";
  if (pathname.startsWith("/profile")) return "Profile";
  if (pathname.startsWith("/all-loan-officers")) return "Loan Officers";
  if (pathname.startsWith("/all-sub-brokers")) return "Co Brokers";
  if (pathname.startsWith("/all-clients")) return "Clients";
  if (pathname.startsWith("/all-communications")) return "Communications";
  return "Admin Portal";
}

function formatHeaderDateTime(now: Date) {
  const day = now.getDate();
  const month = now.toLocaleString("en-US", { month: "short" });
  const year = now.getFullYear();
  const clock = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${day} ${month} ${year} · ${clock}`;
}

const AppHeader: React.FC = () => {
  const [isApplicationMenuOpen, setApplicationMenuOpen] = useState(false);
  const [user, setUser] = useState<AdminHeaderUser | null>(null);
  const [dateTime, setDateTime] = useState(() =>
    formatHeaderDateTime(new Date()),
  );

  const location = useLocation();
  const pageTitle = resolvePageTitle(location.pathname);
  const { isMobileOpen, toggleSidebar, toggleMobileSidebar } = useSidebar();

  const handleToggle = () => {
    if (window.innerWidth >= 1024) {
      toggleSidebar();
    } else {
      toggleMobileSidebar();
    }
  };

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("admin_user");
      if (raw) setUser(JSON.parse(raw));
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
        setUser(json.user);
      } catch {
        /* keep sessionStorage fallback */
      }
    };

    void refreshFromApi();

    const onProfileUpdated = (e: Event) => {
      const detail = (e as CustomEvent<AdminHeaderUser>).detail;
      if (detail) setUser(detail);
    };

    window.addEventListener("admin-profile-updated", onProfileUpdated);
    return () =>
      window.removeEventListener("admin-profile-updated", onProfileUpdated);
  }, []);

  useEffect(() => {
    const tick = () => setDateTime(formatHeaderDateTime(new Date()));
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    setApplicationMenuOpen(false);
  }, [location.pathname]);

  const welcomeName = toTitleCase(resolveDisplayName(user));

  return (
    <header className="relative z-40 flex h-14 w-full shrink-0 border-b border-border bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="flex w-full items-center justify-between gap-3 px-3 sm:px-4 lg:px-5">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition ${
              isMobileOpen
                ? "bg-[#4C78F5] text-white"
                : "border border-[#E2E8F0] text-[#64748B] hover:border-[#4C78F5]/30 hover:bg-[#4C78F5]/5 hover:text-[#4C78F5] dark:border-slate-700 dark:text-slate-300"
            }`}
            onClick={handleToggle}
            aria-label="Toggle sidebar"
          >
            {isMobileOpen ? <X size={17} /> : <Menu size={17} />}
          </button>

          <Link to="/" className="shrink-0 lg:hidden">
            <img
              src="/loanAutomation.jpeg"
              alt="Loan Automation"
              className="h-8 w-8 rounded-full object-cover ring-2 ring-[#4C78F5]/15"
            />
          </Link>

          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <h1 className="truncate text-[15px] font-semibold tracking-tight text-[#111827] dark:text-white">
              {pageTitle}
            </h1>

            <span
              className="hidden h-4 w-px shrink-0 bg-[#E2E8F0] sm:block dark:bg-slate-700"
              aria-hidden
            />

            <span className="hidden min-w-0 truncate text-[12px] font-medium text-[#64748B] sm:block">
              Welcome {welcomeName}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setApplicationMenuOpen((open) => !open)}
          className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition lg:hidden ${
            isApplicationMenuOpen
              ? "bg-[#4C78F5]/10 text-[#4C78F5]"
              : "text-[#64748B] hover:bg-[#F7F9FC]"
          }`}
          aria-label="Open header menu"
          aria-expanded={isApplicationMenuOpen}
        >
          <MoreHorizontal size={18} />
        </button>

        <div
          className={`${
            isApplicationMenuOpen ? "flex" : "hidden"
          } absolute top-14 right-3 left-3 z-50 flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3 dark:border-slate-700 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between lg:static lg:flex lg:flex-row lg:items-center lg:justify-end lg:gap-2.5 lg:border-0 lg:bg-transparent lg:p-0 dark:lg:bg-transparent`}
        >
          <span className="truncate text-[12px] font-medium text-[#64748B] sm:hidden">
            Welcome {welcomeName}
          </span>

          <div className="hidden h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 text-[12px] font-medium text-text-secondary sm:inline-flex dark:border-slate-700 dark:bg-slate-950">
            <CalendarClock
              className="h-3.5 w-3.5 shrink-0 text-[#4C78F5]"
              strokeWidth={1.75}
            />
            <time className="whitespace-nowrap tabular-nums">{dateTime}</time>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggleButton />
            <NotificationDropdown />
            <UserDropdown />
          </div>
        </div>
      </div>
    </header>
  );
};

export default AppHeader;
