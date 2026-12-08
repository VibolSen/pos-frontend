"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { FiCreditCard, FiDollarSign, FiKey, FiMonitor, FiPercent, FiSmartphone, FiStar, FiTag, FiUser, FiX } from "react-icons/fi";
import { useAuth } from "@/components/AuthProvider";
import { usePreferences } from "@/components/PreferencesProvider";
import {
  formatKhr,
  isSettingEnabled,
  parseQuickCashAmounts,
  useSettings,
} from "@/components/SettingsProvider";
import { useToast } from "@/components/ToastProvider";
import { Modal } from "@/components/Modal";
import { PinOverrideModal } from "@/components/PinOverrideModal";
import { EmvTerminalModal } from "@/components/pos/EmvTerminalModal";
import { FastSwitchModal } from "@/components/pos/FastSwitchModal";
import { HeldCartsDrawer } from "@/components/pos/HeldCartsDrawer";
import { OfflineSyncBar } from "@/components/pos/OfflineSyncBar";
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
  lookupGiftCard,
  resumeHeldCart,
  submitSale,
  validatePromoCode,
} from "@/lib/api";
import {
  enqueueOfflineSale,
  loadOfflineCatalog,
  saveOfflineCatalog,
} from "@/lib/offlineDb";
import type {
  ActiveShiftData,
  Category,
  CheckoutResponse,
  Customer,
  EmvTransaction,
  GiftCard,
  HeldCart,
  OfflineSalePayload,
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
  const { settings: ctxSettings } = useSettings();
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

  const [tenderType, setTenderType] = useState<
    "cash" | "khqr" | "aba_payway" | "card" | "gift_card"
  >("cash");
  const [emvModalOpen, setEmvModalOpen] = useState(false);
  const [fastSwitchOpen, setFastSwitchOpen] = useState(false);
  const [giftCardCode, setGiftCardCode] = useState("");
  const [giftCardInfo, setGiftCardInfo] = useState<GiftCard | null>(null);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("pos_favorite_product_ids");
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  });
  const [currency, setCurrency] = useState<"USD" | "KHR">("USD");
  const [checkingOut, setCheckingOut] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<"customer" | "discount" | "promo" | "tax" | null>(null);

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
      if (setRes.data) {
        setSettings(setRes.data);
        if (setRes.data.default_currency === "KHR" || setRes.data.default_currency === "USD") {
          setCurrency(setRes.data.default_currency);
        }
      }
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
      void saveOfflineCatalog(
        outletId,
        prodRes.data,
        catRes.data,
        new Date().toISOString()
      );
    } catch (err) {
      const cached = await loadOfflineCatalog(outletId);
      if (cached && cached.products.length > 0) {
        setProducts(cached.products);
        setCategories(cached.categories);
        showToast("Loaded cached offline catalog from IndexedDB.", "info");
      } else {
        showToast(
          err instanceof Error ? err.message : "Failed to load catalog.",
          "error"
        );
      }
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

  const effectiveSettings = settings ?? ctxSettings;
  const allowNegativeStock = isSettingEnabled(effectiveSettings.allow_negative_stock, true);
  const requireOpenShift = isSettingEnabled(effectiveSettings.require_open_shift, false);
  const loyaltyEnabled = isSettingEnabled(effectiveSettings.loyalty_enabled, true);
  const dualCurrency = isSettingEnabled(effectiveSettings.dual_currency_display, true);
  const enableCash = isSettingEnabled(effectiveSettings.enable_cash, true);
  const enableKhqr = isSettingEnabled(effectiveSettings.enable_khqr, true);
  const enableAba = isSettingEnabled(effectiveSettings.enable_aba_payway, true);
  const enableSplit = isSettingEnabled(effectiveSettings.enable_split_payment, true);
  const quickCashAmounts = useMemo(
    () => parseQuickCashAmounts(effectiveSettings.cash_quick_amounts),
    [effectiveSettings.cash_quick_amounts]
  );

  useEffect(() => {
    const enabledTenders: Array<"cash" | "khqr" | "aba_payway" | "card" | "gift_card"> = [
      "card",
      "gift_card",
    ];
    if (enableCash) enabledTenders.unshift("cash");
    if (enableKhqr) enabledTenders.unshift("khqr");
    if (enableAba) enabledTenders.unshift("aba_payway");
    if (enabledTenders.length > 0 && !enabledTenders.includes(tenderType)) {
      queueMicrotask(() => setTenderType(enabledTenders[0]));
    }
    if (!enableSplit && splitMode) {
      queueMicrotask(() => setSplitMode(false));
    }
  }, [enableCash, enableKhqr, enableAba, enableSplit, tenderType, splitMode]);

  function toggleFavorite(productId: number) {
    setFavoriteIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      try {
        window.localStorage.setItem("pos_favorite_product_ids", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  const displayedProducts = useMemo(() => {
    if (!showFavoritesOnly) return products;
    return products.filter((p) => favoriteIds.includes(p.id));
  }, [products, showFavoritesOnly, favoriteIds]);

  function addProductToCart(product: Product) {
    const unitPrice = Number(product.price ?? product.selling_price ?? 0);
    const availableStock = Number(product.stock_on_hand ?? 0);
    const existingQty = cart.find((item) => item.product_id === product.id)?.qty ?? 0;
    if (!allowNegativeStock && existingQty + 1 > availableStock) {
      showToast(`Insufficient stock for ${product.name} (available: ${availableStock}).`, "error");
      return;
    }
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
  const configuredTaxRate = Number(effectiveSettings.tax_rate ?? 0) || 0;
  const taxMode = effectiveSettings.tax_mode ?? "exclusive";
  const taxableBase = Math.max(0, subtotal - discountTotal - effectivePromoDiscount);
  const manualTax = Math.max(0, Number(taxInput) || 0);
  const computedTax =
    manualTax > 0
      ? manualTax
      : configuredTaxRate > 0
      ? taxMode === "inclusive"
        ? Number((taxableBase - taxableBase / (1 + configuredTaxRate / 100)).toFixed(2))
        : Number(((taxableBase * configuredTaxRate) / 100).toFixed(2))
      : 0;
  const taxTotal = computedTax;
  const grandTotal =
    taxMode === "inclusive"
      ? taxableBase
      : Math.max(0, taxableBase + taxTotal);

  // Live broadcast to Customer-Facing Display (/customer-display)
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("pos_customer_display");
    channel.postMessage({
      items: cart.map((c) => ({ name: c.name, qty: c.qty, price: c.price })),
      subtotal,
      discount: discountTotal + effectivePromoDiscount,
      tax: taxTotal,
      grandTotal,
      tenderType,
      lastReceipt: receipt?.sale.receipt_number ?? null,
    });
    return () => channel.close();
  }, [cart, subtotal, discountTotal, effectivePromoDiscount, taxTotal, grandTotal, tenderType, receipt]);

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

  async function finalizeCheckoutSubmission(emvTx?: EmvTransaction) {
    if (cart.length === 0) return;

    setCheckingOut(true);
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `sale-${Date.now()}`;

      const ptsToRedeem =
        loyaltyEnabled && selectedCustomerId
          ? Math.max(0, Math.floor(Number(redeemPoints) || 0))
          : 0;
      const splitPayments = splitMode
        ? ([
            ...(enableCash ? [{ tender_type: "cash" as const, amount: Number(splitCash) || 0 }] : []),
            ...(enableKhqr ? [{ tender_type: "khqr" as const, amount: Number(splitKhqr) || 0 }] : []),
            ...(enableAba ? [{ tender_type: "aba_payway" as const, amount: Number(splitAba) || 0 }] : []),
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

      const salePayload: OfflineSalePayload = {
        outlet_id: outletId,
        register_id: activeShift?.shift.register_id ?? 1,
        shift_id: activeShift?.shift.id ?? null,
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
        gift_card_code: tenderType === "gift_card" ? giftCardCode.trim() : undefined,
        emv_reference: emvTx?.reference,
      };

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueueOfflineSale({
          idempotency_key: idempotencyKey,
          payload: salePayload,
          grand_total: grandTotal,
          items_count: cart.reduce((sum, c) => sum + c.qty, 0),
          queued_at: new Date().toISOString(),
          status: "pending",
        });
        window.dispatchEvent(new Event("pos-offline-queue-updated"));
        setCart([]);
        setDiscountInput("0");
        setTaxInput("0");
        setPaymentModalOpen(false);
        setActiveTool(null);
        showToast("Offline: Sale queued in IndexedDB for auto-sync.", "info");
        return;
      }

      const res = await submitSale(salePayload);

      setReceipt(res.data);
      setPaymentModalOpen(false);
      setActiveTool(null);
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
      setGiftCardCode("");
      setGiftCardInfo(null);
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

  async function handleCheckout() {
    if (cart.length === 0) return;
    if (requireOpenShift && !activeShift) {
      showToast("Please open a shift before completing a sale.", "error");
      setShiftModalOpen(true);
      return;
    }
    if (discountTotal > subtotal) {
      showToast("Discount cannot exceed subtotal.", "error");
      return;
    }
    const maxCashierDiscountPct = Number(effectiveSettings.max_cashier_discount_pct ?? 10);
    if (
      isSettingEnabled(effectiveSettings.pin_required_discount, true) &&
      !discountUnlocked &&
      subtotal > 0 &&
      (discountTotal / subtotal) * 100 > maxCashierDiscountPct
    ) {
      showToast(
        `Discount exceeds ${maxCashierDiscountPct}% limit. Supervisor PIN required.`,
        "error"
      );
      setPinModalOpen(true);
      return;
    }
    if (!splitMode && tenderType === "card") {
      setPaymentModalOpen(false);
      setEmvModalOpen(true);
      return;
    }
    if (!splitMode && tenderType === "gift_card" && !giftCardCode.trim()) {
      showToast("Enter a gift card code first.", "error");
      return;
    }
    await finalizeCheckoutSubmission();
  }

  function handleOpenPaymentModal() {
    if (cart.length === 0) return;
    if (requireOpenShift && !activeShift) {
      showToast("Please open a shift before completing a sale.", "error");
      setShiftModalOpen(true);
      return;
    }
    if (discountTotal > subtotal) {
      showToast("Discount cannot exceed subtotal.", "error");
      return;
    }
    const maxCashierDiscountPct = Number(effectiveSettings.max_cashier_discount_pct ?? 10);
    if (
      isSettingEnabled(effectiveSettings.pin_required_discount, true) &&
      !discountUnlocked &&
      subtotal > 0 &&
      (discountTotal / subtotal) * 100 > maxCashierDiscountPct
    ) {
      showToast(
        `Discount exceeds ${maxCashierDiscountPct}% limit. Supervisor PIN required.`,
        "error"
      );
      setPinModalOpen(true);
      return;
    }
    setPaymentModalOpen(true);
  }

  const selectedCustomer = useMemo(
    () => customers.find((c) => String(c.id) === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  return (
    <div className="grid min-h-[calc(100vh-3.5rem)] grid-cols-1 lg:h-[calc(100vh-3.5rem)] lg:grid-cols-12 lg:overflow-hidden">
      {/* Left: Catalog & Scan */}
      <section className="flex flex-col gap-4 border-b border-zinc-200 p-4 lg:col-span-8 lg:h-full lg:overflow-hidden lg:border-r lg:border-b-0 lg:p-6 dark:border-zinc-800">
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

            <button
              type="button"
              onClick={() => setFastSwitchOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
            >
              <FiKey className="h-3.5 w-3.5" />
              <span>Switch Cashier</span>
            </button>

            <button
              type="button"
              onClick={() => window.open("/customer-display", "_blank", "width=1024,height=700")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
            >
              <FiMonitor className="h-3.5 w-3.5" />
              <span>Customer Display</span>
            </button>

            <OfflineSyncBar onSynced={() => { void loadCatalog(); void loadShiftAndHeld(); }} />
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
              onClick={() => {
                setShowFavoritesOnly(false);
                setSelectedCategory("");
              }}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                !showFavoritesOnly && selectedCategory === ""
                  ? "bg-emerald-600 text-white"
                  : "border border-zinc-300 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
              }`}
            >
              {t("All")}
            </button>
            <button
              type="button"
              onClick={() => setShowFavoritesOnly((prev) => !prev)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition ${
                showFavoritesOnly
                  ? "bg-amber-500 text-white"
                  : "border border-zinc-300 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
              }`}
            >
              <FiStar className="h-3 w-3" />
              <span>Favorites ({favoriteIds.length})</span>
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
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {loadingCatalog ? (
            <div className="py-12 text-center text-sm text-zinc-500">
              {t("Loading catalog...")}
            </div>
          ) : displayedProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 py-12 text-center text-sm text-zinc-500 dark:border-zinc-800">
              {t("No products found.")}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {displayedProducts.map((product) => {
                const stock = Number(product.stock_on_hand ?? 0);
                const isFav = favoriteIds.includes(product.id);
                return (
                  <div
                    key={product.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => addProductToCart(product)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        addProductToCart(product);
                      }
                    }}
                    className="group relative flex cursor-pointer flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-4 text-left shadow-xs ring-1 ring-zinc-950/[0.03] transition hover:-translate-y-0.5 hover:border-emerald-500/60 hover:shadow-md active:scale-[0.99] dark:border-zinc-800/80 dark:bg-zinc-900 dark:ring-white/[0.04] dark:hover:border-emerald-500/60"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-block rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                          {product.category ?? "General"}
                        </span>
                        <button
                          type="button"
                          title="Toggle favorite"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(product.id);
                          }}
                          className={`rounded-md p-1 transition ${
                            isFav
                              ? "text-amber-500"
                              : "text-zinc-300 hover:text-amber-400 dark:text-zinc-700"
                          }`}
                        >
                          <FiStar className={`h-3.5 w-3.5 ${isFav ? "fill-amber-400" : ""}`} />
                        </button>
                      </div>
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
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Right: Cart & Checkout */}
      <aside className="flex flex-col justify-between bg-white p-4 lg:col-span-4 lg:h-full lg:overflow-hidden lg:p-6 dark:bg-zinc-900">
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          {/* Header */}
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

          {/* Compact Customer Bar */}
          <button
            type="button"
            onClick={() => setActiveTool((prev) => (prev === "customer" ? null : "customer"))}
            className="flex w-full items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50/80 px-3 py-2 text-left text-xs transition hover:border-emerald-400 dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:border-emerald-600"
          >
            <span className="flex items-center gap-2 font-medium text-zinc-700 dark:text-zinc-200">
              <FiUser className="h-3.5 w-3.5 text-emerald-600" />
              {selectedCustomer
                ? `${selectedCustomer.name} (${selectedCustomer.loyalty_points} pts)`
                : t("Walk-in Customer")}
            </span>
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              {activeTool === "customer" ? t("Done") : t("Change")}
            </span>
          </button>

          {activeTool === "customer" && (
            <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/80">
              <select
                value={selectedCustomerId}
                onChange={(e) => {
                  setSelectedCustomerId(e.target.value);
                  setRedeemPoints("0");
                }}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <option value="">{t("Walk-in Customer")}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.loyalty_points} pts)
                  </option>
                ))}
              </select>
              {loyaltyEnabled && selectedCustomer && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">
                    Redeem pts (${Number(effectiveSettings.loyalty_redeem_rate ?? 0.05).toFixed(2)}/pt):
                  </span>
                  <input
                    type="number"
                    min="0"
                    max={selectedCustomer.loyalty_points ?? 0}
                    value={redeemPoints}
                    onChange={(e) => setRedeemPoints(e.target.value)}
                    className="w-24 rounded-xl border border-zinc-300 bg-white px-2.5 py-1 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </div>
              )}
            </div>
          )}

          {/* Spacious Cart Items List */}
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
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
        </div>

        {/* Compact Adjustment Chips + Totals + Charge CTA */}
        <div className="mt-3 flex shrink-0 flex-col gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          {/* Action Chips */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTool((prev) => (prev === "discount" ? null : "discount"))}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                activeTool === "discount" || Number(discountInput) > 0
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              <FiPercent className="h-3 w-3" />
              <span>{Number(discountInput) > 0 ? `Discount -$${Number(discountInput).toFixed(2)}` : t("Discount")}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTool((prev) => (prev === "promo" ? null : "promo"))}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                activeTool === "promo" || promoDiscount > 0
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              <FiTag className="h-3 w-3" />
              <span>{appliedPromoCode ? `Promo ${appliedPromoCode}` : t("Promo")}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTool((prev) => (prev === "tax" ? null : "tax"))}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                activeTool === "tax" || Number(taxInput) > 0
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              <FiDollarSign className="h-3 w-3" />
              <span>{Number(taxInput) > 0 ? `Tax $${Number(taxInput).toFixed(2)}` : t("Tax")}</span>
            </button>
          </div>

          {/* Expandable Inline Tool Drawer (only one open at a time) */}
          {activeTool === "discount" && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/80">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="font-medium text-zinc-600 dark:text-zinc-300">{t("Manual Discount ($)")}</label>
                <div className="flex items-center gap-2">
                  {!discountUnlocked && (
                    <button
                      type="button"
                      onClick={() => setPinModalOpen(true)}
                      className="font-medium text-sky-600 hover:underline dark:text-sky-400"
                    >
                      {t("PIN Unlock")}
                    </button>
                  )}
                  <button type="button" onClick={() => setActiveTool(null)} className="text-zinc-400 hover:text-zinc-600">
                    <FiX className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                disabled={!discountUnlocked}
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-1.5 font-mono text-sm disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900"
              />
            </div>
          )}

          {activeTool === "promo" && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/80">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="font-medium text-zinc-600 dark:text-zinc-300">{t("Promo Code")}</label>
                <button type="button" onClick={() => setActiveTool(null)} className="text-zinc-400 hover:text-zinc-600">
                  <FiX className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={t("Promo code...")}
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  className="flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-1.5 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-900"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="rounded-xl bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500"
                >
                  {appliedPromoCode ? t("Applied") : t("Apply")}
                </button>
              </div>
            </div>
          )}

          {activeTool === "tax" && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/80">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="font-medium text-zinc-600 dark:text-zinc-300">{t("Additional Tax ($)")}</label>
                <button type="button" onClick={() => setActiveTool(null)} className="text-zinc-400 hover:text-zinc-600">
                  <FiX className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                value={taxInput}
                onChange={(e) => setTaxInput(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-1.5 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-900"
              />
            </div>
          )}

          {/* Clean Totals Summary */}
          <div className="space-y-1 text-sm">
            {promoEval && promoEval.applied_promotions.length > 0 && (
              <div className="mb-2 space-y-1 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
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
            {discountTotal > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>{t("Discount")}</span>
                <span className="font-mono">-${discountTotal.toFixed(2)}</span>
              </div>
            )}
            {taxTotal > 0 && (
              <div className="flex justify-between text-zinc-500">
                <span>
                  {effectiveSettings.tax_label || t("Tax")}
                  {taxMode === "inclusive" ? " (incl.)" : ""}
                </span>
                <span className="font-mono">${taxTotal.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between pt-1 text-lg font-bold">
              <span>{t("Grand Total")}</span>
              <span className="font-mono">
                ${grandTotal.toFixed(2)}
                {(currency === "KHR" || dualCurrency) && (
                  <span className="ml-1.5 text-xs font-normal text-zinc-500">
                    ({formatKhr(grandTotal, effectiveSettings)})
                  </span>
                )}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || checkingOut}
            onClick={handleOpenPaymentModal}
            className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 active:scale-[0.99] disabled:opacity-50"
          >
            {checkingOut
              ? t("Processing Sale...")
              : `${t("Charge")} $${grandTotal.toFixed(2)}`}
          </button>
        </div>
      </aside>

      {/* Stage 2: Dedicated Payment / Checkout Modal */}
      <Modal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title={t("Checkout & Payment")}
        subtitle={`${cart.reduce((s, c) => s + c.qty, 0)} ${t("items")} · ${selectedCustomer ? selectedCustomer.name : t("Walk-in Customer")}`}
        maxWidthClass="max-w-lg"
      >
        <div className="flex flex-col gap-5">
          {/* Amount Due Header */}
          <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-5 py-4 text-zinc-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-zinc-50">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{t("Amount Due")}</p>
              <p className="font-mono text-3xl font-bold text-zinc-900 dark:text-zinc-50">${grandTotal.toFixed(2)}</p>
              {(currency === "KHR" || dualCurrency) && (
                <p className="font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {formatKhr(grandTotal, effectiveSettings)}
                </p>
              )}
            </div>
            <div className="flex rounded-xl border border-zinc-200 bg-white p-1 text-xs font-semibold shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
              {(["USD", "KHR"] as const).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => setCurrency(curr)}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    currency === curr
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  }`}
                >
                  {curr}
                </button>
              ))}
            </div>
          </div>

          {/* Payment Method Tiles */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t("Payment Method")}
              </span>
              {enableSplit && (
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={splitMode}
                    onChange={(e) => setSplitMode(e.target.checked)}
                    className="h-3.5 w-3.5 accent-emerald-600"
                  />
                  <span>{t("Split Tender")}</span>
                </label>
              )}
            </div>

            {!splitMode && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[
                  enableCash ? { id: "cash" as const, label: t("Cash"), icon: FiDollarSign } : null,
                  enableKhqr ? { id: "khqr" as const, label: "KHQR", icon: FiSmartphone } : null,
                  enableAba ? { id: "aba_payway" as const, label: "ABA PayWay", icon: FiSmartphone } : null,
                  { id: "card" as const, label: "EMV Card", icon: FiCreditCard },
                  { id: "gift_card" as const, label: "Gift Card", icon: FiTag },
                ]
                  .filter((m): m is NonNullable<typeof m> => m !== null)
                  .map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTenderType(id)}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                        tenderType === id
                          ? "border-emerald-600 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-500/20 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : "border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{label}</span>
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Tender-Specific Controls */}
          {splitMode ? (
            <div className="grid grid-cols-3 gap-2.5">
              {enableCash && (
                <div>
                  <label className="mb-1 block text-xs text-zinc-500">Cash ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={splitCash}
                    onChange={(e) => setSplitCash(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm dark:border-zinc-700"
                  />
                </div>
              )}
              {enableKhqr && (
                <div>
                  <label className="mb-1 block text-xs text-zinc-500">KHQR ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={splitKhqr}
                    onChange={(e) => setSplitKhqr(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm dark:border-zinc-700"
                  />
                </div>
              )}
              {enableAba && (
                <div>
                  <label className="mb-1 block text-xs text-zinc-500">ABA ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={splitAba}
                    onChange={(e) => setSplitAba(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm dark:border-zinc-700"
                  />
                </div>
              )}
            </div>
          ) : tenderType === "cash" ? (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500">{t("Cash Tendered ($)")}</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder={grandTotal.toFixed(2)}
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 bg-transparent px-3.5 py-2.5 font-mono text-base font-semibold outline-none focus:border-emerald-500 dark:border-zinc-700"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCashTendered(grandTotal.toFixed(2))}
                  className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-mono text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  {t("Exact")}
                </button>
                {quickCashAmounts.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashTendered(String(amt))}
                    className="rounded-xl border border-zinc-300 px-3 py-1.5 font-mono text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    ${amt}
                  </button>
                ))}
              </div>
              {Number(cashTendered) > 0 && (
                <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-2.5 text-sm dark:bg-emerald-950/30">
                  <span className="font-medium text-emerald-800 dark:text-emerald-300">{t("Change Due")}</span>
                  <span className="font-mono text-lg font-bold text-emerald-700 dark:text-emerald-400">
                    ${Math.max(0, Number(cashTendered) - grandTotal).toFixed(2)}
                  </span>
                </div>
              )}
            </div>
          ) : tenderType === "gift_card" ? (
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Gift card code (e.g. GC-XXXX)"
                  value={giftCardCode}
                  onChange={(e) => setGiftCardCode(e.target.value.toUpperCase())}
                  className="flex-1 rounded-xl border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm dark:border-zinc-700"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!giftCardCode.trim()) return;
                    try {
                      const res = await lookupGiftCard(giftCardCode.trim());
                      setGiftCardInfo(res.data.card);
                      showToast(
                        `Gift card balance: $${Number(res.data.card.current_balance).toFixed(2)}`,
                        "success"
                      );
                    } catch (err) {
                      setGiftCardInfo(null);
                      showToast(
                        err instanceof Error ? err.message : "Gift card not found.",
                        "error"
                      );
                    }
                  }}
                  className="rounded-xl border border-zinc-300 px-3.5 py-2 text-xs font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  Check
                </button>
              </div>
              {giftCardInfo && (
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Active Balance: ${Number(giftCardInfo.current_balance).toFixed(2)} ({giftCardInfo.status})
                </p>
              )}
            </div>
          ) : (tenderType === "khqr" || tenderType === "aba_payway") && (effectiveSettings.khqr_qr_image_url || effectiveSettings.khqr_account_id) ? (
            <div className="flex items-center gap-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
              {effectiveSettings.khqr_qr_image_url && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={effectiveSettings.khqr_qr_image_url}
                  alt="KHQR Payment"
                  className="h-24 w-24 rounded-xl border bg-white p-1 object-contain"
                />
              )}
              <div className="min-w-0 text-xs">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {effectiveSettings.khqr_merchant_name || effectiveSettings.store_name}
                </p>
                {effectiveSettings.khqr_account_id && (
                  <p className="mt-0.5 font-mono text-zinc-500">
                    {effectiveSettings.khqr_account_id}
                  </p>
                )}
                <p className="mt-2 text-zinc-500">
                  {t("Ask customer to scan QR, then confirm payment below.")}
                </p>
              </div>
            </div>
          ) : tenderType === "card" ? (
            <p className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
              {t("Click Confirm Payment to send the amount to the EMV card terminal.")}
            </p>
          ) : null}

          {/* Confirm / Back Buttons */}
          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setPaymentModalOpen(false)}
              className="rounded-xl border border-zinc-300 px-4 py-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {t("Back")}
            </button>
            <button
              type="button"
              disabled={checkingOut}
              onClick={handleCheckout}
              className="flex-1 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 active:scale-[0.99] disabled:opacity-50"
            >
              {checkingOut
                ? t("Processing Sale...")
                : `${t("Confirm Payment")} · $${grandTotal.toFixed(2)}`}
            </button>
          </div>
        </div>
      </Modal>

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

      <ReceiptModal receipt={receipt} settings={effectiveSettings} onClose={() => setReceipt(null)} />

      <EmvTerminalModal
        open={emvModalOpen}
        amount={grandTotal}
        currency={currency}
        outletId={outletId}
        onClose={() => setEmvModalOpen(false)}
        onApproved={(tx) => {
          setEmvModalOpen(false);
          void finalizeCheckoutSubmission(tx);
        }}
      />

      <FastSwitchModal
        open={fastSwitchOpen}
        onClose={() => setFastSwitchOpen(false)}
      />
    </div>
  );
}
