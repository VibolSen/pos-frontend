"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { FiCreditCard, FiDollarSign, FiDownload, FiEdit2, FiEye, FiPlus, FiTrash2 } from "react-icons/fi";
import { usePreferences } from "@/components/PreferencesProvider";
import { useToast } from "@/components/ToastProvider";
import {
  Button,
  DataTable,
  DetailDrawer,
  ImportExportBar,
  Input,
  Modal,
  MultiSelect,
  PageHeader,
  Select,
  StatusBadge,
  TableToolbar,
  type Column,
} from "@/components/ui";
import {
  createGiftCard,
  createPromotion,
  deleteGiftCard,
  deletePromotion,
  getCategories,
  getCustomers,
  getGiftCards,
  getProducts,
  getPromotions,
  lookupGiftCard,
  topupGiftCard,
  updateGiftCard,
  updatePromotion,
} from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Category, Customer, GiftCard, Product, Promotion, PromotionScope, PromotionType } from "@/lib/types";

export default function AdminPromotionsPage() {
  const { t } = usePreferences();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"promotions" | "gift_cards">("promotions");
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [giftCards, setGiftCards] = useState<GiftCard[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [type, setType] = useState<PromotionType>("percentage");
  const [scope, setScope] = useState<PromotionScope>("cart");
  const [targetIds, setTargetIds] = useState<string[]>([]);
  const [buyQty, setBuyQty] = useState("1");
  const [getQty, setGetQty] = useState("1");
  const [rewardProductId, setRewardProductId] = useState("");
  const [value, setValue] = useState("10");
  const [minSpend, setMinSpend] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [autoApply, setAutoApply] = useState(false);
  const [eventName, setEventName] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [saving, setSaving] = useState(false);

  const [gcModalOpen, setGcModalOpen] = useState(false);
  const [editingGc, setEditingGc] = useState<GiftCard | null>(null);
  const [gcCode, setGcCode] = useState("");
  const [gcCustomerId, setGcCustomerId] = useState("");
  const [gcInitialBalance, setGcInitialBalance] = useState("25");
  const [gcCurrency, setGcCurrency] = useState<"USD" | "KHR">("USD");
  const [gcStatus, setGcStatus] = useState<"active" | "inactive" | "disabled" | "expired" | "depleted">("active");
  const [gcExpiresAt, setGcExpiresAt] = useState("");

  const [topupTarget, setTopupTarget] = useState<GiftCard | null>(null);
  const [topupAmount, setTopupAmount] = useState("10");
  const [topupNotes, setTopupNotes] = useState("");
  const [gcDetail, setGcDetail] = useState<{
    card: GiftCard;
    transactions: Array<Record<string, unknown>>;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, gcRes, custRes, prodRes, catRes] = await Promise.all([
        getPromotions(search || undefined),
        getGiftCards(search || undefined).catch(() => ({ data: [] as GiftCard[] })),
        getCustomers().catch(() => ({ data: [] as Customer[] })),
        getProducts().catch(() => ({ data: [] as Product[] })),
        getCategories().catch(() => ({ data: [] as Category[] })),
      ]);
      setPromotions(res.data);
      setGiftCards(gcRes.data);
      setCustomers(custRes.data);
      setProducts(prodRes.data);
      setCategories(catRes.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load promotions.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    const tmr = setTimeout(loadData, 150);
    return () => clearTimeout(tmr);
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setName("");
    setCode("");
    setType("percentage");
    setScope("cart");
    setTargetIds([]);
    setBuyQty("1");
    setGetQty("1");
    setRewardProductId("");
    setValue("10");
    setMinSpend("0");
    setIsActive(true);
    setAutoApply(false);
    setEventName("");
    setStartsAt("");
    setEndsAt("");
    setModalOpen(true);
  }

  function openEdit(p: Promotion) {
    setEditing(p);
    setName(p.name);
    setCode(p.code ?? "");
    setType(p.type);
    setScope(p.scope ?? "cart");
    setTargetIds((p.target_ids ?? []).map(String));
    setBuyQty(String(p.buy_qty ?? 1));
    setGetQty(String(p.get_qty ?? 1));
    setRewardProductId(p.reward_product_id ? String(p.reward_product_id) : "");
    setValue(String(p.value));
    setMinSpend(String(p.min_spend ?? 0));
    setIsActive(Boolean(p.is_active));
    setAutoApply(Boolean(p.auto_apply));
    setEventName(p.event_name ?? "");
    setStartsAt(p.starts_at ?? "");
    setEndsAt(p.ends_at ?? "");
    setModalOpen(true);
  }

  function openCreateGiftCard() {
    setEditingGc(null);
    setGcCode("");
    setGcCustomerId("");
    setGcInitialBalance("25");
    setGcCurrency("USD");
    setGcStatus("active");
    setGcExpiresAt("");
    setGcModalOpen(true);
  }

  function openEditGiftCard(gc: GiftCard) {
    setEditingGc(gc);
    setGcCode(gc.code);
    setGcCustomerId(gc.customer_id ? String(gc.customer_id) : "");
    setGcInitialBalance(String(gc.initial_balance));
    setGcCurrency(gc.currency);
    setGcStatus(gc.status);
    setGcExpiresAt(gc.expires_at ? gc.expires_at.slice(0, 10) : "");
    setGcModalOpen(true);
  }

  async function handleSaveGiftCard(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingGc) {
        await updateGiftCard(editingGc.id, {
          customer_id: gcCustomerId ? Number(gcCustomerId) : null,
          status: gcStatus,
          currency: gcCurrency,
          expires_at: gcExpiresAt || null,
        });
        showToast(`Gift card ${editingGc.code} updated.`, "success");
      } else {
        await createGiftCard({
          code: gcCode.trim() || undefined,
          customer_id: gcCustomerId ? Number(gcCustomerId) : null,
          initial_balance: Number(gcInitialBalance) || 1,
          currency: gcCurrency,
          expires_at: gcExpiresAt || undefined,
        });
        showToast("Gift card issued.", "success");
      }
      setGcModalOpen(false);
      setEditingGc(null);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save gift card.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleViewGiftCard(code: string) {
    try {
      const res = await lookupGiftCard(code);
      setGcDetail(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load gift card history.", "error");
    }
  }

  async function handleDeleteGiftCard(gc: GiftCard) {
    if (!window.confirm(`Delete gift card ${gc.code}?`)) return;
    try {
      await deleteGiftCard(gc.id);
      showToast(`Gift card ${gc.code} deleted.`, "info");
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to delete gift card.", "error");
    }
  }

  async function handleTopupGiftCard(e: FormEvent) {
    e.preventDefault();
    if (!topupTarget) return;
    setSaving(true);
    try {
      await topupGiftCard(topupTarget.id, {
        amount: Number(topupAmount),
        notes: topupNotes || undefined,
      });
      showToast(`Topped up ${topupTarget.code}.`, "success");
      setTopupTarget(null);
      setTopupAmount("10");
      setTopupNotes("");
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to top up gift card.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        code: autoApply ? (code.trim() || null) : code.trim(),
        type,
        scope,
        target_ids: scope === "cart" ? [] : targetIds.map(Number),
        buy_qty: type === "bogo" ? Math.max(1, Number(buyQty) || 1) : null,
        get_qty: type === "bogo" ? Math.max(1, Number(getQty) || 1) : null,
        reward_product_id: type === "bogo" && rewardProductId ? Number(rewardProductId) : null,
        value: Number(value) || (type === "bogo" ? 100 : 0),
        min_spend: Number(minSpend) || 0,
        is_active: isActive,
        auto_apply: autoApply,
        event_name: eventName.trim() || null,
        starts_at: startsAt || null,
        ends_at: endsAt || null,
      };
      if (editing) {
        await updatePromotion(editing.id, payload);
        showToast("Promotion updated.", "success");
      } else {
        await createPromotion(payload);
        showToast("Promotion created.", "success");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save promotion.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  const filteredPromotions = statusFilter
    ? promotions.filter((p) =>
        statusFilter === "active" ? Boolean(p.is_active) : !p.is_active
      )
    : promotions;

  const columns: Column<Promotion>[] = [
    {
      key: "id",
      header: "ID",
      sticky: "left",
      stickyWidth: 72,
      sortValue: (p) => p.id,
      render: (p) => <span className="font-mono text-xs text-zinc-500">#{p.id}</span>,
    },
    {
      key: "name",
      header: "Name",
      sticky: "left",
      stickyWidth: 210,
      sortValue: (p) => p.name,
      render: (p) => (
        <div>
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">{p.name}</span>
          {p.event_name && (
            <span className="ml-2 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
              {p.event_name}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 110,
      render: (p) => (
        <div className="inline-flex gap-1.5">
          <Button variant="secondary" size="sm" onClick={() => openEdit(p)} aria-label={`Edit ${p.name}`} title="Edit">
            <FiEdit2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              if (!confirm(`Delete ${p.name}?`)) return;
              await deletePromotion(p.id);
              showToast("Promotion deleted.", "info");
              loadData();
            }}
            aria-label={`Delete ${p.name}`}
            title="Delete"
          >
            <FiTrash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
    {
      key: "code",
      header: "Code",
      sortValue: (p) => p.code ?? "",
      render: (p) =>
        p.auto_apply ? (
          <StatusBadge label="Auto" tone="info" />
        ) : (
          <span className="font-mono text-xs font-semibold">{p.code ?? "—"}</span>
        ),
    },
    {
      key: "type",
      header: "Type",
      sortValue: (p) => p.type,
      render: (p) => <span className="text-xs uppercase text-zinc-500">{p.type}</span>,
    },
    {
      key: "scope",
      header: "Scope",
      sortValue: (p) => p.scope ?? "cart",
      render: (p) => (
        <span className="text-xs capitalize text-zinc-600 dark:text-zinc-400">
          {p.scope ?? "cart"}
          {p.target_ids && p.target_ids.length > 0 ? ` (${p.target_ids.length})` : ""}
        </span>
      ),
    },
    {
      key: "discount",
      header: "Discount",
      align: "right",
      sortValue: (p) => Number(p.value),
      render: (p) => (
        <span className="font-mono font-semibold">
          {p.type === "bogo"
            ? `Buy ${p.buy_qty ?? 1} Get ${p.get_qty ?? 1} (${Number(p.value)}% off)`
            : p.type === "percentage"
              ? `${Number(p.value)}%`
              : `$${Number(p.value).toFixed(2)}`}
        </span>
      ),
    },
    {
      key: "min",
      header: "Min Spend",
      align: "right",
      sortValue: (p) => Number(p.min_spend),
      render: (p) => <span className="font-mono">${Number(p.min_spend).toFixed(2)}</span>,
    },
    {
      key: "starts_at",
      header: "Starts At",
      sortValue: (p) => p.starts_at ?? "",
      render: (p) => <span className="font-mono text-xs text-zinc-500">{p.starts_at ? p.starts_at.slice(0, 10) : "—"}</span>,
    },
    {
      key: "ends_at",
      header: "Ends At",
      sortValue: (p) => p.ends_at ?? "",
      render: (p) => <span className="font-mono text-xs text-zinc-500">{p.ends_at ? p.ends_at.slice(0, 10) : "—"}</span>,
    },
    {
      key: "status",
      header: "Status",
      sortValue: (p) => (p.is_active ? 1 : 0),
      render: (p) => (
        <StatusBadge
          label={p.is_active ? "Active" : "Inactive"}
          tone={p.is_active ? "success" : "neutral"}
        />
      ),
    },
  ];

  const filteredGiftCards = statusFilter
    ? giftCards.filter((gc) => gc.status === statusFilter)
    : giftCards;

  const giftCardCols: Column<GiftCard>[] = [
    { key: "code", header: "Card Code", sticky: "left", stickyWidth: 150, sortValue: (gc) => gc.code, render: (gc) => <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">{gc.code}</span> },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 170,
      render: (gc) => (
        <div className="inline-flex gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleViewGiftCard(gc.code)}
            aria-label={`View ${gc.code}`}
            title="View History"
          >
            <FiEye className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="success"
            size="sm"
            onClick={() => {
              setTopupTarget(gc);
              setTopupAmount("10");
              setTopupNotes("");
            }}
            aria-label={`Top up ${gc.code}`}
            title="Top Up Balance"
          >
            <FiDollarSign className="h-3.5 w-3.5" />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => openEditGiftCard(gc)} aria-label={`Edit ${gc.code}`} title="Edit Gift Card">
            <FiEdit2 className="h-3.5 w-3.5" />
          </Button>
          <Button variant="danger" size="sm" onClick={() => handleDeleteGiftCard(gc)} aria-label={`Delete ${gc.code}`} title="Delete Gift Card">
            <FiTrash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
    { key: "customer", header: "Customer", sortValue: (gc) => gc.customer_name ?? "", render: (gc) => <span>{gc.customer_name ?? "Unassigned"}</span> },
    { key: "initial", header: "Initial", align: "right", sortValue: (gc) => Number(gc.initial_balance), render: (gc) => <span className="font-mono text-zinc-500">{gc.currency === "KHR" ? "៛" : "$"}{Number(gc.initial_balance).toFixed(2)}</span> },
    { key: "balance", header: "Balance", align: "right", sortValue: (gc) => Number(gc.current_balance), render: (gc) => <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">{gc.currency === "KHR" ? "៛" : "$"}{Number(gc.current_balance).toFixed(2)}</span> },
    { key: "expires", header: "Expires", sortValue: (gc) => gc.expires_at ?? "", render: (gc) => <span className="font-mono text-xs text-zinc-500">{gc.expires_at ? gc.expires_at.slice(0, 10) : "Never"}</span> },
    {
      key: "status",
      header: "Status",
      sortValue: (gc) => gc.status,
      render: (gc) => (
        <StatusBadge
          label={gc.status}
          tone={gc.status === "active" ? "success" : gc.status === "depleted" ? "warning" : "danger"}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Promotions & Gift Cards"
        subtitle="Manage promo codes, discounts, and store gift cards"
        actions={
          <>
            <ImportExportBar
              filename={tab === "promotions" ? "promotions" : "gift_cards"}
              exportRows={() =>
                tab === "promotions"
                  ? filteredPromotions.map((p) => ({
                      name: p.name,
                      code: p.code,
                      type: p.type,
                      value: Number(p.value),
                      min_spend: Number(p.min_spend),
                      is_active: p.is_active ? "Active" : "Inactive",
                    }))
                  : filteredGiftCards.map((gc) => ({
                      code: gc.code,
                      customer: gc.customer_name ?? "",
                      initial_balance: Number(gc.initial_balance),
                      current_balance: Number(gc.current_balance),
                      currency: gc.currency,
                      status: gc.status,
                      expires_at: gc.expires_at ?? "",
                    }))
              }
            />
            {tab === "promotions" ? (
              <Button onClick={openCreate}>
                <FiPlus className="h-4 w-4" />
                <span>Add Promo</span>
              </Button>
            ) : (
              <Button onClick={openCreateGiftCard}>
                <FiCreditCard className="h-4 w-4" />
                <span>Issue Gift Card</span>
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button
            variant={tab === "promotions" ? "primary" : "secondary"}
            onClick={() => {
              setTab("promotions");
              setStatusFilter("");
              setSortKey(null);
            }}
          >
            {t("Promotions")} ({promotions.length})
          </Button>
          <Button
            variant={tab === "gift_cards" ? "primary" : "secondary"}
            onClick={() => {
              setTab("gift_cards");
              setStatusFilter("");
              setSortKey(null);
            }}
          >
            {t("Gift Cards")} ({giftCards.length})
          </Button>
        </div>

        <TableToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={tab === "promotions" ? "Search name or code..." : "Search card code or customer..."}
          activeFilterCount={statusFilter ? 1 : 0}
          onClearFilters={() => setStatusFilter("")}
          filterContent={
            tab === "promotions" ? (
              <Select label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            ) : (
              <Select label="Card Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="depleted">Depleted</option>
                <option value="inactive">Inactive</option>
                <option value="expired">Expired</option>
              </Select>
            )
          }
          sortOptions={(tab === "promotions" ? columns : giftCardCols)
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

      {tab === "gift_cards" ? (
        <DataTable
          columns={giftCardCols}
          data={filteredGiftCards}
          rowKey={(gc) => gc.id}
          loading={loading}
          emptyMessage="No gift cards issued yet."
          sortKey={sortKey}
          sortDir={sortDir}
          onSortChange={(k, d) => {
            setSortKey(k);
            setSortDir(d);
          }}
        />
      ) : (
      <DataTable
        columns={columns}
        data={filteredPromotions}
        rowKey={(p) => p.id}
        loading={loading}
        emptyMessage="No promotions found."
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
                  "promotions_selected",
                  selected.map((p) => ({
                    name: p.name,
                    code: p.code,
                    type: p.type,
                    value: Number(p.value),
                    min_spend: Number(p.min_spend),
                  }))
                );
                showToast(`Exported ${selected.length} promotion(s).`, "success");
              }}
            >
              <FiDownload className="h-3.5 w-3.5" />
              <span>Export</span>
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                if (!confirm(`Delete ${selected.length} promotion(s)?`)) return;
                await Promise.all(selected.map((p) => deletePromotion(p.id)));
                showToast(`${selected.length} promotion(s) deleted.`, "info");
                clear();
                loadData();
              }}
            >
              <FiTrash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          </>
        )}
      />
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Promotion" : "Add Promotion"} maxWidthClass="max-w-xl">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="Event Name" placeholder="Happy Hour / New Year" value={eventName} onChange={(e) => setEventName(e.target.value)} />
          </div>

          <div className="flex flex-wrap items-center gap-6 rounded-xl border border-zinc-200 px-3.5 py-2.5 text-xs dark:border-zinc-800">
            <label className="flex cursor-pointer items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={autoApply}
                onChange={(e) => setAutoApply(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              <span>{t("Auto-Apply (Event / No Code Needed)")}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              <span>{t("Active")}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {!autoApply && (
              <Input label="Promo Code" required placeholder="WELCOME10" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            )}
            <Select
              label="Type"
              value={type}
              onChange={(e) => {
                const nextType = e.target.value as PromotionType;
                setType(nextType);
                if (nextType === "bogo") setValue("100");
              }}
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed ($)</option>
              <option value="bogo">{t("Buy X Get Y (BOGO / Free Item)")}</option>
            </Select>
            <Select
              label="Applies To"
              value={scope}
              onChange={(e) => {
                setScope(e.target.value as PromotionScope);
                setTargetIds([]);
              }}
            >
              <option value="cart">{t("Entire Cart")}</option>
              <option value="product">{t("Specific Products")}</option>
              <option value="category">{t("Specific Categories")}</option>
            </Select>
          </div>

          {scope === "product" && (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                {t("Specific Products")}
              </label>
              <MultiSelect
                options={products.map((p) => ({ value: String(p.id), label: `${p.name} (${p.sku})` }))}
                value={targetIds}
                onChange={setTargetIds}
                placeholder={t("Specific Products")}
              />
            </div>
          )}

          {scope === "category" && (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                {t("Specific Categories")}
              </label>
              <MultiSelect
                options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
                value={targetIds}
                onChange={setTargetIds}
                placeholder={t("Specific Categories")}
              />
            </div>
          )}

          {type === "bogo" ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Input label="Buy Qty" type="number" min="1" required value={buyQty} onChange={(e) => setBuyQty(e.target.value)} />
              <Input label="Get Qty" type="number" min="1" required value={getQty} onChange={(e) => setGetQty(e.target.value)} />
              <Input label="Reward Discount (%)" type="number" min="1" max="100" required value={value} onChange={(e) => setValue(e.target.value)} />
              <Select label="Reward Product (blank = same item)" value={rewardProductId} onChange={(e) => setRewardProductId(e.target.value)}>
                <option value="">Same Item</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Input label="Value" type="number" step="0.01" min="0.01" required value={value} onChange={(e) => setValue(e.target.value)} />
              <Input label="Min Spend ($)" type="number" step="0.01" min="0" value={minSpend} onChange={(e) => setMinSpend(e.target.value)} />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input label="Starts At" type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            <Input label="Ends At" type="date" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={gcModalOpen}
        onClose={() => {
          setGcModalOpen(false);
          setEditingGc(null);
        }}
        title={editingGc ? `Edit Gift Card ${editingGc.code}` : "Issue Gift Card"}
      >
        <form onSubmit={handleSaveGiftCard} className="flex flex-col gap-4">
          {!editingGc && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Card Code (optional, auto-generated)"
                placeholder="GC-XXXX"
                value={gcCode}
                onChange={(e) => setGcCode(e.target.value.toUpperCase())}
              />
              <Input
                label="Initial Balance"
                type="number"
                step="0.01"
                min="1"
                required
                value={gcInitialBalance}
                onChange={(e) => setGcInitialBalance(e.target.value)}
              />
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select label="Customer (optional)" value={gcCustomerId} onChange={(e) => setGcCustomerId(e.target.value)}>
              <option value="">Unassigned</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
            <Select label="Currency" value={gcCurrency} onChange={(e) => setGcCurrency(e.target.value as "USD" | "KHR")}>
              <option value="USD">USD ($)</option>
              <option value="KHR">KHR (៛)</option>
            </Select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Expiry Date (optional)" type="date" value={gcExpiresAt} onChange={(e) => setGcExpiresAt(e.target.value)} />
            {editingGc && (
              <Select
                label="Status"
                value={gcStatus}
                onChange={(e) => setGcStatus(e.target.value as "active" | "inactive" | "disabled" | "expired" | "depleted")}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="disabled">Disabled</option>
                <option value="expired">Expired</option>
                <option value="depleted">Depleted</option>
              </Select>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setGcModalOpen(false);
                setEditingGc(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingGc ? "Save Changes" : "Issue Card"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(topupTarget)}
        onClose={() => setTopupTarget(null)}
        title={`Top Up ${topupTarget?.code ?? ""}`}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleTopupGiftCard} className="flex flex-col gap-4">
          <Input
            label="Top-Up Amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            value={topupAmount}
            onChange={(e) => setTopupAmount(e.target.value)}
          />
          <Input
            label="Notes (optional)"
            value={topupNotes}
            onChange={(e) => setTopupNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTopupTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Topping up..." : "Confirm Top Up"}</Button>
          </div>
        </form>
      </Modal>
      <DetailDrawer
        open={Boolean(gcDetail)}
        onClose={() => setGcDetail(null)}
        title={`Gift Card ${gcDetail?.card.code ?? ""}`}
        subtitle={
          gcDetail
            ? `Balance: ${gcDetail.card.currency === "KHR" ? "៛" : "$"}${Number(gcDetail.card.current_balance).toFixed(2)} · Status: ${gcDetail.card.status}`
            : undefined
        }
        maxWidthClass="max-w-xl"
      >
        {gcDetail && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl bg-zinc-50 px-3.5 py-2.5 text-xs dark:bg-zinc-950">
              <span>Customer: <strong>{gcDetail.card.customer_name ?? "Unassigned"}</strong></span>
              <span>Initial: <strong className="font-mono">{gcDetail.card.currency === "KHR" ? "៛" : "$"}{Number(gcDetail.card.initial_balance).toFixed(2)}</strong></span>
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Transactions ({gcDetail.transactions.length})
            </h3>
            {gcDetail.transactions.length === 0 ? (
              <p className="py-4 text-center text-xs text-zinc-500">No transactions yet.</p>
            ) : (
              <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {gcDetail.transactions.map((tx, idx) => (
                  <li key={String(tx.id ?? idx)} className="flex items-center justify-between py-2">
                    <div>
                      <p className="text-xs font-semibold capitalize">{String(tx.type ?? "tx")}</p>
                      <p className="text-[11px] text-zinc-500">{String(tx.notes ?? "—")}</p>
                    </div>
                    <div className="text-right font-mono">
                      <p className={`text-xs font-semibold ${Number(tx.amount ?? 0) < 0 ? "text-red-600" : "text-emerald-600"}`}>
                        {Number(tx.amount ?? 0) > 0 ? `+${Number(tx.amount).toFixed(2)}` : Number(tx.amount ?? 0).toFixed(2)}
                      </p>
                      <p className="text-[11px] text-zinc-400">Bal: {Number(tx.balance_after ?? 0).toFixed(2)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </DetailDrawer>
    </div>
  );
}
