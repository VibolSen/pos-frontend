"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { LanguageToggleButton, usePreferences } from "@/components/PreferencesProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { ThemeToggleButton } from "@/components/ThemeProvider";

export default function PosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading, logout, hasRole } = useAuth();
  const { t } = usePreferences();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (
      !hasRole([
        "super_admin",
        "admin",
        "outlet_manager",
        "supervisor",
        "cashier",
      ])
    ) {
      router.replace("/admin/dashboard");
    }
  }, [user, loading, hasRole, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-(--background) text-sm text-zinc-500">
        {t("Loading POS terminal...")}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-(--background) text-zinc-900 dark:text-zinc-100">
      <header className="flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-4 lg:px-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-3">
          <span className="text-base font-bold tracking-tight">
            {t("POS Terminal")}
          </span>
          <StatusBadge label={`${t("Outlet")} #${user.outlet_id ?? 1}`} tone="neutral" />
          <StatusBadge label={user.role} tone="info" />
        </div>

        <div className="flex items-center gap-2.5">
          <LanguageToggleButton />
          <ThemeToggleButton />
          <Link
            href="/profile"
            title={t("My Profile")}
            className="hidden rounded-lg px-2 py-1 text-sm text-zinc-600 transition hover:bg-zinc-100 sm:inline dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {user.name}
          </Link>
          {hasRole([
            "super_admin",
            "admin",
            "outlet_manager",
            "inventory_clerk",
            "accountant",
          ]) && (
            <Link
              href="/admin/dashboard"
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              {t("Admin Back-Office")}
            </Link>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.replace("/login");
            }}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            {t("Sign Out")}
          </button>
        </div>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}
