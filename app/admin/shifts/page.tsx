"use client";

import { useCallback, useEffect, useState } from "react";
import { FiAlertTriangle, FiDownload, FiEye, FiPrinter } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import {
  Button,
  DataTable,
  DetailDrawer,
  ImportExportBar,
  PageHeader,
  Select,
  StatusBadge,
  TableToolbar,
  type Column,
} from "@/components/ui";
import { getShifts, getShiftZReport } from "@/lib/api";
import { printZReport } from "@/lib/print";
import { exportToExcel } from "@/lib/spreadsheet";
import type { ShiftHistoryItem, ShiftZReport } from "@/lib/types";

export default function AdminShiftsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const outletId = user?.outlet_id ?? 1;
  const isSuperAdmin = user?.role === "super_admin";

  const [shifts, setShifts] = useState<ShiftHistoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<ShiftZReport | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getShifts({
        outlet_id: isSuperAdmin ? undefined : outletId,
        status: statusFilter || undefined,
        q: search || undefined,
      });
      setShifts(res.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load shifts.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [outletId, isSuperAdmin, statusFilter, search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  async function openZReport(id: number) {
    try {
      const res = await getShiftZReport(id);
      setReport(res.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load Z-Report.",
        "error"
      );
    }
  }

  const columns: Column<ShiftHistoryItem>[] = [
    {
      key: "id",
      header: "Shift",
      sticky: "left",
      stickyWidth: 80,
      sortValue: (s) => s.id,
      render: (s) => <span className="font-mono text-xs font-semibold">#{s.id}</span>,
    },
    {
      key: "cashier",
      header: "Cashier",
      sticky: "left",
      stickyWidth: 160,
      sortValue: (s) => s.cashier_name ?? "",
      render: (s) => <span className="font-semibold text-zinc-900 dark:text-zinc-100">{s.cashier_name ?? `User #${s.user_id}`}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 84,
      render: (s) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => openZReport(s.id)}
          aria-label={`Z-Report for Shift #${s.id}`}
          title="View Z-Report"
        >
          <FiEye className="h-3.5 w-3.5" />
        </Button>
      ),
    },
    {
      key: "outlet",
      header: "Outlet",
      sortValue: (s) => s.outlet_name ?? "",
      render: (s) => <span className="text-zinc-500">{s.outlet_name ?? `Outlet #${s.outlet_id}`}</span>,
    },
    {
      key: "opened",
      header: "Opened",
      sortValue: (s) => s.opened_at,
      render: (s) => <span className="font-mono text-xs text-zinc-500">{new Date(s.opened_at).toLocaleString()}</span>,
    },
    {
      key: "closed",
      header: "Closed",
      sortValue: (s) => s.closed_at ?? "",
      render: (s) => <span className="font-mono text-xs text-zinc-500">{s.closed_at ? new Date(s.closed_at).toLocaleString() : "—"}</span>,
    },
    {
      key: "opening_float",
      header: "Opening Float",
      align: "right",
      sortValue: (s) => Number(s.opening_float),
      render: (s) => <span className="font-mono">${Number(s.opening_float).toFixed(2)}</span>,
    },
    {
      key: "expected",
      header: "Expected",
      align: "right",
      sortValue: (s) => Number(s.expected_cash),
      render: (s) => <span className="font-mono">${Number(s.expected_cash).toFixed(2)}</span>,
    },
    {
      key: "counted",
      header: "Counted",
      align: "right",
      sortValue: (s) => (s.counted_cash !== null ? Number(s.counted_cash) : 0),
      render: (s) => <span className="font-mono">{s.counted_cash !== null ? `$${Number(s.counted_cash).toFixed(2)}` : "—"}</span>,
    },
    {
      key: "variance",
      header: "Variance",
      align: "right",
      sortValue: (s) => (s.cash_variance !== null ? Number(s.cash_variance) : 0),
      render: (s) =>
        s.cash_variance === null ? (
          <span className="text-zinc-400">—</span>
        ) : (
          <div className="inline-flex items-center justify-end gap-1.5">
            <span
              className={`font-mono font-semibold ${
                Number(s.cash_variance) < 0
                  ? "text-red-600 dark:text-red-400"
                  : Number(s.cash_variance) > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-zinc-600 dark:text-zinc-300"
              }`}
            >
              {Number(s.cash_variance) >= 0 ? "+" : ""}
              ${Number(s.cash_variance).toFixed(2)}
            </span>
            {s.variance_alert && (
              <span
                title={`Exceeds ±$${s.variance_threshold ?? 5} variance threshold`}
                className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300"
              >
                <FiAlertTriangle className="h-3 w-3" />
                Alert
              </span>
            )}
          </div>
        ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (s) => s.status,
      render: (s) => (
        <StatusBadge
          label={s.status}
          tone={s.status === "open" ? "warning" : "success"}
        />
      ),
    },
  ];

  const alertCount = shifts.filter((s) => s.variance_alert).length;

  return (
    <div className="flex flex-col gap-6">
      {alertCount > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <FiAlertTriangle className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <span>
            <strong>{alertCount} shift{alertCount > 1 ? "s" : ""}</strong> exceeded the configured cash variance alert threshold. Review Z-Reports below.
          </span>
        </div>
      )}
      <PageHeader
        title="Shifts & Z-Reports"
        subtitle="Cash drawer reconciliation, variances, and end-of-shift Z-Reports"
        actions={
          <ImportExportBar
            filename="shifts_report"
            exportRows={() =>
              shifts.map((s) => ({
                shift_id: s.id,
                cashier: s.cashier_name ?? `User #${s.user_id}`,
                outlet: s.outlet_name ?? `Outlet #${s.outlet_id}`,
                opened_at: s.opened_at,
                closed_at: s.closed_at ?? "",
                opening_float: Number(s.opening_float),
                expected_cash: Number(s.expected_cash),
                counted_cash: s.counted_cash !== null ? Number(s.counted_cash) : "",
                cash_variance: s.cash_variance !== null ? Number(s.cash_variance) : "",
                status: s.status,
              }))
            }
          />
        }
      />

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search cashier or outlet..."
        activeFilterCount={statusFilter ? 1 : 0}
        onClearFilters={() => setStatusFilter("")}
        filterContent={
          <Select
            label="Shift Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </Select>
        }
        sortOptions={columns
          .filter((c) => c.sortValue)
          .map((c) => ({ key: c.key, label: c.header }))}
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(k, d) => {
          setSortKey(k);
          setSortDir(d);
        }}
      />

      <DataTable
        columns={columns}
        data={shifts}
        rowKey={(s) => s.id}
        loading={loading}
        emptyMessage="No shifts found."
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(k, d) => {
          setSortKey(k);
          setSortDir(d);
        }}
        selectable
        bulkActions={(selected) => (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              exportToExcel(
                "shifts_selected",
                selected.map((s) => ({
                  shift_id: s.id,
                  cashier: s.cashier_name ?? `User #${s.user_id}`,
                  outlet: s.outlet_name ?? `Outlet #${s.outlet_id}`,
                  opened_at: s.opened_at,
                  closed_at: s.closed_at ?? "",
                  opening_float: Number(s.opening_float),
                  expected_cash: Number(s.expected_cash),
                  counted_cash: s.counted_cash !== null ? Number(s.counted_cash) : "",
                  cash_variance: s.cash_variance !== null ? Number(s.cash_variance) : "",
                  status: s.status,
                }))
              );
              showToast(`Exported ${selected.length} shift(s).`, "success");
            }}
          >
            <FiDownload className="h-3.5 w-3.5" />
            <span>Export Selected</span>
          </Button>
        )}
      />

      <DetailDrawer
        open={Boolean(report)}
        onClose={() => setReport(null)}
        title={`Z-Report — Shift #${report?.shift.id ?? ""}`}
        subtitle={
          report
            ? `${report.shift.outlet_name ?? `Outlet #${report.shift.outlet_id}`} · Cashier: ${report.shift.cashier_name ?? `User #${report.shift.user_id}`}`
            : undefined
        }
        maxWidthClass="max-w-xl"
      >
        {report && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
              <div>
                <p className="text-xs text-zinc-500">Completed Orders</p>
                <p className="font-mono text-base font-bold">{report.totals.sales_count}</p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Net Sales</p>
                <p className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400">
                  ${report.totals.net_sales.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Discounts / Tax</p>
                <p className="font-mono text-xs">
                  -${report.totals.discount_total.toFixed(2)} / ${report.totals.tax_total.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Refunds / Voids ({report.totals.refunded_count})</p>
                <p className="font-mono text-xs text-red-600 dark:text-red-400">
                  ${report.totals.refunded_total.toFixed(2)}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
              <p className="text-xs font-semibold uppercase text-zinc-500">Tender Breakdown</p>
              {report.tenders.length === 0 ? (
                <p className="text-xs text-zinc-500">No payments recorded.</p>
              ) : (
                report.tenders.map((t) => (
                  <div key={t.tender_type} className="flex justify-between">
                    <span className="uppercase">{t.tender_type} ({t.tx_count})</span>
                    <span className="font-mono font-medium">${Number(t.total).toFixed(2)}</span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-1.5 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
              <p className="text-xs font-semibold uppercase text-zinc-500">Cash Drawer</p>
              <div className="flex justify-between"><span>Opening Float</span><span className="font-mono">${report.cash_drawer.opening_float.toFixed(2)}</span></div>
              <div className="flex justify-between"><span>Cash Sales</span><span className="font-mono">${report.cash_drawer.cash_sales.toFixed(2)}</span></div>
              <div className="flex justify-between"><span>Cash In / Out</span><span className="font-mono">+${report.cash_drawer.cash_in.toFixed(2)} / -${report.cash_drawer.cash_out.toFixed(2)}</span></div>
              <div className="flex justify-between border-t border-zinc-200 pt-1.5 font-semibold dark:border-zinc-800">
                <span>Expected Cash</span>
                <span className="font-mono">${report.cash_drawer.expected_cash.toFixed(2)}</span>
              </div>
              {report.cash_drawer.counted_cash !== null && (
                <>
                  <div className="flex justify-between"><span>Counted Cash</span><span className="font-mono">${report.cash_drawer.counted_cash.toFixed(2)}</span></div>
                  <div className="flex justify-between font-bold">
                    <span>Variance</span>
                    <span className="font-mono">${(report.cash_drawer.cash_variance ?? 0).toFixed(2)}</span>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => printZReport(report)}>
                <FiPrinter className="h-4 w-4" />
                <span>Print Z-Report</span>
              </Button>
              <Button onClick={() => setReport(null)}>Close</Button>
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
