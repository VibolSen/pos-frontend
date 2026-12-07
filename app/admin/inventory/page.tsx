"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { FiCheck, FiDownload, FiEdit2, FiLayers, FiPlus, FiRepeat, FiSliders, FiTrash2 } from "react-icons/fi";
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
  createProductBatch,
  createStockTransfer,
  deleteProductBatch,
  deleteStockTransfer,
  getExpiredInventory,
  getInventoryBalances,
  getInventoryMovements,
  getOutlets,
  getProductBatches,
  getProducts,
  getStockTransfers,
  receiveInventory,
  receiveStockTransfer,
  updateProductBatch,
  updateStockTransfer,
} from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type {
  ExpiredProduct,
  InventoryBalance,
  InventoryMovement,
  Outlet,
  Product,
  ProductBatch,
  StockTransfer,
} from "@/lib/types";

export default function AdminInventoryPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const outletId = user?.outlet_id ?? 1;

  const [tab, setTab] = useState<
    "balances" | "movements" | "expired" | "transfers" | "batches"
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
  const [batches, setBatches] = useState<ProductBatch[]>([]);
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
  const [editingTransfer, setEditingTransfer] = useState<StockTransfer | null>(null);
  const [toOutletId, setToOutletId] = useState("");
  const [transferProductId, setTransferProductId] = useState("");
  const [transferQty, setTransferQty] = useState("5");
  const [transferNotes, setTransferNotes] = useState("");

  const [batchOpen, setBatchOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<ProductBatch | null>(null);
  const [batchProductId, setBatchProductId] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [lotNumber, setLotNumber] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [batchQty, setBatchQty] = useState("10");
  const [batchUnitCost, setBatchUnitCost] = useState("0");
  const [batchMfgDate, setBatchMfgDate] = useState("");
  const [batchExpiryDate, setBatchExpiryDate] = useState("");
  const [batchStatus, setBatchStatus] = useState<"active" | "depleted" | "expired" | "recalled">("active");
  const [batchNotes, setBatchNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [balRes, movRes, expRes, trfRes, batchRes, prodRes, outRes] =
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
          getProductBatches({
            outlet_id: outletId,
            q: search || undefined,
          }).catch(() => ({ data: [] as ProductBatch[] })),
          getProducts({ outlet_id: outletId }),
          getOutlets().catch(() => ({ data: [] as Outlet[] })),
        ]);
      setBalances(balRes.data);
      setMovements(movRes.data);
      setExpired(expRes.data);
      setTransfers(trfRes.data);
      setBatches(batchRes.data);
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

  async function handleSaveTransfer(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingTransfer) {
        const res = await updateStockTransfer(editingTransfer.id, {
          to_outlet_id: toOutletId ? Number(toOutletId) : undefined,
          notes: transferNotes || null,
        });
        showToast(res.message, "success");
      } else {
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
      }
      setTransferOpen(false);
      setEditingTransfer(null);
      setTransferNotes("");
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save transfer.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteTransfer(t: StockTransfer) {
    if (!window.confirm(`Cancel & delete transfer ${t.transfer_number}? Stock will be restored to ${t.from_outlet_name ?? "source outlet"}.`)) return;
    try {
      const res = await deleteStockTransfer(t.id);
      showToast(res.message, "success");
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete transfer.",
        "error"
      );
    }
  }

  function openCreateBatch() {
    setEditingBatch(null);
    setBatchProductId(products[0] ? String(products[0].id) : "");
    setBatchNumber(`B-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}`);
    setLotNumber("");
    setSerialNumber("");
    setBatchQty("10");
    setBatchUnitCost(products[0] ? String(products[0].cost_price ?? 0) : "0");
    setBatchMfgDate("");
    setBatchExpiryDate("");
    setBatchStatus("active");
    setBatchNotes("");
    setBatchOpen(true);
  }

  function openEditBatch(b: ProductBatch) {
    setEditingBatch(b);
    setBatchProductId(String(b.product_id));
    setBatchNumber(b.batch_number);
    setLotNumber(b.lot_number ?? "");
    setSerialNumber(b.serial_number ?? "");
    setBatchQty(String(b.quantity));
    setBatchUnitCost(String(b.unit_cost ?? 0));
    setBatchMfgDate(b.manufactured_date ? b.manufactured_date.slice(0, 10) : "");
    setBatchExpiryDate(b.expiry_date ? b.expiry_date.slice(0, 10) : "");
    setBatchStatus(b.status);
    setBatchNotes(b.notes ?? "");
    setBatchOpen(true);
  }

  async function handleSaveBatch(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingBatch) {
        await updateProductBatch(editingBatch.id, {
          batch_number: batchNumber,
          lot_number: lotNumber || null,
          serial_number: serialNumber || null,
          quantity: Number(batchQty),
          unit_cost: Number(batchUnitCost) || 0,
          manufactured_date: batchMfgDate || null,
          expiry_date: batchExpiryDate || null,
          status: batchStatus,
          notes: batchNotes || null,
        });
        showToast("Product batch updated.", "success");
      } else {
        await createProductBatch({
          outlet_id: outletId,
          product_id: Number(batchProductId),
          batch_number: batchNumber,
          lot_number: lotNumber || undefined,
          serial_number: serialNumber || undefined,
          quantity: Number(batchQty),
          unit_cost: Number(batchUnitCost) || 0,
          manufactured_date: batchMfgDate || undefined,
          expiry_date: batchExpiryDate || undefined,
          notes: batchNotes || undefined,
        });
        showToast("Product batch created.", "success");
      }
      setBatchOpen(false);
      setEditingBatch(null);
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save product batch.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteBatch(b: ProductBatch) {
    if (!window.confirm(`Delete batch ${b.batch_number}?`)) return;
    try {
      await deleteProductBatch(b.id);
      showToast(`Batch ${b.batch_number} deleted.`, "success");
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete batch.",
        "error"
      );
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

  const filteredBatches = useMemo(() => {
    if (!statusFilter) return batches;
    return batches.filter((b) => b.status === statusFilter);
  }, [batches, statusFilter]);

  const balanceCols: Column<InventoryBalance>[] = [
    { key: "sku", header: "SKU", sticky: "left", stickyWidth: 120, sortValue: (b) => b.sku, render: (b) => <span className="font-mono text-xs text-zinc-500">{b.sku}</span> },
    { key: "name", header: "Product", sticky: "left", stickyWidth: 200, sortValue: (b) => b.product_name, render: (b) => <span className="font-semibold text-zinc-900 dark:text-zinc-100">{b.product_name}</span> },
    { key: "outlet", header: "Outlet", sortValue: (b) => b.outlet_name ?? "", render: (b) => <span className="text-zinc-500">{b.outlet_name ?? `Outlet #${b.outlet_id}`}</span> },
    { key: "cat", header: "Category", sortValue: (b) => b.category_name ?? "", render: (b) => <span className="text-zinc-500">{b.category_name ?? "—"}</span> },
    { key: "price", header: "Price", align: "right", sortValue: (b) => Number(b.price ?? 0), render: (b) => <span className="font-mono">${Number(b.price ?? 0).toFixed(2)}</span> },
    { key: "on_hand", header: "On Hand", align: "right", sortValue: (b) => Number(b.on_hand), render: (b) => <span className="font-mono">{Number(b.on_hand)}</span> },
    { key: "reserved", header: "Reserved", align: "right", sortValue: (b) => Number(b.reserved), render: (b) => <span className="font-mono text-zinc-500">{Number(b.reserved)}</span> },
    { key: "available", header: "Available", align: "right", sortValue: (b) => Number(b.available), render: (b) => <span className="font-mono font-semibold">{Number(b.available)}</span> },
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
      sticky: "left",
      stickyWidth: 220,
      sortValue: (m) => m.product_name,
      render: (m) => (
        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
          {m.product_name}{" "}
          <span className="font-mono text-xs font-normal text-zinc-400">({m.sku})</span>
        </span>
      ),
    },
    { key: "type", header: "Type", sticky: "left", stickyWidth: 120, sortValue: (m) => m.movement_type, render: (m) => <StatusBadge label={m.movement_type} tone="info" /> },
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
    { key: "date", header: "Date", sortValue: (m) => m.created_at, render: (m) => <span className="font-mono text-xs text-zinc-500">{new Date(m.created_at).toLocaleString()}</span> },
  ];

  const expiredCols: Column<ExpiredProduct>[] = [
    { key: "sku", header: "SKU", sticky: "left", stickyWidth: 120, sortValue: (i) => i.sku, render: (i) => <span className="font-mono text-xs text-zinc-500">{i.sku}</span> },
    { key: "name", header: "Product", sticky: "left", stickyWidth: 200, sortValue: (i) => i.product_name, render: (i) => <span className="font-semibold text-zinc-900 dark:text-zinc-100">{i.product_name}</span> },
    { key: "cat", header: "Category", sortValue: (i) => i.category_name ?? "", render: (i) => <span className="text-zinc-500">{i.category_name ?? "—"}</span> },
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
    { key: "num", header: "Transfer #", sticky: "left", stickyWidth: 145, sortValue: (t) => t.transfer_number, render: (t) => <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t.transfer_number}</span> },
    { key: "from", header: "From", sticky: "left", stickyWidth: 160, sortValue: (t) => t.from_outlet_name ?? "", render: (t) => <span className="font-medium">{t.from_outlet_name ?? "—"}</span> },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 140,
      render: (t) =>
        t.status === "dispatched" ? (
          <div className="inline-flex gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setEditingTransfer(t);
                setToOutletId(String(t.to_outlet_id));
                setTransferNotes(t.notes ?? "");
                setTransferOpen(true);
              }}
              aria-label={`Edit ${t.transfer_number}`}
              title="Edit Transfer"
            >
              <FiEdit2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="success"
              size="sm"
              onClick={() => handleReceiveTransfer(t.id)}
              aria-label={`Receive ${t.transfer_number}`}
              title="Mark Received"
            >
              <FiCheck className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => handleDeleteTransfer(t)}
              aria-label={`Cancel ${t.transfer_number}`}
              title="Cancel & Restore Stock"
            >
              <FiTrash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : (
          <span className="text-xs text-zinc-400">—</span>
        ),
    },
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
    { key: "notes", header: "Notes", render: (t) => <span className="text-xs text-zinc-500">{t.notes ?? "—"}</span> },
    { key: "date", header: "Dispatched", sortValue: (t) => t.dispatched_at, render: (t) => <span className="font-mono text-xs text-zinc-500">{new Date(t.dispatched_at).toLocaleString()}</span> },
  ];

  const batchCols: Column<ProductBatch>[] = [
    { key: "batch", header: "Batch #", sticky: "left", stickyWidth: 140, sortValue: (b) => b.batch_number, render: (b) => <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">{b.batch_number}</span> },
    {
      key: "product",
      header: "Product",
      sticky: "left",
      stickyWidth: 200,
      sortValue: (b) => b.product_name ?? "",
      render: (b) => (
        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
          {b.product_name ?? `#${b.product_id}`}{" "}
          {b.sku && <span className="font-mono text-xs font-normal text-zinc-400">({b.sku})</span>}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 105,
      render: (b) => (
        <div className="inline-flex gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => openEditBatch(b)} aria-label={`Edit ${b.batch_number}`} title="Edit Batch">
            <FiEdit2 className="h-3.5 w-3.5" />
          </Button>
          <Button variant="danger" size="sm" onClick={() => handleDeleteBatch(b)} aria-label={`Delete ${b.batch_number}`} title="Delete Batch">
            <FiTrash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
    { key: "lot", header: "Lot / Serial", render: (b) => <span className="font-mono text-xs text-zinc-500">{[b.lot_number, b.serial_number].filter(Boolean).join(" / ") || "—"}</span> },
    { key: "qty", header: "Qty", align: "right", sortValue: (b) => b.quantity, render: (b) => <span className="font-mono font-semibold">{b.quantity}</span> },
    { key: "cost", header: "Unit Cost", align: "right", sortValue: (b) => Number(b.unit_cost), render: (b) => <span className="font-mono">${Number(b.unit_cost).toFixed(2)}</span> },
    { key: "expiry", header: "Expiry Date", sortValue: (b) => b.expiry_date ?? "", render: (b) => <span className="font-mono text-xs text-zinc-500">{b.expiry_date ?? "—"}</span> },
    {
      key: "status",
      header: "Status",
      sortValue: (b) => b.status,
      render: (b) => (
        <StatusBadge
          label={b.status}
          tone={b.status === "active" ? "success" : b.status === "depleted" ? "neutral" : "danger"}
        />
      ),
    },
    { key: "notes", header: "Notes", render: (b) => <span className="text-xs text-zinc-500">{b.notes ?? "—"}</span> },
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
                setEditingTransfer(null);
                setTransferNotes("");
                setTransferProductId(products[0] ? String(products[0].id) : "");
                const dest = outlets.find((o) => o.id !== outletId);
                setToOutletId(dest ? String(dest.id) : "");
                setTransferOpen(true);
              }}
            >
              <FiRepeat className="h-4 w-4" />
              <span>Transfer</span>
            </Button>
            <Button variant="secondary" onClick={openCreateBatch}>
              <FiLayers className="h-4 w-4" />
              <span>New Batch</span>
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["balances", "movements", "expired", "transfers", "batches"] as const).map(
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
                {t === "expired" ? "Expiry Alerts" : t === "batches" ? "Batches / Lots" : t}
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
              {tab === "batches" && (
                <Select
                  label="Batch Status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="depleted">Depleted</option>
                  <option value="expired">Expired</option>
                  <option value="recalled">Recalled</option>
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
                : tab === "transfers"
                  ? transferCols
                  : batchCols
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

      {tab === "batches" && (
        <DataTable
          columns={batchCols}
          data={filteredBatches}
          rowKey={(b) => b.id}
          loading={loading}
          emptyMessage="No product batches recorded."
          sortKey={sortKey}
          sortDir={sortDir}
          onSortChange={(k, d) => {
            setSortKey(k);
            setSortDir(d);
          }}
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

      <Modal
        open={transferOpen}
        onClose={() => {
          setTransferOpen(false);
          setEditingTransfer(null);
        }}
        title={editingTransfer ? `Edit Transfer ${editingTransfer.transfer_number}` : "Dispatch Stock Transfer"}
      >
        <form onSubmit={handleSaveTransfer} className="flex flex-col gap-4">
          <Select label="Destination Outlet" required value={toOutletId} onChange={(e) => setToOutletId(e.target.value)}>
            <option value="">Select destination outlet...</option>
            {outlets
              .filter((o) => o.id !== (editingTransfer?.from_outlet_id ?? outletId))
              .map((o) => (
                <option key={o.id} value={o.id}>{o.name} ({o.code})</option>
              ))}
          </Select>
          {!editingTransfer && (
            <>
              <Select label="Product" required value={transferProductId} onChange={(e) => setTransferProductId(e.target.value)}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                ))}
              </Select>
              <Input label="Quantity" type="number" min="1" required value={transferQty} onChange={(e) => setTransferQty(e.target.value)} />
            </>
          )}
          <Input label="Notes" placeholder="Optional transfer note" value={transferNotes} onChange={(e) => setTransferNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setTransferOpen(false);
                setEditingTransfer(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : editingTransfer ? "Save Changes" : "Dispatch Transfer"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={batchOpen}
        onClose={() => {
          setBatchOpen(false);
          setEditingBatch(null);
        }}
        title={editingBatch ? `Edit Batch ${editingBatch.batch_number}` : "New Product Batch / Lot"}
      >
        <form onSubmit={handleSaveBatch} className="flex flex-col gap-4">
          {!editingBatch && (
            <Select label="Product" required value={batchProductId} onChange={(e) => setBatchProductId(e.target.value)}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
              ))}
            </Select>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Batch Number" required value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} />
            <Input label="Lot Number" value={lotNumber} onChange={(e) => setLotNumber(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input label="Serial Number" value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} />
            <Input label="Quantity" type="number" min={editingBatch ? "0" : "1"} required value={batchQty} onChange={(e) => setBatchQty(e.target.value)} />
            <Input label="Unit Cost" type="number" step="0.01" min="0" value={batchUnitCost} onChange={(e) => setBatchUnitCost(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Manufactured Date" type="date" value={batchMfgDate} onChange={(e) => setBatchMfgDate(e.target.value)} />
            <Input label="Expiry Date" type="date" value={batchExpiryDate} onChange={(e) => setBatchExpiryDate(e.target.value)} />
          </div>
          {editingBatch && (
            <Select
              label="Status"
              value={batchStatus}
              onChange={(e) => setBatchStatus(e.target.value as "active" | "depleted" | "expired" | "recalled")}
            >
              <option value="active">Active</option>
              <option value="depleted">Depleted</option>
              <option value="expired">Expired</option>
              <option value="recalled">Recalled</option>
            </Select>
          )}
          <Input label="Notes" value={batchNotes} onChange={(e) => setBatchNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setBatchOpen(false);
                setEditingBatch(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : editingBatch ? "Save Batch" : "Create Batch"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
