"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { FiDownload, FiEye, FiPrinter, FiRotateCcw, FiSlash } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { PinOverrideModal } from "@/components/PinOverrideModal";
import { isSettingEnabled, useSettings } from "@/components/SettingsProvider";
import { useToast } from "@/components/ToastProvider";
import {
  Button,
  DataTable,
  DetailDrawer,
  ImportExportBar,
  Input,
  Modal,
  MultiSelect,
  PageHeader,
  StatusBadge,
  TableToolbar,
  type Column,
} from "@/components/ui";
import {
  getSaleDetail,
  getSales,
  getSettings,
  refundSale,
  voidSale,
} from "@/lib/api";
import { printThermalReceipt } from "@/lib/print";
import { exportToExcel } from "@/lib/spreadsheet";
import type { SaleLine, SaleRecord, SystemSettings } from "@/lib/types";

export default function AdminSalesPage() {
  const { user } = useAuth();
  const { settings: ctxSettings } = useSettings();
  const { showToast } = useToast();
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const outletId = user?.outlet_id ?? 1;
  const isSuperAdmin = user?.role === "super_admin";

  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilters, setStatusFilters] = useState<string[]>([]);
  const [tenderFilters, setTenderFilters] = useState<string[]>([]);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<SystemSettings | null>(null);

  const [detailSale, setDetailSale] = useState<{
    sale: SaleRecord;
    lines: SaleLine[];
  } | null>(null);

  const [actionTarget, setActionTarget] = useState<{
    sale: SaleRecord;
    mode: "refund" | "void";
  } | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, setRes] = await Promise.all([
        getSales({
          outlet_id: isSuperAdmin ? undefined : outletId,
          q: search || undefined,
        }),
        getSettings().catch(() => ({ data: null as SystemSettings | null })),
      ]);
      setSales(res.data);
      if (setRes.data) setSettings(setRes.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load sales.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [outletId, isSuperAdmin, search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  async function handleViewDetail(id: number) {
    try {
      const res = await getSaleDetail(id);
      setDetailSale(res.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load receipt.",
        "error"
      );
    }
  }

  const effectiveSettings = settings ?? ctxSettings;

  async function executeSaleAction() {
    if (!actionTarget) return;
    setSubmitting(true);
    try {
      if (actionTarget.mode === "refund") {
        await refundSale(actionTarget.sale.id, { reason });
        showToast("Sale refunded & inventory restored.", "success");
      } else {
        await voidSale(actionTarget.sale.id, { reason });
        showToast("Sale voided & inventory restored.", "info");
      }
      setActionTarget(null);
      setReason("");
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Action failed.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleActionSubmit(e: FormEvent) {
    e.preventDefault();
    if (!actionTarget) return;
    const needsPin =
      (actionTarget.mode === "void" &&
        isSettingEnabled(effectiveSettings.pin_required_void, false)) ||
      (actionTarget.mode === "refund" &&
        isSettingEnabled(effectiveSettings.pin_required_refund, false));
    if (needsPin) {
      setPinModalOpen(true);
      return;
    }
    await executeSaleAction();
  }

  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      if (statusFilters.length > 0 && !statusFilters.includes(s.status)) return false;
      if (tenderFilters.length > 0 && !tenderFilters.includes(s.tender_type ?? "cash")) return false;
      return true;
    });
  }, [sales, statusFilters, tenderFilters]);

  const columns: Column<SaleRecord>[] = [
    {
      key: "receipt",
      header: "Receipt",
      sticky: "left",
      stickyWidth: 165,
      sortValue: (s) => s.receipt_number,
      render: (s) => (
        <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          {s.receipt_number}
        </span>
      ),
    },
    {
      key: "cashier",
      header: "Cashier",
      sticky: "left",
      stickyWidth: 150,
      sortValue: (s) => s.cashier_name ?? "",
      render: (s) => <span className="font-medium">{s.cashier_name ?? "—"}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 135,
      render: (s) => (
        <div className="inline-flex gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleViewDetail(s.id)}
            aria-label={`View ${s.receipt_number}`}
            title="View Receipt"
          >
            <FiEye className="h-3.5 w-3.5" />
          </Button>
          {s.status === "completed" && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setActionTarget({ sale: s, mode: "refund" });
                  setReason("");
                }}
                aria-label={`Refund ${s.receipt_number}`}
                title="Refund Sale"
              >
                <FiRotateCcw className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setActionTarget({ sale: s, mode: "void" });
                  setReason("");
                }}
                aria-label={`Void ${s.receipt_number}`}
                title="Void Sale"
              >
                <FiSlash className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      ),
    },
    {
      key: "outlet",
      header: "Outlet",
      sortValue: (s) => s.outlet_name ?? "",
      render: (s) => <span className="text-zinc-500">{s.outlet_name ?? `Outlet #${s.outlet_id}`}</span>,
    },
    {
      key: "tender",
      header: "Tender",
      sortValue: (s) => s.tender_type ?? "cash",
      render: (s) => (
        <span className="uppercase text-xs text-zinc-500">
          {s.tender_type ?? "cash"}
        </span>
      ),
    },
    {
      key: "currency",
      header: "Currency",
      sortValue: (s) => s.currency,
      render: (s) => <span className="font-mono text-xs text-zinc-500">{s.currency}</span>,
    },
    {
      key: "subtotal",
      header: "Subtotal",
      align: "right",
      sortValue: (s) => Number(s.subtotal),
      render: (s) => <span className="font-mono text-xs">${Number(s.subtotal).toFixed(2)}</span>,
    },
    {
      key: "discount",
      header: "Discount",
      align: "right",
      sortValue: (s) => Number(s.discount_total),
      render: (s) => <span className="font-mono text-xs text-zinc-500">-${Number(s.discount_total).toFixed(2)}</span>,
    },
    {
      key: "tax",
      header: "Tax",
      align: "right",
      sortValue: (s) => Number(s.tax_total),
      render: (s) => <span className="font-mono text-xs text-zinc-500">${Number(s.tax_total).toFixed(2)}</span>,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      sortValue: (s) => Number(s.grand_total),
      render: (s) => (
        <span className="font-mono font-semibold">
          ${Number(s.grand_total).toFixed(2)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (s) => s.status,
      render: (s) => (
        <StatusBadge
          label={s.status}
          tone={
            s.status === "completed"
              ? "success"
              : s.status === "refunded"
                ? "warning"
                : "danger"
          }
        />
      ),
    },
    {
      key: "date",
      header: "Date",
      sortValue: (s) => s.created_at,
      render: (s) => <span className="font-mono text-xs text-zinc-500">{new Date(s.created_at).toLocaleString()}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Sales & Refunds"
        subtitle="Inspect POS receipts, process refunds, or void completed sales"
        actions={
          <ImportExportBar
            filename="sales_report"
            exportRows={() =>
              sales.map((s) => ({
                receipt_number: s.receipt_number,
                cashier: s.cashier_name ?? "",
                tender_type: s.tender_type ?? "cash",
                status: s.status,
                subtotal: Number(s.subtotal),
                discount_total: Number(s.discount_total),
                tax_total: Number(s.tax_total),
                grand_total: Number(s.grand_total),
                currency: s.currency,
                created_at: s.created_at,
              }))
            }
          />
        }
      />

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search receipt number..."
        activeFilterCount={statusFilters.length + tenderFilters.length}
        onClearFilters={() => {
          setStatusFilters([]);
          setTenderFilters([]);
        }}
        filterContent={
          <>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-zinc-500">Status</span>
              <MultiSelect
                options={[
                  { value: "completed", label: "Completed" },
                  { value: "refunded", label: "Refunded" },
                  { value: "cancelled", label: "Voided / Cancelled" },
                ]}
                value={statusFilters}
                onChange={setStatusFilters}
                placeholder="All Statuses"
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-zinc-500">Tender</span>
              <MultiSelect
                options={[
                  { value: "cash", label: "Cash" },
                  { value: "khqr", label: "KHQR" },
                  { value: "aba_payway", label: "ABA PayWay" },
                ]}
                value={tenderFilters}
                onChange={setTenderFilters}
                placeholder="All Tenders"
              />
            </div>
          </>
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
        data={filteredSales}
        rowKey={(s) => s.id}
        loading={loading}
        emptyMessage="No sales found."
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
                "sales_selected",
                selected.map((s) => ({
                  receipt_number: s.receipt_number,
                  cashier: s.cashier_name ?? "",
                  tender_type: s.tender_type ?? "cash",
                  status: s.status,
                  subtotal: Number(s.subtotal),
                  discount_total: Number(s.discount_total),
                  tax_total: Number(s.tax_total),
                  grand_total: Number(s.grand_total),
                  currency: s.currency,
                  created_at: s.created_at,
                }))
              );
              showToast(`Exported ${selected.length} selected receipt(s).`, "success");
            }}
          >
            <FiDownload className="h-3.5 w-3.5" />
            <span>Export Selected</span>
          </Button>
        )}
      />

      <DetailDrawer
        open={Boolean(detailSale)}
        onClose={() => setDetailSale(null)}
        title={`Receipt ${detailSale?.sale.receipt_number ?? ""}`}
        subtitle={detailSale ? `Status: ${detailSale.sale.status.toUpperCase()} · ${new Date(detailSale.sale.created_at).toLocaleString()}` : undefined}
        maxWidthClass="max-w-xl"
      >
        {detailSale && (
          <div className="space-y-3 text-sm">
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {detailSale.lines.map((line, i) => (
                <li key={i} className="flex justify-between py-2">
                  <span>
                    {line.product_name} × {Number(line.quantity)}
                  </span>
                  <span className="font-mono">
                    ${Number(line.subtotal).toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-zinc-200 pt-3 dark:border-zinc-800">
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    printThermalReceipt({
                      sale: detailSale.sale,
                      lines: detailSale.lines,
                      outletName: effectiveSettings.store_name || detailSale.sale.outlet_name || "POS Store",
                      header: effectiveSettings.receipt_header,
                      footer: effectiveSettings.receipt_footer,
                      paperWidth: "80mm",
                      settings: effectiveSettings,
                    })
                  }
                >
                  <FiPrinter className="h-3.5 w-3.5" />
                  <span>Print 80mm</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    printThermalReceipt({
                      sale: detailSale.sale,
                      lines: detailSale.lines,
                      outletName: effectiveSettings.store_name || detailSale.sale.outlet_name || "POS Store",
                      header: effectiveSettings.receipt_header,
                      footer: effectiveSettings.receipt_footer,
                      paperWidth: "58mm",
                      settings: effectiveSettings,
                    })
                  }
                >
                  <FiPrinter className="h-3.5 w-3.5" />
                  <span>58mm</span>
                </Button>
              </div>
              <span className="font-mono font-bold">
                Total: ${Number(detailSale.sale.grand_total).toFixed(2)}
              </span>
            </div>
          </div>
        )}
      </DetailDrawer>

      <Modal
        open={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        title={
          actionTarget?.mode === "refund"
            ? `Refund ${actionTarget.sale.receipt_number}`
            : `Void ${actionTarget?.sale.receipt_number ?? ""}`
        }
        subtitle="Inventory quantities will be automatically restored."
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleActionSubmit} className="flex flex-col gap-4">
          <Input
            label="Reason"
            required
            placeholder="e.g. Damaged item / Customer return"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setActionTarget(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={actionTarget?.mode === "void" ? "danger" : "primary"}
              disabled={submitting}
            >
              {submitting ? "Processing..." : "Confirm"}
            </Button>
          </div>
        </form>
      </Modal>

      <PinOverrideModal
        open={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        title={
          actionTarget?.mode === "refund"
            ? "Authorize Sale Refund"
            : "Authorize Sale Void"
        }
        onAuthorized={() => {
          setPinModalOpen(false);
          void executeSaleAction();
        }}
      />
    </div>
  );
}
