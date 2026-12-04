"use client";

import Link from "next/link";
import { FiMenu, FiMonitor, FiUser } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { LanguageToggleButton, usePreferences } from "@/components/PreferencesProvider";
import { ThemeToggleButton } from "@/components/ThemeProvider";

export function Header({
  title = "Back-Office Management",
  onToggleSidebar,
  onOpenMobileMenu,
}: {
  title?: string;
  onToggleSidebar?: () => void;
  onOpenMobileMenu?: () => void;
}) {
  const { user, hasRole, hasPermission } = useAuth();
  const { backgroundColor, t } = usePreferences();
  const handleToggle = onToggleSidebar ?? onOpenMobileMenu;
  const hasCustomBg = backgroundColor !== "default";

  return (
    <header
      className={`sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-zinc-200/80 px-4 backdrop-blur-md lg:px-8 dark:border-zinc-800/80 ${
        hasCustomBg ? "bg-(--background)" : "bg-white/80 dark:bg-zinc-950/80"
      }`}
    >
      <div className="flex items-center gap-3">
        {handleToggle && (
          <button
            type="button"
            onClick={handleToggle}
            aria-label={t("Toggle sidebar")}
            title={t("Toggle Sidebar")}
            className="rounded-xl border border-zinc-200/80 bg-white p-2 text-zinc-700 shadow-2xs transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <FiMenu className="h-4 w-4" />
          </button>
        )}
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-sm font-semibold tracking-tight text-zinc-700 dark:text-zinc-200">
            {t(title)}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <LanguageToggleButton />
        <ThemeToggleButton />
        {user && (
          <Link
            href="/profile"
            title={t("My Profile")}
            aria-label={t("My Profile")}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200/80 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 shadow-2xs transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <FiUser className="h-3 w-3" />
            </span>
            <span className="hidden max-w-28 truncate sm:inline">{user.name}</span>
          </Link>
        )}
        {hasRole([
          "super_admin",
          "admin",
          "outlet_manager",
          "supervisor",
          "cashier",
        ]) &&
          (!user?.capabilities || hasPermission("sales.create")) && (
          <Link
            href="/pos"
            title={t("Open POS Terminal")}
            aria-label={t("Open POS Terminal")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-500 active:scale-[0.98]"
          >
            <FiMonitor className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("POS Terminal")}</span>
          </Link>
        )}
      </div>
    </header>
  );
}
