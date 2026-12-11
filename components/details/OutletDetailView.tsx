"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { FiArrowLeft, FiMapPin, FiPhone, FiUsers } from "react-icons/fi";
import { Button, Card, PageHeader, StatusBadge } from "@/components/ui";
import { getOutletDetail } from "@/lib/api";
import type { OutletDetail } from "@/lib/types";

export function OutletDetailView({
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
  const listHref = parts.slice(0, -1).join("/") || "/admin/outlets";
  const resolvedId = entityId ?? Number(params?.id);

  const [data, setData] = useState<OutletDetail | null>(null);
  const [loadedId, setLoadedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!resolvedId) return;
    let cancelled = false;
    getOutletDetail(resolvedId)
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
          setError(err instanceof Error ? err.message : "Failed to load outlet.");
          setLoadedId(resolvedId);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedId]);

  const loading = Boolean(resolvedId) && loadedId !== resolvedId;

  if (loading) return <div className="py-12 text-center text-sm text-zinc-500">Loading outlet details...</div>;
  if (error || !data) {
    return (
      <div className="flex flex-col items-start gap-3">
        {!embedded && (
          <Link href={listHref}>
            <Button variant="secondary" size="sm"><FiArrowLeft className="h-4 w-4" /><span>Back to Outlets</span></Button>
          </Link>
        )}
        <p className="text-sm text-red-600">{error ?? "Outlet not found."}</p>
      </div>
    );
  }

  const { outlet, summary, staff, employees } = data;

  return (
    <div className="flex flex-col gap-5">
      {!embedded && (
        <div>
          <Link href={listHref}>
            <Button variant="secondary" size="sm"><FiArrowLeft className="h-4 w-4" /><span>Back to Outlets</span></Button>
          </Link>
        </div>
      )}

      <PageHeader
        title={outlet.name}
        subtitle={`Outlet Code: ${outlet.code}`}
        actions={<StatusBadge label={outlet.is_active ? "Active" : "Inactive"} tone={outlet.is_active ? "success" : "neutral"} />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card>
          <p className="text-xs font-medium text-zinc-500">Total Completed Sales</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            ${Number(summary.total_sales).toFixed(2)}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">POS Staff / Registers</p>
          <p className="mt-1 font-mono text-2xl font-bold">
            {outlet.staff_count ?? staff.length} <span className="text-sm font-normal text-zinc-500">/ {outlet.registers_count ?? 0} reg</span>
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">HR Employees</p>
          <p className="mt-1 font-mono text-2xl font-bold">{employees.length}</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">Low Stock Items</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">{summary.low_stock_count}</p>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-sm font-semibold">Store Information & Receipt Copy</h2>
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <FiPhone className="h-4 w-4 text-zinc-400" />
            <span>{outlet.phone || "—"}</span>
          </div>
          <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <FiMapPin className="h-4 w-4 text-zinc-400" />
            <span>{outlet.address || "—"}</span>
          </div>
          <div className="text-xs text-zinc-500">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Receipt Header:</span> {outlet.receipt_header || "—"}
          </div>
          <div className="text-xs text-zinc-500">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">Receipt Footer:</span> {outlet.receipt_footer || "—"}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <FiUsers className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold">Assigned POS Users ({staff.length})</h2>
          </div>
          {staff.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">No POS users assigned to this outlet.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
              {staff.map((u) => (
                <li key={u.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium">{u.name}</p>
                    <p className="text-xs text-zinc-500">{u.email}</p>
                  </div>
                  <StatusBadge label={u.role} tone="info" />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2">
            <FiUsers className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold">HR Employees ({employees.length})</h2>
          </div>
          {employees.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">No HR employees assigned to this outlet.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
              {employees.map((e) => (
                <li key={e.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <Link href={`${rolePrefix}/employees/${e.id}`} className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">
                      {e.full_name}
                    </Link>
                    <p className="text-xs text-zinc-500">{e.employee_code} · {e.designation} {e.department_name ? `(${e.department_name})` : ""}</p>
                  </div>
                  <StatusBadge label={e.is_active ? "Active" : "Inactive"} tone={e.is_active ? "success" : "neutral"} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
