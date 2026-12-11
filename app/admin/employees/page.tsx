"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { FiDollarSign, FiDownload, FiEdit2, FiEye, FiPlus, FiTrash2, FiUserCheck, FiUserX } from "react-icons/fi";
import { EmployeeDetailView } from "@/components/details/EmployeeDetailView";
import { useToast } from "@/components/ToastProvider";
import { Button, DataTable, DetailDrawer, ImportExportBar, Input, Modal, PageHeader, Select, StatusBadge, TableToolbar, Textarea, type Column } from "@/components/ui";
import { createDepartment, createEmployee, deleteDepartment, deleteEmployee, getDepartments, getEmployees, getOutlets, getUsers, postEmployeePayroll, updateDepartment, updateEmployee } from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Department, Employee, Outlet, User } from "@/lib/types";

export default function AdminEmployeesPage() {
  const pathname = usePathname();
  const { showToast } = useToast();
  const pageTitle = pathname === "/admin/employees" ? "HRM & Staff" : "HRM & Employees";
  const [tab, setTab] = useState<"employees" | "departments">("employees");
  const [detailId, setDetailId] = useState<number | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [empTypeFilter, setEmpTypeFilter] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);

  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [empEmail, setEmpEmail] = useState("");
  const [empPhone, setEmpPhone] = useState("");
  const [empDeptId, setEmpDeptId] = useState("");
  const [empOutletId, setEmpOutletId] = useState("");
  const [empUserId, setEmpUserId] = useState("");
  const [designation, setDesignation] = useState("Cashier");
  const [employmentType, setEmploymentType] = useState<"Full-time" | "Part-time" | "Contract">("Full-time");
  const [salary, setSalary] = useState("0");

  const [payrollOpen, setPayrollOpen] = useState(false);
  const [payrollEmp, setPayrollEmp] = useState<Employee | null>(null);
  const [payrollMonth, setPayrollMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [payrollDate, setPayrollDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deptName, setDeptName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [deptDesc, setDeptDesc] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, deptRes, outRes, userRes] = await Promise.all([
        getEmployees({ q: search || undefined, department_id: departmentFilter || undefined }),
        getDepartments(search || undefined),
        getOutlets(),
        getUsers().catch(() => ({ data: [] as User[] })),
      ]);
      setEmployees(empRes.data);
      setDepartments(deptRes.data);
      setOutlets(outRes.data);
      setUsers(userRes.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load HRM data.", "error");
    } finally {
      setLoading(false);
    }
  }, [search, departmentFilter, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  function openCreateEmp() {
    setEditingEmp(null);
    setFirstName("");
    setLastName("");
    setEmpEmail("");
    setEmpPhone("");
    setEmpDeptId("");
    setEmpOutletId(outlets[0] ? String(outlets[0].id) : "1");
    setEmpUserId("");
    setDesignation("Cashier");
    setEmploymentType("Full-time");
    setSalary("0");
    setEmpModalOpen(true);
  }

  function openEditEmp(e: Employee) {
    setEditingEmp(e);
    setFirstName(e.first_name);
    setLastName(e.last_name);
    setEmpEmail(e.email ?? "");
    setEmpPhone(e.phone ?? "");
    setEmpDeptId(e.department_id ? String(e.department_id) : "");
    setEmpOutletId(e.outlet_id ? String(e.outlet_id) : "");
    setEmpUserId(e.user_id ? String(e.user_id) : "");
    setDesignation(e.designation);
    setEmploymentType((e.employment_type as "Full-time" | "Part-time" | "Contract") || "Full-time");
    setSalary(String(e.salary ?? 0));
    setEmpModalOpen(true);
  }

  async function handleSaveEmp(ev: FormEvent) {
    ev.preventDefault();
    setSaving(true);
    try {
      const payload = {
        first_name: firstName,
        last_name: lastName,
        email: empEmail || undefined,
        phone: empPhone || undefined,
        department_id: empDeptId ? Number(empDeptId) : null,
        outlet_id: empOutletId ? Number(empOutletId) : null,
        user_id: empUserId ? Number(empUserId) : null,
        designation,
        employment_type: employmentType,
        salary: Number(salary) || 0,
      };
      if (editingEmp) {
        await updateEmployee(editingEmp.id, payload);
        showToast("Employee updated.", "success");
      } else {
        await createEmployee(payload);
        showToast("Employee created.", "success");
      }
      setEmpModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save employee.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handlePostPayroll(ev: FormEvent) {
    ev.preventDefault();
    setSaving(true);
    try {
      const res = await postEmployeePayroll({
        payroll_month: payrollMonth,
        expense_date: payrollDate,
        employee_id: payrollEmp?.id,
      });
      showToast(res.message, "success");
      setPayrollOpen(false);
      setPayrollEmp(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to post payroll.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveDept(ev: FormEvent) {
    ev.preventDefault();
    setSaving(true);
    try {
      if (editingDept) {
        await updateDepartment(editingDept.id, { name: deptName, description: deptDesc || undefined });
        showToast("Department updated.", "success");
      } else {
        await createDepartment({ name: deptName, code: deptCode, description: deptDesc || undefined });
        showToast("Department created.", "success");
      }
      setDeptModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save department.", "error");
    } finally {
      setSaving(false);
    }
  }

  const filteredEmployees = useMemo(() => {
    if (!empTypeFilter) return employees;
    return employees.filter((e) => e.employment_type === empTypeFilter);
  }, [employees, empTypeFilter]);

  const empCols: Column<Employee>[] = [
    { key: "code", header: "Code", sticky: "left", stickyWidth: 110, sortValue: (e) => e.employee_code, render: (e) => <span className="font-mono text-xs text-zinc-500">{e.employee_code}</span> },
    { key: "name", header: "Name", sticky: "left", stickyWidth: 190, sortValue: (e) => e.full_name, render: (e) => <button type="button" onClick={() => setDetailId(e.id)} className="text-left font-semibold text-zinc-900 hover:text-emerald-600 hover:underline dark:text-zinc-100 dark:hover:text-emerald-400">{e.full_name}</button> },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 175,
      render: (e) => (
        <div className="inline-flex gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => setDetailId(e.id)} aria-label={`View ${e.full_name}`} title="View Profile"><FiEye className="h-3.5 w-3.5" /></Button>
          <Button variant="secondary" size="sm" onClick={() => openEditEmp(e)} aria-label={`Edit ${e.full_name}`} title="Edit"><FiEdit2 className="h-3.5 w-3.5" /></Button>
          {Boolean(e.is_active) && Number(e.salary ?? 0) > 0 && (
            <Button
              variant="success"
              size="sm"
              onClick={() => {
                setPayrollEmp(e);
                setPayrollOpen(true);
              }}
              aria-label={`Post salary for ${e.full_name}`}
              title="Post Salary to Expenses"
            >
              <FiDollarSign className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              const msg = e.user_id
                ? `Deactivate ${e.full_name}? Their linked POS login (${e.user_email ?? "user"}) will also be disabled.`
                : `Deactivate ${e.full_name}?`;
              if (!confirm(msg)) return;
              const res = await deleteEmployee(e.id);
              showToast(res.message, "info");
              loadData();
            }}
            aria-label={`Deactivate ${e.full_name}`}
            title="Deactivate"
          >
            <FiUserX className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
    {
      key: "pos_account",
      header: "POS Account",
      sortValue: (e) => e.user_email ?? "",
      render: (e) =>
        e.user_id ? (
          <div className="flex items-center gap-1.5">
            <FiUserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">{e.user_email}</p>
              <p className="text-[11px] capitalize text-zinc-500">{(e.user_role ?? "").replace("_", " ")}</p>
            </div>
          </div>
        ) : (
          <StatusBadge label="HR Only" tone="neutral" />
        ),
    },
    {
      key: "performance",
      header: "Shifts / Sales",
      sortValue: (e) => Number(e.total_sales ?? 0),
      render: (e) =>
        e.user_id ? (
          <span className="font-mono text-xs text-zinc-700 dark:text-zinc-300">
            {e.shifts_count ?? 0} shifts · ${Number(e.total_sales ?? 0).toFixed(2)}
          </span>
        ) : (
          <span className="text-xs text-zinc-400">—</span>
        ),
    },
    { key: "email", header: "Email", sortValue: (e) => e.email ?? "", render: (e) => <span className="text-zinc-500">{e.email ?? "—"}</span> },
    { key: "phone", header: "Phone", render: (e) => <span className="text-zinc-500">{e.phone ?? "—"}</span> },
    { key: "dept", header: "Department", sortValue: (e) => e.department_name ?? "", render: (e) => <span className="text-zinc-500">{e.department_name ?? "—"}</span> },
    { key: "outlet", header: "Outlet", sortValue: (e) => e.outlet_name ?? "", render: (e) => <span className="text-zinc-500">{e.outlet_name ?? "—"}</span> },
    { key: "desig", header: "Designation", sortValue: (e) => e.designation, render: (e) => <span>{e.designation}</span> },
    { key: "type", header: "Type", sortValue: (e) => e.employment_type, render: (e) => <span className="text-zinc-500">{e.employment_type}</span> },
    { key: "hire_date", header: "Hire Date", sortValue: (e) => e.hire_date ?? "", render: (e) => <span className="font-mono text-xs text-zinc-500">{e.hire_date ?? "—"}</span> },
    { key: "salary", header: "Salary", align: "right", sortValue: (e) => Number(e.salary ?? 0), render: (e) => <span className="font-mono">{e.salary != null ? `$${Number(e.salary).toFixed(2)}` : "—"}</span> },
    { key: "status", header: "Status", sortValue: (e) => (e.is_active ? 1 : 0), render: (e) => <StatusBadge label={e.is_active ? "Active" : "Inactive"} tone={e.is_active ? "success" : "neutral"} /> },
  ];

  const deptCols: Column<Department>[] = [
    { key: "code", header: "Code", sticky: "left", stickyWidth: 100, sortValue: (d) => d.code, render: (d) => <span className="font-mono text-xs text-zinc-500">{d.code}</span> },
    { key: "name", header: "Name", sticky: "left", stickyWidth: 190, sortValue: (d) => d.name, render: (d) => <span className="font-semibold text-zinc-900 dark:text-zinc-100">{d.name}</span> },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 110,
      render: (d) => (
        <div className="inline-flex gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditingDept(d);
              setDeptName(d.name);
              setDeptCode(d.code);
              setDeptDesc(d.description ?? "");
              setDeptModalOpen(true);
            }}
            aria-label={`Edit ${d.name}`}
            title="Edit"
          >
            <FiEdit2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              if (!confirm("Delete department?")) return;
              await deleteDepartment(d.id);
              showToast("Department deleted.", "info");
              loadData();
            }}
            aria-label={`Delete ${d.name}`}
            title="Delete"
          >
            <FiTrash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
    { key: "desc", header: "Description", sortValue: (d) => d.description ?? "", render: (d) => <span className="text-zinc-500">{d.description ?? "—"}</span> },
    { key: "count", header: "Employees", align: "right", sortValue: (d) => d.employees_count ?? 0, render: (d) => <span className="font-mono">{d.employees_count ?? 0}</span> },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={pageTitle}
        subtitle="Manage store employees and departments"
        actions={
          <>
            <ImportExportBar
              filename="employees"
              importResource="employees"
              templateHeaders={["first_name", "last_name", "email", "phone", "designation", "employment_type", "salary"]}
              templateSample={{
                first_name: "Sophea",
                last_name: "Vann",
                email: "sophea@pos.com",
                phone: "+855 12 111 222",
                designation: "Cashier",
                employment_type: "Full-time",
                salary: 350,
              }}
              exportRows={() =>
                employees.map((e) => ({
                  employee_code: e.employee_code,
                  full_name: e.full_name,
                  department: e.department_name ?? "",
                  designation: e.designation,
                  employment_type: e.employment_type,
                  salary: Number(e.salary),
                }))
              }
              onImported={loadData}
            />
            {tab === "employees" && (
              <Button
                variant="secondary"
                onClick={() => {
                  setPayrollEmp(null);
                  setPayrollOpen(true);
                }}
              >
                <FiDollarSign className="h-4 w-4" />
                <span>Post Payroll</span>
              </Button>
            )}
            <Button
              onClick={() => {
                if (tab === "employees") openCreateEmp();
                else {
                  setEditingDept(null);
                  setDeptName("");
                  setDeptCode("");
                  setDeptDesc("");
                  setDeptModalOpen(true);
                }
              }}
            >
              <FiPlus className="h-4 w-4" />
              <span>{tab === "employees" ? "Add Employee" : "Add Department"}</span>
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(["employees", "departments"] as const).map((t) => (
            <Button
              key={t}
              variant={tab === t ? "primary" : "secondary"}
              onClick={() => {
                setTab(t);
                setSortKey(null);
              }}
              className="capitalize"
            >
              {t}
            </Button>
          ))}
        </div>

        <TableToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search..."
          activeFilterCount={
            tab === "employees"
              ? (departmentFilter ? 1 : 0) + (empTypeFilter ? 1 : 0)
              : 0
          }
          onClearFilters={() => {
            setDepartmentFilter("");
            setEmpTypeFilter("");
          }}
          filterContent={
            tab === "employees" ? (
              <>
                <Select
                  label="Department"
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
                <Select
                  label="Employment Type"
                  value={empTypeFilter}
                  onChange={(e) => setEmpTypeFilter(e.target.value)}
                >
                  <option value="">All Types</option>
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Contract">Contract</option>
                </Select>
              </>
            ) : undefined
          }
          sortOptions={(tab === "employees" ? empCols : deptCols)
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

      {tab === "employees" ? (
        <DataTable
          columns={empCols}
          data={filteredEmployees}
          rowKey={(e) => e.id}
          loading={loading}
          emptyMessage="No employees found."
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
                    "employees_selected",
                    selected.map((e) => ({
                      employee_code: e.employee_code,
                      full_name: e.full_name,
                      department: e.department_name ?? "",
                      designation: e.designation,
                      employment_type: e.employment_type,
                      salary: Number(e.salary),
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
                  if (!confirm(`Deactivate ${selected.length} selected employee(s)?`)) return;
                  try {
                    await Promise.all(selected.map((e) => deleteEmployee(e.id)));
                    showToast(`${selected.length} employee(s) deactivated.`, "info");
                    clear();
                    loadData();
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : "Failed to deactivate employees.", "error");
                  }
                }}
              >
                <FiUserX className="h-3.5 w-3.5" />
                <span>Deactivate</span>
              </Button>
            </>
          )}
        />
      ) : (
        <DataTable
          columns={deptCols}
          data={departments}
          rowKey={(d) => d.id}
          loading={loading}
          emptyMessage="No departments found."
          sortKey={sortKey}
          sortDir={sortDir}
          onSortChange={(k, d) => {
            setSortKey(k);
            setSortDir(d);
          }}
          selectable
          bulkActions={(selected, clear) => (
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                if (!confirm(`Delete ${selected.length} selected department(s)?`)) return;
                try {
                  await Promise.all(selected.map((d) => deleteDepartment(d.id)));
                  showToast(`${selected.length} department(s) deleted.`, "info");
                  clear();
                  loadData();
                } catch (err) {
                  showToast(err instanceof Error ? err.message : "Failed to delete departments.", "error");
                }
              }}
            >
              <FiTrash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          )}
        />
      )}

      <Modal open={empModalOpen} onClose={() => setEmpModalOpen(false)} title={editingEmp ? "Edit Employee" : "Add Employee"}>
        <form onSubmit={handleSaveEmp} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="First Name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            <Input label="Last Name" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Email" type="email" value={empEmail} onChange={(e) => setEmpEmail(e.target.value)} />
            <Input label="Phone" value={empPhone} onChange={(e) => setEmpPhone(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Department" value={empDeptId} onChange={(e) => setEmpDeptId(e.target.value)}>
              <option value="">No Department</option>
              {departments.map((d) => (<option key={d.id} value={d.id}>{d.name}</option>))}
            </Select>
            <Select label="Outlet" value={empOutletId} onChange={(e) => setEmpOutletId(e.target.value)}>
              {outlets.map((o) => (<option key={o.id} value={o.id}>{o.name}</option>))}
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Designation" required value={designation} onChange={(e) => setDesignation(e.target.value)} />
            <Select label="Type" value={employmentType} onChange={(e) => setEmploymentType(e.target.value as "Full-time" | "Part-time" | "Contract")}>
              <option value="Full-time">Full-time</option>
              <option value="Part-time">Part-time</option>
              <option value="Contract">Contract</option>
            </Select>
            <Input label="Salary" type="number" min="0" step="0.01" value={salary} onChange={(e) => setSalary(e.target.value)} />
          </div>
          <Select label="Linked POS User Account (optional)" value={empUserId} onChange={(e) => setEmpUserId(e.target.value)}>
            <option value="">None (HR Only — no POS login)</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.email} · {u.role.replace("_", " ")})
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEmpModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={deptModalOpen} onClose={() => setDeptModalOpen(false)} title={editingDept ? "Edit Department" : "Add Department"}>
        <form onSubmit={handleSaveDept} className="flex flex-col gap-4">
          <Input label="Department Name" required value={deptName} onChange={(e) => setDeptName(e.target.value)} />
          <Input label="Department Code" required disabled={Boolean(editingDept)} placeholder="SALES" value={deptCode} onChange={(e) => setDeptCode(e.target.value)} />
          <Textarea label="Description" rows={2} value={deptDesc} onChange={(e) => setDeptDesc(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeptModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={payrollOpen}
        onClose={() => {
          setPayrollOpen(false);
          setPayrollEmp(null);
        }}
        title={payrollEmp ? `Post Salary — ${payrollEmp.full_name}` : "Post Monthly Payroll to Expenses"}
        subtitle={
          payrollEmp
            ? `Amount: $${Number(payrollEmp.salary).toFixed(2)} (${payrollEmp.employee_code})`
            : `Posts salaries for all active employees (${employees.filter((e) => Boolean(e.is_active) && Number(e.salary) > 0).length} eligible · $${employees
                .filter((e) => Boolean(e.is_active) && Number(e.salary) > 0)
                .reduce((sum, e) => sum + Number(e.salary), 0)
                .toFixed(2)} total)`
        }
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handlePostPayroll} className="flex flex-col gap-4">
          <Input
            label="Payroll Month"
            type="month"
            required
            value={payrollMonth}
            onChange={(e) => setPayrollMonth(e.target.value)}
          />
          <Input
            label="Expense Date"
            type="date"
            required
            value={payrollDate}
            onChange={(e) => setPayrollDate(e.target.value)}
          />
          <p className="text-xs text-zinc-500">
            Creates Payroll entries in Expenses (duplicate postings for the same month are automatically skipped).
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setPayrollOpen(false);
                setPayrollEmp(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Posting..." : "Post to Expenses"}
            </Button>
          </div>
        </form>
      </Modal>

      <DetailDrawer
        open={detailId !== null}
        onClose={() => setDetailId(null)}
        title="Employee Profile"
        maxWidthClass="max-w-2xl"
      >
        {detailId !== null && <EmployeeDetailView entityId={detailId} embedded />}
      </DetailDrawer>
    </div>
  );
}
