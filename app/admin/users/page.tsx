"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { FiDownload, FiEdit2, FiKey, FiPlus, FiShield, FiUserX } from "react-icons/fi";
import { useToast } from "@/components/ToastProvider";
import { Button, DataTable, Input, Modal, MultiSelect, PageHeader, Select, StatusBadge, TableToolbar, type Column } from "@/components/ui";
import { createUser, deleteUser, getOutlets, getRolePermissions, getUsers, resetUserPassword, updateUser } from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Outlet, RoleMatrix, User } from "@/lib/types";

const ROLES = ["super_admin", "admin", "outlet_manager", "supervisor", "cashier", "inventory_clerk", "accountant", "customer"];

export default function AdminUsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [roleMatrix, setRoleMatrix] = useState<RoleMatrix | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilters, setRoleFilters] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("cashier");
  const [outletId, setOutletId] = useState("1");
  const [pinCode, setPinCode] = useState("");

  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, oRes, pRes] = await Promise.all([
        getUsers({ q: search || undefined }),
        getOutlets(),
        getRolePermissions(),
      ]);
      setUsers(uRes.data);
      setOutlets(oRes.data);
      setRoleMatrix(pRes.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load users.", "error");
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
    setPassword("");
    setRole("cashier");
    setOutletId(outlets[0] ? String(outlets[0].id) : "1");
    setPinCode("");
    setModalOpen(true);
  }

  function openEdit(u: User) {
    setEditing(u);
    setName(u.name);
    setEmail(u.email);
    setPassword("");
    setRole(u.role);
    setOutletId(u.outlet_id ? String(u.outlet_id) : "");
    setPinCode("");
    setModalOpen(true);
  }

  async function handleSaveUser(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateUser(editing.id, {
          name,
          email,
          role,
          outlet_id: outletId ? Number(outletId) : null,
          ...(password ? { password } : {}),
          ...(pinCode ? { pin_code: pinCode } : {}),
        });
        showToast("User updated.", "success");
      } else {
        await createUser({
          name,
          email,
          password,
          role,
          outlet_id: outletId ? Number(outletId) : null,
          pin_code: pinCode || undefined,
        });
        showToast("User created.", "success");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save user.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setSaving(true);
    try {
      await resetUserPassword(resetTarget.id, newPassword);
      showToast("Password reset successfully.", "success");
      setResetTarget(null);
      setNewPassword("");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to reset password.", "error");
    } finally {
      setSaving(false);
    }
  }

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilters.length > 0 && !roleFilters.includes(u.role)) return false;
      if (statusFilter === "active" && !u.is_active) return false;
      if (statusFilter === "inactive" && u.is_active) return false;
      return true;
    });
  }, [users, roleFilters, statusFilter]);

  const columns: Column<User>[] = [
    { key: "name", header: "Name", sortValue: (u) => u.name, render: (u) => <span className="font-medium">{u.name}</span> },
    { key: "email", header: "Email", sortValue: (u) => u.email, render: (u) => <span className="text-zinc-500">{u.email}</span> },
    { key: "role", header: "Role", sortValue: (u) => u.role, render: (u) => <StatusBadge label={u.role} tone="info" /> },
    { key: "outlet", header: "Outlet", sortValue: (u) => u.outlet_name ?? `Outlet #${u.outlet_id ?? 1}`, render: (u) => <span className="text-zinc-500">{u.outlet_name ?? `Outlet #${u.outlet_id ?? 1}`}</span> },
    { key: "status", header: "Status", sortValue: (u) => (u.is_active ? 1 : 0), render: (u) => <StatusBadge label={u.is_active ? "Active" : "Inactive"} tone={u.is_active ? "success" : "danger"} /> },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (u) => (
        <div className="inline-flex gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => openEdit(u)} aria-label={`Edit ${u.name}`} title="Edit"><FiEdit2 className="h-3.5 w-3.5" /></Button>
          <Button variant="secondary" size="sm" onClick={() => { setResetTarget(u); setNewPassword(""); }} aria-label={`Reset password for ${u.name}`} title="Reset Password"><FiKey className="h-3.5 w-3.5" /></Button>
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              if (!confirm(`Deactivate ${u.name}?`)) return;
              await deleteUser(u.id);
              showToast("User deactivated.", "info");
              loadData();
            }}
            aria-label={`Deactivate ${u.name}`}
            title="Deactivate"
          >
            <FiUserX className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Users & Roles"
        subtitle="Staff accounts, outlet assignments, and RBAC permissions"
        actions={
          <>
            <Button variant="secondary" onClick={() => setMatrixOpen(true)} title="Role Permissions"><FiShield className="h-4 w-4" /><span>Role Permissions</span></Button>
            <Button onClick={openCreate}><FiPlus className="h-4 w-4" /><span>Add User</span></Button>
          </>
        }
      />

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name or email..."
        activeFilterCount={roleFilters.length + (statusFilter ? 1 : 0)}
        onClearFilters={() => {
          setRoleFilters([]);
          setStatusFilter("");
        }}
        filterContent={
          <>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-zinc-500">Roles</span>
              <MultiSelect
                options={ROLES.map((r) => ({ value: r, label: r }))}
                value={roleFilters}
                onChange={setRoleFilters}
                placeholder="All Roles"
              />
            </div>
            <Select
              label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </>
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
        data={filteredUsers}
        rowKey={(u) => u.id}
        loading={loading}
        emptyMessage="No users found."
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
                  "users_selected",
                  selected.map((u) => ({
                    name: u.name,
                    email: u.email,
                    role: u.role,
                    outlet: u.outlet_name ?? `Outlet #${u.outlet_id ?? 1}`,
                    status: u.is_active ? "Active" : "Inactive",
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
                if (!confirm(`Deactivate ${selected.length} selected user(s)?`)) return;
                try {
                  await Promise.all(selected.map((u) => deleteUser(u.id)));
                  showToast(`${selected.length} user(s) deactivated.`, "info");
                  clear();
                  loadData();
                } catch (err) {
                  showToast(err instanceof Error ? err.message : "Failed to deactivate users.", "error");
                }
              }}
            >
              <FiUserX className="h-3.5 w-3.5" />
              <span>Deactivate</span>
            </Button>
          </>
        )}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.name}` : "Add Staff User"}>
        <form onSubmit={handleSaveUser} className="flex flex-col gap-4">
          <Input label="Full Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input label={editing ? "New Password (leave blank to keep)" : "Password"} type="password" required={!editing} minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
              {ROLES.map((r) => (<option key={r} value={r}>{r}</option>))}
            </Select>
            <Select label="Outlet" value={outletId} onChange={(e) => setOutletId(e.target.value)}>
              {outlets.map((o) => (<option key={o.id} value={o.id}>{o.name}</option>))}
            </Select>
          </div>
          <Input label={editing ? "New Supervisor PIN (optional)" : "Supervisor PIN (optional)"} type="password" inputMode="numeric" maxLength={10} value={pinCode} onChange={(e) => setPinCode(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(resetTarget)} onClose={() => setResetTarget(null)} title={`Reset Password — ${resetTarget?.name ?? ""}`} maxWidthClass="max-w-sm">
        <form onSubmit={handleResetPassword} className="flex flex-col gap-4">
          <Input label="New Password" type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResetTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={saving}>Reset</Button>
          </div>
        </form>
      </Modal>

      <Modal open={matrixOpen} onClose={() => setMatrixOpen(false)} title="RBAC Role Permissions Matrix" maxWidthClass="max-w-2xl">
        <div className="space-y-3 text-sm">
          {roleMatrix && Object.entries(roleMatrix).map(([key, info]) => (
            <div key={key} className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-semibold">{info.name}</span>
                <code className="font-mono text-xs text-zinc-500">{key}</code>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {info.capabilities.map((cap) => (<StatusBadge key={cap} label={cap} tone="neutral" />))}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
