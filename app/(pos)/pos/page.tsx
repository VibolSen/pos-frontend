"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { usePreferences } from "@/components/PreferencesProvider";
import { useToast } from "@/components/ToastProvider";
import { PinOverrideModal } from "@/components/PinOverrideModal";
import { HeldCartsDrawer } from "@/components/pos/HeldCartsDrawer";
import { ReceiptModal } from "@/components/pos/ReceiptModal";
import { ShiftModal } from "@/components/pos/ShiftModal";
import {
  discardHeldCart,
  evaluatePromotions,
  getActiveShift,
  getCategories,
  getHeldCarts,
  getPosCustomers,
  getProducts,
  getSettings,
  holdCart,
  lookupBarcode,
  resumeHeldCart,
  submitSale,
  validatePromoCode,
} from "@/lib/api";
import type {
  ActiveShiftData,
  Category,
  CheckoutResponse,
  Customer,
  HeldCart,
  Product,
  PromoEvaluation,
  SystemSettings,
} from "@/lib/types";

interface CartLine {
  product_id: number;
  name: string;
  sku: string;
  price: number;
  qty: number;
}

export default function PosTerminalPage() {
  const { user } = useAuth();
  const { t } = usePreferences();
  const { showToast } = useToast();
  const outletId = user?.outlet_id ?? 1;

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [search, setSearch] = useState("");
  const [barcodeInput, setBarcodeInput] = useState("");
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [activeShift, setActiveShift] = useState<ActiveShiftData | null>(null);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [discountInput, setDiscountInput] = useState("0");
  const [taxInput, setTaxInput] = useState("0");
  const [discountUnlocked, setDiscountUnlocked] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);

  const [tenderType, setTenderType] = useState<"cash" | "khqr" | "aba_payway">(
    "cash"
  );
  const [currency, setCurrency] = useState<"USD" | "KHR">("USD");
  const [checkingOut, setCheckingOut] = useState(false);

  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [heldDrawerOpen, setHeldDrawerOpen] = useState(false);
  const [receipt, setReceipt] = useState<CheckoutResponse | null>(null);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [redeemPoints, setRedeemPoints] = useState("0");
  const [promoCode, setPromoCode] = useState("");
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(null);
  const [promoEval, setPromoEval] = useState<PromoEvaluation | null>(null);
  const [cashTendered, setCashTendered] = useState("");
  const [splitMode, setSplitMode] = useState(false);
  const [splitCash, setSplitCash] = useState("");
  const [splitKhqr, setSplitKhqr] = useState("");
  const [splitAba, setSplitAba] = useState("");
  const [settings, setSettings] = useState<SystemSettings | null>(null);

  const loadShiftAndHeld = useCallback(async () => {
    try {
      const [shiftRes, heldRes, custRes, setRes] = await Promise.all([
        getActiveShift(),
        getHeldCarts(outletId),
        getPosCustomers().catch(() => ({ data: [] as Customer[] })),
        getSettings().catch(() => ({ data: null as SystemSettings | null })),
      ]);
      setActiveShift(shiftRes.data);
      setHeldCarts(heldRes.data);
      setCustomers(custRes.data);
      if (setRes.data) setSettings(setRes.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load shift status.",
        "error"
      );
    }
  }, [outletId, showToast]);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        getProducts({
          outlet_id: outletId,
          category_id: selectedCategory || undefined,
          q: search || undefined,
        }),
        getCategories(),
      ]);
      setProducts(prodRes.data);
      setCategories(catRes.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load catalog.",
        "error"
      );
    } finally {
      setLoadingCatalog(false);
    }
  }, [outletId, selectedCategory, search, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadShiftAndHeld();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadShiftAndHeld]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCatalog();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadCatalog]);

  function addProductToCart(product: Product) {
    const unitPrice = Number(product.price ?? product.selling_price ?? 0);
    setCart((prev) => {
      const existing = prev.find((item) => item.product_id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product_id === product.id
            ? { ...item, qty: item.qty + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          sku: product.sku,
          price: unitPrice,
          qty: 1,
        },
      ];
    });
  }

  async function handleBarcodeSubmit(e: FormEvent) {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;
    try {
      const res = await lookupBarcode(code);
      addProductToCart(res.data);
      setBarcodeInput("");
      showToast(`Added ${res.data.name}`, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : `Barcode "${code}" not found.`,
        "error"
      );
    }
  }

  function updateQty(productId: number, delta: number) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product_id === productId
            ? { ...item, qty: item.qty + delta }
            : item
        )
        .filter((item) => item.qty > 0)
    );
  }

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cart]
  );

  useEffect(() => {
    if (cart.length === 0) {
      queueMicrotask(() => setPromoEval(null));
      return;
    }
    let cancelled = false;
    evaluatePromotions({
      items: cart.map((c) => ({ product_id: c.product_id, quantity: c.qty })),
      subtotal,
      code: appliedPromoCode,
    })
      .then((res) => {
        if (!cancelled) {
          setPromoEval(res.data);
          setPromoDiscount(res.data.discount_amount);
        }
      })
      .catch(() => {
        // ignore background promo evaluation errors
      });
    return () => {
      cancelled = true;
    };
  }, [cart, subtotal, appliedPromoCode]);

  const discountTotal = Math.max(0, Number(discountInput) || 0);
  const effectivePromoDiscount = promoEval?.discount_amount ?? promoDiscount;
  const taxTotal = Math.max(0, Number(taxInput) || 0);
  const grandTotal = Math.max(0, subtotal - discountTotal - effectivePromoDiscount + taxTotal);

  async function handleHoldCart() {
    if (cart.length === 0) return;
    try {
      const res = await holdCart({
        outlet_id: outletId,
        items: cart.map((c) => ({
          product_id: c.product_id,
          name: c.name,
          price: c.price,
          qty: c.qty,
        })),
      });
      setCart([]);
      setDiscountInput("0");
      setTaxInput("0");
      showToast(res.message, "info");
      loadShiftAndHeld();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to hold cart.",
        "error"
      );
    }
  }

  async function handleResumeHeld(id: string) {
    try {
      const res = await resumeHeldCart(id, outletId);
      setCart(
        res.data.items.map((i) => ({
          product_id: i.product_id,
          name: i.name,
          sku: "",
          price: Number(i.price),
          qty: Number(i.qty),
        }))
      );
      setHeldDrawerOpen(false);
      showToast(`Resumed ${id}`, "success");
      loadShiftAndHeld();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to resume cart.",
        "error"
      );
    }
  }

  async function handleDiscardHeld(id: string) {
    try {
      await discardHeldCart(id, outletId);
      showToast(`Discarded ${id}`, "info");
      loadShiftAndHeld();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to discard cart.",
        "error"
      );
    }
  }

  async function handleApplyPromo() {
    if (!promoCode.trim() || cart.length === 0) return;
    try {
      const res = await validatePromoCode(
        promoCode.trim(),
        subtotal,
        cart.map((c) => ({ product_id: c.product_id, quantity: c.qty }))
      );
      setPromoDiscount(res.data.discount_amount);
      setAppliedPromoCode(res.data.promotion.code);
      showToast(
        `Promo ${res.data.promotion.code} applied (-$${res.data.discount_amount.toFixed(2)}).`,
        "success"
      );
    } catch (err) {
      setPromoDiscount(0);
      setAppliedPromoCode(null);
      showToast(
        err instanceof Error ? err.message : "Invalid promo code.",
        "error"
      );
    }
  }

  async function handleCheckout() {
    if (cart.length === 0) return;
    if (!activeShift) {
      showToast("Please open a shift before completing a sale.", "error");
      setShiftModalOpen(true);
      return;
    }
    if (discountTotal > subtotal) {
      showToast("Discount cannot exceed subtotal.", "error");
      return;
    }

    setCheckingOut(true);
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `sale-${Date.now()}`;

      const ptsToRedeem = selectedCustomerId ? Math.max(0, Math.floor(Number(redeemPoints) || 0)) : 0;
      const splitPayments = splitMode
        ? ([
            { tender_type: "cash" as const, amount: Number(splitCash) || 0 },
            { tender_type: "khqr" as const, amount: Number(splitKhqr) || 0 },
            { tender_type: "aba_payway" as const, amount: Number(splitAba) || 0 },
          ].filter((p) => p.amount > 0))
        : undefined;

      if (splitMode) {
        const splitSum = (splitPayments ?? []).reduce((acc, p) => acc + p.amount, 0);
        if (splitSum + 0.01 < grandTotal) {
          showToast("Split payment total must cover the grand total.", "error");
          setCheckingOut(false);
          return;
        }
      }

      const res = await submitSale({
        outlet_id: outletId,
        register_id: activeShift.shift.register_id ?? 1,
        shift_id: activeShift.shift.id,
        idempotency_key: idempotencyKey,
        items: cart.map((c) => ({
          product_id: c.product_id,
          quantity: c.qty,
        })),
        tender_type: tenderType,
        payments: splitPayments,
        currency,
        discount_total: discountTotal + effectivePromoDiscount,
        tax_total: taxTotal,
        customer_id: selectedCustomerId ? Number(selectedCustomerId) : undefined,
        redeem_points: ptsToRedeem > 0 ? ptsToRedeem : undefined,
      });

      setReceipt(res.data);
      setCart([]);
      setDiscountInput("0");
      setTaxInput("0");
      setDiscountUnlocked(false);
      setPromoCode("");
      setPromoDiscount(0);
      setAppliedPromoCode(null);
      setSelectedCustomerId("");
      setRedeemPoints("0");
      setCashTendered("");
      setSplitMode(false);
      setSplitCash("");
      setSplitKhqr("");
      setSplitAba("");
      showToast("Sale completed!", "success");
      loadCatalog();
      loadShiftAndHeld();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Checkout failed.",
        "error"
      );
    } finally {
      setCheckingOut(false);
    }
  }

  return (
    <div className="grid min-h-[calc(100vh-3.5rem)] grid-cols-1 lg:grid-cols-12">
      {/* Left: Catalog & Scan */}
      <section className="flex flex-col gap-4 border-b border-zinc-200 p-4 lg:col-span-8 lg:border-r lg:border-b-0 lg:p-6 dark:border-zinc-800">
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShiftModalOpen(true)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeShift
                  ? "border border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
                  : "bg-amber-500 text-white hover:bg-amber-400"
              }`}
            >
              {activeShift
                ? `${t("Shift")} #${activeShift.shift.id} ${t("Open")} · ${t("Expected")} $${activeShift.summary.expected_cash.toFixed(2)}`
                : t("Open Shift Required")}
            </button>

            <button
              type="button"
              onClick={() => setHeldDrawerOpen(true)}
              className="rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
            >
              {t("Held Carts")} ({heldCarts.length})
            </button>
          </div>

          <form onSubmit={handleBarcodeSubmit} className="flex gap-2">
            <input
              type="text"
              placeholder={t("Scan barcode or SKU...")}
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              className="w-48 rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-zinc-900 sm:w-56 dark:border-zinc-700 dark:bg-zinc-900"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              {t("Add")}
            </button>
          </form>
        </div>

        {/* Search & Categories */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="search"
            placeholder={t("Search products by name or SKU...")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory("")}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                selectedCategory === ""
                  ? "bg-emerald-600 text-white"
                  : "border border-zinc-300 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
              }`}
            >
              {t("All")}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(String(cat.id))}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                  selectedCategory === String(cat.id)
                    ? "bg-emerald-600 text-white"
                    : "border border-zinc-300 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        {loadingCatalog ? (
          <div className="py-12 text-center text-sm text-zinc-500">
            {t("Loading catalog...")}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 py-12 text-center text-sm text-zinc-500 dark:border-zinc-800">
            {t("No products found.")}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => {
              const stock = Number(product.stock_on_hand ?? 0);
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => addProductToCart(product)}
                  className="group flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-4 text-left shadow-xs ring-1 ring-zinc-950/[0.03] transition hover:-translate-y-0.5 hover:border-emerald-500/60 hover:shadow-md active:scale-[0.99] dark:border-zinc-800/80 dark:bg-zinc-900 dark:ring-white/[0.04] dark:hover:border-emerald-500/60"
                >
                  <div>
                    <span className="inline-block rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                      {product.category ?? "General"}
                    </span>
                    <p className="mt-2 line-clamp-2 text-sm font-semibold text-zinc-900 group-hover:text-emerald-700 dark:text-zinc-100 dark:group-hover:text-emerald-400">
                      {product.name}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-zinc-400">
                      {product.sku}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-2.5 dark:border-zinc-800/80">
                    <span className="font-mono text-base font-bold text-zinc-900 dark:text-zinc-50">
                      ${Number(product.price).toFixed(2)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        stock <= 0
                          ? "bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400"
                          : stock <= 10
                            ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                            : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                      }`}
                    >
                      {stock} left
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Right: Cart & Checkout */}
      <aside className="flex flex-col justify-between bg-white p-4 lg:col-span-4 lg:p-6 dark:bg-zinc-900">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <h2 className="text-base font-semibold">
              {t("Current Order")} ({cart.reduce((s, c) => s + c.qty, 0)})
            </h2>
            {cart.length > 0 && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleHoldCart}
                  className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  {t("Hold")}
                </button>
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="rounded-lg px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  {t("Clear")}
                </button>
              </div>
            )}
          </div>

          {cart.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-400">
              {t("Select products or scan a barcode to start an order.")}
            </p>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {cart.map((item) => (
                <li
                  key={item.product_id}
                  className="flex items-center justify-between gap-2 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    <p className="font-mono text-xs text-zinc-500">
                      ${item.price.toFixed(2)} each
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQty(item.product_id, -1)}
                      className="h-7 w-7 rounded-lg border border-zinc-300 text-sm font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      -
                    </button>
                    <span className="w-7 text-center font-mono text-sm">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.product_id, 1)}
                      className="h-7 w-7 rounded-lg border border-zinc-300 text-sm font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      +
                    </button>
                  </div>
                  <span className="w-16 text-right font-mono text-sm font-semibold">
                    ${(item.price * item.qty).toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Totals & Payment */}
        <div className="mt-6 flex flex-col gap-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <div className="space-y-2 text-xs">
            <div>
              <label className="mb-1 block text-zinc-500">Customer (Loyalty)</label>
              <select
                value={selectedCustomerId}
                onChange={(e) => {
                  setSelectedCustomerId(e.target.value);
                  setRedeemPoints("0");
                }}
                className="w-full rounded-xl border border-zinc-300 bg-transparent px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.loyalty_points} pts)
                  </option>
                ))}
              </select>
            </div>
            {selectedCustomerId && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500">
                  Redeem pts (${Number(settings?.loyalty_redeem_rate ?? 0.05).toFixed(2)}/pt):
                </span>
                <input
                  type="number"
                  min="0"
                  max={
                    customers.find((c) => String(c.id) === selectedCustomerId)
                      ?.loyalty_points ?? 0
                  }
                  value={redeemPoints}
                  onChange={(e) => setRedeemPoints(e.target.value)}
                  className="w-24 rounded-xl border border-zinc-300 bg-transparent px-2.5 py-1 font-mono text-sm dark:border-zinc-700"
                />
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Promo code..."
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                className="flex-1 rounded-xl border border-zinc-300 bg-transparent px-3 py-1.5 font-mono text-sm dark:border-zinc-700"
              />
              <button
                type="button"
                onClick={handleApplyPromo}
                className="rounded-xl border border-zinc-300 px-3 py-1.5 font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                {appliedPromoCode ? "Applied" : "Apply"}
              </button>
            </div>
            {promoDiscount > 0 && (
              <p className="text-emerald-600 dark:text-emerald-400">
                Promo {appliedPromoCode}: -${promoDiscount.toFixed(2)}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-zinc-500">Discount ($)</label>
                {!discountUnlocked && (
                  <button
                    type="button"
                    onClick={() => setPinModalOpen(true)}
                    className="font-medium text-sky-600 hover:underline dark:text-sky-400"
                  >
                    PIN Unlock
                  </button>
                )}
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                disabled={!discountUnlocked}
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-transparent px-3 py-1.5 font-mono text-sm disabled:opacity-50 dark:border-zinc-700"
              />
            </div>

            <div>
              <label className="mb-1 block text-zinc-500">Tax ($)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={taxInput}
                onChange={(e) => setTaxInput(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-transparent px-3 py-1.5 font-mono text-sm dark:border-zinc-700"
              />
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <label className="mb-1 block text-zinc-500">Customer (Loyalty)</label>
              <select
                value={selectedCustomerId}
                onChange={(e) => {
                  setSelectedCustomerId(e.target.value);
                  setRedeemPoints("0");
                }}
                className="w-full rounded-xl border border-zinc-300 bg-transparent px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.loyalty_points} pts)
                  </option>
                ))}
              </select>
            </div>
            {selectedCustomerId && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-zinc-500">
                  Redeem pts (${Number(settings?.loyalty_redeem_rate ?? 0.05).toFixed(2)}/pt):
                </span>
                <input
                  type="number"
                  min="0"
                  max={
                    customers.find((c) => String(c.id) === selectedCustomerId)
                      ?.loyalty_points ?? 0
                  }
                  value={redeemPoints}
                  onChange={(e) => setRedeemPoints(e.target.value)}
                  className="w-24 rounded-xl border border-zinc-300 bg-transparent px-2.5 py-1 font-mono text-sm dark:border-zinc-700"
                />
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Promo code..."
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                className="flex-1 rounded-xl border border-zinc-300 bg-transparent px-3 py-1.5 font-mono text-sm dark:border-zinc-700"
              />
              <button
                type="button"
                onClick={handleApplyPromo}
                className="rounded-xl border border-zinc-300 px-3 py-1.5 font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                {appliedPromoCode ? "Applied" : "Apply"}
              </button>
            </div>
            {promoDiscount > 0 && (
              <p className="text-emerald-600 dark:text-emerald-400">
                Promo {appliedPromoCode}: -${promoDiscount.toFixed(2)}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="mb-1 block text-zinc-500">{t("Tender")}</label>
              <select
                value={tenderType}
                onChange={(e) =>
                  setTenderType(
                    e.target.value as "cash" | "khqr" | "aba_payway"
                  )
                }
                className="w-full rounded-xl border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="cash">{t("Cash")}</option>
                <option value="khqr">KHQR</option>
                <option value="aba_payway">ABA PayWay</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-zinc-500">{t("Currency")}</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as "USD" | "KHR")}
                className="w-full rounded-xl border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="USD">USD</option>
                <option value="KHR">KHR</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 font-medium text-zinc-600 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={splitMode}
                  onChange={(e) => setSplitMode(e.target.checked)}
                  className="h-3.5 w-3.5 accent-emerald-600"
                />
                <span>{t("Split Tender")}</span>
              </label>
              {!splitMode && tenderType === "cash" && Number(cashTendered) > 0 && (
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {t("Change")}: ${Math.max(0, Number(cashTendered) - grandTotal).toFixed(2)}
                </span>
              )}
            </div>

            {splitMode ? (
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Cash $"
                  value={splitCash}
                  onChange={(e) => setSplitCash(e.target.value)}
                  className="rounded-xl border border-zinc-300 bg-transparent px-2.5 py-1.5 font-mono text-xs dark:border-zinc-700"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="KHQR $"
                  value={splitKhqr}
                  onChange={(e) => setSplitKhqr(e.target.value)}
                  className="rounded-xl border border-zinc-300 bg-transparent px-2.5 py-1.5 font-mono text-xs dark:border-zinc-700"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="ABA $"
                  value={splitAba}
                  onChange={(e) => setSplitAba(e.target.value)}
                  className="rounded-xl border border-zinc-300 bg-transparent px-2.5 py-1.5 font-mono text-xs dark:border-zinc-700"
                />
              </div>
            ) : tenderType === "cash" ? (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Cash tendered ($)"
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  className="flex-1 rounded-xl border border-zinc-300 bg-transparent px-3 py-1.5 font-mono text-xs dark:border-zinc-700"
                />
                {[10, 20, 50].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashTendered(String(amt))}
                    className="rounded-lg border border-zinc-300 px-2 py-1 font-mono hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    ${amt}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="space-y-1 text-sm">
            {promoEval && promoEval.applied_promotions.length > 0 && (
              <div className="mb-2 space-y-1 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                <p className="font-semibold">{t("Auto-Applied Promos")}:</p>
                {promoEval.applied_promotions.map((ap) => (
                  <div key={ap.id} className="flex justify-between">
                    <span>
                      {ap.name}
                      {ap.event_name ? ` (${ap.event_name})` : ""}
                    </span>
                    <span className="font-mono">-${ap.discount_amount.toFixed(2)}</span>
                  </div>
                ))}
                {promoEval.free_items.map((fi) => (
                  <div key={`${fi.promotion_id}-${fi.product_id}`} className="flex justify-between font-semibold text-emerald-700 dark:text-emerald-300">
                    <span>
                      {t("Free Reward")}: {fi.quantity}× {fi.product_name}
                    </span>
                    <span>{fi.in_cart >= fi.quantity ? "✓" : `(+${fi.quantity - fi.in_cart})`}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-between text-zinc-500">
              <span>{t("Subtotal")}</span>
              <span className="font-mono">${subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-lg font-bold">
              <span>{t("Grand Total")}</span>
              <span className="font-mono">
                ${grandTotal.toFixed(2)}
                {currency === "KHR" && (
                  <span className="ml-1.5 text-xs font-normal text-zinc-500">
                    ({Math.round(grandTotal * Number(settings?.khr_exchange_rate ?? 4100)).toLocaleString()} ៛)
                  </span>
                )}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || checkingOut}
            onClick={handleCheckout}
            className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {checkingOut
              ? t("Processing Sale...")
              : `${t("Charge")} $${grandTotal.toFixed(2)}`}
          </button>
        </div>
      </aside>

      <ShiftModal
        open={shiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        activeShift={activeShift}
        outletId={outletId}
        onUpdated={loadShiftAndHeld}
      />

      <HeldCartsDrawer
        open={heldDrawerOpen}
        onClose={() => setHeldDrawerOpen(false)}
        carts={heldCarts}
        onResume={handleResumeHeld}
        onDiscard={handleDiscardHeld}
      />

      <PinOverrideModal
        open={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        onAuthorized={(approver) => {
          setDiscountUnlocked(true);
          showToast(`Discount unlocked by ${approver.user_name}`, "success");
        }}
      />

      <ReceiptModal receipt={receipt} settings={settings} onClose={() => setReceipt(null)} />
    </div>
  );
}
