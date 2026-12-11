"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { FiDownload, FiEdit2, FiEye, FiPlus, FiTrash2 } from "react-icons/fi";
import { OutletDetailView } from "@/components/details/OutletDetailView";
import { useToast } from "@/components/ToastProvider";
import { Button, DataTable, DetailDrawer, Input, Modal, PageHeader, Select, StatusBadge, TableToolbar, type Column } from "@/components/ui";
import { createOutlet, deleteOutlet, getOutlets, updateOutlet } from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Outlet } from "@/lib/types";

export default function AdminOutletsPage() {
  const pathname = usePathname();
  const { showToast } = useToast();
  const pageTitle = pathname === "/admin/outlets" ? "Outlets" : "Outlets / Stores";
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Outlet | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [receiptHeader, setReceiptHeader] = useState("");
  const [receiptFooter, setReceiptFooter] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getOutlets(search || undefined);
      setOutlets(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load outlets.", "error");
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
    setPhone("");
    setAddress("");
    setReceiptHeader("Thank you for shopping!");
    setReceiptFooter("Please come again!");
    setModalOpen(true);
  }

  function openEdit(o: Outlet) {
    setEditing(o);
    setName(o.name);
    setCode(o.code);
    setPhone(o.phone ?? "");
    setAddress(o.address ?? "");
    setReceiptHeader(o.receipt_header ?? "");
    setReceiptFooter(o.receipt_footer ?? "");
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateOutlet(editing.id, {
          name,
          phone: phone || undefined,
          address: address || undefined,
          receipt_header: receiptHeader || undefined,
          receipt_footer: receiptFooter || undefined,
        });
        showToast("Outlet updated.", "success");
      } else {
        await createOutlet({
          name,
          code,
          phone: phone || undefined,
          address: address || undefined,
          receipt_header: receiptHeader || undefined,
          receipt_footer: receiptFooter || undefined,
        });
        showToast("Outlet created.", "success");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save outlet.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(id: number) {
    if (!confirm("Deactivate this outlet?")) return;
    try {
      await deleteOutlet(id);
      showToast("Outlet deactivated.", "info");
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to deactivate outlet.", "error");
    }
  }

  const filteredOutlets = useMemo(() => {
    if (!statusFilter) return outlets;
    return outlets.filter((o) => (statusFilter === "active" ? o.is_active : !o.is_active));
  }, [outlets, statusFilter]);

  const columns: Column<Outlet>[] = [
    { key: "code", header: "Code", sticky: "left", stickyWidth: 100, sortValue: (o) => o.code, render: (o) => <span className="font-mono text-xs text-zinc-500">{o.code}</span> },
    { key: "name", header: "Name", sticky: "left", stickyWidth: 200, sortValue: (o) => o.name, render: (o) => <button type="button" onClick={() => setDetailId(o.id)} className="text-left font-semibold text-zinc-900 hover:text-emerald-600 hover:underline dark:text-zinc-100 dark:hover:text-emerald-400">{o.name}</button> },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 140,
      render: (o) => (
        <div className="inline-flex gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => setDetailId(o.id)} aria-label={`View ${o.name}`} title="View Details">
            <FiEye className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => openEdit(o)} aria-label={`Edit ${o.name}`} title="Edit">
            <FiEdit2 className="h-3.5 w-3.5" />
          </Button>
          <Button variant="danger" size="sm" onClick={() => handleDeactivate(o.id)} aria-label={`Deactivate ${o.name}`} title="Deactivate">
            <FiTrash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
    { key: "phone", header: "Phone", render: (o) => <span className="text-zinc-500">{o.phone ?? "—"}</span> },
    { key: "address", header: "Address", render: (o) => <span className="inline-block max-w-[240px] truncate text-xs text-zinc-500">{o.address ?? "—"}</span> },
    { key: "staff", header: "Staff", align: "right", sortValue: (o) => o.staff_count ?? 0, render: (o) => <span className="font-mono">{o.staff_count ?? 0}</span> },
    { key: "reg", header: "Registers", align: "right", sortValue: (o) => o.registers_count ?? 0, render: (o) => <span className="font-mono">{o.registers_count ?? 0}</span> },
    { key: "receipt_header", header: "Receipt Header", render: (o) => <span className="inline-block max-w-[200px] truncate text-xs text-zinc-500">{o.receipt_header ?? "—"}</span> },
    { key: "status", header: "Status", sortValue: (o) => (o.is_active ? 1 : 0), render: (o) => <StatusBadge label={o.is_active ? "Active" : "Inactive"} tone={o.is_active ? "success" : "neutral"} /> },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={pageTitle}
        subtitle="Manage store branches, registers, and receipt branding"
        actions={<Button onClick={openCreate}><FiPlus className="h-4 w-4" /><span>Add Outlet</span></Button>}
      />
      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search outlets..."
        activeFilterCount={statusFilter ? 1 : 0}
        onClearFilters={() => setStatusFilter("")}
        filterContent={
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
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
        data={filteredOutlets}
        rowKey={(o) => o.id}
        loading={loading}
        emptyMessage="No outlets found."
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
                  "outlets_selected",
                  selected.map((o) => ({
                    code: o.code,
                    name: o.name,
                    phone: o.phone ?? "",
                    staff_count: o.staff_count ?? 0,
                    registers_count: o.registers_count ?? 0,
                    status: o.is_active ? "Active" : "Inactive",
                  }))
                );
                showToast(`Exported ${selected.length} selected row(s).`, "success");
              }}
            >
              <FiDownload className="h-3.5 w-3.5" />
              <span>Export</span>
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                if (!confirm(`Deactivate ${selected.length} selected outlet(s)?`)) return;
                try {
                  await Promise.all(selected.map((o) => deleteOutlet(o.id)));
                  showToast(`${selected.length} outlet(s) deactivated.`, "info");
                  clear();
                  loadData();
                } catch (err) {
                  showToast(err instanceof Error ? err.message : "Failed to deactivate outlets.", "error");
                }
              }}
            >
              <FiTrash2 className="h-3.5 w-3.5" />
              <span>Deactivate</span>
            </Button>
          </>
        )}
      />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Outlet" : "Add Outlet"}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Outlet Name" required value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="Code" required disabled={Boolean(editing)} placeholder="PP-02" value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Input label="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
          <Input label="Receipt Header" value={receiptHeader} onChange={(e) => setReceiptHeader(e.target.value)} />
          <Input label="Receipt Footer" value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Modal>

      <DetailDrawer
        open={detailId !== null}
        onClose={() => setDetailId(null)}
        title="Outlet Details"
        maxWidthClass="max-w-2xl"
      >
        {detailId !== null && <OutletDetailView entityId={detailId} embedded />}
      </DetailDrawer>
    </div>
  );
}
