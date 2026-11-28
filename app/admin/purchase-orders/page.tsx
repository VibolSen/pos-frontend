"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { FiCheck, FiDownload, FiEye, FiPlus, FiTrash2 } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import {
  Button,
  DataTable,
  ImportExportBar,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  TableToolbar,
  type Column,
} from "@/components/ui";
import {
  createPurchaseOrder,
  getProducts,
  getPurchaseOrder,
  getPurchaseOrders,
  getSuppliers,
  receivePurchaseOrder,
} from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Product, PurchaseOrder, PurchaseOrderItem, Supplier } from "@/lib/types";

export default function AdminPurchaseOrdersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const outletId = user?.outlet_id ?? 1;

  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [draftItems, setDraftItems] = useState<
    Array<{ product_id: string; quantity: string; unit_cost: string }>
  >([{ product_id: "", quantity: "10", unit_cost: "1.00" }]);
  const [saving, setSaving] = useState(false);

  const [detail, setDetail] = useState<{
    order: PurchaseOrder;
    items: PurchaseOrderItem[];
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [poRes, supRes, prodRes] = await Promise.all([
        getPurchaseOrders({
          outlet_id: outletId,
          status: statusFilter || undefined,
          q: search || undefined,
        }),
        getSuppliers().catch(() => ({ data: [] as Supplier[] })),
        getProducts({ outlet_id: outletId }).catch(() => ({ data: [] as Product[] })),
      ]);
      setOrders(poRes.data);
      setSuppliers(supRes.data);
      setProducts(prodRes.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load purchase orders.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [outletId, statusFilter, search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  function openCreate() {
    setSupplierId(suppliers[0] ? String(suppliers[0].id) : "");
    setExpectedDate("");
    setNotes("");
    setDraftItems([
      {
        product_id: products[0] ? String(products[0].id) : "",
        quantity: "10",
        unit_cost: products[0] ? String(products[0].cost_price ?? 1) : "1.00",
      },
    ]);
    setCreateOpen(true);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!supplierId) {
      showToast("Please select a supplier.", "error");
      return;
    }
    setSaving(true);
    try {
      await createPurchaseOrder({
        outlet_id: outletId,
        supplier_id: Number(supplierId),
        status: "ordered",
        expected_date: expectedDate || undefined,
        notes: notes || undefined,
        items: draftItems
          .filter((i) => i.product_id)
          .map((i) => ({
            product_id: Number(i.product_id),
            quantity: Number(i.quantity) || 1,
            unit_cost: Number(i.unit_cost) || 0,
          })),
      });
      showToast("Purchase order created.", "success");
      setCreateOpen(false);
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to create purchase order.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function openDetail(id: number) {
    try {
      const res = await getPurchaseOrder(id);
      setDetail(res.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load PO details.",
        "error"
      );
    }
  }

  async function handleReceiveAll(id: number) {
    try {
      const res = await receivePurchaseOrder(id);
      showToast(res.message, "success");
      setDetail(null);
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to receive purchase order.",
        "error"
      );
    }
  }

  const columns: Column<PurchaseOrder>[] = [
    {
      key: "po",
      header: "PO #",
      sortValue: (o) => o.po_number,
      render: (o) => <span className="font-mono text-xs font-semibold">{o.po_number}</span>,
    },
    {
      key: "supplier",
      header: "Supplier",
      sortValue: (o) => o.supplier_name ?? "",
      render: (o) => <span className="font-medium">{o.supplier_name ?? "—"}</span>,
    },
    {
      key: "expected",
      header: "Expected",
      sortValue: (o) => o.expected_date ?? "",
      render: (o) => <span className="text-xs text-zinc-500">{o.expected_date ?? "—"}</span>,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      sortValue: (o) => Number(o.total_amount),
      render: (o) => <span className="font-mono font-semibold">${Number(o.total_amount).toFixed(2)}</span>,
    },
    {
      key: "status",
      header: "Status",
      sortValue: (o) => o.status,
      render: (o) => (
        <StatusBadge
          label={o.status.replace("_", " ")}
          tone={
            o.status === "received"
              ? "success"
              : o.status === "partially_received" || o.status === "ordered"
                ? "warning"
                : o.status === "cancelled"
                  ? "danger"
                  : "neutral"
          }
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (o) => (
        <div className="inline-flex gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openDetail(o.id)}
            aria-label={`View ${o.po_number}`}
            title="View PO"
          >
            <FiEye className="h-3.5 w-3.5" />
          </Button>
          {(o.status === "ordered" || o.status === "partially_received" || o.status === "draft") && (
            <Button
              variant="success"
              size="sm"
              onClick={() => handleReceiveAll(o.id)}
              aria-label={`Receive ${o.po_number}`}
              title="Receive Stock"
            >
              <FiCheck className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Purchase Orders"
        subtitle="Create supplier orders and receive stock directly into inventory"
        actions={
          <>
            <ImportExportBar
              filename="purchase_orders"
              exportRows={() =>
                orders.map((o) => ({
                  po_number: o.po_number,
                  supplier: o.supplier_name ?? "",
                  expected_date: o.expected_date ?? "",
                  total_amount: Number(o.total_amount),
                  status: o.status,
                  created_at: o.created_at,
                }))
              }
            />
            <Button onClick={openCreate}>
              <FiPlus className="h-4 w-4" />
              <span>New PO</span>
            </Button>
          </>
        }
      />

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search PO number or supplier..."
        activeFilterCount={statusFilter ? 1 : 0}
        onClearFilters={() => setStatusFilter("")}
        filterContent={
          <Select
            label="PO Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="ordered">Ordered</option>
            <option value="partially_received">Partially Received</option>
            <option value="received">Received</option>
            <option value="cancelled">Cancelled</option>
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
        data={orders}
        rowKey={(o) => o.id}
        loading={loading}
        emptyMessage="No purchase orders found."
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
                "purchase_orders_selected",
                selected.map((o) => ({
                  po_number: o.po_number,
                  supplier: o.supplier_name ?? "",
                  expected_date: o.expected_date ?? "",
                  total_amount: Number(o.total_amount),
                  status: o.status,
                }))
              );
              showToast(`Exported ${selected.length} PO(s).`, "success");
            }}
          >
            <FiDownload className="h-3.5 w-3.5" />
            <span>Export Selected</span>
          </Button>
        )}
      />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Purchase Order" maxWidthClass="max-w-xl">
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select label="Supplier" required value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">Select supplier...</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>
            <Input label="Expected Date" type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-zinc-500">Order Items</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setDraftItems((prev) => [
                    ...prev,
                    {
                      product_id: products[0] ? String(products[0].id) : "",
                      quantity: "10",
                      unit_cost: products[0] ? String(products[0].cost_price ?? 1) : "1.00",
                    },
                  ])
                }
              >
                <FiPlus className="h-3.5 w-3.5" />
                <span>Add Line</span>
              </Button>
            </div>

            {draftItems.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 items-end gap-2">
                <div className="col-span-6">
                  <Select
                    label={idx === 0 ? "Product" : undefined}
                    value={line.product_id}
                    onChange={(e) => {
                      const prod = products.find((p) => String(p.id) === e.target.value);
                      setDraftItems((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                product_id: e.target.value,
                                unit_cost: prod ? String(prod.cost_price ?? row.unit_cost) : row.unit_cost,
                              }
                            : row
                        )
                      );
                    }}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="col-span-2">
                  <Input
                    label={idx === 0 ? "Qty" : undefined}
                    type="number"
                    min="1"
                    required
                    value={line.quantity}
                    onChange={(e) =>
                      setDraftItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, quantity: e.target.value } : row))
                      )
                    }
                  />
                </div>
                <div className="col-span-3">
                  <Input
                    label={idx === 0 ? "Unit Cost" : undefined}
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={line.unit_cost}
                    onChange={(e) =>
                      setDraftItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, unit_cost: e.target.value } : row))
                      )
                    }
                  />
                </div>
                <div className="col-span-1 flex justify-end">
                  {draftItems.length > 1 && (
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => setDraftItems((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove line"
                    >
                      <FiTrash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Input label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Creating..." : "Create PO"}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={`PO ${detail?.order.po_number ?? ""}`}
        subtitle={detail ? `Supplier: ${detail.order.supplier_name ?? "—"} · Status: ${detail.order.status}` : undefined}
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {detail.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">{item.product_name}</p>
                    <p className="text-xs text-zinc-500">
                      Received {item.quantity_received} / {item.quantity_ordered} @ ${Number(item.unit_cost).toFixed(2)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold">${Number(item.subtotal).toFixed(2)}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-zinc-200 pt-3 dark:border-zinc-800">
              <span className="font-mono font-bold">Total: ${Number(detail.order.total_amount).toFixed(2)}</span>
              {detail.order.status !== "received" && detail.order.status !== "cancelled" && (
                <Button variant="success" size="sm" onClick={() => handleReceiveAll(detail.order.id)}>
                  <FiCheck className="h-4 w-4" />
                  <span>Receive All Stock</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
