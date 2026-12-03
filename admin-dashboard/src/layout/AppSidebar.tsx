import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAdminPermissions } from "../context/AdminPermissionsContext";
import { filterNavItems } from "../lib/adminPermissions";
import { logoutAdminSession } from "../lib/adminSession";

// Assume these icons are imported from an icon library
import {
  // BoxCubeIcon,
  // CalenderIcon,
  ChevronDownIcon,
  GridIcon,
  HorizontaLDots,
  // ListIcon,
  // PageIcon,
  // PieChartIcon,
  // PlugInIcon,
  // TableIcon,
  // UserCircleIcon,
} from "../icons";

// import { FaAppStore } from "react-icons/fa6";
import { useSidebar } from "../context/SidebarContext";
// import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import CurrencyExchangeOutlinedIcon from "@mui/icons-material/CurrencyExchangeOutlined";
import { PiSecurityCameraFill } from "react-icons/pi";
import { GrDocumentText } from "react-icons/gr";
import { RiExternalLinkLine } from "react-icons/ri";
import ContactsOutlinedIcon from "@mui/icons-material/ContactsOutlined";
import {
  // Mail,
  // MessageSquare,
  BarChart3,
  ChevronDown,
  LogOut,
  PanelLeftOpen,
  TrendingUp,
} from "lucide-react";

type NavItem = {
  name: string;
  icon?: React.ReactNode;
  path?: string;
  subItems?: NavItem[];
};

const navItems: NavItem[] = [
  {
    icon: <GridIcon />,
    name: "Dashboard",
    path: "/",
  },
    {
    icon: <BarChart3 />,
    name: "Loan Pipeline",
    path: "/loan-pipeline",
  },
  {
    icon: <GroupsOutlinedIcon />,
    name: "Broker Database",
    path: "/all-brokers-database",
  },
  {
    icon: <AccountBalanceOutlinedIcon />,
    name: "Lender Database",
    path: "/all-lenders-Organization",
  },
  // {
  //   icon: <GroupsOutlinedIcon />,
  //   name: "Broker Organizations",
  //   subItems: [
  //     { name: "Brokers Organization", path: "/all-brokers-Organization" },
  //     { name: "Broker Assigned Lenders", path: "/all-brokers-lenders" },
  //   ],
  // },
  // {
  //   icon: <FaAppStore />,
  //   name: "Application Builder",
  //   subItems: [
  //     { name: "Create Application", path: "/create-application" },
  //     { name: "Loan Application Config", path: "/loan-application-config" },
  //     { name: "Add Sections", path: "/add-app-sections" },
  //     { name: "Application Builder", path: "/application-builder" },
  //     { name: "Active Application", path: "/active-application" },
  //   ],
  // },
  {
    icon: <CurrencyExchangeOutlinedIcon />,
    name: "Loan Products",
    path: "/all-loan-products",
  },
  // {
  //   icon: <GroupOutlinedIcon />,
  //   name: "Manage User",
  //   subItems: [{ name: "Add User", path: "/add-user" },{ name: "All User", path: "/all-user" }],
  // },

  // {
  //   icon: <BarChart3 />,
  //   name: "Loan Pipeline",
  //   path: "/loan-pipeline",
  // },
  {
    icon: <GrDocumentText />,
    name: "Document Type",
    path: "/all-documents",
  },
  {
    icon: <AdminPanelSettingsOutlinedIcon />,
    name: "Admin Users",
    path: "/all-super-admins",
  },
  {
    icon: <ContactsOutlinedIcon />,
    name: "Contacts",
    path: "/all-landing-pages-leads",
  },
  // {
  //   icon: <Mail />,
  //   name: "Email Marketing",
  //   path: "/email-marketing",
  // },
  // {
  //   icon: <MessageSquare />,
  //   name: "Communications",
  //   path: "/all-communications",
  // },
  {
    icon: <CurrencyExchangeOutlinedIcon />,
    name: "Subscriptions",
    subItems: [
      { name: "Packages", path: "/all-subscriptions" },
      { name: "Loan AI Signups", path: "/loan-ai-signups" },
      { name: "Subscribers", path: "/subscription-subscribers" },
      { name: "Invoices", path: "/subscription-invoices" },
    ],
  },
  {
    icon: <AdminPanelSettingsOutlinedIcon />,
    name: "Settings",
    subItems: [
      // {
      //   name: "Template Builder",
      //   subItems: [
      //     { name: "Create Templates", path: "/create-template" },
      //     { name: "All Templates", path: "/all-templates" },
      //     { name: "Add Loan Products", path: "/add-loan-product" },
      //     { name: "Add Sections", path: "/add-sections" },
      //     { name: "Add Fields", path: "/add-fields" },
      //   ],
      // },
      // {
      //   // icon: <FaAppStore />,
      //   name: "Application Builder",
      //   subItems: [
      //     { name: "Create Application", path: "/create-application" },
      //     { name: "Loan Application Config", path: "/loan-application-config" },
      //     { name: "Add Sections", path: "/add-app-sections" },
      //     { name: "Application Builder", path: "/application-builder" },
      //     { name: "Active Application", path: "/active-application" },
      //   ],
      // },
      {
        name: "System Settings",
        path: "/system-settings",
      },
    ],
  },
    {
    icon: <TrendingUp />,
    name: "Reports & Analytics",
    path: "/platform-reports",
  },
  {
    icon: <PiSecurityCameraFill />,
    name: "Dashboard Logs",
    path: "/admin-logs",
  },
  // {
  //   icon: <CalenderIcon />,
  //   name: "Calendar",
  //   path: "/calendar",
  // },
  // {
  //   icon: <UserCircleIcon />,
  //   name: "User Profile",
  //   path: "/profile",
  // },
  // {
  //   name: "Forms",
  //   icon: <ListIcon />,
  //   subItems: [{ name: "Form Elements", path: "/form-elements", pro: false }],
  // },
  // {
  //   name: "Tables",
  //   icon: <TableIcon />,
  //   subItems: [{ name: "Basic Tables", path: "/basic-tables", pro: false }],
  // },
  // {
  //   name: "Pages",
  //   icon: <PageIcon />,
  //   subItems: [
  //     { name: "Blank Page", path: "/blank", pro: false },
  //     { name: "404 Error", path: "/error-404", pro: false },
  //   ],
  // },
];

