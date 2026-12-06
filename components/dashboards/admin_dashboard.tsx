"use client";

import { useEffect, useState } from "react";
import {
  FiAlertTriangle,
  FiDollarSign,
  FiRotateCcw,
  FiShoppingBag,
  FiShoppingCart,
  FiTrendingUp,
  FiTruck,
  FiUsers,
} from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { usePreferences } from "@/components/PreferencesProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { StaffLeaderboardWidget } from "@/components/dashboards/StaffLeaderboardWidget";
import { useToast } from "@/components/ToastProvider";
import {
  getDashboardCharts,
  getDashboardSummary,
  getDashboardWidgets,
} from "@/lib/api";
import type {
  DashboardCharts,
  DashboardSummary,
  DashboardWidgets,
} from "@/lib/types";

export function formatMoney(value: number | string | undefined) {
  const num = Number(value ?? 0);
  return `$${num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function AdminDashboardView({
  outletIdOverride,
  hideHeader = false,
}: {
  outletIdOverride?: number;
  hideHeader?: boolean;
}) {
  const { user } = useAuth();
  const { t } = usePreferences();
  const { showToast } = useToast();
  const outletId = outletIdOverride ?? user?.outlet_id ?? 1;

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [widgets, setWidgets] = useState<DashboardWidgets | null>(null);
  const [charts, setCharts] = useState<DashboardCharts | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      getDashboardSummary(outletId),
      getDashboardWidgets(outletId),
      getDashboardCharts(),
    ])
      .then(([sumRes, widRes, chRes]) => {
        if (!active) return;
        setSummary(sumRes.data);
        setWidgets(widRes.data);
        setCharts(chRes.data);
      })
      .catch((err) => {
        if (!active) return;
        showToast(
          err instanceof Error ? err.message : "Failed to load dashboard.",
          "error"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [outletId, showToast]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-zinc-200/80 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
          />
        ))}
      </div>
    );
  }

  const metrics = summary?.metrics;
  const counts = summary?.counts;

  const kpiCards = [
    {
      label: t("Total Sales"),
      value: formatMoney(metrics?.total_sales),
      change: metrics?.total_sales_change ?? "",
      Icon: FiDollarSign,
      tint: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
    },
    {
      label: t("Profit"),
      value: formatMoney(metrics?.profit),
      change: metrics?.profit_change ?? "",
      Icon: FiTrendingUp,
      tint: "bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400",
    },
    {
      label: t("Total Purchase"),
      value: formatMoney(metrics?.total_purchase),
      change: metrics?.total_purchase_change ?? "",
      Icon: FiShoppingBag,
      tint: "bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400",
    },
    {
      label: t("Sales Return"),
      value: formatMoney(metrics?.total_sales_return),
      change: metrics?.total_sales_return_change ?? "",
      Icon: FiRotateCcw,
      tint: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400",
    },
    {
      label: t("Orders"),
      value: String(counts?.orders ?? 0),
      change: t("Completed"),
      Icon: FiShoppingCart,
      tint: "bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400",
    },
    {
      label: t("Low Stock Items"),
      value: String(counts?.low_stock ?? 0),
      change: t("Needs reorder"),
      Icon: FiAlertTriangle,
      tint: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
    },
    {
      label: t("Customers"),
      value: String(counts?.customers ?? 0),
      change: t("Registered"),
      Icon: FiUsers,
      tint: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400",
    },
    {
      label: t("Suppliers"),
      value: String(counts?.suppliers ?? 0),
      change: t("Active"),
      Icon: FiTruck,
      tint: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
    },
  ];

  const maxChartVal = Math.max(
    1,
    ...(charts?.sales_purchases.flatMap((d) => [d.sales, d.purchases]) ?? [1])
  );

  return (
    <div className="flex flex-col gap-6">
      {!hideHeader && (
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("Dashboard")}</h1>
          <p className="text-sm text-zinc-500">
            {t("Outlet")} #{outletId} — {t("sales, inventory, and financial overview")}
          </p>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.Icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-xs ring-1 ring-zinc-950/[0.03] transition hover:shadow-sm dark:border-zinc-800/80 dark:bg-zinc-900 dark:ring-white/[0.04]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{card.label}</p>
                  <p className="mt-2 font-mono text-2xl font-bold tracking-tight">{card.value}</p>
                  <p className="mt-1 text-xs text-zinc-400">{card.change}</p>
                </div>
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.tint}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sales vs Purchases Chart & Top Categories */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 lg:col-span-2 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">
              {t("Monthly Sales vs Purchases")}
            </h2>
            <div className="flex gap-4 text-xs text-zinc-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                {t("Sales")}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-zinc-400" />
                {t("Purchases")}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-12 items-end gap-2 pt-4">
            {charts?.sales_purchases.map((item) => (
              <div
                key={item.month}
                className="flex flex-col items-center gap-1.5"
              >
                <div className="flex h-36 w-full items-end justify-center gap-1">
                  <div
                    className="w-2.5 rounded-t bg-emerald-500"
                    style={{
                      height: `${Math.max(8, (item.sales / maxChartVal) * 100)}%`,
                    }}
                    title={`Sales: ${item.sales}`}
                  />
                  <div
                    className="w-2.5 rounded-t bg-zinc-300 dark:bg-zinc-700"
                    style={{
                      height: `${Math.max(8, (item.purchases / maxChartVal) * 100)}%`,
                    }}
                    title={`Purchases: ${item.purchases}`}
                  />
                </div>
                <span className="text-[10px] text-zinc-500">{item.month}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-base font-semibold">{t("Top Categories")}</h2>
          <div className="space-y-4">
            {charts?.top_categories.map((cat) => (
              <div key={cat.name}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-medium">{cat.name}</span>
                  <span className="font-mono text-zinc-500">
                    {cat.percentage}% ({cat.sales})
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-zinc-900 dark:bg-zinc-100"
                    style={{ width: `${cat.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Widgets */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-base font-semibold">{t("Top Selling Products")}</h2>
          <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            {widgets?.top_selling.map((item) => (
              <li
                key={`${item.id}-${item.name}`}
                className="flex items-center justify-between py-2.5"
              >
                <div>
                  <p className="font-medium">{item.name}</p>
                  <p className="text-xs text-zinc-500">
                    Sold: {Number(item.sales_count)}
                  </p>
                </div>
                <span className="font-mono font-semibold">
                  {formatMoney(item.price)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-base font-semibold">{t("Low Stock Alerts")}</h2>
          <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            {widgets?.low_stock.map((item) => (
              <li
                key={`${item.id}-${item.sku}`}
                className="flex items-center justify-between py-2.5"
              >
                <div>
                  <p className="font-medium">{item.name}</p>
                  <p className="font-mono text-xs text-zinc-500">{item.sku}</p>
                </div>
                <StatusBadge
                  label={`${Number(item.in_stock)} left`}
                  tone={Number(item.in_stock) <= 10 ? "danger" : "warning"}
                />
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 lg:col-span-2 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-base font-semibold">{t("Recent Sales")}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs text-zinc-500 uppercase dark:border-zinc-800">
                <tr>
                  <th className="py-2 pr-4">{t("Receipt / ID")}</th>
                  <th className="py-2 pr-4">{t("Cashier / Customer")}</th>
                  <th className="py-2 pr-4">{t("Status")}</th>
                  <th className="py-2 text-right">{t("Total")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {widgets?.recent_sales.map((sale) => (
                  <tr key={sale.id}>
                    <td className="py-2.5 pr-4 font-mono text-xs">
                      {sale.receipt_number ?? `#${sale.id}`}
                    </td>
                    <td className="py-2.5 pr-4">{sale.customer}</td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge
                        label={sale.status}
                        tone={
                          sale.status.toLowerCase() === "completed"
                            ? "success"
                            : "warning"
                        }
                      />
                    </td>
                    <td className="py-2.5 text-right font-mono font-medium">
                      {formatMoney(sale.grand_total ?? sale.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <StaffLeaderboardWidget outletId={outletId} />
    </div>
  );
}
