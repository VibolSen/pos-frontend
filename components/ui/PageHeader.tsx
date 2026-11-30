"use client";

import type { ReactNode } from "react";
import { usePreferences } from "@/components/PreferencesProvider";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  const { t } = usePreferences();

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200/70 pb-4 dark:border-zinc-800/70">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">{t(title)}</h1>
        {subtitle && (
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{t(subtitle)}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