const othersItems: NavItem[] = [
  {
    icon: <RiExternalLinkLine />,
    name: "Broker Portal",
    path: "/broker-portal",
  },
  {
    icon: <RiExternalLinkLine />,
    name: "Lender Portal",
    path: "/lender-portal",
  },
  // {
  //   icon: <PieChartIcon />,
  //   name: "Charts",
  //   subItems: [
  //     { name: "Line Chart", path: "/line-chart", pro: false },
  //     { name: "Bar Chart", path: "/bar-chart", pro: false },
  //   ],
  // },
  // {
  //   icon: <BoxCubeIcon />,
  //   name: "UI Elements",
  //   subItems: [
  //     { name: "Alerts", path: "/alerts", pro: false },
  //     { name: "Avatar", path: "/avatars", pro: false },
  //     { name: "Badge", path: "/badge", pro: false },
  //     { name: "Buttons", path: "/buttons", pro: false },
  //     { name: "Images", path: "/images", pro: false },
  //     { name: "Videos", path: "/videos", pro: false },
  //   ],
  // },
  // {
  //   icon: <PlugInIcon />,
  //   name: "Authentication",
  //   subItems: [
  //     { name: "Sign In", path: "/signin", pro: false },
  //     { name: "Sign Up", path: "/signup", pro: false },
  //   ],
  // },
];

