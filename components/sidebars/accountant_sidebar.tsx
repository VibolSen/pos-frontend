"use client";

import { SidebarFrame, type SidebarNavGroup } from "./admin_sidebar";

export const ACCOUNTANT_NAV_GROUPS: SidebarNavGroup[] = [
  {
    title: "Finance & Reports",
    items: [
      { href: "/accountant/dashboard", label: "Financial Dashboard", roles: ["accountant"] },
      { href: "/accountant/reports", label: "Financial Reports", roles: ["accountant"] },
      { href: "/accountant/expenses", label: "Expenses", roles: ["accountant"] },
      { href: "/accountant/shifts", label: "Shifts & Z-Reports", roles: ["accountant"] },
      { href: "/profile", label: "My Profile", roles: ["accountant"] },
    ],
  },
];

export function AccountantSidebar({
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
      brandLabel="Accountant"
      brandHref="/accountant/dashboard"
      groups={ACCOUNTANT_NAV_GROUPS}
      mobileOpen={mobileOpen}
      desktopOpen={desktopOpen}
      onCloseMobile={onCloseMobile}
    />
  );
}
