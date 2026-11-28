"use client";

import { SidebarFrame, type SidebarNavGroup } from "./admin_sidebar";

export const CUSTOMER_NAV_GROUPS: SidebarNavGroup[] = [
  {
    title: "Storefront",
    items: [
      {
        href: "/customer/catalog",
        label: "Browse Catalog",
        roles: ["customer"],
      },
    ],
  },
];

export function CustomerSidebar({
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
      brandLabel="POS Store"
      brandHref="/customer/catalog"
      groups={CUSTOMER_NAV_GROUPS}
      mobileOpen={mobileOpen}
      desktopOpen={desktopOpen}
      onCloseMobile={onCloseMobile}
    />
  );
}
