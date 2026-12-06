"use client";

import { useCallback, useEffect, useState } from "react";
import { FiAlertTriangle, FiCloud, FiCloudOff, FiRefreshCw } from "react-icons/fi";
import { useToast } from "@/components/ToastProvider";
import { syncOfflineSales } from "@/lib/api";
import {
  listQueuedOfflineSales,
  markOfflineSaleConflict,
  removeQueuedOfflineSale,
  type QueuedOfflineSale,
} from "@/lib/offlineDb";

export function OfflineSyncBar({
  onSynced,
}: {
  onSynced?: () => void;
}) {
  const { showToast } = useToast();
  const [online, setOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine
  );
  const [queue, setQueue] = useState<QueuedOfflineSale[]>([]);
  const [syncing, setSyncing] = useState(false);

  const refreshQueue = useCallback(async () => {
    const items = await listQueuedOfflineSales();
    setQueue(items);
    return items;
  }, []);

  const handleSync = useCallback(async () => {
    const items = await listQueuedOfflineSales();
    if (items.length === 0 || !navigator.onLine) return;
    setSyncing(true);
    try {
      const res = await syncOfflineSales(items.map((i) => i.payload));
      for (const s of res.data.synced) {
        await removeQueuedOfflineSale(s.idempotency_key);
      }
      for (const d of res.data.duplicates) {
        await removeQueuedOfflineSale(d.idempotency_key);
      }
      for (const c of res.data.conflicts) {
        await markOfflineSaleConflict(c.idempotency_key, c.reason);
      }
      await refreshQueue();
      showToast(res.message, res.data.conflicts.length > 0 ? "error" : "success");
      onSynced?.();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Offline sync failed.",
        "error"
      );
    } finally {
      setSyncing(false);
    }
  }, [onSynced, refreshQueue, showToast]);

  useEffect(() => {
    void refreshQueue();
    const onOnline = () => {
      setOnline(true);
      void handleSync();
    };
    const onOffline = () => setOnline(false);
    const onQueueChanged = () => void refreshQueue();

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("pos-offline-queue-updated", onQueueChanged);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("pos-offline-queue-updated", onQueueChanged);
    };
  }, [handleSync, refreshQueue]);

  const conflicts = queue.filter((q) => q.status === "conflict");

  if (online && queue.length === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
        <FiCloud className="h-3.5 w-3.5" />
        <span>Online · Synced</span>
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
          !online
            ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
            : conflicts.length > 0
            ? "border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
            : "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
        }`}
      >
        {!online ? (
          <FiCloudOff className="h-3.5 w-3.5" />
        ) : conflicts.length > 0 ? (
          <FiAlertTriangle className="h-3.5 w-3.5" />
        ) : (
          <FiCloud className="h-3.5 w-3.5" />
        )}
        <span>
          {!online ? "Offline Mode" : "Pending Sync"} ({queue.length})
          {conflicts.length > 0 ? ` · ${conflicts.length} conflict` : ""}
        </span>
      </span>

      {online && queue.length > 0 && (
        <button
          type="button"
          disabled={syncing}
          onClick={() => void handleSync()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          <FiRefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
          <span>{syncing ? "Syncing..." : "Sync Queue"}</span>
        </button>
      )}
    </div>
  );
}
