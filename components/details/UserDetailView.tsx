"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { FiActivity, FiArrowLeft, FiKey, FiShield, FiUser } from "react-icons/fi";
import { Button, Card, PageHeader, StatusBadge } from "@/components/ui";
import { getUserDetail } from "@/lib/api";
import type { UserDetail } from "@/lib/types";

export function UserDetailView({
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
  const listHref = parts.slice(0, -1).join("/") || "/admin/users";
  const resolvedId = entityId ?? Number(params?.id);

  const [data, setData] = useState<UserDetail | null>(null);
  const [loadedId, setLoadedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!resolvedId) return;
    let cancelled = false;
    getUserDetail(resolvedId)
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
          setError(err instanceof Error ? err.message : "Failed to load user.");
          setLoadedId(resolvedId);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedId]);

  const loading = Boolean(resolvedId) && loadedId !== resolvedId;

  if (loading) return <div className="py-12 text-center text-sm text-zinc-500">Loading user details...</div>;
  if (error || !data) {
    return (
      <div className="flex flex-col items-start gap-3">
        {!embedded && (
          <Link href={listHref}>
            <Button variant="secondary" size="sm"><FiArrowLeft className="h-4 w-4" /><span>Back to Users</span></Button>
          </Link>
        )}
        <p className="text-sm text-red-600">{error ?? "User not found."}</p>
      </div>
    );
  }

  const { user, biometrics, recent_audit_logs } = data;

  return (
    <div className="flex flex-col gap-5">
      {!embedded && (
        <div>
          <Link href={listHref}>
            <Button variant="secondary" size="sm"><FiArrowLeft className="h-4 w-4" /><span>Back to Users</span></Button>
          </Link>
        </div>
      )}

      <PageHeader
        title={user.name}
        subtitle={`${user.email} · ${user.outlet_name ?? `Outlet #${user.outlet_id ?? 1}`}`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge label={user.role} tone="info" />
            <StatusBadge label={user.is_active ? "Active" : "Inactive"} tone={user.is_active ? "success" : "danger"} />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-medium text-zinc-500">Terminal PIN</p>
          <div className="mt-1.5 flex items-center gap-2">
            <FiKey className="h-4 w-4 text-zinc-400" />
            <StatusBadge label={user.has_pin ? "Configured" : "Not Set"} tone={user.has_pin ? "success" : "neutral"} />
          </div>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">Linked HR Employee</p>
          <div className="mt-1.5">
            {user.employee_id ? (
              <Link
                href={`${rolePrefix}/employees/${user.employee_id}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
              >
                <FiUser className="h-4 w-4" />
                <span>{user.employee_code} ({user.employee_designation ?? "Staff"})</span>
              </Link>
            ) : (
              <StatusBadge label="Unlinked" tone="neutral" />
            )}
          </div>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">Enrolled Biometric Devices</p>
          <p className="mt-1 font-mono text-2xl font-bold">{biometrics.length}</p>
        </Card>
      </div>

      <Card>
        <div className="mb-3 flex items-center gap-2">
          <FiShield className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-semibold">Role Capabilities ({user.capabilities?.length ?? 0})</h2>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(user.capabilities ?? []).map((cap) => (
            <span
              key={cap}
              className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            >
              {cap}
            </span>
          ))}
        </div>
      </Card>

      <Card>
        <div className="mb-3 flex items-center gap-2">
          <FiActivity className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-semibold">Recent Activity Logs ({recent_audit_logs.length})</h2>
        </div>
        {recent_audit_logs.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-500">No audit logs recorded for this user.</p>
        ) : (
          <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            {recent_audit_logs.map((log) => (
              <li key={log.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="font-mono text-xs font-semibold">{log.action}</p>
                  <p className="text-xs text-zinc-500">{log.description}</p>
                </div>
                <span className="shrink-0 font-mono text-xs text-zinc-500">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
