"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { FiArrowLeft, FiBox, FiLayers, FiRepeat } from "react-icons/fi";
import { Button, Card, PageHeader, StatusBadge } from "@/components/ui";
import { getProduct } from "@/lib/api";
import type { ProductDetail } from "@/lib/types";

export function ProductDetailView({
  entityId,
  embedded = false,
}: {
  entityId?: number;
  embedded?: boolean;
} = {}) {
  const params = useParams<{ id?: string }>();
  const pathname = usePathname();
  const listHref = pathname.split("/").slice(0, -1).join("/") || "/admin/products";
  const resolvedId = entityId ?? Number(params?.id);

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loadedId, setLoadedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!resolvedId) return;
    let cancelled = false;
    getProduct(resolvedId)
      .then((res) => {
        if (!cancelled) {
          setProduct(res.data);
          setError(null);
          setLoadedId(resolvedId);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setProduct(null);
          setError(err instanceof Error ? err.message : "Failed to load product.");
          setLoadedId(resolvedId);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedId]);

  const loading = Boolean(resolvedId) && loadedId !== resolvedId;

  if (loading) return <div className="py-12 text-center text-sm text-zinc-500">Loading product details...</div>;
  if (error || !product) {
    return (
      <div className="flex flex-col items-start gap-3">
        {!embedded && (
          <Link href={listHref}>
            <Button variant="secondary" size="sm"><FiArrowLeft className="h-4 w-4" /><span>Back to Products</span></Button>
          </Link>
        )}
        <p className="text-sm text-red-600">{error ?? "Product not found."}</p>
      </div>
    );
  }

  const sellPrice = Number(product.selling_price ?? product.price ?? 0);
  const costPrice = Number(product.cost_price ?? 0);
  const margin = sellPrice > 0 ? ((sellPrice - costPrice) / sellPrice) * 100 : 0;
  const totalOnHand = (product.balances ?? []).reduce((s, b) => s + Number(b.on_hand ?? 0), 0);

  return (
    <div className="flex flex-col gap-5">
      {!embedded && (
        <div>
          <Link href={listHref}>
            <Button variant="secondary" size="sm"><FiArrowLeft className="h-4 w-4" /><span>Back to Products</span></Button>
          </Link>
        </div>
      )}

      <PageHeader
        title={product.name}
        subtitle={`SKU: ${product.sku}${product.barcode ? ` · Barcode: ${product.barcode}` : ""} · ${product.category_name ?? product.category ?? "Uncategorized"}`}
        actions={<StatusBadge label={product.is_active === false ? "Inactive" : "Active"} tone={product.is_active === false ? "neutral" : "success"} />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card>
          <p className="text-xs font-medium text-zinc-500">Selling Price</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">${sellPrice.toFixed(2)}</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">Cost Price</p>
          <p className="mt-1 font-mono text-2xl font-bold">${costPrice.toFixed(2)}</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">Gross Margin</p>
          <p className="mt-1 font-mono text-2xl font-bold">{margin.toFixed(1)}%</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-zinc-500">Total Stock (All Outlets)</p>
          <p className="mt-1 font-mono text-2xl font-bold">{totalOnHand}</p>
        </Card>
      </div>

      {product.description && (
        <Card>
          <h2 className="mb-1 text-sm font-semibold">Description</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-300">{product.description}</p>
        </Card>
      )}

      {product.units && product.units.length > 0 && (
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <FiBox className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold">Units / Packaging ({product.units.length})</h2>
          </div>
          <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            {product.units.map((u) => (
              <li key={u.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold">
                    {u.unit_name}{" "}
                    <span className="font-mono text-xs font-normal text-zinc-500">×{u.conversion_factor} base units</span>
                  </p>
                  {u.barcode && <p className="font-mono text-xs text-zinc-400">Barcode: {u.barcode}</p>}
                </div>
                <div className="text-right font-mono">
                  <p className="font-semibold text-emerald-600 dark:text-emerald-400">${Number(u.selling_price).toFixed(2)}</p>
                  {u.cost_price != null && <p className="text-xs text-zinc-400">Cost ${Number(u.cost_price).toFixed(2)}</p>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <FiBox className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold">Stock by Outlet ({product.balances?.length ?? 0})</h2>
          </div>
          {!product.balances || product.balances.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">No inventory balances recorded.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
              {product.balances.map((b) => (
                <li key={b.id} className="flex items-center justify-between py-2.5">
                  <span className="font-medium">{b.outlet_name ?? `Outlet #${b.outlet_id}`}</span>
                  <span className="font-mono text-xs">
                    On Hand: <strong>{b.on_hand}</strong> · Avail: <strong>{b.available}</strong>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2">
            <FiLayers className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold">Batches / Lots ({product.batches?.length ?? 0})</h2>
          </div>
          {!product.batches || product.batches.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">No batches recorded for this product.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
              {product.batches.map((b) => (
                <li key={b.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-mono text-xs font-semibold">{b.batch_number}</p>
                    <p className="text-xs text-zinc-500">Exp: {b.expiry_date ?? "—"} · Qty: {b.quantity}</p>
                  </div>
                  <StatusBadge label={b.status} tone={b.status === "active" ? "success" : "danger"} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <div className="mb-3 flex items-center gap-2">
          <FiRepeat className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-semibold">Recent Inventory Movements ({product.movements?.length ?? 0})</h2>
        </div>
        {!product.movements || product.movements.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-500">No inventory movements yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            {product.movements.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="text-xs font-semibold capitalize">{m.movement_type.replace("_", " ")} · {m.outlet_name ?? "Outlet"}</p>
                  <p className="text-xs text-zinc-500">{m.notes ?? "—"} · {m.user_name ?? "System"}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`font-mono font-semibold ${m.quantity_change < 0 ? "text-red-600" : "text-emerald-600"}`}>
                    {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
                  </span>
                  <span className="font-mono text-xs text-zinc-400">{new Date(m.created_at).toLocaleDateString()}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
