"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import {
  Card,
  DataTable,
  ImportExportBar,
  Input,
  PageHeader,
  type Column,
} from "@/components/ui";
import { getFinancialReport, getReasonCodeReport } from "@/lib/api";
import type { FinancialReport, ReasonCodeReport } from "@/lib/types";

export default function AdminReportsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const outletId = user?.outlet_id ?? 1;
  const isSuperAdmin = user?.role === "super_admin";

  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 8)}01`;

  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [report, setReport] = useState<FinancialReport | null>(null);
  const [reasonReport, setReasonReport] = useState<ReasonCodeReport | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        from,
        to,
        outlet_id: isSuperAdmin ? undefined : outletId,
      };
      const [finRes, reasonRes] = await Promise.all([
        getFinancialReport(params),
        getReasonCodeReport(params).catch(() => null),
      ]);
      setReport(finRes.data);
      if (reasonRes) setReasonReport(reasonRes.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load financial report.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [from, to, outletId, isSuperAdmin, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const categoryCols: Column<FinancialReport["by_category"][number]>[] = [
    { key: "cat", header: "Category", sortValue: (r) => r.category_name, render: (r) => <span className="font-medium">{r.category_name}</span> },
    { key: "units", header: "Units Sold", align: "right", sortValue: (r) => Number(r.units_sold), render: (r) => <span className="font-mono">{Number(r.units_sold)}</span> },
    { key: "rev", header: "Revenue", align: "right", sortValue: (r) => Number(r.revenue), render: (r) => <span className="font-mono font-semibold">${Number(r.revenue).toFixed(2)}</span> },
  ];

  const cashierCols: Column<FinancialReport["by_cashier"][number]>[] = [
    { key: "cashier", header: "Cashier", sortValue: (r) => r.cashier_name, render: (r) => <span className="font-medium">{r.cashier_name}</span> },
    { key: "orders", header: "Orders", align: "right", sortValue: (r) => r.orders_count, render: (r) => <span className="font-mono">{r.orders_count}</span> },
    { key: "sales", header: "Net Sales", align: "right", sortValue: (r) => Number(r.net_sales), render: (r) => <span className="font-mono font-semibold">${Number(r.net_sales).toFixed(2)}</span> },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Financial Reports"
        subtitle="Profit & loss summary, tax collected, tender mix, and category performance"
        actions={
          <ImportExportBar
            filename={`financial_report_${from}_to_${to}`}
            exportRows={() =>
              report
                ? [
                    {
                      period_from: report.range.from,
                      period_to: report.range.to,
                      orders_count: report.summary.orders_count,
                      gross_sales: report.summary.gross_sales,
                      discount_total: report.summary.discount_total,
                      tax_total: report.summary.tax_total,
                      net_sales: report.summary.net_sales,
                      cogs: report.summary.cogs,
                      gross_profit: report.summary.gross_profit,
                      refunds_total: report.summary.refunds_total,
                    },
                  ]
                : []
            }
          />
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-44 bg-white dark:bg-zinc-900" />
        <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-44 bg-white dark:bg-zinc-900" />
      </div>

      {report && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card>
              <p className="text-xs text-zinc-500">Net Sales ({report.summary.orders_count} orders)</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                ${report.summary.net_sales.toFixed(2)}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-zinc-500">COGS</p>
              <p className="mt-1 font-mono text-2xl font-bold">
                ${report.summary.cogs.toFixed(2)}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-zinc-500">Gross Profit</p>
              <p className="mt-1 font-mono text-2xl font-bold text-blue-600 dark:text-blue-400">
                ${report.summary.gross_profit.toFixed(2)}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-zinc-500">Expenses / Net Profit</p>
              <p className="mt-1 font-mono text-lg font-bold">
                ${(report.summary.net_profit ?? report.summary.gross_profit).toFixed(2)}{" "}
                <span className="text-xs font-normal text-zinc-500">
                  (-${(report.summary.expenses_total ?? 0).toFixed(2)} exp)
                </span>
              </p>
            </Card>
          </div>

          <Card>
            <h3 className="mb-3 text-sm font-semibold">Tender Breakdown</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {report.by_tender.length === 0 ? (
                <p className="text-xs text-zinc-500">No payments in this period.</p>
              ) : (
                report.by_tender.map((t) => (
                  <div
                    key={t.tender_type}
                    className="flex items-center justify-between rounded-xl border border-zinc-200 px-4 py-3 dark:border-zinc-800"
                  >
                    <div>
                      <p className="text-xs font-semibold uppercase text-zinc-500">{t.tender_type}</p>
                      <p className="text-xs text-zinc-400">{t.tx_count} transactions</p>
                    </div>
                    <span className="font-mono text-base font-bold">${Number(t.total).toFixed(2)}</span>
                  </div>
                ))
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Sales by Category</h3>
              <DataTable
                columns={categoryCols}
                data={report.by_category}
                rowKey={(r) => r.category_name}
                loading={loading}
                emptyMessage="No category sales."
              />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Sales by Cashier</h3>
              <DataTable
                columns={cashierCols}
                data={report.by_cashier}
                rowKey={(r) => r.cashier_name}
                loading={loading}
                emptyMessage="No cashier sales."
              />
            </div>
          </div>

          {reasonReport && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold">
                Staff Reason-Code Analytics (Discounts, Voids & Refunds)
              </h3>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card>
                  <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Incidents by Staff Member
                  </h4>
                  {reasonReport.by_staff.length === 0 ? (
                    <p className="text-xs text-zinc-500">
                      No manual discounts, voids, or refunds recorded in this period.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                            <th className="pb-2">Staff</th>
                            <th className="pb-2 text-right">Discounts</th>
                            <th className="pb-2 text-right">Voids</th>
                            <th className="pb-2 text-right">Refunds</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                          {reasonReport.by_staff.map((st, idx) => (
                            <tr key={`${st.user_id ?? idx}`}>
                              <td className="py-2 font-medium">{st.staff_name}</td>
                              <td className="py-2 text-right font-mono">
                                {st.discount_count} (${Number(st.discount_total).toFixed(2)})
                              </td>
                              <td className="py-2 text-right font-mono text-amber-600 dark:text-amber-400">
                                {st.void_count}
                              </td>
                              <td className="py-2 text-right font-mono text-red-600 dark:text-red-400">
                                {st.refund_count}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>

                <Card>
                  <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Manual Discount Reasons
                  </h4>
                  {reasonReport.discount_reasons.length === 0 ? (
                    <p className="text-xs text-zinc-500">
                      No manual discount reasons logged in this period.
                    </p>
                  ) : (
                    <ul className="divide-y divide-zinc-100 text-xs dark:divide-zinc-800">
                      {reasonReport.discount_reasons.map((dr, idx) => (
                        <li key={idx} className="flex items-center justify-between py-2">
                          <div>
                            <p className="font-medium">{dr.reason}</p>
                            <p className="text-[11px] text-zinc-500">
                              {dr.staff_name} · {dr.count} time{dr.count > 1 ? "s" : ""}
                            </p>
                          </div>
                          <span className="font-mono font-semibold text-amber-700 dark:text-amber-300">
                            -${Number(dr.total_amount).toFixed(2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
