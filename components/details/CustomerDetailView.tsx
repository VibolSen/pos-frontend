"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { FiArrowLeft, FiCreditCard, FiMail, FiMapPin, FiPhone, FiShoppingBag } from "react-icons/fi";
import { Button, Card, PageHeader, StatusBadge } from "@/components/ui";
import { getCustomerDetail } from "@/lib/api";
import type { CustomerDetail } from "@/lib/types";

export function CustomerDetailView({
  entityId,
  embedded = false,
}: {
  entityId?: number;
  embedded?: boolean;
} = {}) {
  const params = useParams<{ id?: string }>();
  const pathname = usePathname();
  const listHref = pathname.split("/").slice(0, -1).join("/") || "/admin/customers";
  const resolvedId = entityId ?? Number(params?.id);
  const [data, setData] = useState<CustomerDetail | null>(null);
  const [loadedId, setLoadedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!resolvedId) return;
    let cancelled = false;
    getCustomerDetail(resolvedId)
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
          setError(err instanceof Error ? err.message : "Failed to load customer.");
          setLoadedId(resolvedId);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedId]);

  const loading = Boolean(resolvedId) && loadedId !== resolvedId;

  if (loading) return <div className="py-12 text-center text-sm text-zinc-500">Loading customer details...</div>;
  if (error || !data) {
    return (
      <div className="flex flex-col items-start gap-3">
        {!embedded && (
          <Link href={listHref}>
            <Button variant="secondary" size="sm"><FiArrowLeft className="h-4 w-4" /><span>Back to Customers</span></Button>
          </Link>
        )}
        <p className="text-sm text-red-600">{error ?? "Customer not found."}</p>
      </div>
    );
  }

  const { customer, sales, gift_cards } = data;

  return (
    <div className="flex flex-col gap-5">
      {!embedded && (
        <div className="flex items-center gap-2">
          <Link href={listHref}>
            <Button variant="secondary" size="sm"><FiArrowLeft className="h-4 w-4" /><span>Back to Customers</span></Button>
          </Link>
        </div>
      )}

      <PageHeader
        title={customer.name}
        subtitle={`Customer Code: ${customer.code}`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge
              label={customer.marketing_consent ? "Marketing Opt-In" : "No Marketing Consent"}
              tone={customer.marketing_consent ? "info" : "neutral"}
            />
            <StatusBadge
              label={customer.is_active ? "Active" : "Inactive"}
              tone={customer.is_active ? "success" : "neutral"}
            />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-medium text-zinc-500">Loyalty Points</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {Number(customer.loyalty_points ?? 0).toLocaleString()} pts
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">Total Lifetime Spend</p>
          <p className="mt-1 font-mono text-2xl font-bold">${Number(customer.total_spent ?? 0).toFixed(2)}</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">Orders & Gift Cards</p>
          <p className="mt-1 font-mono text-2xl font-bold">{sales.length} <span className="text-sm font-normal text-zinc-500">orders · {gift_cards.length} cards</span></p>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-sm font-semibold">Contact Details</h2>
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <FiMail className="h-4 w-4 text-zinc-400" />
            <span>{customer.email || "—"}</span>
          </div>
          <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <FiPhone className="h-4 w-4 text-zinc-400" />
            <span>{customer.phone || "—"}</span>
          </div>
          <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <FiMapPin className="h-4 w-4 text-zinc-400" />
            <span>{customer.address || "—"}</span>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <FiShoppingBag className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold">Recent Sales ({sales.length})</h2>
          </div>
          {sales.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">No sales recorded for this customer yet.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
              {sales.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-mono text-xs font-semibold">{s.receipt_number}</p>
                    <p className="text-xs text-zinc-500">{s.outlet_name ?? "Main Outlet"} · {new Date(s.created_at).toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold">${Number(s.grand_total).toFixed(2)}</span>
                    <StatusBadge label={s.status} tone={s.status === "completed" ? "success" : "warning"} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2">
            <FiCreditCard className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold">Assigned Gift Cards ({gift_cards.length})</h2>
          </div>
          {gift_cards.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">No gift cards linked to this customer.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
              {gift_cards.map((gc) => (
                <li key={gc.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-mono text-xs font-semibold">{gc.code}</p>
                    <p className="text-xs text-zinc-500">Expires: {gc.expires_at ? gc.expires_at.slice(0, 10) : "Never"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      {gc.currency === "KHR" ? "៛" : "$"}{Number(gc.current_balance).toFixed(2)}
                    </span>
                    <StatusBadge label={gc.status} tone={gc.status === "active" ? "success" : "neutral"} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
