"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { FiDownload, FiEdit2, FiEye, FiPlus, FiTrash2 } from "react-icons/fi";
import { SupplierDetailView } from "@/components/details/SupplierDetailView";
import { useToast } from "@/components/ToastProvider";
import { Button, DataTable, DetailDrawer, ImportExportBar, Input, Modal, PageHeader, TableToolbar, type Column } from "@/components/ui";
import { createSupplier, deleteSupplier, getSuppliers, updateSupplier } from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Supplier } from "@/lib/types";

export default function AdminSuppliersPage() {
  const { showToast } = useToast();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [name, setName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getSuppliers(search || undefined);
      setSuppliers(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load suppliers.", "error");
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
    setContactName("");
    setEmail("");
    setPhone("");
    setAddress("");
    setModalOpen(true);
  }

  function openEdit(s: Supplier) {
    setEditing(s);
    setName(s.name);
    setContactName(s.contact_name ?? "");
    setEmail(s.email ?? "");
    setPhone(s.phone ?? "");
    setAddress(s.address ?? "");
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        contact_name: contactName || undefined,
        email: email || undefined,
        phone: phone || undefined,
        address: address || undefined,
      };
      if (editing) {
        await updateSupplier(editing.id, payload);
        showToast("Supplier updated.", "success");
      } else {
        await createSupplier(payload);
        showToast("Supplier created.", "success");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save supplier.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Delete this supplier?")) return;
    try {
      await deleteSupplier(id);
      showToast("Supplier deleted.", "info");
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to delete supplier.", "error");
    }
  }

  const columns: Column<Supplier>[] = [
    { key: "code", header: "Code", sticky: "left", stickyWidth: 110, sortValue: (s) => s.code, render: (s) => <span className="font-mono text-xs text-zinc-500">{s.code}</span> },
    { key: "name", header: "Company", sticky: "left", stickyWidth: 200, sortValue: (s) => s.name, render: (s) => <button type="button" onClick={() => setDetailId(s.id)} className="text-left font-semibold text-zinc-900 hover:text-emerald-600 hover:underline dark:text-zinc-100 dark:hover:text-emerald-400">{s.name}</button> },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 140,
      render: (s) => (
        <div className="inline-flex gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => setDetailId(s.id)} aria-label={`View ${s.name}`} title="View Details">
            <FiEye className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => openEdit(s)} aria-label={`Edit ${s.name}`} title="Edit">
            <FiEdit2 className="h-3.5 w-3.5" />
          </Button>
          <Button variant="danger" size="sm" onClick={() => handleDelete(s.id)} aria-label={`Delete ${s.name}`} title="Delete">
            <FiTrash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
    { key: "contact", header: "Contact", sortValue: (s) => s.contact_name ?? "", render: (s) => <span className="text-zinc-500">{s.contact_name ?? "—"}</span> },
    { key: "phone", header: "Phone", render: (s) => <span className="text-zinc-500">{s.phone ?? "—"}</span> },
    { key: "email", header: "Email", render: (s) => <span className="text-zinc-500">{s.email ?? "—"}</span> },
    { key: "address", header: "Address", render: (s) => <span className="inline-block max-w-[240px] truncate text-xs text-zinc-500">{s.address ?? "—"}</span> },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Suppliers"
        subtitle="Manage vendors and purchasing contacts"
        actions={
          <>
            <ImportExportBar
              filename="suppliers"
              importResource="suppliers"
              templateHeaders={["name", "contact_name", "email", "phone", "address"]}
              templateSample={{
                name: "Mekong Roasters Co.",
                contact_name: "Dara",
                email: "sales@mekongroasters.com",
                phone: "+855 23 888 999",
                address: "Phnom Penh",
              }}
              exportRows={() =>
                suppliers.map((s) => ({
                  code: s.code,
                  name: s.name,
                  contact_name: s.contact_name ?? "",
                  email: s.email ?? "",
                  phone: s.phone ?? "",
                  address: s.address ?? "",
                }))
              }
              onImported={loadData}
            />
            <Button onClick={openCreate}><FiPlus className="h-4 w-4" /><span>Add Supplier</span></Button>
          </>
        }
      />
      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search suppliers..."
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
        data={suppliers}
        rowKey={(s) => s.id}
        loading={loading}
        emptyMessage="No suppliers found."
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
                  "suppliers_selected",
                  selected.map((s) => ({
                    code: s.code,
                    name: s.name,
                    contact_name: s.contact_name ?? "",
                    email: s.email ?? "",
                    phone: s.phone ?? "",
                    address: s.address ?? "",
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
                if (!confirm(`Delete ${selected.length} selected supplier(s)?`)) return;
                try {
                  await Promise.all(selected.map((s) => deleteSupplier(s.id)));
                  showToast(`${selected.length} supplier(s) deleted.`, "info");
                  clear();
                  loadData();
                } catch (err) {
                  showToast(
                    err instanceof Error ? err.message : "Failed to delete selected suppliers.",
                    "error"
                  );
                }
              }}
            >
              <FiTrash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          </>
        )}
      />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Supplier" : "Add Supplier"}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input label="Company Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Contact Person" value={contactName} onChange={(e) => setContactName(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <Input label="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Modal>

      <DetailDrawer
        open={detailId !== null}
        onClose={() => setDetailId(null)}
        title="Supplier Details"
        maxWidthClass="max-w-2xl"
      >
        {detailId !== null && <SupplierDetailView entityId={detailId} embedded />}
      </DetailDrawer>
    </div>
  );
}
