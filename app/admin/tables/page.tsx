"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiEdit2, FiMonitor, FiPlus, FiTrash2 } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/ToastProvider";
import { Button, Card, Input, Modal, PageHeader, Select, StatusBadge } from "@/components/ui";
import {
  createProductModifier,
  createRestaurantTable,
  deleteProductModifier,
  deleteRestaurantTable,
  getProductModifiers,
  getProducts,
  getRestaurantTables,
  transferRestaurantTable,
  updateRestaurantTable,
  updateRestaurantTableStatus,
} from "@/lib/api";
import type { Product, ProductModifier, RestaurantTable } from "@/lib/types";

const STATUS_TONE: Record<RestaurantTable["status"], "success" | "danger" | "warning" | "info"> = {
  open: "success",
  occupied: "danger",
  waiting_bill: "warning",
  cleaning: "info",
};

export default function AdminTablesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const outletId = user?.outlet_id ?? 1;

  const [tab, setTab] = useState<"tables" | "modifiers">("tables");
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [modifiers, setModifiers] = useState<ProductModifier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // Table modal
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<RestaurantTable | null>(null);
  const [tableName, setTableName] = useState("");
  const [tableZone, setTableZone] = useState("Main Hall");
  const [tableSeats, setTableSeats] = useState("4");
  const [tableNotes, setTableNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Transfer modal
  const [transferSource, setTransferSource] = useState<RestaurantTable | null>(null);
  const [transferTargetId, setTransferTargetId] = useState("");

  // Modifier modal
  const [modModalOpen, setModModalOpen] = useState(false);
  const [modProductId, setModProductId] = useState("");
  const [modGroup, setModGroup] = useState("Add-ons");
  const [modName, setModName] = useState("");
  const [modPrice, setModPrice] = useState("0");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, mRes, pRes] = await Promise.all([
        getRestaurantTables({ outlet_id: outletId }),
        getProductModifiers(),
        getProducts({ outlet_id: outletId }),
      ]);
      setTables(tRes.data);
      setModifiers(mRes.data);
      setProducts(pRes.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load restaurant data.", "error");
    } finally {
      setLoading(false);
    }
  }, [outletId, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openCreateTable() {
    setEditingTable(null);
    setTableName("");
    setTableZone("Main Hall");
    setTableSeats("4");
    setTableNotes("");
    setTableModalOpen(true);
  }

  function openEditTable(tb: RestaurantTable) {
    setEditingTable(tb);
    setTableName(tb.name);
    setTableZone(tb.zone);
    setTableSeats(String(tb.seats));
    setTableNotes(tb.notes ?? "");
    setTableModalOpen(true);
  }

  async function handleSaveTable(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingTable) {
        await updateRestaurantTable(editingTable.id, {
          name: tableName,
          zone: tableZone,
          seats: Number(tableSeats) || 4,
          notes: tableNotes || undefined,
        });
        showToast("Table updated.", "success");
      } else {
        await createRestaurantTable({
          outlet_id: outletId,
          name: tableName,
          zone: tableZone,
          seats: Number(tableSeats) || 4,
          notes: tableNotes || undefined,
        });
        showToast("Table created.", "success");
      }
      setTableModalOpen(false);
      void loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save table.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(tb: RestaurantTable, status: RestaurantTable["status"]) {
    try {
      await updateRestaurantTableStatus(tb.id, status);
      showToast(`${tb.name} marked ${status.replace("_", " ")}.`, "success");
      void loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update status.", "error");
    }
  }

  async function handleTransfer(e: FormEvent) {
    e.preventDefault();
    if (!transferSource || !transferTargetId) return;
    try {
      await transferRestaurantTable(transferSource.id, Number(transferTargetId));
      showToast(`Transferred ${transferSource.name} orders.`, "success");
      setTransferSource(null);
      setTransferTargetId("");
      void loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Transfer failed.", "error");
    }
  }

  async function handleSaveModifier(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await createProductModifier({
        product_id: modProductId ? Number(modProductId) : null,
        group_name: modGroup || "Add-ons",
        name: modName,
        price_delta: Number(modPrice) || 0,
      });
      showToast("Modifier added.", "success");
      setModModalOpen(false);
      setModName("");
      setModPrice("0");
      void loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add modifier.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Floor Plan & Tables"
        subtitle="Manage restaurant dining tables, zones, transfers, and item modifiers"
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/kds">
              <Button variant="secondary">
                <FiMonitor className="h-4 w-4" />
                <span>Open KDS</span>
              </Button>
            </Link>
            {tab === "tables" ? (
              <Button onClick={openCreateTable}>
                <FiPlus className="h-4 w-4" />
                <span>Add Table</span>
              </Button>
            ) : (
              <Button onClick={() => setModModalOpen(true)}>
                <FiPlus className="h-4 w-4" />
                <span>Add Modifier</span>
              </Button>
            )}
          </div>
        }
      />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("tables")}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
            tab === "tables"
              ? "bg-emerald-600 text-white"
              : "border border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          }`}
        >
          Tables ({tables.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("modifiers")}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
            tab === "modifiers"
              ? "bg-emerald-600 text-white"
              : "border border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          }`}
        >
          Menu Modifiers ({modifiers.length})
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-zinc-500">Loading...</div>
      ) : tab === "tables" ? (
        tables.length === 0 ? (
          <Card>
            <p className="py-8 text-center text-sm text-zinc-500">
              No tables configured yet. Click &ldquo;Add Table&rdquo; to build your floor plan.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {tables.map((tb) => (
              <Card key={tb.id} className="flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-base font-bold">{tb.name}</h3>
                    <p className="text-xs text-zinc-500">
                      {tb.zone} · {tb.seats} seats
                    </p>
                  </div>
                  <StatusBadge label={tb.status.replace("_", " ")} tone={STATUS_TONE[tb.status]} />
                </div>

                {tb.assigned_user_name && (
                  <p className="text-xs text-zinc-500">Server: {tb.assigned_user_name}</p>
                )}

                <div className="flex flex-wrap gap-1">
                  {(["open", "occupied", "waiting_bill", "cleaning"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleStatusChange(tb, st)}
                      className={`rounded-lg px-2 py-1 text-[10px] font-medium capitalize transition ${
                        tb.status === st
                          ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                          : "border border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300"
                      }`}
                    >
                      {st.replace("_", " ")}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-zinc-100 pt-2 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => {
                      setTransferSource(tb);
                      setTransferTargetId("");
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    <FiArrowRight className="h-3.5 w-3.5" />
                    <span>Transfer</span>
                  </button>
                  <div className="flex gap-1">
                    <Button variant="secondary" size="sm" onClick={() => openEditTable(tb)}>
                      <FiEdit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={async () => {
                        if (!confirm(`Delete ${tb.name}?`)) return;
                        await deleteRestaurantTable(tb.id);
                        showToast("Table deleted.", "info");
                        void loadData();
                      }}
                    >
                      <FiTrash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        <Card>
          {modifiers.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              No modifiers yet (e.g. Less Ice, Extra Shot, Spicy Level).
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800">
                    <th className="pb-2">Group</th>
                    <th className="pb-2">Option Name</th>
                    <th className="pb-2">Applies To</th>
                    <th className="pb-2 text-right">Price Delta</th>
                    <th className="pb-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {modifiers.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 font-medium">{m.group_name}</td>
                      <td className="py-2.5">{m.name}</td>
                      <td className="py-2.5 text-xs text-zinc-500">{m.product_name ?? "All Products (Global)"}</td>
                      <td className="py-2.5 text-right font-mono">
                        {Number(m.price_delta) >= 0 ? "+" : ""}${Number(m.price_delta).toFixed(2)}
                      </td>
                      <td className="py-2.5 text-right">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={async () => {
                            await deleteProductModifier(m.id);
                            showToast("Modifier deleted.", "info");
                            void loadData();
                          }}
                        >
                          <FiTrash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Create / Edit Table Modal */}
      <Modal
        open={tableModalOpen}
        onClose={() => setTableModalOpen(false)}
        title={editingTable ? "Edit Table" : "Add Table"}
      >
        <form onSubmit={handleSaveTable} className="flex flex-col gap-4">
          <Input label="Table Name" required placeholder="e.g. Table 1 or VIP-02" value={tableName} onChange={(e) => setTableName(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Zone / Area" value={tableZone} onChange={(e) => setTableZone(e.target.value)} />
            <Input label="Seats" type="number" min="1" value={tableSeats} onChange={(e) => setTableSeats(e.target.value)} />
          </div>
          <Input label="Notes" value={tableNotes} onChange={(e) => setTableNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTableModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Modal>

      {/* Transfer Table Modal */}
      <Modal
        open={Boolean(transferSource)}
        onClose={() => setTransferSource(null)}
        title={`Transfer ${transferSource?.name ?? ""}`}
        subtitle="Move active kitchen orders and occupied status to another table"
      >
        <form onSubmit={handleTransfer} className="flex flex-col gap-4">
          <Select label="Destination Table" required value={transferTargetId} onChange={(e) => setTransferTargetId(e.target.value)}>
            <option value="">Select target table...</option>
            {tables
              .filter((t) => t.id !== transferSource?.id)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.zone} · {t.status})
                </option>
              ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTransferSource(null)}>Cancel</Button>
            <Button type="submit">Confirm Transfer</Button>
          </div>
        </form>
      </Modal>

      {/* Add Modifier Modal */}
      <Modal
        open={modModalOpen}
        onClose={() => setModModalOpen(false)}
        title="Add Menu Modifier"
      >
        <form onSubmit={handleSaveModifier} className="flex flex-col gap-4">
          <Input label="Group Name" placeholder="e.g. Sugar Level, Add-ons, Spice" value={modGroup} onChange={(e) => setModGroup(e.target.value)} />
          <Input label="Option Name" required placeholder="e.g. Extra Espresso Shot" value={modName} onChange={(e) => setModName(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Price Delta ($)" type="number" step="0.01" value={modPrice} onChange={(e) => setModPrice(e.target.value)} />
            <Select label="Product (Optional)" value={modProductId} onChange={(e) => setModProductId(e.target.value)}>
              <option value="">Global (All Items)</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Add Modifier"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
