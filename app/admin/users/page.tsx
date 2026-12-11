"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { FiDownload, FiEdit2, FiEye, FiKey, FiPlus, FiSave, FiShield, FiTrash2, FiUserX } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { usePreferences } from "@/components/PreferencesProvider";
import { formatAppDateTime, useSettings } from "@/components/SettingsProvider";
import { UserDetailView } from "@/components/details/UserDetailView";
import { useToast } from "@/components/ToastProvider";
import { Button, DataTable, DetailDrawer, Input, Modal, MultiSelect, PageHeader, Select, StatusBadge, TableToolbar, type Column } from "@/components/ui";
import { createRole, createUser, deleteRole, deleteUser, getOutlets, getRolePermissions, getUsers, resetUserPassword, updateRolePermissions, updateUser } from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Outlet, RoleMatrix, User } from "@/lib/types";

const DEFAULT_ROLES = ["super_admin", "admin", "outlet_manager", "supervisor", "cashier", "inventory_clerk", "accountant", "customer"];

export default function AdminUsersPage() {
  const pathname = usePathname();
  const { user: currentUser, refreshUser } = useAuth();
  const pageTitle = pathname === "/super_admin/users" ? "Users & Role Matrix" : "Users & Roles";
  const { t } = usePreferences();
  const { settings } = useSettings();
  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [roleMatrix, setRoleMatrix] = useState<RoleMatrix | null>(null);
  const [availableCapabilities, setAvailableCapabilities] = useState<string[]>([]);
  const [draftMatrix, setDraftMatrix] = useState<Record<string, string[]>>({});
  const [savingRoleKey, setSavingRoleKey] = useState<string | null>(null);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleKey, setNewRoleKey] = useState("");
  const [newRoleCaps, setNewRoleCaps] = useState<string[]>(["catalog.view"]);
  const [creatingRole, setCreatingRole] = useState(false);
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
      setAvailableCapabilities(pRes.available_capabilities ?? []);
      const nextDraft: Record<string, string[]> = {};
      for (const [k, info] of Object.entries(pRes.data)) {
        nextDraft[k] = [...info.capabilities];
      }
      setDraftMatrix(nextDraft);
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

  const dynamicRoles = useMemo(
    () => (roleMatrix ? Object.keys(roleMatrix) : DEFAULT_ROLES),
    [roleMatrix]
  );

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilters.length > 0 && !roleFilters.includes(u.role)) return false;
      if (statusFilter === "active" && !u.is_active) return false;
      if (statusFilter === "inactive" && u.is_active) return false;
      return true;
    });
  }, [users, roleFilters, statusFilter]);

  const columns: Column<User>[] = [
    {
      key: "id",
      header: "ID",
      sticky: "left",
      stickyWidth: 72,
      sortValue: (u) => u.id,
      render: (u) => <span className="font-mono text-xs text-zinc-500">#{u.id}</span>,
    },
    {
      key: "name",
      header: "Name",
      sticky: "left",
      stickyWidth: 200,
      sortValue: (u) => u.name,
      render: (u) => (
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            {(u.name || "U").slice(0, 1).toUpperCase()}
          </span>
          <button
            type="button"
            onClick={() => setDetailId(u.id)}
            className="text-left font-semibold text-zinc-900 hover:text-emerald-600 hover:underline dark:text-zinc-100 dark:hover:text-emerald-400"
          >
            {u.name}
          </button>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 175,
      render: (u) => (
        <div className="inline-flex gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => setDetailId(u.id)} aria-label={`View ${u.name}`} title="View Details"><FiEye className="h-3.5 w-3.5" /></Button>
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
    {
      key: "email",
      header: "Email",
      sortValue: (u) => u.email,
      render: (u) => <span className="text-zinc-600 dark:text-zinc-300">{u.email}</span>,
    },
    {
      key: "role",
      header: "Role",
      sortValue: (u) => u.role,
      render: (u) => <StatusBadge label={u.role} tone="info" />,
    },
    {
      key: "employee",
      header: "HR Employee",
      sortValue: (u) => u.employee_code ?? "",
      render: (u) =>
        u.employee_code ? (
          <div className="min-w-0">
            <p className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {u.employee_code}
            </p>
            <p className="truncate text-[11px] text-zinc-500">
              {[u.employee_designation, u.department_name].filter(Boolean).join(" · ") || "Linked"}
            </p>
          </div>
        ) : (
          <StatusBadge label="Unlinked" tone="neutral" />
        ),
    },
    {
      key: "outlet",
      header: "Outlet",
      sortValue: (u) => u.outlet_name ?? `Outlet #${u.outlet_id ?? 1}`,
      render: (u) => (
        <span className="text-zinc-600 dark:text-zinc-300">
          {u.outlet_name ?? `Outlet #${u.outlet_id ?? 1}`}
          {u.outlet_code ? (
            <span className="ml-1.5 font-mono text-xs text-zinc-400">
              ({u.outlet_code})
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: "has_pin",
      header: "Terminal PIN",
      sortValue: (u) => (u.has_pin ? 1 : 0),
      render: (u) => (
        <StatusBadge
          label={u.has_pin ? "Configured" : "Not Set"}
          tone={u.has_pin ? "success" : "neutral"}
        />
      ),
    },
    {
      key: "biometrics",
      header: "Biometrics",
      sortValue: (u) => u.biometrics_count ?? 0,
      render: (u) => (
        <span className="font-mono text-xs text-zinc-500">
          {u.biometrics_count ?? 0} device(s)
        </span>
      ),
    },
    {
      key: "capabilities",
      header: "Permissions",
      sortValue: (u) => (u.capabilities ?? roleMatrix?.[u.role]?.capabilities ?? []).length,
      render: (u) => {
        const caps = u.capabilities ?? roleMatrix?.[u.role]?.capabilities ?? [];
        return (
          <div className="flex items-center gap-1.5">
            <StatusBadge label={`${caps.length} perms`} tone="neutral" />
            <span className="max-w-[220px] truncate font-mono text-[11px] text-zinc-400">
              {caps.slice(0, 3).join(", ")}
              {caps.length > 3 ? ` +${caps.length - 3}` : ""}
            </span>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      sortValue: (u) => (u.is_active ? 1 : 0),
      render: (u) => (
        <StatusBadge
          label={u.is_active ? "Active" : "Inactive"}
          tone={u.is_active ? "success" : "danger"}
        />
      ),
    },
    {
      key: "created_at",
      header: "Created At",
      sortValue: (u) => u.created_at ?? "",
      render: (u) => (
        <span className="font-mono text-xs text-zinc-500">
          {formatAppDateTime(u.created_at, settings)}
        </span>
      ),
    },
    {
      key: "updated_at",
      header: "Updated At",
      sortValue: (u) => u.updated_at ?? "",
      render: (u) => (
        <span className="font-mono text-xs text-zinc-500">
          {formatAppDateTime(u.updated_at, settings)}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={pageTitle}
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
                options={dynamicRoles.map((r) => ({
                  value: r,
                  label: roleMatrix?.[r]?.name ? `${roleMatrix[r].name} (${r})` : r,
                }))}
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
              {dynamicRoles.map((r) => (
                <option key={r} value={r}>
                  {roleMatrix?.[r]?.name ? `${roleMatrix[r].name} (${r})` : r}
                </option>
              ))}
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

      <Modal open={matrixOpen} onClose={() => setMatrixOpen(false)} title="RBAC Role Permissions Matrix" maxWidthClass="max-w-3xl">
        <div className="space-y-4 text-sm">
          {/* Create Custom Role */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newRoleName.trim() || !newRoleKey.trim()) return;
              setCreatingRole(true);
              try {
                const res = await createRole({
                  key: newRoleKey.trim().toLowerCase(),
                  name: newRoleName.trim(),
                  capabilities: newRoleCaps,
                });
                setRoleMatrix(res.data);
                setDraftMatrix((prev) => ({
                  ...prev,
                  [newRoleKey.trim().toLowerCase()]: newRoleCaps,
                }));
                setNewRoleName("");
                setNewRoleKey("");
                setNewRoleCaps(["catalog.view"]);
                showToast(res.message, "success");
              } catch (err) {
                showToast(err instanceof Error ? err.message : "Failed to create role.", "error");
              } finally {
                setCreatingRole(false);
              }
            }}
            className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-semibold text-emerald-900 dark:text-emerald-200">
                Create Custom Role
              </span>
              <Button type="submit" size="sm" disabled={creatingRole || !newRoleName.trim() || !newRoleKey.trim()}>
                <FiPlus className="h-3.5 w-3.5" />
                <span>{creatingRole ? "Creating..." : "Create Role"}</span>
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Role Name"
                placeholder="e.g. Store Auditor"
                required
                value={newRoleName}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewRoleName(val);
                  const slug = val
                    .toLowerCase()
                    .trim()
                    .replace(/[^a-z0-9]+/g, "_")
                    .replace(/^_+|_+$/g, "");
                  setNewRoleKey(slug);
                }}
              />
              <Input
                label="Role Key (slug)"
                placeholder="e.g. store_auditor"
                required
                value={newRoleKey}
                onChange={(e) =>
                  setNewRoleKey(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                }
              />
            </div>
            {availableCapabilities.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {availableCapabilities.map((cap) => {
                  const checked = newRoleCaps.includes(cap);
                  return (
                    <label
                      key={`new-${cap}`}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                        checked
                          ? "border-emerald-500/60 bg-white text-emerald-900 dark:bg-zinc-900 dark:text-emerald-200"
                          : "border-zinc-200 bg-white/70 hover:bg-white dark:border-zinc-800 dark:bg-zinc-900/60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setNewRoleCaps((prev) =>
                            prev.includes(cap) ? prev.filter((c) => c !== cap) : [...prev, cap]
                          )
                        }
                        className="h-3.5 w-3.5 accent-emerald-600"
                      />
                      <span className="truncate font-mono">{cap}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </form>

          {roleMatrix && Object.entries(roleMatrix).map(([key, info]) => {
            const isSuperAdmin = key === "super_admin";
            const currentCaps = draftMatrix[key] ?? info.capabilities;
            const capsList = availableCapabilities.length > 0 ? availableCapabilities : info.capabilities;
            const dirty =
              !isSuperAdmin &&
              (currentCaps.length !== info.capabilities.length ||
                currentCaps.some((c) => !info.capabilities.includes(c)));

            async function handleSaveRole() {
              setSavingRoleKey(key);
              try {
                const res = await updateRolePermissions(key, { capabilities: currentCaps });
                setRoleMatrix(res.data);
                if (currentUser?.role === key) {
                  await refreshUser();
                }
                showToast(t("Role permissions updated."), "success");
              } catch (err) {
                showToast(err instanceof Error ? err.message : t("Failed to update permissions."), "error");
              } finally {
                setSavingRoleKey(null);
              }
            }

            async function handleDeleteRole() {
              if (!confirm(`Delete custom role "${info.name}" (${key})?`)) return;
              setSavingRoleKey(key);
              try {
                const res = await deleteRole(key);
                setRoleMatrix(res.data);
                showToast(res.message, "info");
              } catch (err) {
                showToast(err instanceof Error ? err.message : "Failed to delete role.", "error");
              } finally {
                setSavingRoleKey(null);
              }
            }

            return (
              <div key={key} className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{info.name}</span>
                    <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">{key}</code>
                    {!info.is_system && <StatusBadge label="Custom" tone="warning" />}
                  </div>
                  {isSuperAdmin ? (
                    <StatusBadge label="Full access (locked)" tone="info" />
                  ) : (
                    <div className="flex items-center gap-2">
                      {!info.is_system && (
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={savingRoleKey === key}
                          onClick={handleDeleteRole}
                          title="Delete Custom Role"
                        >
                          <FiTrash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant={dirty ? "primary" : "secondary"}
                        disabled={!dirty || savingRoleKey === key}
                        onClick={handleSaveRole}
                      >
                        <FiSave className="h-3.5 w-3.5" />
                        <span>{savingRoleKey === key ? t("Saving...") : t("Save Permissions")}</span>
                      </Button>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {capsList.map((cap) => {
                    const checked = isSuperAdmin || currentCaps.includes(cap);
                    return (
                      <label
                        key={cap}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                          isSuperAdmin
                            ? "cursor-not-allowed border-zinc-200 bg-zinc-50 opacity-75 dark:border-zinc-800 dark:bg-zinc-900"
                            : checked
                              ? "cursor-pointer border-emerald-500/50 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-200"
                              : "cursor-pointer border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={isSuperAdmin}
                          checked={checked}
                          onChange={() => {
                            setDraftMatrix((prev) => {
                              const existing = prev[key] ?? info.capabilities;
                              const next = existing.includes(cap)
                                ? existing.filter((c) => c !== cap)
                                : [...existing, cap];
                              return { ...prev, [key]: next };
                            });
                          }}
                          className="h-3.5 w-3.5 accent-emerald-600"
                        />
                        <span className="truncate font-mono">{cap}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Modal>

      <DetailDrawer
        open={detailId !== null}
        onClose={() => setDetailId(null)}
        title="User Details"
        maxWidthClass="max-w-2xl"
      >
        {detailId !== null && <UserDetailView entityId={detailId} embedded />}
      </DetailDrawer>
    </div>
  );
}
