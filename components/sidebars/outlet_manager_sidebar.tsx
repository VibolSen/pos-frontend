"use client";

import { SidebarFrame, type SidebarNavGroup } from "./admin_sidebar";

export const OUTLET_MANAGER_NAV_GROUPS: SidebarNavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/outlet_manager/dashboard", label: "Dashboard", roles: ["outlet_manager"] },
      { href: "/pos", label: "POS Terminal", roles: ["outlet_manager"] },
      { href: "/outlet_manager/tables", label: "Floor Plan & Tables", roles: ["outlet_manager"] },
      { href: "/kds", label: "Kitchen Display (KDS)", roles: ["outlet_manager"] },
      { href: "/outlet_manager/sales", label: "Sales & Refunds", roles: ["outlet_manager"] },
      { href: "/outlet_manager/shifts", label: "Shifts & Z-Reports", roles: ["outlet_manager"] },
      { href: "/outlet_manager/reports", label: "Financial Reports", roles: ["outlet_manager"] },
      { href: "/outlet_manager/expenses", label: "Expenses", roles: ["outlet_manager"] },
    ],
  },
  {
    title: "Catalog & Inventory",
    items: [
      { href: "/outlet_manager/products", label: "Products", roles: ["outlet_manager"] },
      { href: "/outlet_manager/categories", label: "Categories", roles: ["outlet_manager"] },
      { href: "/outlet_manager/brands", label: "Brands", roles: ["outlet_manager"] },
      { href: "/outlet_manager/inventory", label: "Inventory", roles: ["outlet_manager"] },
      { href: "/outlet_manager/purchase-orders", label: "Purchase Orders", roles: ["outlet_manager"] },
      { href: "/outlet_manager/promotions", label: "Promotions", roles: ["outlet_manager"] },
    ],
  },
  {
    title: "Operations & People",
    items: [
      { href: "/outlet_manager/customers", label: "Customers", roles: ["outlet_manager"] },
      { href: "/outlet_manager/suppliers", label: "Suppliers", roles: ["outlet_manager"] },
      { href: "/outlet_manager/outlets", label: "Outlets / Stores", roles: ["outlet_manager"] },
      { href: "/outlet_manager/employees", label: "HRM & Employees", roles: ["outlet_manager"] },
      { href: "/outlet_manager/settings", label: "Settings", roles: ["outlet_manager"] },
      { href: "/profile", label: "My Profile", roles: ["outlet_manager"] },
    ],
  },
];

export function OutletManagerSidebar({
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
      brandLabel="Outlet Manager"
      brandHref="/outlet_manager/dashboard"
      groups={OUTLET_MANAGER_NAV_GROUPS}
      mobileOpen={mobileOpen}
      desktopOpen={desktopOpen}
      onCloseMobile={onCloseMobile}
    />
  );
}
