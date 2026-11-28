"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { FiCheck, FiDownload, FiPlus, FiRepeat, FiSliders } from "react-icons/fi";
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
  adjustInventory,
  createStockTransfer,
  getExpiredInventory,
  getInventoryBalances,
  getInventoryMovements,
  getOutlets,
  getProducts,
  getStockTransfers,
  receiveInventory,
  receiveStockTransfer,
} from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type {
  ExpiredProduct,
  InventoryBalance,
  InventoryMovement,
  Outlet,
  Product,
  StockTransfer,
} from "@/lib/types";

export default function AdminInventoryPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const outletId = user?.outlet_id ?? 1;

  const [tab, setTab] = useState<
    "balances" | "movements" | "expired" | "transfers"
  >("balances");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [movementTypeFilter, setMovementTypeFilter] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);

  const [balances, setBalances] = useState<InventoryBalance[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [expired, setExpired] = useState<ExpiredProduct[]>([]);
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);

  const [receiveOpen, setReceiveOpen] = useState(false);
  const [poNumber, setPoNumber] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [receiveProductId, setReceiveProductId] = useState("");
  const [receiveQty, setReceiveQty] = useState("10");
  const [receiveCost, setReceiveCost] = useState("");

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustProductId, setAdjustProductId] = useState("");
  const [adjustType, setAdjustType] = useState<"increment" | "decrement">(
    "decrement"
  );
  const [adjustQty, setAdjustQty] = useState("1");
  const [adjustReason, setAdjustReason] = useState<
    "spoilage" | "damaged" | "count_variance" | "found" | "other"
  >("count_variance");
  const [adjustNotes, setAdjustNotes] = useState("");

  const [transferOpen, setTransferOpen] = useState(false);
  const [toOutletId, setToOutletId] = useState("");
  const [transferProductId, setTransferProductId] = useState("");
  const [transferQty, setTransferQty] = useState("5");
  const [transferNotes, setTransferNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [balRes, movRes, expRes, trfRes, prodRes, outRes] =
        await Promise.all([
          getInventoryBalances({
            outlet_id: outletId,
            status: tab === "balances" ? statusFilter || undefined : undefined,
            q: search || undefined,
          }),
          getInventoryMovements({
            outlet_id: outletId,
            q: search || undefined,
          }),
          getExpiredInventory({
            outlet_id: outletId,
            status: tab === "expired" ? statusFilter || undefined : undefined,
            q: search || undefined,
          }),
          getStockTransfers(outletId),
          getProducts({ outlet_id: outletId }),
          getOutlets().catch(() => ({ data: [] as Outlet[] })),
        ]);
      setBalances(balRes.data);
      setMovements(movRes.data);
      setExpired(expRes.data);
      setTransfers(trfRes.data);
      setProducts(prodRes.data);
      setOutlets(outRes.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load inventory.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [outletId, tab, statusFilter, search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  async function handleReceive(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await receiveInventory({
        outlet_id: outletId,
        po_number: poNumber || undefined,
        supplier_name: supplierName || undefined,
        items: [
          {
            product_id: Number(receiveProductId),
            quantity: Number(receiveQty),
            unit_cost: receiveCost ? Number(receiveCost) : undefined,
          },
        ],
      });
      showToast("Stock received and ledger updated.", "success");
      setReceiveOpen(false);
      setPoNumber("");
      setSupplierName("");
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to receive stock.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdjust(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adjustInventory({
        outlet_id: outletId,
        product_id: Number(adjustProductId),
        quantity: Number(adjustQty),
        type: adjustType,
        reason: adjustReason,
        notes: adjustNotes || undefined,
      });
      showToast("Stock adjustment recorded.", "success");
      setAdjustOpen(false);
      setAdjustNotes("");
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to adjust stock.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateTransfer(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createStockTransfer({
        from_outlet_id: outletId,
        to_outlet_id: Number(toOutletId),
        notes: transferNotes || undefined,
        items: [
          {
            product_id: Number(transferProductId),
            quantity: Number(transferQty),
          },
        ],
      });
      showToast(res.message, "success");
      setTransferOpen(false);
      setTransferNotes("");
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to dispatch transfer.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReceiveTransfer(id: number) {
    try {
      const res = await receiveStockTransfer(id);
      showToast(res.message, "success");
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to receive transfer.",
        "error"
      );
    }
  }

  const movementTypes = useMemo(
    () => Array.from(new Set(movements.map((m) => m.movement_type))).sort(),
    [movements]
  );

  const filteredMovements = useMemo(() => {
    if (!movementTypeFilter) return movements;
    return movements.filter((m) => m.movement_type === movementTypeFilter);
  }, [movements, movementTypeFilter]);

  const filteredTransfers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transfers.filter((t) => {
      if (statusFilter && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.transfer_number.toLowerCase().includes(q) ||
        (t.from_outlet_name ?? "").toLowerCase().includes(q) ||
        (t.to_outlet_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [transfers, statusFilter, search]);

  const balanceCols: Column<InventoryBalance>[] = [
    { key: "name", header: "Product", sortValue: (b) => b.product_name, render: (b) => <span className="font-medium">{b.product_name}</span> },
    { key: "sku", header: "SKU", sortValue: (b) => b.sku, render: (b) => <span className="font-mono text-xs text-zinc-500">{b.sku}</span> },
    { key: "cat", header: "Category", sortValue: (b) => b.category_name ?? "", render: (b) => <span className="text-zinc-500">{b.category_name ?? "—"}</span> },
    { key: "on_hand", header: "On Hand", align: "right", sortValue: (b) => Number(b.on_hand), render: (b) => <span className="font-mono">{Number(b.on_hand)}</span> },
    { key: "available", header: "Available", align: "right", sortValue: (b) => Number(b.available), render: (b) => <span className="font-mono">{Number(b.available)}</span> },
    {
      key: "status",
      header: "Status",
      sortValue: (b) => (Number(b.on_hand) <= 0 ? 0 : b.is_low_stock ? 1 : 2),
      render: (b) => (
        <StatusBadge
          label={Number(b.on_hand) <= 0 ? "Out of Stock" : b.is_low_stock ? "Low Stock" : "In Stock"}
          tone={Number(b.on_hand) <= 0 ? "danger" : b.is_low_stock ? "warning" : "success"}
        />
      ),
    },
  ];

  const movementCols: Column<InventoryMovement>[] = [
    {
      key: "product",
      header: "Product",
      sortValue: (m) => m.product_name,
      render: (m) => (
        <span className="font-medium">
          {m.product_name}{" "}
          <span className="font-mono text-xs text-zinc-400">({m.sku})</span>
        </span>
      ),
    },
    { key: "type", header: "Type", sortValue: (m) => m.movement_type, render: (m) => <StatusBadge label={m.movement_type} tone="info" /> },
    {
      key: "qty",
      header: "Qty Change",
      align: "right",
      sortValue: (m) => Number(m.quantity),
      render: (m) => (
        <span className={`font-mono font-semibold ${Number(m.quantity) < 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}`}>
          {Number(m.quantity) > 0 ? `+${Number(m.quantity)}` : Number(m.quantity)}
        </span>
      ),
    },
    { key: "by", header: "By", sortValue: (m) => m.user_name ?? "System", render: (m) => <span className="text-zinc-500">{m.user_name ?? "System"}</span> },
    { key: "notes", header: "Notes", render: (m) => <span className="text-xs text-zinc-500">{m.notes ?? "—"}</span> },
  ];

  const expiredCols: Column<ExpiredProduct>[] = [
    { key: "name", header: "Product", sortValue: (i) => i.product_name, render: (i) => <span className="font-medium">{i.product_name}</span> },
    { key: "date", header: "Expiry Date", sortValue: (i) => i.expiry_date, render: (i) => <span className="font-mono text-xs">{i.expiry_date}</span> },
    { key: "days", header: "Days Left", align: "right", sortValue: (i) => i.days_left, render: (i) => <span className="font-mono">{i.days_left}</span> },
    { key: "hand", header: "On Hand", align: "right", sortValue: (i) => Number(i.on_hand), render: (i) => <span className="font-mono">{Number(i.on_hand)}</span> },
    {
      key: "status",
      header: "Status",
      sortValue: (i) => i.status,
      render: (i) => (
        <StatusBadge
          label={i.status === "expired" ? "Expired" : "Expiring Soon"}
          tone={i.status === "expired" ? "danger" : "warning"}
        />
      ),
    },
  ];

  const transferCols: Column<StockTransfer>[] = [
    { key: "num", header: "Transfer #", sortValue: (t) => t.transfer_number, render: (t) => <span className="font-mono text-xs font-semibold">{t.transfer_number}</span> },
    { key: "from", header: "From", sortValue: (t) => t.from_outlet_name ?? "", render: (t) => <span>{t.from_outlet_name ?? "—"}</span> },
    { key: "to", header: "To", sortValue: (t) => t.to_outlet_name ?? "", render: (t) => <span>{t.to_outlet_name ?? "—"}</span> },
    {
      key: "status",
      header: "Status",
      sortValue: (t) => t.status,
      render: (t) => (
        <StatusBadge
          label={t.status}
          tone={t.status === "received" ? "success" : t.status === "dispatched" ? "warning" : "neutral"}
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (t) =>
        t.status === "dispatched" ? (
          <Button
            variant="success"
            size="sm"
            onClick={() => handleReceiveTransfer(t.id)}
            aria-label={`Receive ${t.transfer_number}`}
            title="Mark Received"
          >
            <FiCheck className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <span className="text-xs text-zinc-400">—</span>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Inventory"
        subtitle={`Outlet #${outletId} stock balances, movements ledger, expiry alerts, and transfers`}
        actions={
          <>
            <ImportExportBar
              filename={`inventory_${tab}`}
              exportRows={() => {
                if (tab === "movements") {
                  return movements.map((m) => ({
                    product: m.product_name,
                    sku: m.sku,
                    type: m.movement_type,
                    quantity_change: Number(m.quantity),
                    by: m.user_name ?? "System",
                    notes: m.notes ?? "",
                    created_at: m.created_at,
                  }));
                }
                if (tab === "expired") {
                  return expired.map((i) => ({
                    product: i.product_name,
                    sku: i.sku,
                    expiry_date: i.expiry_date,
                    days_left: i.days_left,
                    on_hand: Number(i.on_hand),
                    status: i.status,
                  }));
                }
                return balances.map((b) => ({
                  product: b.product_name,
                  sku: b.sku,
                  category: b.category_name ?? "",
                  on_hand: Number(b.on_hand),
                  available: Number(b.available),
                }));
              }}
            />
            <Button
              onClick={() => {
                setReceiveProductId(products[0] ? String(products[0].id) : "");
                setReceiveOpen(true);
              }}
            >
              <FiPlus className="h-4 w-4" />
              <span>Receive</span>
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setAdjustProductId(products[0] ? String(products[0].id) : "");
                setAdjustOpen(true);
              }}
            >
              <FiSliders className="h-4 w-4" />
              <span>Adjust</span>
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setTransferProductId(products[0] ? String(products[0].id) : "");
                const dest = outlets.find((o) => o.id !== outletId);
                setToOutletId(dest ? String(dest.id) : "");
                setTransferOpen(true);
              }}
            >
              <FiRepeat className="h-4 w-4" />
              <span>Transfer</span>
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["balances", "movements", "expired", "transfers"] as const).map(
            (t) => (
              <Button
                key={t}
                variant={tab === t ? "primary" : "secondary"}
                onClick={() => {
                  setTab(t);
                  setStatusFilter("");
                  setMovementTypeFilter("");
                  setSortKey(null);
                }}
                className="capitalize"
              >
                {t === "expired" ? "Expiry Alerts" : t}
              </Button>
            )
          )}
        </div>

        <TableToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search SKU or product..."
          activeFilterCount={
            tab === "movements"
              ? movementTypeFilter
                ? 1
                : 0
              : statusFilter
                ? 1
                : 0
          }
          onClearFilters={() => {
            setStatusFilter("");
            setMovementTypeFilter("");
          }}
          filterContent={
            <>
              {tab === "balances" && (
                <Select
                  label="Stock Status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">All Stock</option>
                  <option value="in_stock">In Stock</option>
                  <option value="low_stock">Low Stock</option>
                  <option value="out_of_stock">Out of Stock</option>
                </Select>
              )}
              {tab === "movements" && (
                <Select
                  label="Movement Type"
                  value={movementTypeFilter}
                  onChange={(e) => setMovementTypeFilter(e.target.value)}
                >
                  <option value="">All Types</option>
                  {movementTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </Select>
              )}
              {tab === "expired" && (
                <Select
                  label="Expiry Status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">All Expiry</option>
                  <option value="expired">Expired</option>
                  <option value="expiring_soon">Expiring Soon</option>
                </Select>
              )}
              {tab === "transfers" && (
                <Select
                  label="Transfer Status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="dispatched">Dispatched</option>
                  <option value="received">Received</option>
                </Select>
              )}
            </>
          }
          sortOptions={(tab === "balances"
            ? balanceCols
            : tab === "movements"
              ? movementCols
              : tab === "expired"
                ? expiredCols
                : transferCols
          )
            .filter((c) => c.sortValue)
            .map((c) => ({ key: c.key, label: c.header }))}
          sortKey={sortKey}
          sortDir={sortDir}
          onSortChange={(k, d) => {
            setSortKey(k);
            setSortDir(d);
          }}
        />
      </div>

      {tab === "balances" && (
        <DataTable
          columns={balanceCols}
          data={balances}
          rowKey={(b) => b.balance_id}
          loading={loading}
          emptyMessage="No inventory balances found."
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
                  "inventory_balances_selected",
                  selected.map((b) => ({
                    product: b.product_name,
                    sku: b.sku,
                    category: b.category_name ?? "",
                    on_hand: Number(b.on_hand),
                    available: Number(b.available),
                  }))
                );
                showToast(`Exported ${selected.length} selected row(s).`, "success");
              }}
            >
              <FiDownload className="h-3.5 w-3.5" />
              <span>Export</span>
            </Button>
          )}
        />
      )}
      {tab === "movements" && (
        <DataTable
          columns={movementCols}
          data={filteredMovements}
          rowKey={(m) => m.id}
          loading={loading}
          emptyMessage="No movements recorded."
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
                  "inventory_movements_selected",
                  selected.map((m) => ({
                    product: m.product_name,
                    sku: m.sku,
                    type: m.movement_type,
                    quantity_change: Number(m.quantity),
                    by: m.user_name ?? "System",
                    notes: m.notes ?? "",
                    created_at: m.created_at,
                  }))
                );
                showToast(`Exported ${selected.length} selected row(s).`, "success");
              }}
            >
              <FiDownload className="h-3.5 w-3.5" />
              <span>Export</span>
            </Button>
          )}
        />
      )}
      {tab === "expired" && (
        <DataTable
          columns={expiredCols}
          data={expired}
          rowKey={(i) => i.product_id}
          loading={loading}
          emptyMessage="No expired or expiring products."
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
                  "inventory_expired_selected",
                  selected.map((i) => ({
                    product: i.product_name,
                    sku: i.sku,
                    expiry_date: i.expiry_date,
                    days_left: i.days_left,
                    on_hand: Number(i.on_hand),
                    status: i.status,
                  }))
                );
                showToast(`Exported ${selected.length} selected row(s).`, "success");
              }}
            >
              <FiDownload className="h-3.5 w-3.5" />
              <span>Export</span>
            </Button>
          )}
        />
      )}
      {tab === "transfers" && (
        <DataTable
          columns={transferCols}
          data={filteredTransfers}
          rowKey={(t) => t.id}
          loading={loading}
          emptyMessage="No stock transfers found."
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
                  "inventory_transfers_selected",
                  selected.map((t) => ({
                    transfer_number: t.transfer_number,
                    from_outlet: t.from_outlet_name ?? "",
                    to_outlet: t.to_outlet_name ?? "",
                    status: t.status,
                  }))
                );
                showToast(`Exported ${selected.length} selected row(s).`, "success");
              }}
            >
              <FiDownload className="h-3.5 w-3.5" />
              <span>Export</span>
            </Button>
          )}
        />
      )}

      <Modal open={receiveOpen} onClose={() => setReceiveOpen(false)} title="Receive Stock (PO)">
        <form onSubmit={handleReceive} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Input placeholder="PO Number (optional)" value={poNumber} onChange={(e) => setPoNumber(e.target.value)} />
            <Input placeholder="Supplier (optional)" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} />
          </div>
          <Select required value={receiveProductId} onChange={(e) => setReceiveProductId(e.target.value)}>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input type="number" min="1" required placeholder="Quantity" value={receiveQty} onChange={(e) => setReceiveQty(e.target.value)} />
            <Input type="number" step="0.01" min="0" placeholder="Unit Cost (optional)" value={receiveCost} onChange={(e) => setReceiveCost(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReceiveOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? "Receiving..." : "Confirm Receive"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={adjustOpen} onClose={() => setAdjustOpen(false)} title="Adjust Stock">
        <form onSubmit={handleAdjust} className="flex flex-col gap-4">
          <Select required value={adjustProductId} onChange={(e) => setAdjustProductId(e.target.value)}>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Select value={adjustType} onChange={(e) => setAdjustType(e.target.value as "increment" | "decrement")}>
              <option value="decrement">Decrement (-)</option>
              <option value="increment">Increment (+)</option>
            </Select>
            <Input type="number" min="1" required value={adjustQty} onChange={(e) => setAdjustQty(e.target.value)} />
          </div>
          <Select value={adjustReason} onChange={(e) => setAdjustReason(e.target.value as "spoilage" | "damaged" | "count_variance" | "found" | "other")}>
            <option value="count_variance">Count Variance</option>
            <option value="damaged">Damaged</option>
            <option value="spoilage">Spoilage</option>
            <option value="found">Found</option>
            <option value="other">Other</option>
          </Select>
          <Input placeholder="Notes (optional)" value={adjustNotes} onChange={(e) => setAdjustNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAdjustOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? "Saving..." : "Save Adjustment"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={transferOpen} onClose={() => setTransferOpen(false)} title="Dispatch Stock Transfer">
        <form onSubmit={handleCreateTransfer} className="flex flex-col gap-4">
          <Select label="Destination Outlet" required value={toOutletId} onChange={(e) => setToOutletId(e.target.value)}>
            <option value="">Select destination outlet...</option>
            {outlets.filter((o) => o.id !== outletId).map((o) => (
              <option key={o.id} value={o.id}>{o.name} ({o.code})</option>
            ))}
          </Select>
          <Select label="Product" required value={transferProductId} onChange={(e) => setTransferProductId(e.target.value)}>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
            ))}
          </Select>
          <Input label="Quantity" type="number" min="1" required value={transferQty} onChange={(e) => setTransferQty(e.target.value)} />
          <Input label="Notes" placeholder="Optional transfer note" value={transferNotes} onChange={(e) => setTransferNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTransferOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? "Dispatching..." : "Dispatch Transfer"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
