"use client";

import { FiPrinter } from "react-icons/fi";
import { usePreferences } from "@/components/PreferencesProvider";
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
  if (!receipt) return null;

  const { sale, lines } = receipt;
  const storeName = settings?.store_name || "POS Store";
  const receiptHeader = settings?.receipt_header || "Thank you for shopping!";
  const receiptFooter = settings?.receipt_footer || "Please come again!";

  return (
    <Modal
      open={Boolean(receipt)}
      onClose={onClose}
      title={`Receipt ${sale.receipt_number}`}
      subtitle={`Status: ${sale.status.toUpperCase()} · Currency: ${sale.currency}`}
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col gap-4 text-sm">
        <div className="rounded-xl border border-dashed border-zinc-300 p-4 dark:border-zinc-700">
          <div className="mb-3 text-center">
            <p className="text-base font-bold">{storeName}</p>
            <p className="text-[11px] text-zinc-500">{receiptHeader}</p>
            <p className="font-mono text-xs text-zinc-500">
              {sale.receipt_number}
            </p>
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
              <span className="text-zinc-500">{t("Tax")}</span>
              <span className="font-mono">
                ${Number(sale.tax_total).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between pt-2 text-base font-bold">
              <span>{t("Grand Total")}</span>
              <span className="font-mono">
                ${Number(sale.grand_total).toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2">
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
