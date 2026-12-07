"use client";

import {
  useState,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { usePreferences } from "@/components/PreferencesProvider";

const FIELD_BASE =
  "w-full rounded-xl border border-zinc-200/90 bg-white px-3.5 py-2 text-sm text-zinc-900 shadow-2xs outline-none transition placeholder:text-zinc-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-50 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500";

export function Input({
  label,
  className = "",
  type,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  const { t } = usePreferences();
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";
  const resolvedType = isPassword ? (showPassword ? "text" : "password") : type;

  const inputEl = isPassword ? (
    <div className="relative">
      <input
        type={resolvedType}
        className={`${FIELD_BASE} pr-10 ${className}`}
        {...props}
      />
      <button
        type="button"
        onClick={() => setShowPassword((prev) => !prev)}
        aria-label={showPassword ? t("Hide password") : t("Show password")}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400 transition hover:text-zinc-600 focus:outline-none dark:text-zinc-500 dark:hover:text-zinc-300"
      >
        {showPassword ? (
          <FiEyeOff className="h-4 w-4" />
        ) : (
          <FiEye className="h-4 w-4" />
        )}
      </button>
    </div>
  ) : (
    <input type={type} className={`${FIELD_BASE} ${className}`} {...props} />
  );

  if (!label) {
    return inputEl;
  }
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
        {t(label)}
      </label>
      {inputEl}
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