function readSidebarUser() {
  let name = "Admin";
  let email = "";
  try {
    const raw = sessionStorage.getItem("admin_user");
    if (raw) {
      const user = JSON.parse(raw);
      const full = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
      name = full || user.name || user.email?.split("@")[0] || name;
      email = user.email || "";
    } else {
      name = sessionStorage.getItem("admin_user_name") || name;
      email = sessionStorage.getItem("admin_user_email") || "";
    }
  } catch {
    /* ignore */
  }
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "A";
  return { name, email, initials };
}

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered, toggleSidebar } =
    useSidebar();
  const location = useLocation();
  const navigate = useNavigate();
  const { permissions, hasFullAccess, loading } = useAdminPermissions();
  const showLabels = isExpanded || isHovered || isMobileOpen;

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [sidebarUser, setSidebarUser] = useState(readSidebarUser);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const refresh = () => setSidebarUser(readSidebarUser());
    window.addEventListener("admin-profile-updated", refresh);
    return () => window.removeEventListener("admin-profile-updated", refresh);
  }, []);

  useEffect(() => {
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!userMenuRef.current?.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onEscape);
    };
  }, [userMenuOpen]);

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    try {
      await logoutAdminSession();
    } catch {
      // ignore storage / network errors
    } finally {
      navigate("/signin");
    }
  };

  const visibleNavItems = useMemo(
    () => (loading ? navItems : filterNavItems(navItems, permissions, hasFullAccess)),
    [permissions, hasFullAccess, loading]
  );

  const visibleOthersItems = useMemo(
    () => (loading ? othersItems : filterNavItems(othersItems, permissions, hasFullAccess)),
    [permissions, hasFullAccess, loading]
  );

  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({});

  // const isActive = (path: string) => location.pathname === path;
  const isActive = useCallback(
    (path?: string) => {
      if (!path) return false;

      if (path === "/") {
        return location.pathname === "/";
      }

      return location.pathname.startsWith(path);
    },
    [location.pathname],
  );

  const toggleMenu = (key: string) => {
    setOpenMenus((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const hasActiveChild = (items?: any[]): boolean => {
    if (!items) return false;

    return items.some((item) => {
      if (item.path && isActive(item.path)) return true;
      if (item.subItems) return hasActiveChild(item.subItems);
      return false;
    });
  };

  useEffect(() => {
    const findActiveMenus = (
      items: NavItem[],
      parentKey = "",
    ): Record<string, boolean> => {
      let result: Record<string, boolean> = {};

      items.forEach((item, index) => {
        const key = parentKey ? `${parentKey}-${index}` : `main-${index}`;

        if (item.subItems) {
          if (hasActiveChild(item.subItems)) {
            result[key] = true;
          }

          Object.assign(result, findActiveMenus(item.subItems, key));
        }
      });

      return result;
    };

    setOpenMenus(findActiveMenus(visibleNavItems));
  }, [location.pathname, visibleNavItems]);

  const renderMenuItems = (
    items: NavItem[],
    menuType: "main" | "others",
    level = 0,
    parentKey = "",
  ) => (
    <ul className={`flex flex-col gap-0.5 ${level > 0 ? "ml-2 mt-1 border-l border-[#4C78F5]/15 pl-2.5 dark:border-[#4C78F5]/25" : ""}`}>
      {items.map((nav, index) => {
        const key = parentKey
          ? `${parentKey}-${index}`
          : `${menuType}-${index}`;
        const isOpen = openMenus[key];

        return (
          <li key={key}>
            {nav.subItems ? (
              <>
                <button
                  onClick={() => toggleMenu(key)}
                  className={`menu-item group ${
                    hasActiveChild(nav.subItems) || isOpen
                      ? "menu-item-active"
                      : "menu-item-inactive"
                  }`}
                >
                  {nav.icon && (
                    <span
                      className={`menu-item-icon-size ${
                        hasActiveChild(nav.subItems) || isOpen
                          ? "menu-item-icon-active"
                          : "menu-item-icon-inactive"
                      }`}
                    >
                      {nav.icon}
                    </span>
                  )}

                  {(isExpanded || isHovered || isMobileOpen) && (
                    <span className="menu-item-text">{nav.name}</span>
                  )}

                  {(isExpanded || isHovered || isMobileOpen) && (
                    <ChevronDownIcon
                      className={`ml-auto h-4 w-4 transition-all duration-200 ${
                        isOpen
                          ? "rotate-180 text-[#4C78F5]"
                          : "text-gray-400 group-hover:text-gray-600"
                      }`}
                    />
                  )}
                </button>

                {(isExpanded || isHovered || isMobileOpen) && (
                  <div
                    className={`overflow-hidden transition-all duration-300 ${
                      isOpen ? "max-h-[1000px] mt-2" : "max-h-0"
                    }`}
                  >
                    {renderMenuItems(nav.subItems, menuType, level + 1, key)}
                  </div>
                )}
              </>
            ) : (
              nav.path && (
                <Link
                  to={nav.path}
                  className={`menu-item group ${
                    isActive(nav.path)
                      ? "menu-item-active"
                      : "menu-item-inactive"
                  } ${level > 0 ? "menu-item-nested" : ""}`}
                >
                  {nav.icon ? (
                    <span
                      className={`menu-item-icon-size ${
                        isActive(nav.path)
                          ? "menu-item-icon-active"
                          : "menu-item-icon-inactive"
                      }`}
                    >
                      {nav.icon}
                    </span>
                  ) : (
                    level > 0 && (
                      <span
                        className={`ml-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                          isActive(nav.path)
                            ? "bg-[#4C78F5]"
                            : "bg-[#4C78F5]/35"
                        }`}
                      />
                    )
                  )}

                  {(isExpanded || isHovered || isMobileOpen) && (
                    <span className="menu-item-text">{nav.name}</span>
                  )}
                </Link>
              )
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <aside
      className={`fixed top-0 left-0 z-50 mt-16 flex h-[calc(100vh-4rem)] flex-col border-r border-[#E2E8F0] bg-white text-[#111827] transition-all duration-300 ease-in-out dark:border-gray-800 dark:bg-gray-950 dark:text-gray-100 lg:mt-0 lg:h-screen
        ${
          isExpanded || isMobileOpen
            ? "w-[260px]"
            : isHovered
              ? "w-[260px]"
              : "w-[84px]"
        }
        ${isMobileOpen ? "translate-x-0" : "-translate-x-full"}
        lg:translate-x-0`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setUserMenuOpen(false);
      }}
    >
      <div
        className={`flex shrink-0 items-center border-b border-[#E2E8F0] dark:border-gray-800 ${
          isExpanded || isHovered || isMobileOpen
            ? "gap-2.5 px-3 py-4"
            : "justify-center px-2 py-4"
        }`}
      >
        <Link
          to="/"
          className={`min-w-0 ${isExpanded || isHovered || isMobileOpen ? "flex-1" : ""}`}
        >
          {isExpanded || isHovered || isMobileOpen ? (
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#4C78F5] ring-2 ring-[#4C78F5]/15">
                <img
                  src="/loanAutomation.jpeg"
                  alt="Loan Automation"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold tracking-tight text-[#111827] dark:text-white">
                  Loan Automation
                </p>
                <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                  Super Admin Portal
                </p>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#4C78F5] ring-2 ring-[#4C78F5]/15">
              <img
                src="/loanAutomation.jpeg"
                alt="Loan Automation"
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </Link>
      </div>

      <div className="sidebar-scrollbar-light min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-3">
        <nav className="space-y-6 pb-4">
          <div>
            <h2
              className={`mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#64748B] ${
                !isExpanded && !isHovered ? "lg:text-center" : ""
              }`}
            >
              {isExpanded || isHovered || isMobileOpen ? (
                "Menu"
              ) : (
                <HorizontaLDots className="mx-auto size-5 text-slate-300" />
              )}
            </h2>
            {renderMenuItems(visibleNavItems, "main")}
          </div>

          <div>
            <h2
              className={`mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#64748B] ${
                !isExpanded && !isHovered ? "lg:text-center" : ""
              }`}
            >
              {isExpanded || isHovered || isMobileOpen ? (
                "Other Portals"
              ) : (
                <HorizontaLDots className="mx-auto size-5 text-slate-300" />
              )}
            </h2>
            {renderMenuItems(visibleOthersItems, "others")}
          </div>
        </nav>
      </div>

      <div
        ref={userMenuRef}
        className={`relative shrink-0 border-t border-border dark:border-gray-800 ${
          showLabels ? "p-3" : "px-2 py-3"
        }`}
      >
        {userMenuOpen ? (
          <div
            className={`absolute bottom-[calc(100%-2px)] z-50 overflow-hidden rounded-xl border border-border bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 ${
              showLabels ? "right-3 left-3" : "left-1/2 w-40 -translate-x-1/2"
            }`}
          >
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              <LogOut size={15} strokeWidth={1.75} />
              Sign out
            </button>
          </div>
        ) : null}

        {showLabels ? (
          <button
            type="button"
            onClick={() => setUserMenuOpen((open) => !open)}
            className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-white px-2.5 py-2 text-left transition hover:bg-surface dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
            aria-expanded={userMenuOpen}
            aria-haspopup="menu"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-500 text-[11px] font-bold text-white">
              {sidebarUser.initials}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-text-primary dark:text-white">
                {sidebarUser.name}
              </span>
              <span className="block truncate text-[11px] text-text-secondary">
                {hasFullAccess ? "Super Admin" : "Admin"}
                {sidebarUser.email ? ` · ${sidebarUser.email}` : ""}
              </span>
            </span>
            <ChevronDown
              size={16}
              className={`shrink-0 text-text-secondary transition ${
                userMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => setUserMenuOpen((open) => !open)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500 text-[11px] font-bold text-white"
              title={sidebarUser.name}
              aria-label="Account menu"
              aria-expanded={userMenuOpen}
            >
              {sidebarUser.initials}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsHovered(false);
                toggleSidebar();
              }}
              className="hidden h-8 w-8 items-center justify-center rounded-lg border border-border text-text-secondary transition hover:bg-surface hover:text-brand-500 lg:flex"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen size={16} strokeWidth={1.75} />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

export default AppSidebar;
