"use client";

import { usePreferences } from "@/components/PreferencesProvider";

export function Footer() {
  const { backgroundColor } = usePreferences();
  const hasCustomBg = backgroundColor !== "default";

  return (
    <footer
      className={`border-t border-zinc-200 px-4 py-3 text-xs text-zinc-500 lg:px-8 dark:border-zinc-800 ${
        hasCustomBg ? "bg-(--background)" : "bg-white dark:bg-zinc-900"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>POS System Managements</span>
        <span>Laravel 13 API · Next.js App Router</span>
      </div>
    </footer>
  );
}
