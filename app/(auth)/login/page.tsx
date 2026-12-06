"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { LanguageToggleButton, usePreferences } from "@/components/PreferencesProvider";
import { getDefaultRouteForRole } from "@/components/RoleLayoutFrame";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import { API_BASE_URL, ApiError } from "@/lib/api";

export default function LoginPage() {
  const { user, loading, login, loginWithPin, loginWithBiometric } = useAuth();
  const { t } = usePreferences();
  const router = useRouter();
  const [mode, setMode] = useState<"email" | "pin">("email");
  const [email, setEmail] = useState("superadmin@pos.com");
  const [password, setPassword] = useState("password");
  const [pinCode, setPinCode] = useState("");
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
      const signedInUser =
        mode === "pin"
          ? await loginWithPin(pinCode)
          : await login(email, password);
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
    <div className="rounded-3xl border border-zinc-200/80 bg-white/95 p-8 shadow-xl ring-1 ring-zinc-950/5 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-900/95 dark:ring-white/10">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-lg font-extrabold text-white shadow-sm">
            P
          </div>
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

      <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-1 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-950">
        <button
          type="button"
          onClick={() => {
            setMode("email");
            setError(null);
          }}
          className={`rounded-lg py-1.5 transition ${
            mode === "email"
              ? "bg-emerald-600 text-white shadow-xs"
              : "text-zinc-600 dark:text-zinc-400"
          }`}
        >
          Email & Password
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("pin");
            setError(null);
          }}
          className={`rounded-lg py-1.5 transition ${
            mode === "pin"
              ? "bg-emerald-600 text-white shadow-xs"
              : "text-zinc-600 dark:text-zinc-400"
          }`}
        >
          Terminal PIN / Biometric
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {mode === "email" ? (
          <>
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
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="rounded-xl border border-zinc-200/90 bg-white px-3.5 py-2.5 text-sm shadow-2xs outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700/80 dark:bg-zinc-950"
              />
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pinCode" className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Staff Terminal PIN
              </label>
              <input
                id="pinCode"
                type="password"
                inputMode="numeric"
                required
                minLength={4}
                maxLength={10}
                placeholder="Enter 4-8 digit PIN"
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ""))}
                className="rounded-xl border border-zinc-200/90 bg-white px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.4em] shadow-2xs outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700/80 dark:bg-zinc-950"
              />
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                const credId = window.localStorage.getItem("pos_biometric_credential_id");
                if (!credId) {
                  setError("No biometric enrolled on this terminal yet. Sign in and enroll from Switch Cashier.");
                  return;
                }
                setError(null);
                setSubmitting(true);
                try {
                  const signedInUser = await loginWithBiometric(credId);
                  router.replace(getDefaultRouteForRole(signedInUser.role));
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Biometric login failed.");
                } finally {
                  setSubmitting(false);
                }
              }}
              className="rounded-xl border border-zinc-300 px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Sign in with Enrolled Biometric
            </button>
          </div>
        )}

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

      <div className="mt-6 border-t border-zinc-200 pt-4 text-xs text-zinc-500 dark:border-zinc-800">
        <p>
          API: <code className="font-mono">{API_BASE_URL}</code>
        </p>
        <p className="mt-1">
          Demo accounts: <code>superadmin@pos.com</code> /{" "}
          <code>cashier@pos.com</code> (password: <code>password</code>)
        </p>
      </div>
    </div>
  );
}
