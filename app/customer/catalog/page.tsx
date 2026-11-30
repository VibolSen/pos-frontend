"use client";

import { useCallback, useEffect, useState } from "react";
import { FiPlus, FiShoppingBag } from "react-icons/fi";
import { usePreferences } from "@/components/PreferencesProvider";
import { useToast } from "@/components/ToastProvider";
import { Button, Card, DataTable, Input, PageHeader, StatusBadge, type Column } from "@/components/ui";
import { getCategories, getMyCustomerOrders, getProducts, placeCustomerOrder } from "@/lib/api";
import type { Category, CustomerOrder, Product } from "@/lib/types";

export default function CustomerCatalogPage() {
  const { t } = usePreferences();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"catalog" | "orders">("catalog");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [search, setSearch] = useState("");
  const [bag, setBag] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);

  const loadOrders = useCallback(async () => {
    try {
      const res = await getMyCustomerOrders();
      setOrders(res.data);
    } catch {
      // ignore if empty
    }
  }, []);

  useEffect(() => {
    Promise.all([
      getProducts({
        category_id: selectedCategory || undefined,
        q: search || undefined,
      }),
      getCategories().catch(() => ({ data: [] as Category[] })),
    ])
      .then(([p, c]) => {
        setProducts(p.data);
        setCategories(c.data);
      })
      .catch((err) => {
        showToast(
          err instanceof Error ? err.message : "Failed to load catalog.",
          "error"
        );
      })
      .finally(() => setLoading(false));
    const t = setTimeout(loadOrders, 0);
    return () => clearTimeout(t);
  }, [selectedCategory, search, showToast, loadOrders]);

  const bagItems = Object.entries(bag)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => {
      const p = products.find((prod) => prod.id === Number(id));
      return { product_id: Number(id), qty, price: Number(p?.price ?? 0) };
    });

  const bagCount = bagItems.reduce((sum, i) => sum + i.qty, 0);
  const bagTotal = bagItems.reduce((sum, i) => sum + i.qty * i.price, 0);

  async function handleCheckoutBag() {
    if (bagItems.length === 0) return;
    setPlacing(true);
    try {
      const res = await placeCustomerOrder({
        items: bagItems.map((i) => ({ product_id: i.product_id, quantity: i.qty })),
      });
      showToast(res.message, "success");
      setBag({});
      loadOrders();
      setTab("orders");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to place order.", "error");
    } finally {
      setPlacing(false);
    }
  }

  const orderCols: Column<CustomerOrder>[] = [
    { key: "num", header: "Order #", sortValue: (o) => o.order_number, render: (o) => <span className="font-mono text-xs font-semibold">{o.order_number}</span> },
    { key: "date", header: "Date", sortValue: (o) => o.created_at, render: (o) => <span className="text-xs text-zinc-500">{new Date(o.created_at).toLocaleString()}</span> },
    { key: "total", header: "Total", align: "right", sortValue: (o) => Number(o.total_amount), render: (o) => <span className="font-mono font-semibold">${Number(o.total_amount).toFixed(2)}</span> },
    { key: "status", header: "Status", sortValue: (o) => o.status, render: (o) => <StatusBadge label={o.status} tone={o.status === "completed" ? "success" : "warning"} /> },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Customer Store & Orders"
        subtitle="Browse products, place pickup orders, and track order history"
        actions={
          <div className="flex items-center gap-2">
            <Button variant={tab === "catalog" ? "primary" : "secondary"} onClick={() => setTab("catalog")}>
              {t("Catalog")}
            </Button>
            <Button variant={tab === "orders" ? "primary" : "secondary"} onClick={() => setTab("orders")}>
              {t("My Orders")} ({orders.length})
            </Button>
            {bagCount > 0 && (
              <Button variant="success" disabled={placing} onClick={handleCheckoutBag}>
                <FiShoppingBag className="h-4 w-4" />
                <span>{placing ? t("Placing...") : `${t("Order")} (${bagCount}) · $${bagTotal.toFixed(2)}`}</span>
              </Button>
            )}
          </div>
        }
      />

      {tab === "orders" ? (
        <DataTable columns={orderCols} data={orders} rowKey={(o) => o.id} emptyMessage="You have not placed any pickup orders yet." />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Input
              type="search"
              placeholder={t("Search products...")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-xs bg-white dark:bg-zinc-900"
            />
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategory("")}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  selectedCategory === ""
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "border border-zinc-300 dark:border-zinc-700"
                }`}
              >
                {t("All")}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(String(cat.id))}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    selectedCategory === String(cat.id)
                      ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                      : "border border-zinc-300 dark:border-zinc-700"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="py-12 text-center text-sm text-zinc-500">{t("Loading catalog...")}</p>
          ) : products.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-500">{t("No products found.")}</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {products.map((p) => (
                <Card key={p.id} className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold">{p.name}</h3>
                      <StatusBadge
                        label={Number(p.stock_on_hand ?? 0) > 0 ? "In Stock" : "Out"}
                        tone={Number(p.stock_on_hand ?? 0) > 0 ? "success" : "danger"}
                      />
                    </div>
                    <p className="mt-1 font-mono text-xs text-zinc-500">{p.sku}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="font-mono text-lg font-bold">${Number(p.price).toFixed(2)}</span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={Number(p.stock_on_hand ?? 0) <= 0}
                      onClick={() => setBag((prev) => ({ ...prev, [p.id]: (prev[p.id] ?? 0) + 1 }))}
                    >
                      <FiPlus className="h-3.5 w-3.5" />
                      <span>{bag[p.id] ? `${t("In Bag")} (${bag[p.id]})` : t("Add")}</span>
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
