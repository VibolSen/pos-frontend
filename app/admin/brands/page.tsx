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
  Textarea,
  type Column,
} from "@/components/ui";
import { createBrand, deleteBrand, getBrands, updateBrand } from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Brand } from "@/lib/types";

export default function AdminBrandsPage() {
  const { showToast } = useToast();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getBrands(search || undefined);
      setBrands(res.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load brands.",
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
    setDescription("");
    setModalOpen(true);
  }

  function openEdit(brand: Brand) {
    setEditing(brand);
    setName(brand.name);
    setDescription(brand.description ?? "");
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateBrand(editing.id, { name, description });
        showToast("Brand updated.", "success");
      } else {
        await createBrand({ name, description });
        showToast("Brand created.", "success");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save brand.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Delete this brand?")) return;
    try {
      await deleteBrand(id);
      showToast("Brand deleted.", "info");
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete brand.",
        "error"
      );
    }
  }

  const columns: Column<Brand>[] = [
    {
      key: "id",
      header: "ID",
      sticky: "left",
      stickyWidth: 72,
      sortValue: (b) => b.id,
      render: (b) => <span className="font-mono text-xs text-zinc-500">#{b.id}</span>,
    },
    {
      key: "name",
      header: "Brand",
      sticky: "left",
      stickyWidth: 190,
      sortValue: (b) => b.name,
      render: (b) => <span className="font-semibold text-zinc-900 dark:text-zinc-100">{b.name}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 110,
      render: (b) => (
        <div className="inline-flex gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openEdit(b)}
            aria-label={`Edit ${b.name}`}
            title="Edit"
          >
            <FiEdit2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => handleDelete(b.id)}
            aria-label={`Delete ${b.name}`}
            title="Delete"
          >
            <FiTrash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
    {
      key: "slug",
      header: "Slug",
      sortValue: (b) => b.slug,
      render: (b) => (
        <span className="font-mono text-xs text-zinc-500">{b.slug}</span>
      ),
    },
    {
      key: "description",
      header: "Description",
      render: (b) => (
        <span className="inline-block max-w-[240px] truncate text-xs text-zinc-500">
          {b.description || "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (b) => (b.is_active ? 1 : 0),
      render: (b) => (
        <StatusBadge
          label={b.is_active ? "Active" : "Inactive"}
          tone={b.is_active ? "success" : "neutral"}
        />
      ),
    },
    {
      key: "products",
      header: "Products",
      align: "right",
      sortValue: (b) => b.products_count ?? 0,
      render: (b) => (
        <span className="font-mono">{b.products_count ?? 0}</span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Brands"
        subtitle="Manage product brands"
        actions={
          <>
            <ImportExportBar
              filename="brands"
              importResource="brands"
              templateHeaders={["name", "description"]}
              templateSample={{ name: "Lavazza", description: "Italian coffee roaster" }}
              exportRows={() =>
                brands.map((b) => ({
                  id: b.id,
                  name: b.name,
                  slug: b.slug,
                  description: b.description ?? "",
                  products_count: b.products_count ?? 0,
                }))
              }
              onImported={loadData}
            />
            <Button onClick={openCreate} aria-label="Add Brand" title="Add Brand">
              <FiPlus className="h-4 w-4" />
              <span>Add Brand</span>
            </Button>
          </>
        }
      />

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search brands..."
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
        data={
          statusFilter
            ? brands.filter((b) =>
                statusFilter === "active" ? b.is_active : !b.is_active
              )
            : brands
        }
        rowKey={(b) => b.id}
        loading={loading}
        emptyMessage="No brands found."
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
                  "brands_selected",
                  selected.map((b) => ({
                    id: b.id,
                    name: b.name,
                    slug: b.slug,
                    description: b.description ?? "",
                    products_count: b.products_count ?? 0,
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
                if (!confirm(`Delete ${selected.length} selected brand(s)?`)) return;
                try {
                  await Promise.all(selected.map((b) => deleteBrand(b.id)));
                  showToast(`${selected.length} brand(s) deleted.`, "info");
                  clear();
                  loadData();
                } catch (err) {
                  showToast(
                    err instanceof Error ? err.message : "Failed to delete selected brands.",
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Brand" : "Add Brand"}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label="Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Textarea
            label="Description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
