"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { FiArrowLeft, FiMail, FiMapPin, FiPhone, FiTruck, FiUser } from "react-icons/fi";
import { Button, Card, PageHeader, StatusBadge } from "@/components/ui";
import { getSupplierDetail } from "@/lib/api";
import type { SupplierDetail } from "@/lib/types";

export function SupplierDetailView({
  entityId,
  embedded = false,
}: {
  entityId?: number;
  embedded?: boolean;
} = {}) {
  const params = useParams<{ id?: string }>();
  const pathname = usePathname();
  const listHref = pathname.split("/").slice(0, -1).join("/") || "/admin/suppliers";
  const resolvedId = entityId ?? Number(params?.id);
  const [data, setData] = useState<SupplierDetail | null>(null);
  const [loadedId, setLoadedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!resolvedId) return;
    let cancelled = false;
    getSupplierDetail(resolvedId)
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
          setError(err instanceof Error ? err.message : "Failed to load supplier.");
          setLoadedId(resolvedId);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedId]);

  const loading = Boolean(resolvedId) && loadedId !== resolvedId;

  if (loading) return <div className="py-12 text-center text-sm text-zinc-500">Loading supplier details...</div>;
  if (error || !data) {
    return (
      <div className="flex flex-col items-start gap-3">
        {!embedded && (
          <Link href={listHref}>
            <Button variant="secondary" size="sm"><FiArrowLeft className="h-4 w-4" /><span>Back to Suppliers</span></Button>
          </Link>
        )}
        <p className="text-sm text-red-600">{error ?? "Supplier not found."}</p>
      </div>
    );
  }

  const { supplier, total_po_spend, purchase_orders } = data;

  return (
    <div className="flex flex-col gap-5">
      {!embedded && (
        <div>
          <Link href={listHref}>
            <Button variant="secondary" size="sm"><FiArrowLeft className="h-4 w-4" /><span>Back to Suppliers</span></Button>
          </Link>
        </div>
      )}

      <PageHeader
        title={supplier.name}
        subtitle={`Supplier Code: ${supplier.code}`}
        actions={<StatusBadge label={supplier.is_active ? "Active" : "Inactive"} tone={supplier.is_active ? "success" : "neutral"} />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-medium text-zinc-500">Total Purchase Spend</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            ${Number(total_po_spend).toFixed(2)}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">Purchase Orders</p>
          <p className="mt-1 font-mono text-2xl font-bold">{purchase_orders.length}</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">Contact Person</p>
          <p className="mt-1 text-lg font-semibold">{supplier.contact_name || "—"}</p>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-sm font-semibold">Supplier Contact Info</h2>
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-4">
          <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <FiUser className="h-4 w-4 text-zinc-400" />
            <span>{supplier.contact_name || "—"}</span>
          </div>
          <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <FiMail className="h-4 w-4 text-zinc-400" />
            <span>{supplier.email || "—"}</span>
          </div>
          <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <FiPhone className="h-4 w-4 text-zinc-400" />
            <span>{supplier.phone || "—"}</span>
          </div>
          <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <FiMapPin className="h-4 w-4 text-zinc-400" />
            <span>{supplier.address || "—"}</span>
          </div>
        </div>
      </Card>

      <Card>
        <div className="mb-3 flex items-center gap-2">
          <FiTruck className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-semibold">Purchase Order History ({purchase_orders.length})</h2>
        </div>
        {purchase_orders.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-500">No purchase orders placed with this supplier yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            {purchase_orders.map((po) => (
              <li key={po.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-mono text-xs font-semibold">{po.po_number}</p>
                  <p className="text-xs text-zinc-500">
                    {po.outlet_name ?? `Outlet #${po.outlet_id}`} · Expected: {po.expected_date ?? "—"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold">${Number(po.total_amount).toFixed(2)}</span>
                  <StatusBadge
                    label={po.status.replace("_", " ")}
                    tone={po.status === "received" ? "success" : po.status === "cancelled" ? "danger" : "warning"}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
