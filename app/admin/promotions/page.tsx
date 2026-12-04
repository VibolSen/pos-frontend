"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { FiDownload, FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";
import { usePreferences } from "@/components/PreferencesProvider";
import { useToast } from "@/components/ToastProvider";
import {
  Button,
  DataTable,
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
  createPromotion,
  deletePromotion,
  getCategories,
  getProducts,
  getPromotions,
  updatePromotion,
} from "@/lib/api";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Category, Product, Promotion, PromotionScope, PromotionType } from "@/lib/types";

export default function AdminPromotionsPage() {
  const { t } = usePreferences();
  const { showToast } = useToast();
  const [promotions, setPromotions] = useState<Promotion[]>([]);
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

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, prodRes, catRes] = await Promise.all([
        getPromotions(search || undefined),
        getProducts().catch(() => ({ data: [] as Product[] })),
        getCategories().catch(() => ({ data: [] as Category[] })),
      ]);
      setPromotions(res.data);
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
      key: "name",
      header: "Name",
      sortValue: (p) => p.name,
      render: (p) => (
        <div>
          <span className="font-medium">{p.name}</span>
          {p.event_name && (
            <span className="ml-2 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
              {p.event_name}
            </span>
          )}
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
    {
      key: "actions",
      header: "Actions",
      align: "right",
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
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Discounts & Promotions"
        subtitle="Manage promo codes, percentage discounts, and minimum spend rules"
        actions={
          <>
            <ImportExportBar
              filename="promotions"
              exportRows={() =>
                filteredPromotions.map((p) => ({
                  name: p.name,
                  code: p.code,
                  type: p.type,
                  value: Number(p.value),
                  min_spend: Number(p.min_spend),
                  is_active: p.is_active ? "Active" : "Inactive",
                }))
              }
            />
            <Button onClick={openCreate}>
              <FiPlus className="h-4 w-4" />
              <span>Add Promo</span>
            </Button>
          </>
        }
      />

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name or code..."
        activeFilterCount={statusFilter ? 1 : 0}
        onClearFilters={() => setStatusFilter("")}
        filterContent={
          <Select label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        }
        sortOptions={columns.filter((c) => c.sortValue).map((c) => ({ key: c.key, label: c.header }))}
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(k, d) => {
          setSortKey(k);
          setSortDir(d);
        }}
      />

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
    </div>
  );
}
