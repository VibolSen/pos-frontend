"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { usePreferences } from "./PreferencesProvider";
import { Footer } from "./nav/footer";
import { Header } from "./nav/header";
import type { UserRole } from "@/lib/types";

const BUILT_IN_ROLES = new Set<string>([
  "super_admin",
  "admin",
  "outlet_manager",
  "supervisor",
  "cashier",
  "inventory_clerk",
  "accountant",
  "customer",
]);

export function isCustomRole(role?: string | null): boolean {
  return Boolean(role && !BUILT_IN_ROLES.has(role));
}

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case "super_admin":
      return "/super_admin/dashboards";
    case "admin":
      return "/admin/dashboard";
    case "outlet_manager":
      return "/outlet_manager/dashboard";
    case "inventory_clerk":
      return "/inventory_clerk/dashboard";
    case "accountant":
      return "/accountant/dashboard";
    case "supervisor":
      return "/supervisor/dashboard";
    case "customer":
      return "/customer/catalog";
    case "cashier":
      return "/pos";
    default:
      return "/admin/dashboard";
  }
}

export function RoleLayoutFrame({
  allowedRoles,
  allowCustomRoles = false,
  basePath,
  defaultRedirect,
  headerTitle,
  SidebarComponent,
  children,
}: {
  allowedRoles: UserRole[];
  allowCustomRoles?: boolean;
  basePath: string;
  defaultRedirect: string;
  headerTitle: string;
  SidebarComponent: React.ComponentType<{
    mobileOpen: boolean;
    desktopOpen?: boolean;
    onCloseMobile: () => void;
  }>;
  children: React.ReactNode;
}) {
  const { user, loading, hasRole } = useAuth();
  const { t } = usePreferences();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState(true);
  const isAllowed = Boolean(
    user && (hasRole(allowedRoles) || (allowCustomRoles && isCustomRole(user.role)))
  );

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!isAllowed) {
      router.replace(getDefaultRouteForRole(user.role));
      return;
    }
    if (pathname === basePath) {
      router.replace(defaultRedirect);
    }
  }, [
    user,
    loading,
    isAllowed,
    pathname,
    basePath,
    defaultRedirect,
    router,
  ]);

  function handleToggleSidebar() {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      setDesktopOpen((prev) => !prev);
    } else {
      setMobileOpen((prev) => !prev);
    }
  }

  if (loading || !user || !isAllowed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-(--background) text-sm text-zinc-500">
        {t("Loading workspace...")}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-(--background) text-zinc-900 dark:text-zinc-100">
      <SidebarComponent
        mobileOpen={mobileOpen}
        desktopOpen={desktopOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={headerTitle}
          onToggleSidebar={handleToggleSidebar}
        />
        <main className="flex-1 p-4 lg:p-8">{children}</main>
        <Footer />
      </div>
    </div>
  );
}
