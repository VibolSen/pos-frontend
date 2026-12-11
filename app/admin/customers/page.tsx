"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { FiDownload, FiEdit2, FiEye, FiPlus, FiTrash2 } from "react-icons/fi";
import { CustomerDetailView } from "@/components/details/CustomerDetailView";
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
  TableToolbar,
  type Column,
} from "@/components/ui";
import {
  createCustomer,
  deleteCustomer,
  getCustomers,
  updateCustomer,
} from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Customer } from "@/lib/types";

export default function AdminCustomersPage() {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [loyaltyFilter, setLoyaltyFilter] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [loyaltyPoints, setLoyaltyPoints] = useState("0");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getCustomers(search || undefined);
      setCustomers(res.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load customers.",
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
    setEmail("");
    setPhone("");
    setAddress("");
    setLoyaltyPoints("0");
    setMarketingConsent(false);
    setModalOpen(true);
  }

  function openEdit(c: Customer) {
    setEditing(c);
    setName(c.name);
    setEmail(c.email ?? "");
    setPhone(c.phone ?? "");
    setAddress(c.address ?? "");
    setLoyaltyPoints(String(c.loyalty_points ?? 0));
    setMarketingConsent(Boolean(c.marketing_consent));
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateCustomer(editing.id, {
          name,
          email: email || undefined,
          phone: phone || undefined,
          address: address || undefined,
          loyalty_points: Number(loyaltyPoints) || 0,
          marketing_consent: marketingConsent,
        });
        showToast("Customer updated.", "success");
      } else {
        await createCustomer({
          name,
          email: email || undefined,
          phone: phone || undefined,
          address: address || undefined,
          marketing_consent: marketingConsent,
        });
        showToast("Customer created.", "success");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save customer.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Delete this customer?")) return;
    try {
      await deleteCustomer(id);
      showToast("Customer deleted.", "info");
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete customer.",
        "error"
      );
    }
  }

  const columns: Column<Customer>[] = [
    {
      key: "code",
      header: "Code",
      sticky: "left",
      stickyWidth: 110,
      sortValue: (c) => c.code,
      render: (c) => (
        <span className="font-mono text-xs text-zinc-500">{c.code}</span>
      ),
    },
    {
      key: "name",
      header: "Name",
      sticky: "left",
      stickyWidth: 190,
      sortValue: (c) => c.name,
      render: (c) => (
        <button
          type="button"
          onClick={() => setDetailId(c.id)}
          className="text-left font-semibold text-zinc-900 hover:text-emerald-600 hover:underline dark:text-zinc-100 dark:hover:text-emerald-400"
        >
          {c.name}
        </button>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 140,
      render: (c) => (
        <div className="inline-flex gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setDetailId(c.id)}
            aria-label={`View ${c.name}`}
            title="View Details"
          >
            <FiEye className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openEdit(c)}
            aria-label={`Edit ${c.name}`}
            title="Edit"
          >
            <FiEdit2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => handleDelete(c.id)}
            aria-label={`Delete ${c.name}`}
            title="Delete"
          >
            <FiTrash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      render: (c) => <span className="text-zinc-500">{c.phone ?? "—"}</span>,
    },
    {
      key: "email",
      header: "Email",
      render: (c) => <span className="text-zinc-500">{c.email ?? "—"}</span>,
    },
    {
      key: "address",
      header: "Address",
      render: (c) => <span className="inline-block max-w-[220px] truncate text-xs text-zinc-500">{c.address ?? "—"}</span>,
    },
    {
      key: "points",
      header: "Points",
      align: "right",
      sortValue: (c) => c.loyalty_points,
      render: (c) => <span className="font-mono">{c.loyalty_points}</span>,
    },
    {
      key: "spent",
      header: "Total Spent",
      align: "right",
      sortValue: (c) => Number(c.total_spent),
      render: (c) => (
        <span className="font-mono font-semibold">${Number(c.total_spent).toFixed(2)}</span>
      ),
    },
    {
      key: "consent",
      header: "Marketing Opt-In",
      render: (c) => (
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
            c.marketing_consent
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
          }`}
        >
          {c.marketing_consent ? "Opted In" : "No"}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Customers"
        subtitle="Customer directory and loyalty points"
        actions={
          <>
            <ImportExportBar
              filename="customers"
              importResource="customers"
              templateHeaders={["name", "email", "phone", "address", "loyalty_points"]}
              templateSample={{
                name: "Sokha Meas",
                email: "sokha@example.com",
                phone: "+855 12 345 678",
                address: "Phnom Penh",
                loyalty_points: 50,
              }}
              exportRows={() =>
                customers.map((c) => ({
                  code: c.code,
                  name: c.name,
                  email: c.email ?? "",
                  phone: c.phone ?? "",
                  address: c.address ?? "",
                  loyalty_points: c.loyalty_points,
                  total_spent: Number(c.total_spent),
                }))
              }
              onImported={loadData}
            />
            <Button onClick={openCreate} aria-label="Add Customer" title="Add Customer">
              <FiPlus className="h-4 w-4" />
              <span>Add Customer</span>
            </Button>
          </>
        }
      />

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by name, code, phone, or email..."
        activeFilterCount={loyaltyFilter ? 1 : 0}
        onClearFilters={() => setLoyaltyFilter("")}
        filterContent={
          <Select
            label="Loyalty"
            value={loyaltyFilter}
            onChange={(e) => setLoyaltyFilter(e.target.value)}
          >
            <option value="">All Customers</option>
            <option value="with_points">With Points (&gt;0)</option>
            <option value="no_points">No Points (0)</option>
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
          loyaltyFilter === "with_points"
            ? customers.filter((c) => c.loyalty_points > 0)
            : loyaltyFilter === "no_points"
              ? customers.filter((c) => c.loyalty_points === 0)
              : customers
        }
        rowKey={(c) => c.id}
        loading={loading}
        emptyMessage="No customers found."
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
                  "customers_selected",
                  selected.map((c) => ({
                    code: c.code,
                    name: c.name,
                    phone: c.phone ?? "",
                    email: c.email ?? "",
                    loyalty_points: c.loyalty_points,
                    total_spent: Number(c.total_spent),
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
                if (!confirm(`Delete ${selected.length} selected customer(s)?`)) return;
                try {
                  await Promise.all(selected.map((c) => deleteCustomer(c.id)));
                  showToast(`${selected.length} customer(s) deleted.`, "info");
                  clear();
                  loadData();
                } catch (err) {
                  showToast(
                    err instanceof Error ? err.message : "Failed to delete selected customers.",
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
        title={editing ? "Edit Customer" : "Add Customer"}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label="Full Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <Input
            label="Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          {editing && (
            <Input
              label="Loyalty Points"
              type="number"
              value={loyaltyPoints}
              onChange={(e) => setLoyaltyPoints(e.target.value)}
            />
          )}
          <label className="flex items-center gap-2.5 rounded-xl border border-zinc-200 px-3 py-2.5 text-sm dark:border-zinc-800">
            <input
              type="checkbox"
              checked={marketingConsent}
              onChange={(e) => setMarketingConsent(e.target.checked)}
              className="h-4 w-4 rounded accent-emerald-600"
            />
            <div>
              <span className="font-medium">Marketing & Loyalty Opt-In Consent</span>
              <p className="text-xs text-zinc-500">
                Customer agrees to receive promotional SMS/email offers and loyalty updates.
              </p>
            </div>
          </label>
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

      <DetailDrawer
        open={detailId !== null}
        onClose={() => setDetailId(null)}
        title="Customer Details"
        maxWidthClass="max-w-2xl"
      >
        {detailId !== null && <CustomerDetailView entityId={detailId} embedded />}
      </DetailDrawer>
    </div>
  );
}
