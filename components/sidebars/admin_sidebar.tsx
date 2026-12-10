"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { IconType } from "react-icons";
import {
  FiActivity,
  FiAward,
  FiBarChart2,
  FiBox,
  FiBriefcase,
  FiClock,
  FiCreditCard,
  FiDollarSign,
  FiFileText,
  FiGrid,
  FiLayers,
  FiLogOut,
  FiMapPin,
  FiMonitor,
  FiPercent,
  FiSettings,
  FiShield,
  FiShoppingBag,
  FiTag,
  FiTruck,
  FiUser,
  FiUsers,
  FiX,
} from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { usePreferences } from "@/components/PreferencesProvider";
import { isCustomRole } from "@/components/RoleLayoutFrame";
import { useSettings } from "@/components/SettingsProvider";
import { StatusBadge } from "@/components/StatusBadge";
import type { UserRole } from "@/lib/types";

export interface SidebarNavItem {
  href: string;
  label: string;
  roles: UserRole[];
  icon?: IconType;
}

export interface SidebarNavGroup {
  title: string;
  items: SidebarNavItem[];
}

function getIconForHref(href: string): IconType {
  if (href === "/pos" || href === "/kds") return FiMonitor;
  if (href.includes("tables")) return FiGrid;
  if (href.includes("dashboard")) return FiGrid;
  if (href.includes("sales")) return FiDollarSign;
  if (href.includes("shifts")) return FiClock;
  if (href.includes("purchase-orders")) return FiFileText;
  if (href.includes("reports")) return FiBarChart2;
  if (href.includes("expenses")) return FiCreditCard;
  if (href.includes("audit-logs")) return FiActivity;
  if (href.includes("promotions")) return FiPercent;
  if (href.includes("settings")) return FiSettings;
  if (href.includes("profile")) return FiUser;
  if (href.includes("products")) return FiBox;
  if (href.includes("categories")) return FiTag;
  if (href.includes("brands")) return FiAward;
  if (href.includes("inventory")) return FiLayers;
  if (href.includes("customers")) return FiUsers;
  if (href.includes("suppliers")) return FiTruck;
  if (href.includes("outlets")) return FiMapPin;
  if (href.includes("employees")) return FiBriefcase;
  if (href.includes("users")) return FiShield;
  if (href.includes("catalog")) return FiShoppingBag;
  return FiGrid;
}

function getRequiredPermissionsForHref(href: string): string[] | null {
  if (href === "/pos" || href.includes("/sales")) return ["sales.create"];
  if (href.includes("/shifts")) return ["reports.view", "sales.void"];
  if (href.includes("/reports")) return ["reports.view"];
  if (href.includes("/expenses")) return ["reports.view", "expenses.view"];
  if (
    href.includes("/products") ||
    href.includes("/categories") ||
    href.includes("/brands") ||
    href.includes("/inventory") ||
    href.includes("/purchase-orders")
  ) {
    return ["inventory.adjust", "catalog.manage"];
  }
  if (
    href.includes("/promotions") ||
    href.includes("/customers") ||
    href.includes("/suppliers") ||
    href.includes("/outlets") ||
    href.includes("/employees")
  ) {
    return ["operations.manage"];
  }
  if (href.includes("/users") || href.includes("/audit-logs")) {
    return ["users.manage"];
  }
  if (href.includes("/settings")) return ["settings.manage"];
  return null;
}

export const ADMIN_NAV_GROUPS: SidebarNavGroup[] = [
  {
    title: "Overview",
    items: [
      {
        href: "/admin/tables",
        label: "Floor Plan & Tables",
        roles: ["super_admin", "admin", "outlet_manager"],
      },
      {
        href: "/kds",
        label: "Kitchen Display (KDS)",
        roles: ["super_admin", "admin", "outlet_manager", "cashier"],
      },
      {
        href: "/admin/dashboard",
        label: "Dashboard",
        roles: ["super_admin", "admin", "outlet_manager", "accountant"],
      },
      {
        href: "/pos",
        label: "POS Terminal",
        roles: [
          "super_admin",
          "admin",
          "outlet_manager",
          "supervisor",
          "cashier",
        ],
      },
      {
        href: "/admin/sales",
        label: "Sales & Refunds",
        roles: ["super_admin", "admin", "outlet_manager"],
      },
      {
        href: "/admin/shifts",
        label: "Shifts & Z-Reports",
        roles: ["super_admin", "admin", "outlet_manager", "supervisor", "accountant"],
      },
      {
        href: "/admin/reports",
        label: "Financial Reports",
        roles: ["super_admin", "admin", "outlet_manager", "accountant"],
      },
      {
        href: "/admin/expenses",
        label: "Expenses",
        roles: ["super_admin", "admin", "outlet_manager", "accountant"],
      },
    ],
  },
  {
    title: "Catalog & Stock",
    items: [
      {
        href: "/admin/products",
        label: "Products",
        roles: ["super_admin", "admin", "outlet_manager", "inventory_clerk"],
      },
      {
        href: "/admin/categories",
        label: "Categories",
        roles: ["super_admin", "admin", "outlet_manager", "inventory_clerk"],
      },
      {
        href: "/admin/brands",
        label: "Brands",
        roles: ["super_admin", "admin", "outlet_manager", "inventory_clerk"],
      },
      {
        href: "/admin/inventory",
        label: "Inventory",
        roles: ["super_admin", "admin", "outlet_manager", "inventory_clerk"],
      },
      {
        href: "/admin/purchase-orders",
        label: "Purchase Orders",
        roles: ["super_admin", "admin", "outlet_manager", "inventory_clerk"],
      },
      {
        href: "/admin/promotions",
        label: "Promotions",
        roles: ["super_admin", "admin", "outlet_manager"],
      },
    ],
  },
  {
    title: "Operations & People",
    items: [
      {
        href: "/admin/customers",
        label: "Customers",
        roles: ["super_admin", "admin", "outlet_manager"],
      },
      {
        href: "/admin/suppliers",
        label: "Suppliers",
        roles: ["super_admin", "admin", "outlet_manager"],
      },
      {
        href: "/admin/outlets",
        label: "Outlets",
        roles: ["super_admin", "admin", "outlet_manager"],
      },
      {
        href: "/admin/employees",
        label: "HRM & Staff",
        roles: ["super_admin", "admin", "outlet_manager"],
      },
      {
        href: "/admin/users",
        label: "Users & Roles",
        roles: ["super_admin", "admin"],
      },
      {
        href: "/admin/audit-logs",
        label: "Audit Logs",
        roles: ["super_admin", "admin"],
      },
      {
        href: "/admin/settings",
        label: "Settings",
        roles: ["super_admin", "admin", "outlet_manager"],
      },
      {
        href: "/profile",
        label: "My Profile",
        roles: ["super_admin", "admin", "outlet_manager", "supervisor", "cashier", "inventory_clerk", "accountant", "customer"],
      },
    ],
  },
];

