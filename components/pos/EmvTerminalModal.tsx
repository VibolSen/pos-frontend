"use client";

import { useState } from "react";
import { FiAlertTriangle, FiCheckCircle, FiCreditCard, FiRefreshCw } from "react-icons/fi";
import { authorizeEmvPayment } from "@/lib/api";
import type { EmvTransaction } from "@/lib/types";
import { Modal } from "../Modal";

export function EmvTerminalModal({
  open,
  amount,
  currency,
  outletId,
  onClose,
  onApproved,
}: {
  open: boolean;
  amount: number;
  currency: "USD" | "KHR";
  outletId: number;
  onClose: () => void;
  onApproved: (tx: EmvTransaction) => void;
}) {
  const [entryMode, setEntryMode] = useState<"chip" | "contactless" | "swipe">("contactless");
  const [cardBrand, setCardBrand] = useState("VISA");
  const [cardLast4, setCardLast4] = useState("4242");
  const [simulateDecline, setSimulateDecline] = useState(false);
  const [phase, setPhase] = useState<"ready" | "processing" | "approved" | "declined">("ready");
  const [txResult, setTxResult] = useState<EmvTransaction | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleAuthorize() {
    setPhase("processing");
    setErrorMsg(null);
    try {
      const res = await authorizeEmvPayment({
        outlet_id: outletId,
        amount,
        currency,
        entry_mode: entryMode,
        card_brand: cardBrand,
        card_last4: cardLast4.padStart(4, "0").slice(-4),
        simulate_decline: simulateDecline,
      });
      setTxResult(res.data);
      setPhase("approved");
      setTimeout(() => {
        onApproved(res.data);
        setPhase("ready");
      }, 650);
    } catch (err) {
      setPhase("declined");
      setErrorMsg(err instanceof Error ? err.message : "Card declined by issuer.");
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (phase !== "processing") {
          setPhase("ready");
          onClose();
        }
      }}
      title="EMV Card Terminal (P2PE)"
      subtitle={`Amount to charge: $${amount.toFixed(2)} (${currency})`}
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col gap-4 text-sm">
        {phase === "ready" && (
          <>
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-center dark:border-zinc-800 dark:bg-zinc-950">
              <FiCreditCard className="mx-auto h-10 w-10 text-emerald-600" />
              <p className="mt-2 font-semibold">Tap, Insert, or Swipe Card</p>
              <p className="text-xs text-zinc-500">
                P2PE encrypted terminal ready for authorization
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(["contactless", "chip", "swipe"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setEntryMode(mode)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition ${
                    entryMode === mode
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                      : "border-zinc-300 dark:border-zinc-700"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select
                value={cardBrand}
                onChange={(e) => setCardBrand(e.target.value)}
                className="rounded-xl border border-zinc-300 bg-transparent px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="VISA">VISA</option>
                <option value="MASTERCARD">Mastercard</option>
                <option value="UNIONPAY">UnionPay</option>
                <option value="JCB">JCB</option>
              </select>
              <input
                type="text"
                maxLength={4}
                value={cardLast4}
                onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ""))}
                placeholder="Last 4 digits"
                className="rounded-xl border border-zinc-300 bg-transparent px-3 py-2 font-mono text-xs dark:border-zinc-700"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-zinc-500">
              <input
                type="checkbox"
                checked={simulateDecline}
                onChange={(e) => setSimulateDecline(e.target.checked)}
                className="h-3.5 w-3.5 accent-red-600"
              />
              <span>Simulate issuer decline (test error feedback)</span>
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-medium dark:border-zinc-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleAuthorize()}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Authorize ${amount.toFixed(2)}
              </button>
            </div>
          </>
        )}

        {phase === "processing" && (
          <div className="py-8 text-center">
            <FiRefreshCw className="mx-auto h-9 w-9 animate-spin text-emerald-600" />
            <p className="mt-3 font-semibold">Communicating with EMV Gateway...</p>
            <p className="text-xs text-zinc-500">Do not remove card</p>
          </div>
        )}

        {phase === "approved" && txResult && (
          <div className="py-6 text-center">
            <FiCheckCircle className="mx-auto h-10 w-10 text-emerald-600" />
            <p className="mt-2 text-base font-bold text-emerald-700 dark:text-emerald-400">
              Payment Approved
            </p>
            <p className="mt-1 font-mono text-xs text-zinc-500">
              {txResult.card_brand} ****{txResult.card_last4} · Auth: {txResult.auth_code}
            </p>
          </div>
        )}

        {phase === "declined" && (
          <div className="space-y-4 py-4 text-center">
            <FiAlertTriangle className="mx-auto h-10 w-10 text-red-500" />
            <div>
              <p className="text-base font-bold text-red-600">Card Declined</p>
              <p className="mt-1 text-xs text-zinc-500">{errorMsg}</p>
            </div>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPhase("ready");
                  onClose();
                }}
                className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-medium dark:border-zinc-700"
              >
                Switch Tender
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimulateDecline(false);
                  setPhase("ready");
                }}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Retry Card
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
