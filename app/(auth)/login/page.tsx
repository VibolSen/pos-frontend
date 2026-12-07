"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { LanguageToggleButton, usePreferences } from "@/components/PreferencesProvider";
import { getDefaultRouteForRole } from "@/components/RoleLayoutFrame";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const { t } = usePreferences();
  const router = useRouter();
  const [email, setEmail] = useState("superadmin@pos.com");
  const [password, setPassword] = useState("password");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      router.replace(getDefaultRouteForRole(user.role));
    }
  }, [user, loading, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const signedInUser = await login(email, password);
      router.replace(getDefaultRouteForRole(signedInUser.role));
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError(t("Unable to reach backend API. Make sure Laravel is running."));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid overflow-hidden rounded-3xl border border-zinc-200/80 bg-white/95 shadow-xl ring-1 ring-zinc-950/5 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-900/95 dark:ring-white/10 md:grid-cols-2">
      <div className="hidden items-center justify-center bg-gradient-to-br from-emerald-50/90 via-teal-50/50 to-zinc-50 p-10 dark:from-emerald-950/30 dark:via-zinc-900 dark:to-zinc-950 md:flex">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/illustration/pos-machine.svg"
          alt="POS Machine Illustration"
          className="max-h-80 w-full max-w-xs object-contain drop-shadow-md"
        />
      </div>

      <div className="flex flex-col justify-center p-8 sm:p-10">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo/edc.svg"
              alt="POS Logo"
              className="h-11 w-11 rounded-2xl bg-white p-1 object-contain shadow-sm ring-1 ring-zinc-200/80 dark:ring-zinc-800"
            />
            <div>
              <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">{t("POS System")}</h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t("Sign in with your staff account")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LanguageToggleButton />
            <ThemeToggleButton />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              {t("Email")}
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-xl border border-zinc-200/90 bg-white px-3.5 py-2.5 text-sm shadow-2xs outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700/80 dark:bg-zinc-950"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              {t("Password")}
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-zinc-200/90 bg-white py-2.5 pl-3.5 pr-10 text-sm shadow-2xs outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700/80 dark:bg-zinc-950"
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
          </div>

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 active:scale-[0.99] disabled:opacity-50"
          >
            {submitting ? t("Signing in...") : t("Sign In")}
          </button>
        </form>
      </div>
    </div>
  );
}
