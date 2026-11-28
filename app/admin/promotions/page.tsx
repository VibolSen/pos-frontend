"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { FiDownload, FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";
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
  createPromotion,
  deletePromotion,
  getPromotions,
  updatePromotion,
} from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Promotion } from "@/lib/types";

export default function AdminPromotionsPage() {
  const { showToast } = useToast();
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [type, setType] = useState<"percentage" | "fixed">("percentage");
  const [value, setValue] = useState("10");
  const [minSpend, setMinSpend] = useState("0");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getPromotions(search || undefined);
      setPromotions(res.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load promotions.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setName("");
    setCode("");
    setType("percentage");
    setValue("10");
    setMinSpend("0");
    setStartsAt("");
    setEndsAt("");
    setModalOpen(true);
  }

  function openEdit(p: Promotion) {
    setEditing(p);
    setName(p.name);
    setCode(p.code);
    setType(p.type);
    setValue(String(p.value));
    setMinSpend(String(p.min_spend ?? 0));
    setStartsAt(p.starts_at ?? "");
    setEndsAt(p.ends_at ?? "");
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        code,
        type,
        value: Number(value) || 0,
        min_spend: Number(minSpend) || 0,
        starts_at: startsAt || null,
        ends_at: endsAt || null,
      };
      if (editing) {
        await updatePromotion(editing.id, payload);
        showToast("Promotion updated.", "success");
      } else {
        await createPromotion(payload);
        showToast("Promotion created.", "success");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save promotion.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  const filteredPromotions = statusFilter
    ? promotions.filter((p) =>
        statusFilter === "active" ? Boolean(p.is_active) : !p.is_active
      )
    : promotions;

  const columns: Column<Promotion>[] = [
    { key: "name", header: "Name", sortValue: (p) => p.name, render: (p) => <span className="font-medium">{p.name}</span> },
    { key: "code", header: "Code", sortValue: (p) => p.code, render: (p) => <span className="font-mono text-xs font-semibold">{p.code}</span> },
    {
      key: "discount",
      header: "Discount",
      align: "right",
      sortValue: (p) => Number(p.value),
      render: (p) => (
        <span className="font-mono font-semibold">
          {p.type === "percentage" ? `${Number(p.value)}%` : `$${Number(p.value).toFixed(2)}`}
        </span>
      ),
    },
    {
      key: "min",
      header: "Min Spend",
      align: "right",
      sortValue: (p) => Number(p.min_spend),
      render: (p) => <span className="font-mono">${Number(p.min_spend).toFixed(2)}</span>,
    },
    {
      key: "status",
      header: "Status",
      sortValue: (p) => (p.is_active ? 1 : 0),
      render: (p) => (
        <StatusBadge
          label={p.is_active ? "Active" : "Inactive"}
          tone={p.is_active ? "success" : "neutral"}
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (p) => (
        <div className="inline-flex gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => openEdit(p)} aria-label={`Edit ${p.name}`} title="Edit">
            <FiEdit2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              if (!confirm(`Delete ${p.name}?`)) return;
              await deletePromotion(p.id);
              showToast("Promotion deleted.", "info");
              loadData();
            }}
            aria-label={`Delete ${p.name}`}
            title="Delete"
          >
            <FiTrash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Discounts & Promotions"
        subtitle="Manage promo codes, percentage discounts, and minimum spend rules"
        actions={
          <>
            <ImportExportBar
              filename="promotions"
              exportRows={() =>
                filteredPromotions.map((p) => ({
                  name: p.name,
                  code: p.code,
                  type: p.type,
                  value: Number(p.value),
                  min_spend: Number(p.min_spend),
                  is_active: p.is_active ? "Active" : "Inactive",
                }))
              }
            />
            <Button onClick={openCreate}>
              <FiPlus className="h-4 w-4" />
              <span>Add Promo</span>
            </Button>
          </>
        }
      />

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name or code..."
        activeFilterCount={statusFilter ? 1 : 0}
        onClearFilters={() => setStatusFilter("")}
        filterContent={
          <Select label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        }
        sortOptions={columns.filter((c) => c.sortValue).map((c) => ({ key: c.key, label: c.header }))}
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(k, d) => {
          setSortKey(k);
          setSortDir(d);
        }}
      />

      <DataTable
        columns={columns}
        data={filteredPromotions}
        rowKey={(p) => p.id}
        loading={loading}
        emptyMessage="No promotions found."
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(k, d) => {
          setSortKey(k);
          setSortDir(d);
        }}
        selectable
        bulkActions={(selected, clear) => (
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                exportToExcel(
                  "promotions_selected",
                  selected.map((p) => ({
                    name: p.name,
                    code: p.code,
                    type: p.type,
                    value: Number(p.value),
                    min_spend: Number(p.min_spend),
                  }))
                );
                showToast(`Exported ${selected.length} promotion(s).`, "success");
              }}
            >
              <FiDownload className="h-3.5 w-3.5" />
              <span>Export</span>
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                if (!confirm(`Delete ${selected.length} promotion(s)?`)) return;
                await Promise.all(selected.map((p) => deletePromotion(p.id)));
                showToast(`${selected.length} promotion(s) deleted.`, "info");
                clear();
                loadData();
              }}
            >
              <FiTrash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          </>
        )}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Promotion" : "Add Promotion"}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="Promo Code" required placeholder="WELCOME10" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Select label="Type" value={type} onChange={(e) => setType(e.target.value as "percentage" | "fixed")}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed ($)</option>
            </Select>
            <Input label="Value" type="number" step="0.01" min="0.01" required value={value} onChange={(e) => setValue(e.target.value)} />
            <Input label="Min Spend ($)" type="number" step="0.01" min="0" value={minSpend} onChange={(e) => setMinSpend(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Starts At" type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            <Input label="Ends At" type="date" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
