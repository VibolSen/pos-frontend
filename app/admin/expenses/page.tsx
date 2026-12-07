"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { FiDownload, FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";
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
  TableToolbar,
  type Column,
} from "@/components/ui";
import { createExpense, deleteExpense, getExpenses, updateExpense } from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Expense } from "@/lib/types";

const EXPENSE_CATEGORIES = ["Rent", "Utilities", "Supplies", "Payroll", "Maintenance", "Marketing", "Other"];

export default function AdminExpensesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const outletId = user?.outlet_id ?? 1;
  const isSuperAdmin = user?.role === "super_admin";

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [category, setCategory] = useState("Supplies");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getExpenses({
        outlet_id: isSuperAdmin ? undefined : outletId,
        category: categoryFilter || undefined,
        q: search || undefined,
      });
      setExpenses(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load expenses.", "error");
    } finally {
      setLoading(false);
    }
  }, [outletId, isSuperAdmin, categoryFilter, search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setCategory("Supplies");
    setTitle("");
    setAmount("");
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(exp: Expense) {
    setEditing(exp);
    setCategory(exp.category);
    setTitle(exp.title);
    setAmount(String(exp.amount));
    setExpenseDate(exp.expense_date);
    setNotes(exp.notes ?? "");
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateExpense(editing.id, {
          category,
          title,
          amount: Number(amount) || 0,
          expense_date: expenseDate,
          notes: notes || undefined,
        });
        showToast("Expense updated.", "success");
      } else {
        await createExpense({
          outlet_id: outletId,
          category,
          title,
          amount: Number(amount) || 0,
          expense_date: expenseDate,
          notes: notes || undefined,
        });
        showToast("Expense recorded.", "success");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save expense.", "error");
    } finally {
      setSaving(false);
    }
  }

  const columns: Column<Expense>[] = [
    { key: "id", header: "ID", sticky: "left", stickyWidth: 72, sortValue: (e) => e.id, render: (e) => <span className="font-mono text-xs text-zinc-500">#{e.id}</span> },
    { key: "title", header: "Title", sticky: "left", stickyWidth: 200, sortValue: (e) => e.title, render: (e) => <span className="font-semibold text-zinc-900 dark:text-zinc-100">{e.title}</span> },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 110,
      render: (e) => (
        <div className="inline-flex gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => openEdit(e)} aria-label={`Edit ${e.title}`} title="Edit"><FiEdit2 className="h-3.5 w-3.5" /></Button>
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              if (!confirm(`Delete ${e.title}?`)) return;
              await deleteExpense(e.id);
              showToast("Expense deleted.", "info");
              loadData();
            }}
            aria-label={`Delete ${e.title}`}
            title="Delete"
          >
            <FiTrash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
    { key: "date", header: "Date", sortValue: (e) => e.expense_date, render: (e) => <span className="font-mono text-xs">{e.expense_date}</span> },
    { key: "category", header: "Category", sortValue: (e) => e.category, render: (e) => <span className="text-zinc-500">{e.category}</span> },
    { key: "outlet", header: "Outlet", sortValue: (e) => e.outlet_name ?? "", render: (e) => <span className="text-zinc-500">{e.outlet_name ?? `Outlet #${e.outlet_id}`}</span> },
    { key: "amount", header: "Amount", align: "right", sortValue: (e) => Number(e.amount), render: (e) => <span className="font-mono font-semibold text-red-600 dark:text-red-400">-${Number(e.amount).toFixed(2)}</span> },
    { key: "notes", header: "Notes", render: (e) => <span className="inline-block max-w-[240px] truncate text-xs text-zinc-500">{e.notes ?? "—"}</span> },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Expenses"
        subtitle="Track operating expenses for accurate Net Profit reporting"
        actions={
          <>
            <ImportExportBar
              filename="expenses"
              exportRows={() =>
                expenses.map((e) => ({
                  date: e.expense_date,
                  category: e.category,
                  title: e.title,
                  amount: Number(e.amount),
                  notes: e.notes ?? "",
                }))
              }
            />
            <Button onClick={openCreate}><FiPlus className="h-4 w-4" /><span>Add Expense</span></Button>
          </>
        }
      />

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search expenses..."
        activeFilterCount={categoryFilter ? 1 : 0}
        onClearFilters={() => setCategoryFilter("")}
        filterContent={
          <Select label="Category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (<option key={c} value={c}>{c}</option>))}
          </Select>
        }
        sortOptions={columns.filter((c) => c.sortValue).map((c) => ({ key: c.key, label: c.header }))}
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(k, d) => { setSortKey(k); setSortDir(d); }}
      />

      <DataTable
        columns={columns}
        data={expenses}
        rowKey={(e) => e.id}
        loading={loading}
        emptyMessage="No expenses recorded."
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(k, d) => { setSortKey(k); setSortDir(d); }}
        selectable
        bulkActions={(selected, clear) => (
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                exportToExcel("expenses_selected", selected.map((e) => ({ date: e.expense_date, category: e.category, title: e.title, amount: Number(e.amount) })));
                showToast(`Exported ${selected.length} expense(s).`, "success");
              }}
            >
              <FiDownload className="h-3.5 w-3.5" /><span>Export</span>
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                if (!confirm(`Delete ${selected.length} expense(s)?`)) return;
                await Promise.all(selected.map((e) => deleteExpense(e.id)));
                showToast(`${selected.length} expense(s) deleted.`, "info");
                clear();
                loadData();
              }}
            >
              <FiTrash2 className="h-3.5 w-3.5" /><span>Delete</span>
            </Button>
          </>
        )}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Expense" : "Add Expense"}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              {EXPENSE_CATEGORIES.map((c) => (<option key={c} value={c}>{c}</option>))}
            </Select>
            <Input label="Date" type="date" required value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} />
            <Input label="Amount ($)" type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <Input label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
