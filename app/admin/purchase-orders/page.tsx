"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { FiCheck, FiDownload, FiEdit2, FiEye, FiPlus, FiTrash2, FiX } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import {
  Button,
  DataTable,
  DetailDrawer,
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
  deletePurchaseOrder,
  getProducts,
  getPurchaseOrder,
  getPurchaseOrders,
  getSuppliers,
  receivePurchaseOrder,
  updatePurchaseOrder,
  updatePurchaseOrderStatus,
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
  const [editingPo, setEditingPo] = useState<PurchaseOrder | null>(null);
  const [poStatus, setPoStatus] = useState<"draft" | "ordered" | "cancelled">("ordered");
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
    setEditingPo(null);
    setPoStatus("ordered");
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

  async function openEdit(po: PurchaseOrder) {
    try {
      const res = await getPurchaseOrder(po.id);
      const { order, items } = res.data;
      setEditingPo(order);
      setPoStatus(
        order.status === "draft" || order.status === "cancelled" ? order.status : "ordered"
      );
      setSupplierId(order.supplier_id ? String(order.supplier_id) : "");
      setExpectedDate(order.expected_date ? order.expected_date.slice(0, 10) : "");
      setNotes(order.notes ?? "");
      setDraftItems(
        items.length > 0
          ? items.map((i) => ({
              product_id: String(i.product_id),
              quantity: String(i.quantity_ordered),
              unit_cost: String(i.unit_cost),
            }))
          : [
              {
                product_id: products[0] ? String(products[0].id) : "",
                quantity: "10",
                unit_cost: products[0] ? String(products[0].cost_price ?? 1) : "1.00",
              },
            ]
      );
      setCreateOpen(true);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load purchase order for editing.",
        "error"
      );
    }
  }

  async function handleSavePo(e: FormEvent) {
    e.preventDefault();
    if (!supplierId) {
      showToast("Please select a supplier.", "error");
      return;
    }
    const items = draftItems
      .filter((i) => i.product_id)
      .map((i) => ({
        product_id: Number(i.product_id),
        quantity: Number(i.quantity) || 1,
        unit_cost: Number(i.unit_cost) || 0,
      }));
    if (items.length === 0) {
      showToast("Add at least one order item.", "error");
      return;
    }
    setSaving(true);
    try {
      if (editingPo) {
        await updatePurchaseOrder(editingPo.id, {
          outlet_id: outletId,
          supplier_id: Number(supplierId),
          status: poStatus,
          expected_date: expectedDate || null,
          notes: notes || null,
          items,
        });
        showToast(`Purchase order ${editingPo.po_number} updated.`, "success");
      } else {
        await createPurchaseOrder({
          outlet_id: outletId,
          supplier_id: Number(supplierId),
          status: poStatus === "draft" ? "draft" : "ordered",
          expected_date: expectedDate || undefined,
          notes: notes || undefined,
          items,
        });
        showToast("Purchase order created.", "success");
      }
      setCreateOpen(false);
      setEditingPo(null);
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save purchase order.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePo(po: PurchaseOrder) {
    if (!window.confirm(`Delete purchase order ${po.po_number}?`)) return;
    try {
      await deletePurchaseOrder(po.id);
      showToast(`Purchase order ${po.po_number} deleted.`, "success");
      if (detail?.order.id === po.id) setDetail(null);
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete purchase order.",
        "error"
      );
    }
  }

  async function handleCancelPo(po: PurchaseOrder) {
    if (!window.confirm(`Cancel purchase order ${po.po_number}?`)) return;
    try {
      const res = await updatePurchaseOrderStatus(po.id, "cancelled");
      showToast(res.message, "success");
      setDetail(null);
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to cancel purchase order.",
        "error"
      );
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
      sticky: "left",
      stickyWidth: 145,
      sortValue: (o) => o.po_number,
      render: (o) => <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">{o.po_number}</span>,
    },
    {
      key: "supplier",
      header: "Supplier",
      sticky: "left",
      stickyWidth: 180,
      sortValue: (o) => o.supplier_name ?? "",
      render: (o) => <span className="font-semibold text-zinc-900 dark:text-zinc-100">{o.supplier_name ?? "—"}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 165,
      render: (o) => {
        const canEditOrDelete = o.status === "draft" || o.status === "ordered" || o.status === "cancelled";
        return (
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
            {(o.status === "draft" || o.status === "ordered") && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => openEdit(o)}
                aria-label={`Edit ${o.po_number}`}
                title="Edit PO"
              >
                <FiEdit2 className="h-3.5 w-3.5" />
              </Button>
            )}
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
            {canEditOrDelete && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => handleDeletePo(o)}
                aria-label={`Delete ${o.po_number}`}
                title="Delete PO"
              >
                <FiTrash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        );
      },
    },
    {
      key: "outlet",
      header: "Outlet",
      sortValue: (o) => o.outlet_name ?? "",
      render: (o) => <span className="text-zinc-500">{o.outlet_name ?? `Outlet #${o.outlet_id}`}</span>,
    },
    {
      key: "expected",
      header: "Expected",
      sortValue: (o) => o.expected_date ?? "",
      render: (o) => <span className="font-mono text-xs text-zinc-500">{o.expected_date ?? "—"}</span>,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      sortValue: (o) => Number(o.total_amount),
      render: (o) => <span className="font-mono font-semibold">${Number(o.total_amount).toFixed(2)}</span>,
    },
    {
      key: "created_by",
      header: "Created By",
      sortValue: (o) => o.created_by_name ?? "",
      render: (o) => <span className="text-zinc-500">{o.created_by_name ?? "—"}</span>,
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
      key: "notes",
      header: "Notes",
      render: (o) => <span className="inline-block max-w-[200px] truncate text-xs text-zinc-500">{o.notes ?? "—"}</span>,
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

      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setEditingPo(null);
        }}
        title={editingPo ? `Edit PO ${editingPo.po_number}` : "Create Purchase Order"}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSavePo} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select label="Supplier" required value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">Select supplier...</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>
            <Select
              label="Status"
              value={poStatus}
              onChange={(e) => setPoStatus(e.target.value as "draft" | "ordered" | "cancelled")}
            >
              <option value="draft">Draft</option>
              <option value="ordered">Ordered</option>
              {editingPo && <option value="cancelled">Cancelled</option>}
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
            <Button
              variant="secondary"
              onClick={() => {
                setCreateOpen(false);
                setEditingPo(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingPo ? "Save Changes" : "Create PO"}
            </Button>
          </div>
        </form>
      </Modal>

      <DetailDrawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={`PO ${detail?.order.po_number ?? ""}`}
        subtitle={detail ? `Supplier: ${detail.order.supplier_name ?? "—"} · Status: ${detail.order.status}` : undefined}
        maxWidthClass="max-w-xl"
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
                <div className="flex items-center gap-2">
                  <Button variant="danger" size="sm" onClick={() => handleCancelPo(detail.order)}>
                    <FiX className="h-4 w-4" />
                    <span>Cancel PO</span>
                  </Button>
                  <Button variant="success" size="sm" onClick={() => handleReceiveAll(detail.order.id)}>
                    <FiCheck className="h-4 w-4" />
                    <span>Receive All Stock</span>
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
