"use client";

import { SidebarFrame, type SidebarNavGroup } from "./admin_sidebar";

export const SUPER_ADMIN_NAV_GROUPS: SidebarNavGroup[] = [
  {
    title: "Platform Control",
    items: [
      {
        href: "/super_admin/dashboards",
        label: "Super Admin Overview",
        roles: ["super_admin"],
      },
      {
        href: "/pos",
        label: "POS Terminal",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/tables",
        label: "Floor Plan & Tables",
        roles: ["super_admin"],
      },
      {
        href: "/kds",
        label: "Kitchen Display (KDS)",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/sales",
        label: "Sales & Refunds",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/shifts",
        label: "Shifts & Z-Reports",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/reports",
        label: "Financial Reports",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/expenses",
        label: "Expenses",
        roles: ["super_admin"],
      },
    ],
  },
  {
    title: "Catalog & Inventory",
    items: [
      {
        href: "/super_admin/products",
        label: "Products",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/categories",
        label: "Categories",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/brands",
        label: "Brands",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/inventory",
        label: "Inventory",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/purchase-orders",
        label: "Purchase Orders",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/promotions",
        label: "Promotions",
        roles: ["super_admin"],
      },
    ],
  },
  {
    title: "People & Stores",
    items: [
      {
        href: "/super_admin/customers",
        label: "Customers",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/suppliers",
        label: "Suppliers",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/outlets",
        label: "Outlets / Stores",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/employees",
        label: "HRM & Employees",
        roles: ["super_admin"],
      },
    ],
  },
  {
    title: "Access & Security",
    items: [
      {
        href: "/super_admin/users",
        label: "Users & Role Matrix",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/audit-logs",
        label: "Audit Logs",
        roles: ["super_admin"],
      },
      {
        href: "/super_admin/settings",
        label: "Settings",
        roles: ["super_admin"],
      },
      {
        href: "/profile",
        label: "My Profile",
        roles: ["super_admin"],
      },
    ],
  },
];

export function SuperAdminSidebar({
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
      brandLabel="POS Super Admin"
      brandHref="/super_admin/dashboards"
      groups={SUPER_ADMIN_NAV_GROUPS}
      mobileOpen={mobileOpen}
      desktopOpen={desktopOpen}
      onCloseMobile={onCloseMobile}
    />
  );
}
