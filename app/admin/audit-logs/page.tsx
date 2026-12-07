"use client";

import { useCallback, useEffect, useState } from "react";
import { FiDownload } from "react-icons/fi";
import { useToast } from "@/components/ToastProvider";
import {
  Button,
  DataTable,
  ImportExportBar,
  PageHeader,
  StatusBadge,
  TableToolbar,
  type Column,
} from "@/components/ui";
import { getAuditLogs } from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { AuditLog } from "@/lib/types";

export default function AdminAuditLogsPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAuditLogs({ q: search || undefined });
      setLogs(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load audit logs.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  const columns: Column<AuditLog>[] = [
    { key: "id", header: "ID", sticky: "left", stickyWidth: 72, sortValue: (l) => l.id, render: (l) => <span className="font-mono text-xs text-zinc-500">#{l.id}</span> },
    { key: "user", header: "User", sticky: "left", stickyWidth: 160, sortValue: (l) => l.user_name ?? "", render: (l) => <span className="font-semibold text-zinc-900 dark:text-zinc-100">{l.user_name ?? "System"}</span> },
    { key: "action", header: "Action", sortValue: (l) => l.action, render: (l) => <StatusBadge label={l.action} tone="info" /> },
    { key: "entity", header: "Entity", sortValue: (l) => l.entity_type ?? "", render: (l) => <span className="font-mono text-xs text-zinc-500">{l.entity_type ? `${l.entity_type}${l.entity_id ? ` #${l.entity_id}` : ""}` : "—"}</span> },
    { key: "desc", header: "Details", render: (l) => <span className="text-zinc-600 dark:text-zinc-300">{l.description ?? "—"}</span> },
    { key: "time", header: "Time", sortValue: (l) => l.created_at, render: (l) => <span className="font-mono text-xs text-zinc-500">{new Date(l.created_at).toLocaleString()}</span> },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Audit Logs"
        subtitle="Track system changes, stock receipts, and administrative actions"
        actions={
          <ImportExportBar
            filename="audit_logs"
            exportRows={() =>
              logs.map((l) => ({
                timestamp: l.created_at,
                user: l.user_name ?? "System",
                action: l.action,
                entity: l.entity_type ?? "",
                description: l.description ?? "",
              }))
            }
          />
        }
      />

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search user, action, or details..."
        sortOptions={columns.filter((c) => c.sortValue).map((c) => ({ key: c.key, label: c.header }))}
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(k, d) => { setSortKey(k); setSortDir(d); }}
      />

      <DataTable
        columns={columns}
        data={logs}
        rowKey={(l) => l.id}
        loading={loading}
        emptyMessage="No audit logs recorded yet."
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(k, d) => { setSortKey(k); setSortDir(d); }}
        selectable
        bulkActions={(selected) => (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              exportToExcel("audit_logs_selected", selected.map((l) => ({ timestamp: l.created_at, user: l.user_name ?? "System", action: l.action, description: l.description ?? "" })));
              showToast(`Exported ${selected.length} log(s).`, "success");
            }}
          >
            <FiDownload className="h-3.5 w-3.5" /><span>Export Selected</span>
          </Button>
        )}
      />
    </div>
  );
}
