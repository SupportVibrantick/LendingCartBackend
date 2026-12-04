import { Link, useLocation } from "react-router-dom";
import { FiFileText, FiLayers, FiUsers, FiZap } from "react-icons/fi";
import { useAdminPermissions } from "../../context/AdminPermissionsContext";

const TABS = [
  {
    label: "Packages",
    path: "/all-subscriptions",
    permission: "VIEW_SUBSCRIPTIONS",
    icon: FiLayers,
  },
  {
    label: "Loan AI Signups",
    path: "/loan-ai-signups",
    permission: "VIEW_SUBSCRIBERS",
    icon: FiZap,
  },
  {
    label: "Subscribers",
    path: "/subscription-subscribers",
    permission: "VIEW_SUBSCRIBERS",
    icon: FiUsers,
  },
  {
    label: "Invoices",
    path: "/subscription-invoices",
    permission: "VIEW_SUBSCRIPTION_INVOICES",
    icon: FiFileText,
  },
] as const;

export default function SubscriptionNav() {
  const location = useLocation();
  const { can } = useAdminPermissions();

  const visibleTabs = TABS.filter((tab) => can(tab.permission));

  if (visibleTabs.length <= 1) return null;

  return (
    <nav
      aria-label="Subscription sections"
      className="mb-4 overflow-x-auto scrollbar-hide"
    >
      <div className="inline-flex gap-1 rounded-xl border border-border bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        {visibleTabs.map((tab) => {
          const active =
            location.pathname === tab.path ||
            (tab.path === "/subscription-subscribers" &&
              location.pathname.startsWith("/subscription-subscribers/"));
          const Icon = tab.icon;

          return (
            <Link
              key={tab.path}
              to={tab.path}
              aria-current={active ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-semibold transition ${
                active
                  ? "bg-brand-500 text-white"
                  : "text-text-secondary hover:bg-brand-25 hover:text-brand-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              }`}
            >
              <Icon size={14} className={active ? "opacity-95" : "opacity-70"} />
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
