"use client";

import { FormEvent, useEffect, useState } from "react";
import { FiCheckCircle, FiCopy, FiEye, FiEyeOff, FiSmartphone } from "react-icons/fi";
import { usePreferences } from "@/components/PreferencesProvider";
import {
  createOverrideRequest,
  getOverrideRequestStatus,
  verifySupervisorPin,
} from "@/lib/api";
import type { OverrideRequest } from "@/lib/types";
import { Modal } from "./Modal";

export function PinOverrideModal({
  open,
  onClose,
  onAuthorized,
  title = "Supervisor PIN Required",
  subtitle = "Enter a supervisor or manager PIN, or scan QR for remote approval.",
}: {
  open: boolean;
  onClose: () => void;
  onAuthorized: (approver: {
    user_id: number;
    user_name: string;
    role: string;
  }) => void;
  title?: string;
  subtitle?: string;
}) {
  const { t } = usePreferences();
  const [mode, setMode] = useState<"pin" | "qr">("pin");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Remote QR Override state (#41)
  const [overrideReq, setOverrideReq] = useState<OverrideRequest | null>(null);
  const [generatingQr, setGeneratingQr] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setMode("pin");
      setOverrideReq(null);
      setError(null);
      return;
    }
  }, [open]);

  // Poll remote override request status every 2.5s
  useEffect(() => {
    if (!open || mode !== "qr" || !overrideReq || overrideReq.status !== "pending") return;
    const interval = setInterval(async () => {
      try {
        const res = await getOverrideRequestStatus(overrideReq.token);
        setOverrideReq(res.data);
        if (res.data.status === "approved") {
          onAuthorized({
            user_id: res.data.approved_by ?? 0,
            user_name: res.data.approved_by_name ?? "Supervisor",
            role: res.data.approved_by_role ?? "supervisor",
          });
          onClose();
        } else if (res.data.status === "rejected") {
          setError("Supervisor rejected the override request.");
        } else if (res.data.status === "expired") {
          setError("Override request expired. Generate a new QR code.");
        }
      } catch {
        // ignore transient poll errors
      }
    }, 2500);
    return () => clearInterval(interval);
  }, [open, mode, overrideReq, onAuthorized, onClose]);

  async function handleStartQr() {
    setMode("qr");
    setError(null);
    if (overrideReq && overrideReq.status === "pending") return;
    setGeneratingQr(true);
    try {
      const res = await createOverrideRequest({
        action: title,
        reason: subtitle,
      });
      setOverrideReq(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create QR override request.");
    } finally {
      setGeneratingQr(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await verifySupervisorPin(pin);
      setPin("");
      onAuthorized(res.data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid PIN code.");
    } finally {
      setSubmitting(false);
    }
  }

  const approveUrl =
    overrideReq && typeof window !== "undefined"
      ? `${window.location.origin}/approve/${overrideReq.token}`
      : "";

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle} maxWidthClass="max-w-sm">
      <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
        <button
          type="button"
          onClick={() => setMode("pin")}
          className={`rounded-lg py-1.5 text-xs font-semibold transition ${
            mode === "pin"
              ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-900 dark:text-zinc-100"
              : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400"
          }`}
        >
          {t("Supervisor PIN")}
        </button>
        <button
          type="button"
          onClick={handleStartQr}
          className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
            mode === "qr"
              ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-900 dark:text-zinc-100"
              : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400"
          }`}
        >
          <FiSmartphone className="h-3.5 w-3.5" />
          <span>{t("Remote QR")}</span>
        </button>
      </div>

      {mode === "pin" ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="relative">
            <input
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              autoFocus
              required
              placeholder={t("Enter PIN code")}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 bg-transparent px-10 py-2.5 text-center font-mono text-lg tracking-widest outline-none focus:border-emerald-500 dark:border-zinc-700"
            />
            <button
              type="button"
              onClick={() => setShowPin((prev) => !prev)}
              aria-label={showPin ? t("Hide password") : t("Show password")}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400 transition hover:text-zinc-600 focus:outline-none dark:text-zinc-500 dark:hover:text-zinc-300"
            >
              {showPin ? <FiEyeOff className="h-4 w-4" /> : <FiEye className="h-4 w-4" />}
            </button>
          </div>
          {error && (
            <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-300 px-3.5 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              {t("Cancel")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {submitting ? t("Verifying...") : t("Authorize")}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col items-center gap-3 text-center">
          {generatingQr ? (
            <p className="py-6 text-xs text-zinc-500">Generating approval token...</p>
          ) : overrideReq ? (
            <>
              <div className="rounded-2xl border border-zinc-200 bg-white p-3 dark:border-zinc-700">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(approveUrl)}`}
                  alt="Remote Approval QR"
                  className="h-40 w-40 rounded-lg"
                />
              </div>
              <p className="text-xs text-zinc-500">
                Scan with a manager phone or open the approval link. Waiting for approval...
              </p>
              <div className="flex w-full items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-950">
                <input
                  type="text"
                  readOnly
                  value={approveUrl}
                  className="flex-1 truncate bg-transparent font-mono text-[11px] outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(approveUrl);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-200 px-2 py-1 text-[11px] font-medium hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700"
                >
                  {copied ? <FiCheckCircle className="h-3 w-3 text-emerald-600" /> : <FiCopy className="h-3 w-3" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </>
          ) : null}

          {error && (
            <p className="w-full rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="flex w-full justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-300 px-3.5 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              {t("Cancel")}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