export function SidebarFrame({
  brandLabel,
  brandHref,
  groups,
  mobileOpen,
  desktopOpen = true,
  onCloseMobile,
}: {
  brandLabel: string;
  brandHref: string;
  groups: SidebarNavGroup[];
  mobileOpen: boolean;
  desktopOpen?: boolean;
  onCloseMobile: () => void;
}) {
  const { user, logout, hasRole, hasPermission } = useAuth();
  const { backgroundColor, t } = usePreferences();
  const { settings } = useSettings();
  const pathname = usePathname();
  const router = useRouter();
  const hasCustomBg = backgroundColor !== "default";
  const displayBrand = settings.store_name || brandLabel;

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <>
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen shrink-0 flex-col border-r border-zinc-200/80 backdrop-blur-md transition-all duration-200 lg:sticky lg:top-0 lg:translate-x-0 dark:border-zinc-800/80 ${
          hasCustomBg
            ? "bg-(--background)"
            : "bg-white/95 dark:bg-zinc-950/95"
        } ${
          mobileOpen ? "w-64 translate-x-0" : "w-64 -translate-x-full"
        } ${desktopOpen ? "lg:w-64" : "lg:w-16"}`}
      >
        <div
          className={`flex h-14 shrink-0 items-center border-b border-zinc-200/80 dark:border-zinc-800/80 ${
            desktopOpen ? "justify-between px-4" : "justify-between px-4 lg:justify-center lg:px-2"
          }`}
        >
          <Link
            href={brandHref}
            title={displayBrand}
            className="flex items-center gap-2.5 truncate text-base font-bold tracking-tight"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={settings.store_logo_url || "/logo/edc.svg"}
              alt={displayBrand}
              className="h-8 w-8 shrink-0 rounded-xl bg-white p-0.5 object-contain shadow-xs"
            />
            <span className={desktopOpen ? "truncate" : "lg:hidden"}>{displayBrand}</span>
          </Link>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-zinc-500 lg:hidden"
          >
            <FiX className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3">
          {groups.map((group) => {
            const visibleItems = group.items.filter((item) => {
              if (
                (item.href.includes("/tables") || item.href === "/kds") &&
                settings.module_restaurant === "0"
              ) {
                return false;
              }
              if (item.href.includes("/employees") && settings.module_hrm === "0") {
                return false;
              }
              const required = getRequiredPermissionsForHref(item.href);
              if (isCustomRole(user?.role)) {
                if (!required) return true;
                return required.some((cap) => hasPermission(cap));
              }
              if (!hasRole(item.roles)) return false;
              if (!required || !user?.capabilities) return true;
              return required.some((cap) => hasPermission(cap));
            });
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.title}>
                <p
                  className={`mb-1 px-3 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase ${
                    desktopOpen ? "" : "lg:hidden"
                  }`}
                >
                  {t(group.title)}
                </p>
                <ul className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const active =
                      pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);
                    const Icon = item.icon ?? getIconForHref(item.href);

                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          title={t(item.label)}
                          aria-label={t(item.label)}
                          onClick={onCloseMobile}
                          className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                            desktopOpen ? "" : "lg:justify-center lg:px-0"
                          } ${
                            active
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-500/30"
                              : "text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100"
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span
                            className={`truncate ${
                              desktopOpen ? "" : "lg:hidden"
                            }`}
                          >
                            {t(item.label)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-zinc-200 p-3 dark:border-zinc-800">
          <div
            className={`mb-2.5 flex flex-col gap-1 ${
              desktopOpen ? "" : "lg:hidden"
            }`}
          >
            <p className="truncate text-sm font-semibold">{user?.name}</p>
            <div className="flex items-center gap-2">
              <StatusBadge label={user?.role ?? "staff"} tone="info" />
              <span className="text-xs text-zinc-500">
                Outlet #{user?.outlet_id ?? 1}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign Out"
            title="Sign Out"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <FiLogOut className="h-4 w-4 shrink-0" />
            <span className={desktopOpen ? "" : "lg:hidden"}>Sign Out</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}
    </>
  );
}

export function AdminSidebar({
  mobileOpen,
  desktopOpen = true,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  desktopOpen?: boolean;
  onCloseMobile: () => void;
}) {
  return (
    <SidebarFrame
      brandLabel="POS Admin"
      brandHref="/admin/dashboard"
      groups={ADMIN_NAV_GROUPS}
      mobileOpen={mobileOpen}
      desktopOpen={desktopOpen}
      onCloseMobile={onCloseMobile}
    />
  );
}
