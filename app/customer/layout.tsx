"use client";

import { RoleLayoutFrame } from "@/components/RoleLayoutFrame";
import { CustomerSidebar } from "@/components/sidebars/customer_sidebar";

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleLayoutFrame
      allowedRoles={[
        "super_admin",
        "admin",
        "outlet_manager",
        "customer",
      ]}
      basePath="/customer"
      defaultRedirect="/customer/catalog"
      headerTitle="Customer Catalog"
      SidebarComponent={CustomerSidebar}
    >
      {children}
    </RoleLayoutFrame>
  );
}
