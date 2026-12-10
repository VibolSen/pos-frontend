"use client";

import { useEffect, useRef, useState } from "react";
import { FiMail, FiMessageSquare, FiPrinter, FiSend } from "react-icons/fi";
import { usePreferences } from "@/components/PreferencesProvider";
import { formatKhr, isSettingEnabled, useSettings } from "@/components/SettingsProvider";
import { useToast } from "@/components/ToastProvider";
import { dispatchDigitalReceipt, printEscPosReceipt } from "@/lib/api";
import { printThermalReceipt } from "@/lib/print";
import type { CheckoutResponse, SystemSettings } from "@/lib/types";
import { Modal } from "../Modal";

export function ReceiptModal({
  receipt,
  settings,
  onClose,
}: {
  receipt: CheckoutResponse | null;
  settings?: SystemSettings | null;
  onClose: () => void;
}) {
  const { t } = usePreferences();
  const { settings: ctxSettings } = useSettings();
  const { showToast } = useToast();
  const mergedSettings = settings ?? ctxSettings;
  const autoPrintedRef = useRef<string | null>(null);
  const [dispatchChannel, setDispatchChannel] = useState<"email" | "sms">("email");
  const [dispatchRecipient, setDispatchRecipient] = useState("");
  const [dispatching, setDispatching] = useState(false);
  const [escPosLoading, setEscPosLoading] = useState(false);

  useEffect(() => {
    if (!receipt) return;
    if (
      isSettingEnabled(mergedSettings?.receipt_auto_print, false) &&
      autoPrintedRef.current !== receipt.sale.receipt_number
    ) {
      autoPrintedRef.current = receipt.sale.receipt_number;
      printThermalReceipt({
        sale: receipt.sale,
        lines: receipt.lines,
        settings: mergedSettings,
      });
    }
  }, [receipt, mergedSettings]);

  if (!receipt) return null;

  const { sale, lines } = receipt;
  const storeName = mergedSettings?.store_name || "POS Store";
  const receiptHeader = mergedSettings?.receipt_header || "Thank you for shopping!";
  const receiptFooter = mergedSettings?.receipt_footer || "Please come again!";
  const showKhr = isSettingEnabled(mergedSettings?.receipt_show_khr, true);
  const taxLabel = mergedSettings?.tax_label || t("Tax");

  return (
    <Modal
      open={Boolean(receipt)}
      onClose={onClose}
      title={`Receipt ${sale.receipt_number}`}
      subtitle={`Status: ${sale.status.toUpperCase()} · Currency: ${sale.currency}`}
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col gap-4 text-sm">
        {sale.status === "training" && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs font-bold text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
            PRACTICE / TRAINING RECEIPT — No stock or revenue was recorded
          </div>
        )}
        <div className="rounded-xl border border-dashed border-zinc-300 p-4 dark:border-zinc-700">
          <div className="mb-3 text-center">
            <p className="text-base font-bold">{storeName}</p>
            {mergedSettings?.tax_id && (
              <p className="text-[11px] text-zinc-500">
                VAT TIN: {mergedSettings.tax_id}
              </p>
            )}
            <p className="text-[11px] text-zinc-500">{receiptHeader}</p>
            <p className="font-mono text-xs text-zinc-500">
              {sale.receipt_number}
            </p>
            {sale.tax_invoice_number && (
              <p className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                Tax Inv: {sale.tax_invoice_number}
              </p>
            )}
          </div>

          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {lines.map((line, idx) => (
              <li
                key={`${line.product_id}-${idx}`}
                className="flex justify-between py-2"
              >
                <div>
                  <p className="font-medium">{line.product_name}</p>
                  <p className="text-xs text-zinc-500">
                    {Number(line.quantity)} × $
                    {Number(line.unit_price).toFixed(2)}
                  </p>
                </div>
                <span className="font-mono font-medium">
                  ${Number(line.subtotal).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-3 space-y-1 border-t border-zinc-200 pt-3 text-xs dark:border-zinc-800">
            <div className="flex justify-between">
              <span className="text-zinc-500">{t("Subtotal")}</span>
              <span className="font-mono">
                ${Number(sale.subtotal).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">{t("Discount")}</span>
              <span className="font-mono">
                -${Number(sale.discount_total).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">{taxLabel}</span>
              <span className="font-mono">
                ${Number(sale.tax_total).toFixed(2)}
              </span>
            </div>
            {Number(sale.service_charge ?? 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-zinc-500">{t("Service Charge")}</span>
                <span className="font-mono">
                  ${Number(sale.service_charge).toFixed(2)}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-2 text-base font-bold">
              <span>{t("Grand Total")}</span>
              <span className="font-mono">
                ${Number(sale.grand_total).toFixed(2)}
              </span>
            </div>
            {showKhr && (
              <div className="flex justify-between text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                <span>KHR (@{mergedSettings?.khr_exchange_rate ?? 4100})</span>
                <span className="font-mono">
                  {formatKhr(Number(sale.grand_total), mergedSettings)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Digital Receipt Dispatch (Email / SMS) */}
        <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
              Send Digital Receipt
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setDispatchChannel("email")}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium ${
                  dispatchChannel === "email"
                    ? "bg-emerald-600 text-white"
                    : "border border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                }`}
              >
                <FiMail className="h-3 w-3" />
                <span>Email</span>
              </button>
              <button
                type="button"
                onClick={() => setDispatchChannel("sms")}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium ${
                  dispatchChannel === "sms"
                    ? "bg-emerald-600 text-white"
                    : "border border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                }`}
              >
                <FiMessageSquare className="h-3 w-3" />
                <span>SMS</span>
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              type={dispatchChannel === "email" ? "email" : "tel"}
              placeholder={
                dispatchChannel === "email"
                  ? "customer@example.com"
                  : "+855 12 345 678"
              }
              value={dispatchRecipient}
              onChange={(e) => setDispatchRecipient(e.target.value)}
              className="flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            />
            <button
              type="button"
              disabled={dispatching || !dispatchRecipient.trim()}
              onClick={async () => {
                setDispatching(true);
                try {
                  const res = await dispatchDigitalReceipt(sale.id, {
                    channel: dispatchChannel,
                    recipient: dispatchRecipient.trim(),
                  });
                  showToast(res.message, "success");
                  setDispatchRecipient("");
                } catch (err) {
                  showToast(
                    err instanceof Error ? err.message : "Dispatch failed.",
                    "error"
                  );
                } finally {
                  setDispatching(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
            >
              <FiSend className="h-3 w-3" />
              <span>{dispatching ? "Sending..." : "Send"}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={escPosLoading}
            onClick={async () => {
              setEscPosLoading(true);
              try {
                const res = await printEscPosReceipt(sale.id, { open_drawer: true });
                showToast(
                  `ESC/POS job ready (${res.data.bytes_length} bytes).`,
                  "success"
                );
              } catch (err) {
                showToast(
                  err instanceof Error ? err.message : "ESC/POS job failed.",
                  "error"
                );
              } finally {
                setEscPosLoading(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 px-3 py-2 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            <FiPrinter className="h-3.5 w-3.5" />
            <span>{escPosLoading ? "ESC/POS..." : "ESC/POS"}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              printThermalReceipt({
                sale,
                lines,
                outletName: storeName,
                header: receiptHeader,
                footer: receiptFooter,
                paperWidth: "58mm",
                settings: mergedSettings,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            <FiPrinter className="h-4 w-4" />
            <span>58mm</span>
          </button>
          <button
            type="button"
            onClick={() =>
              printThermalReceipt({
                sale,
                lines,
                outletName: storeName,
                header: receiptHeader,
                footer: receiptFooter,
                paperWidth: "80mm",
                settings: mergedSettings,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            <FiPrinter className="h-4 w-4" />
            <span>{t("Print 80mm")}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            {t("Done")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
