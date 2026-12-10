"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowLeft, FiCheckCircle, FiClock, FiRefreshCw } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import { getKitchenOrders, updateKitchenOrderStatus } from "@/lib/api";
import type { KitchenOrder } from "@/lib/types";

const NEXT_STATUS: Record<KitchenOrder["status"], KitchenOrder["status"] | null> = {
  pending: "preparing",
  preparing: "ready",
  ready: "served",
  served: null,
};

const NEXT_LABEL: Record<KitchenOrder["status"], string> = {
  pending: "Start Preparing",
  preparing: "Mark Ready",
  ready: "Mark Served",
  served: "Completed",
};

const CARD_ACCENT: Record<KitchenOrder["status"], string> = {
  pending: "border-amber-400 bg-amber-50/40 dark:border-amber-700 dark:bg-amber-950/20",
  preparing: "border-sky-400 bg-sky-50/40 dark:border-sky-700 dark:bg-sky-950/20",
  ready: "border-emerald-400 bg-emerald-50/40 dark:border-emerald-700 dark:bg-emerald-950/20",
  served: "border-zinc-300 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900",
};

export default function KdsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    try {
      const res = await getKitchenOrders({
        outlet_id: user?.outlet_id ?? undefined,
        status: statusFilter || undefined,
      });
      setOrders(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load kitchen tickets.", "error");
    } finally {
      setLoading(false);
    }
  }, [user?.outlet_id, statusFilter, showToast]);

  useEffect(() => {
    void loadOrders();
    const interval = setInterval(() => {
      void loadOrders();
    }, 8000);
    return () => clearInterval(interval);
  }, [loadOrders]);

  async function advanceOrder(order: KitchenOrder) {
    const next = NEXT_STATUS[order.status];
    if (!next) return;
    try {
      await updateKitchenOrderStatus(order.id, next);
      showToast(`${order.ticket_number} → ${next.toUpperCase()}`, "success");
      void loadOrders();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update ticket.", "error");
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 p-4 text-zinc-900 sm:p-6 dark:bg-zinc-950 dark:text-zinc-50">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-3">
            <Link
              href="/pos"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              <FiArrowLeft className="h-3.5 w-3.5" />
              <span>POS</span>
            </Link>
            <div>
              <h1 className="text-lg font-bold">Kitchen Display System (KDS)</h1>
              <p className="text-xs text-zinc-500">
                Auto-refreshes every 8 seconds · {orders.length} active ticket{orders.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["", "pending", "preparing", "ready", "all"] as const).map((st) => (
              <button
                key={st || "active"}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  statusFilter === st
                    ? "bg-emerald-600 text-white"
                    : "border border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                }`}
              >
                {st === "" ? "Active" : st}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void loadOrders()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              <FiRefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        {loading ? (
          <div className="py-16 text-center text-sm text-zinc-500">Loading kitchen tickets...</div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white py-16 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
            No kitchen orders in this queue. Fire an order from the POS Terminal to see it appear here live.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className={`flex flex-col justify-between rounded-2xl border-2 p-4 shadow-xs ${CARD_ACCENT[order.status]}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-zinc-200/70 pb-2.5 dark:border-zinc-800">
                    <div>
                      <p className="font-mono text-sm font-bold">{order.ticket_number}</p>
                      <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        {order.table_name ? `${order.table_name} (${order.table_zone})` : order.order_type.replace("_", " ").toUpperCase()}
                      </p>
                    </div>
                    <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white dark:bg-zinc-100 dark:text-zinc-900">
                      {order.status}
                    </span>
                  </div>

                  <ul className="mt-3 space-y-2 text-sm">
                    {order.items.map((item, idx) => (
                      <li key={idx} className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-semibold">
                            {item.quantity}× {item.name}
                          </span>
                          {item.unit_name && (
                            <span className="ml-1 text-xs text-zinc-500">({item.unit_name})</span>
                          )}
                          {item.modifiers && item.modifiers.length > 0 && (
                            <p className="text-xs text-amber-700 dark:text-amber-300">
                              + {item.modifiers.join(", ")}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>

                  {order.notes && (
                    <p className="mt-2 rounded-lg bg-white/70 px-2.5 py-1.5 text-xs italic text-zinc-600 dark:bg-zinc-900/70 dark:text-zinc-300">
                      Note: {order.notes}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-200/70 pt-3 dark:border-zinc-800">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500">
                    <FiClock className="h-3 w-3" />
                    {new Date(order.fired_at || order.created_at).toLocaleTimeString()}
                  </span>
                  {NEXT_STATUS[order.status] && (
                    <button
                      type="button"
                      onClick={() => advanceOrder(order)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <FiCheckCircle className="h-3.5 w-3.5" />
                      <span>{NEXT_LABEL[order.status]}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
