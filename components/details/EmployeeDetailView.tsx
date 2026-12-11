"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { FiArrowLeft, FiClock, FiDollarSign, FiMail, FiPhone, FiUserCheck } from "react-icons/fi";
import { Button, Card, PageHeader, StatusBadge } from "@/components/ui";
import { getEmployeeDetail } from "@/lib/api";
import type { EmployeeDetail } from "@/lib/types";

export function EmployeeDetailView({
  entityId,
  embedded = false,
}: {
  entityId?: number;
  embedded?: boolean;
} = {}) {
  const params = useParams<{ id?: string }>();
  const pathname = usePathname();
  const parts = pathname.split("/");
  const rolePrefix = parts[1] ? `/${parts[1]}` : "/admin";
  const listHref = parts.slice(0, -1).join("/") || "/admin/employees";
  const resolvedId = entityId ?? Number(params?.id);

  const [data, setData] = useState<EmployeeDetail | null>(null);
  const [loadedId, setLoadedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!resolvedId) return;
    let cancelled = false;
    getEmployeeDetail(resolvedId)
      .then((res) => {
        if (!cancelled) {
          setData(res.data);
          setError(null);
          setLoadedId(resolvedId);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setData(null);
          setError(err instanceof Error ? err.message : "Failed to load employee.");
          setLoadedId(resolvedId);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedId]);

  const loading = Boolean(resolvedId) && loadedId !== resolvedId;

  if (loading) return <div className="py-12 text-center text-sm text-zinc-500">Loading employee profile...</div>;
  if (error || !data) {
    return (
      <div className="flex flex-col items-start gap-3">
        {!embedded && (
          <Link href={listHref}>
            <Button variant="secondary" size="sm"><FiArrowLeft className="h-4 w-4" /><span>Back to Employees</span></Button>
          </Link>
        )}
        <p className="text-sm text-red-600">{error ?? "Employee not found."}</p>
      </div>
    );
  }

  const { employee, recent_shifts, payroll_expenses } = data;

  return (
    <div className="flex flex-col gap-5">
      {!embedded && (
        <div>
          <Link href={listHref}>
            <Button variant="secondary" size="sm"><FiArrowLeft className="h-4 w-4" /><span>Back to Employees</span></Button>
          </Link>
        </div>
      )}

      <PageHeader
        title={employee.full_name}
        subtitle={`${employee.employee_code} · ${employee.designation} · ${employee.department_name ?? "No Department"}`}
        actions={<StatusBadge label={employee.is_active ? "Active" : "Inactive"} tone={employee.is_active ? "success" : "neutral"} />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card>
          <p className="text-xs font-medium text-zinc-500">Monthly Salary</p>
          <p className="mt-1 font-mono text-2xl font-bold">${Number(employee.salary ?? 0).toFixed(2)}</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">Shifts Worked</p>
          <p className="mt-1 font-mono text-2xl font-bold">{employee.shifts_count ?? 0}</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">Completed Sales</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            ${Number(employee.total_sales ?? 0).toFixed(2)}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">POS Account</p>
          <div className="mt-1.5">
            {employee.user_id ? (
              rolePrefix === "/admin" || rolePrefix === "/super_admin" ? (
                <Link
                  href={`${rolePrefix}/users/${employee.user_id}`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  <FiUserCheck className="h-4 w-4" />
                  <span>{employee.user_email}</span>
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  <FiUserCheck className="h-4 w-4 text-emerald-600" />
                  <span>{employee.user_email}</span>
                </span>
              )
            ) : (
              <StatusBadge label="HR Only" tone="neutral" />
            )}
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-sm font-semibold">Employment Details</h2>
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-4">
          <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <FiMail className="h-4 w-4 text-zinc-400" />
            <span>{employee.email || "—"}</span>
          </div>
          <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <FiPhone className="h-4 w-4 text-zinc-400" />
            <span>{employee.phone || "—"}</span>
          </div>
          <div className="text-zinc-600 dark:text-zinc-300">
            <span className="text-xs text-zinc-400">Outlet: </span>
            {employee.outlet_name || "—"}
          </div>
          <div className="text-zinc-600 dark:text-zinc-300">
            <span className="text-xs text-zinc-400">Type / Hired: </span>
            {employee.employment_type} · {employee.hire_date ?? "—"}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <FiClock className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold">Recent Shifts ({recent_shifts.length})</h2>
          </div>
          {recent_shifts.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">No shifts recorded for this employee.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
              {recent_shifts.map((sh) => (
                <li key={sh.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-mono text-xs font-semibold">Shift #{sh.id} · {sh.outlet_name ?? `Outlet #${sh.outlet_id}`}</p>
                    <p className="text-xs text-zinc-500">{new Date(sh.opened_at).toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs">Expected ${Number(sh.expected_cash).toFixed(2)}</span>
                    <StatusBadge label={sh.status} tone={sh.status === "open" ? "warning" : "success"} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2">
            <FiDollarSign className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold">Posted Payroll History ({payroll_expenses.length})</h2>
          </div>
          {payroll_expenses.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">No payroll expenses posted for this employee yet.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
              {payroll_expenses.map((ex) => (
                <li key={ex.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-xs font-medium">{ex.title}</p>
                    <p className="font-mono text-xs text-zinc-500">{ex.expense_date}</p>
                  </div>
                  <span className="font-mono font-semibold">${Number(ex.amount).toFixed(2)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
