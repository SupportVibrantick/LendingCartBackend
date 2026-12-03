import { useEffect } from "react";
import { SidebarProvider, useSidebar } from "../context/SidebarContext";
import { AdminPermissionsProvider } from "../context/AdminPermissionsContext";
import { Outlet } from "react-router";
import AppHeader from "./AppHeader";
import Backdrop from "./Backdrop";
import AppSidebar from "./AppSidebar";
import PermissionGuard from "../components/auth/PermissionGuard";

const LayoutContent: React.FC = () => {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();

  useEffect(() => {
    document.documentElement.classList.add("dashboard-scroll-lock");
    return () => {
      document.documentElement.classList.remove("dashboard-scroll-lock");
    };
  }, []);

  return (
    <div className="flex h-full overflow-hidden bg-surface font-sans text-text-primary antialiased dark:bg-gray-950 dark:text-gray-100">
      <div className="shrink-0">
        <AppSidebar />
        <Backdrop />
      </div>
      <div
        className={`flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden transition-all duration-300 ease-in-out ${
          isExpanded || isHovered ? "lg:ml-[260px]" : "lg:ml-[84px]"
        } ${isMobileOpen ? "ml-0" : ""}`}
      >
        <AppHeader />
        <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain">
          <div className="mx-auto w-full max-w-(--breakpoint-2xl) p-2 md:p-3 lg:p-4">
            <PermissionGuard>
              <Outlet />
            </PermissionGuard>
          </div>
        </main>
      </div>
    </div>
  );
};

const AppLayout: React.FC = () => {
  return (
    <AdminPermissionsProvider>
      <SidebarProvider>
        <LayoutContent />
      </SidebarProvider>
    </AdminPermissionsProvider>
  );
};

export default AppLayout;
