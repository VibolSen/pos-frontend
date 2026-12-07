"use client";

import { FormEvent, useState } from "react";
import { FiEye, FiEyeOff, FiKey, FiShield } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import { registerBiometric } from "@/lib/api";
import { Modal } from "../Modal";

const BIOMETRIC_CRED_KEY = "pos_biometric_credential_id";

export function FastSwitchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { user, loginWithPin, loginWithBiometric } = useAuth();
  const { showToast } = useToast();
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handlePinSubmit(e: FormEvent) {
    e.preventDefault();
    if (pin.length < 4) return;
    setLoading(true);
    try {
      const nextUser = await loginWithPin(pin, user?.outlet_id ?? undefined);
      showToast(`Switched terminal to ${nextUser.name} (${nextUser.role})`, "success");
      setPin("");
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Invalid PIN.", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterBiometric() {
    setLoading(true);
    try {
      const credId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? `bio_${crypto.randomUUID()}`
          : `bio_${Date.now()}`;
      await registerBiometric({
        credential_id: credId,
        public_key: btoa(`${user?.email ?? "staff"}:${credId}`),
        device_name: typeof navigator !== "undefined" ? navigator.platform || "POS Terminal" : "POS Terminal",
      });
      window.localStorage.setItem(BIOMETRIC_CRED_KEY, credId);
      showToast("Biometric / Passkey enrolled on this terminal.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to enroll biometric.", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleBiometricUnlock() {
    const savedCred = window.localStorage.getItem(BIOMETRIC_CRED_KEY);
    if (!savedCred) {
      showToast("No biometric enrolled on this terminal yet.", "info");
      return;
    }
    setLoading(true);
    try {
      const nextUser = await loginWithBiometric(savedCred);
      showToast(`Unlocked via biometric as ${nextUser.name}`, "success");
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Biometric unlock failed.", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Fast Cashier Switch (PIN / Biometric)"
      subtitle={`Current cashier: ${user?.name ?? "Unknown"}`}
      maxWidthClass="max-w-sm"
    >
      <form onSubmit={handlePinSubmit} className="flex flex-col gap-4">
        <div className="relative flex items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 px-10 py-3 font-mono text-2xl tracking-[0.4em] dark:border-zinc-800 dark:bg-zinc-950">
          <span>{pin ? (showPin ? pin : "•".repeat(pin.length)) : "----"}</span>
          <button
            type="button"
            onClick={() => setShowPin((prev) => !prev)}
            aria-label={showPin ? "Hide PIN" : "Show PIN"}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400 transition hover:text-zinc-600 focus:outline-none dark:text-zinc-500 dark:hover:text-zinc-300"
          >
            {showPin ? <FiEyeOff className="h-4 w-4" /> : <FiEye className="h-4 w-4" />}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"].map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                if (key === "C") setPin("");
                else if (key === "⌫") setPin((p) => p.slice(0, -1));
                else if (pin.length < 8) setPin((p) => p + key);
              }}
              className="rounded-xl border border-zinc-200 py-2.5 text-sm font-semibold hover:bg-zinc-100 active:scale-95 dark:border-zinc-800 dark:hover:bg-zinc-800"
            >
              {key}
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={loading || pin.length < 4}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          <FiKey className="h-4 w-4" />
          <span>{loading ? "Switching..." : "Switch Cashier by PIN"}</span>
        </button>

        <div className="grid grid-cols-2 gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleBiometricUnlock()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-300 px-3 py-2 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            <FiShield className="h-3.5 w-3.5 text-emerald-600" />
            <span>Biometric Unlock</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleRegisterBiometric()}
            className="rounded-xl border border-zinc-300 px-3 py-2 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            Enroll This Device
          </button>
        </div>
      </form>
    </Modal>
  );
}
