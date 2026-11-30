"use client";

import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { usePreferences } from "@/components/PreferencesProvider";

const FIELD_BASE =
  "w-full rounded-xl border border-zinc-200/90 bg-white px-3.5 py-2 text-sm text-zinc-900 shadow-2xs outline-none transition placeholder:text-zinc-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-50 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500";

export function Input({
  label,
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  const { t } = usePreferences();
  if (!label) {
    return <input className={`${FIELD_BASE} ${className}`} {...props} />;
  }
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
        {t(label)}
      </label>
      <input className={`${FIELD_BASE} ${className}`} {...props} />
    </div>
  );
}

export function Textarea({
  label,
  className = "",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  const { t } = usePreferences();
  if (!label) {
    return <textarea className={`${FIELD_BASE} ${className}`} {...props} />;
  }
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
        {t(label)}
      </label>
      <textarea className={`${FIELD_BASE} ${className}`} {...props} />
    </div>
  );
}

export function Select({
  label,
  className = "",
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  const { t } = usePreferences();
  const selectEl = (
    <select
      className={`${FIELD_BASE} dark:bg-zinc-900 ${className}`}
      {...props}
    >
      {children}
    </select>
  );

  if (!label) return selectEl;
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
        {t(label)}
      </label>
      {selectEl}
    </div>
  );
}
