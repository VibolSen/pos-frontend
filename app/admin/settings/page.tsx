"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  FiBriefcase,
  FiChevronLeft,
  FiChevronRight,
  FiCreditCard,
  FiDollarSign,
  FiDownload,
  FiGlobe,
  FiGrid,
  FiLayers,
  FiMenu,
  FiPrinter,
  FiRefreshCw,
  FiRotateCcw,
  FiSave,
  FiShield,
  FiSliders,
  FiX,
} from "react-icons/fi";
import { usePreferences } from "@/components/PreferencesProvider";
import {
  DEFAULT_SETTINGS,
  formatAppDateTime,
  formatKhr,
  isSettingEnabled,
  useSettings,
} from "@/components/SettingsProvider";
import { useToast } from "@/components/ToastProvider";
import {
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  StatusBadge,
} from "@/components/ui";
import {
  exportErpGl,
  getFranchiseRoyalties,
  getIntegrationLogs,
  getSettings,
  syncEcommerceCatalog,
  updateSettings,
} from "@/lib/api";
import { BG_PRESETS, type AppLanguage } from "@/lib/i18n";
import type {
  FranchiseRoyaltyReport,
  GlJournalEntry,
  IntegrationSyncLog,
  SystemSettings,
} from "@/lib/types";

type SettingsTab =
  | "business"
  | "currency"
  | "payments"
  | "receipts"
  | "pos"
  | "inventory"
  | "modules"
  | "integrations"
  | "appearance";

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 px-4 py-3 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:bg-zinc-900">
      <div className="min-w-0">
        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
          {label}
        </p>
        {description && (
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked
            ? "bg-emerald-600"
            : "bg-zinc-300 dark:bg-zinc-700"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </label>
  );
}

export default function AdminSettingsPage() {
  const { showToast } = useToast();
  const { language, setLanguage, backgroundColor, setBackgroundColor, t } =
    usePreferences();
  const { applySettings } = useSettings();

  const [activeTab, setActiveTab] = useState<SettingsTab>("business");
  const [subSidebarOpen, setSubSidebarOpen] = useState(true);
  const [mobileSubOpen, setMobileSubOpen] = useState(false);
  const [form, setForm] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [savedSnapshot, setSavedSnapshot] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Franchise & Integrations state (#37, #41, #42)
  const [royaltyReport, setRoyaltyReport] = useState<FranchiseRoyaltyReport | null>(null);
  const [syncLogs, setSyncLogs] = useState<IntegrationSyncLog[]>([]);
  const [glEntries, setGlEntries] = useState<GlJournalEntry[]>([]);
  const [exportingGl, setExportingGl] = useState(false);
  const [syncingEcom, setSyncingEcom] = useState(false);

  const loadEnterpriseData = useCallback(async () => {
    const [royRes, logRes] = await Promise.all([
      getFranchiseRoyalties().catch(() => null),
      getIntegrationLogs().catch(() => null),
    ]);
    if (royRes) setRoyaltyReport(royRes.data);
    if (logRes) setSyncLogs(logRes.data);
  }, []);

  useEffect(() => {
    if (activeTab === "modules" || activeTab === "integrations") {
      void loadEnterpriseData();
    }
  }, [activeTab, loadEnterpriseData]);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getSettings();
      const merged: SystemSettings = { ...DEFAULT_SETTINGS, ...res.data };
      setForm(merged);
      setSavedSnapshot(JSON.stringify(merged));
      applySettings(merged);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("Failed to load settings."),
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [applySettings, showToast, t]);

  useEffect(() => {
    const tmr = setTimeout(loadSettings, 0);
    return () => clearTimeout(tmr);
  }, [loadSettings]);

  const setField = useCallback(
    <K extends keyof SystemSettings>(key: K, value: SystemSettings[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const setBool = useCallback(
    (key: keyof SystemSettings, enabled: boolean) => {
      setForm((prev) => ({ ...prev, [key]: enabled ? "1" : "0" }));
    },
    []
  );

  const isDirty = useMemo(() => {
    if (!savedSnapshot) return false;
    return JSON.stringify(form) !== savedSnapshot;
  }, [form, savedSnapshot]);

  async function handleSave(e?: FormEvent) {
    e?.preventDefault();
    setSaving(true);
    try {
      const payload: SystemSettings = {
        ...form,
        language,
        background_color: backgroundColor,
      };
      const res = await updateSettings(payload);
      const merged: SystemSettings = { ...DEFAULT_SETTINGS, ...res.data };
      setForm(merged);
      setSavedSnapshot(JSON.stringify(merged));
      applySettings(merged);
      showToast(t("System settings saved."), "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("Failed to save settings."),
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  const tabGroups: Array<{
    group: string;
    items: Array<{ id: SettingsTab; label: string; description: string; Icon: typeof FiBriefcase }>;
  }> = [
    {
      group: "Store & Finance",
      items: [
        {
          id: "business",
          label: "Business Profile",
          description: "Store identity, contact details, VAT TIN, logo, and date format",
          Icon: FiBriefcase,
        },
        {
          id: "currency",
          label: "Currency & Tax",
          description: "USD/KHR exchange rate, rounding rules, and tax calculation",
          Icon: FiDollarSign,
        },
        {
          id: "payments",
          label: "Payments",
          description: "Cash, KHQR, ABA PayWay, split tender, and quick-cash presets",
          Icon: FiCreditCard,
        },
      ],
    },
    {
      group: "POS & Operations",
      items: [
        {
          id: "receipts",
          label: "Receipts & Printer",
          description: "Thermal paper width, auto-print, header/footer, and live preview",
          Icon: FiPrinter,
        },
        {
          id: "pos",
          label: "POS & Shift Rules",
          description: "Shift controls, blind close, negative stock, and supervisor PIN rules",
          Icon: FiShield,
        },
        {
          id: "inventory",
          label: "Inventory & Loyalty",
          description: "Low-stock alerts, expiry lead days, PO prefix, and loyalty points",
          Icon: FiLayers,
        },
      ],
    },
    {
      group: "System",
      items: [
        {
          id: "modules",
          label: "Modules & Franchise",
          description: "Tenant plan tier, feature module toggles, and franchise royalties",
          Icon: FiGrid,
        },
        {
          id: "integrations",
          label: "ERP & E-Commerce",
          description: "QuickBooks/Xero/SAP GL journal export & Shopify/WooCommerce sync",
          Icon: FiGlobe,
        },
        {
          id: "appearance",
          label: "Appearance",
          description: "System language (EN / Khmer) and background theme color",
          Icon: FiSliders,
        },
      ],
    },
  ];

  const activeTabMeta =
    tabGroups.flatMap((g) => g.items).find((item) => item.id === activeTab) ??
    tabGroups[0].items[0];
  const ActiveTabIcon = activeTabMeta.Icon;

  // Live sample totals for Receipt Preview
  const sampleSubtotal = 7.5;
  const taxPct = Number(form.tax_rate || 0);
  const sampleTax =
    form.tax_mode === "inclusive"
      ? sampleSubtotal - sampleSubtotal / (1 + taxPct / 100)
      : (sampleSubtotal * taxPct) / 100;
  const sampleGrand =
    form.tax_mode === "inclusive" ? sampleSubtotal : sampleSubtotal + sampleTax;
  const sampleReceiptNo = `${form.receipt_prefix || "REC-"}20261206-A1B2C`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        subtitle="Configure business profile, currency & tax, payment methods, receipts, POS rules, inventory, loyalty, and appearance"
        actions={
          <div className="flex items-center gap-2.5">
            <StatusBadge
              label={isDirty ? t("Unsaved changes") : t("All changes saved")}
              tone={isDirty ? "warning" : "success"}
            />
            <Button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || loading}
            >
              <FiSave className="h-4 w-4" />
              <span>{saving ? t("Saving...") : t("Save Settings")}</span>
            </Button>
          </div>
        }
      />

      {/* Mobile Sub-Sidebar Toggle Bar */}
      <div className="flex items-center justify-between rounded-2xl border border-zinc-200/80 bg-white px-3.5 py-2.5 shadow-2xs lg:hidden dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <ActiveTabIcon className="h-4 w-4" />
          </span>
          <span className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {t(activeTabMeta.label)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileSubOpen((prev) => !prev)}
          aria-label={mobileSubOpen ? "Close settings menu" : "Open settings menu"}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          {mobileSubOpen ? (
            <>
              <FiX className="h-3.5 w-3.5" />
              <span>{t("Close")}</span>
            </>
          ) : (
            <>
              <FiMenu className="h-3.5 w-3.5" />
              <span>{t("Settings")}</span>
            </>
          )}
        </button>
      </div>

      {/* Main Split: Collapsible Sub-Sidebar + Active Settings Section */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <aside
          className={`shrink-0 rounded-2xl border border-zinc-200/80 bg-white shadow-2xs transition-all duration-200 dark:border-zinc-800 dark:bg-zinc-900 ${
            mobileSubOpen ? "block" : "hidden lg:block"
          } ${subSidebarOpen ? "lg:w-64" : "lg:w-16"}`}
        >
          {/* Sub-sidebar Header with Open/Close Toggle */}
          <div
            className={`flex h-12 items-center border-b border-zinc-200/80 dark:border-zinc-800 ${
              subSidebarOpen
                ? "justify-between px-3.5"
                : "justify-between px-3.5 lg:justify-center lg:px-2"
            }`}
          >
            <span
              className={`truncate text-xs font-semibold uppercase tracking-wider text-zinc-500 ${
                subSidebarOpen ? "" : "lg:hidden"
              }`}
            >
              {t("Settings")}
            </span>
            <button
              type="button"
              onClick={() => setSubSidebarOpen((prev) => !prev)}
              title={subSidebarOpen ? "Collapse sub-sidebar" : "Expand sub-sidebar"}
              aria-label={subSidebarOpen ? "Collapse sub-sidebar" : "Expand sub-sidebar"}
              className="hidden rounded-lg border border-zinc-200/80 p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 lg:inline-flex dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              {subSidebarOpen ? (
                <FiChevronLeft className="h-4 w-4" />
              ) : (
                <FiChevronRight className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileSubOpen(false)}
              aria-label="Close settings menu"
              className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 lg:hidden dark:hover:bg-zinc-800"
            >
              <FiX className="h-4 w-4" />
            </button>
          </div>

          {/* Sub-sidebar Navigation Groups */}
          <nav className="space-y-4 p-2.5">
            {tabGroups.map((group) => (
              <div key={group.group}>
                <p
                  className={`mb-1 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 ${
                    subSidebarOpen ? "" : "lg:hidden"
                  }`}
                >
                  {t(group.group)}
                </p>
                <ul className="space-y-0.5">
                  {group.items.map(({ id, label, Icon }) => {
                    const active = activeTab === id;
                    return (
                      <li key={id}>
                        <button
                          type="button"
                          title={t(label)}
                          aria-label={t(label)}
                          onClick={() => {
                            setActiveTab(id);
                            setMobileSubOpen(false);
                          }}
                          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition ${
                            subSidebarOpen ? "" : "lg:justify-center lg:px-0"
                          } ${
                            active
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-500/30"
                              : "text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100"
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span
                            className={`truncate ${
                              subSidebarOpen ? "" : "lg:hidden"
                            }`}
                          >
                            {t(label)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        {/* Active Section Content */}
        <div className="min-w-0 flex-1 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-white px-5 py-3.5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <ActiveTabIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {t(activeTabMeta.label)}
                </h2>
                <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {t(activeTabMeta.description)}
                </p>
              </div>
            </div>
          </div>

          {loading ? (
            <Card>
              <p className="text-sm text-zinc-500">{t("Loading settings...")}</p>
            </Card>
          ) : (
            <form onSubmit={handleSave} className="flex flex-col gap-6">
          {/* 1. BUSINESS PROFILE */}
          {activeTab === "business" && (
            <Card>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Input
                  label={t("Store Name")}
                  value={form.store_name}
                  onChange={(e) => setField("store_name", e.target.value)}
                />
                <Input
                  label={t("Legal Business Name")}
                  placeholder="e.g. Phnom Penh Coffee Co., Ltd."
                  value={form.store_legal_name ?? ""}
                  onChange={(e) => setField("store_legal_name", e.target.value)}
                />
                <Input
                  label={t("Store Phone")}
                  placeholder="+855 23 123 456"
                  value={form.store_phone ?? ""}
                  onChange={(e) => setField("store_phone", e.target.value)}
                />
                <Input
                  label={t("Store Email")}
                  type="email"
                  placeholder="hello@store.com"
                  value={form.store_email ?? ""}
                  onChange={(e) => setField("store_email", e.target.value)}
                />
                <Input
                  label={t("VAT TIN / Tax ID")}
                  placeholder="K001-123456789"
                  value={form.tax_id ?? ""}
                  onChange={(e) => setField("tax_id", e.target.value)}
                />
                <Input
                  label={t("Store Website")}
                  placeholder="https://store.example.com"
                  value={form.store_website ?? ""}
                  onChange={(e) => setField("store_website", e.target.value)}
                />
                <div className="sm:col-span-2">
                  <Input
                    label={t("Store Address")}
                    placeholder="Monivong Blvd, Phnom Penh, Cambodia"
                    value={form.store_address ?? ""}
                    onChange={(e) => setField("store_address", e.target.value)}
                  />
                </div>
                <Input
                  label={t("Store Logo URL")}
                  placeholder="https://.../logo.png"
                  value={form.store_logo_url ?? ""}
                  onChange={(e) => setField("store_logo_url", e.target.value)}
                />
                <div className="flex items-end gap-3">
                  {form.store_logo_url ? (
                    <div className="flex items-center gap-3 rounded-xl border border-zinc-200 px-3 py-2 dark:border-zinc-800">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={form.store_logo_url}
                        alt="Store logo preview"
                        className="h-9 w-9 rounded-lg object-contain"
                      />
                      <span className="text-xs text-zinc-500">Logo preview</span>
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-400 pb-2">
                      Add a logo URL to display on the sidebar & printed receipts.
                    </p>
                  )}
                </div>
                <Select
                  label={t("Timezone")}
                  value={form.timezone ?? "Asia/Phnom_Penh"}
                  onChange={(e) => setField("timezone", e.target.value)}
                >
                  <option value="Asia/Phnom_Penh">Asia/Phnom_Penh (UTC+7)</option>
                  <option value="Asia/Bangkok">Asia/Bangkok (UTC+7)</option>
                  <option value="Asia/Singapore">Asia/Singapore (UTC+8)</option>
                  <option value="UTC">UTC (UTC+0)</option>
                </Select>
                <Select
                  label={t("Date Format")}
                  value={form.date_format ?? "DD/MM/YYYY"}
                  onChange={(e) =>
                    setField(
                      "date_format",
                      e.target.value as SystemSettings["date_format"]
                    )
                  }
                >
                  <option value="DD/MM/YYYY">DD/MM/YYYY (06/12/2026)</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY (12/06/2026)</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-06)</option>
                </Select>
              </div>
            </Card>
          )}

          {/* 2. CURRENCY & TAX */}
          {activeTab === "currency" && (
            <Card>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Select
                  label={t("Default Currency")}
                  value={form.default_currency ?? "USD"}
                  onChange={(e) =>
                    setField(
                      "default_currency",
                      e.target.value as "USD" | "KHR"
                    )
                  }
                >
                  <option value="USD">USD ($)</option>
                  <option value="KHR">KHR (៛)</option>
                </Select>
                <Input
                  label={t("USD to KHR Exchange Rate")}
                  type="number"
                  step="1"
                  min="1"
                  value={form.khr_exchange_rate}
                  onChange={(e) => setField("khr_exchange_rate", e.target.value)}
                />
                <Select
                  label={t("KHR Rounding Rule")}
                  value={form.khr_rounding ?? "100"}
                  onChange={(e) =>
                    setField(
                      "khr_rounding",
                      e.target.value as "1" | "100" | "500"
                    )
                  }
                >
                  <option value="1">Exact (Nearest 1 ៛)</option>
                  <option value="100">Nearest 100 ៛ (Standard Cambodia)</option>
                  <option value="500">Nearest 500 ៛</option>
                </Select>
                <Input
                  label={t("Tax Label")}
                  placeholder="VAT"
                  value={form.tax_label ?? "VAT"}
                  onChange={(e) => setField("tax_label", e.target.value)}
                />
                <Input
                  label={t("Default Tax Rate (%)")}
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={form.tax_rate}
                  onChange={(e) => setField("tax_rate", e.target.value)}
                />
                <Select
                  label={t("Tax Calculation Mode")}
                  value={form.tax_mode ?? "exclusive"}
                  onChange={(e) =>
                    setField(
                      "tax_mode",
                      e.target.value as "exclusive" | "inclusive"
                    )
                  }
                >
                  <option value="exclusive">
                    {t("Tax-Exclusive (added at checkout)")}
                  </option>
                  <option value="inclusive">
                    {t("Tax-Inclusive (included in price)")}
                  </option>
                </Select>
                <div className="sm:col-span-2">
                  <ToggleRow
                    label={t("Dual-Currency Display (USD + KHR)")}
                    description={`Show both USD and KHR equivalents on POS cart & receipts ($1.00 = ${formatKhr(1, form)})`}
                    checked={isSettingEnabled(form.dual_currency_display)}
                    onChange={(v) => setBool("dual_currency_display", v)}
                  />
                </div>
              </div>
            </Card>
          )}

          {/* 3. PAYMENTS */}
          {activeTab === "payments" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <h2 className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {t("Payments")}
                </h2>
                <div className="flex flex-col gap-3">
                  <ToggleRow
                    label={t("Enable Cash Payments")}
                    description="Accept physical USD / KHR cash at register"
                    checked={isSettingEnabled(form.enable_cash)}
                    onChange={(v) => setBool("enable_cash", v)}
                  />
                  <ToggleRow
                    label={t("Enable KHQR Payments")}
                    description="Accept Bakong / universal KHQR transfers"
                    checked={isSettingEnabled(form.enable_khqr)}
                    onChange={(v) => setBool("enable_khqr", v)}
                  />
                  <ToggleRow
                    label={t("Enable ABA PayWay")}
                    description="Accept ABA PayWay QR / mobile payments"
                    checked={isSettingEnabled(form.enable_aba_payway)}
                    onChange={(v) => setBool("enable_aba_payway", v)}
                  />
                  <ToggleRow
                    label={t("Enable Split Payments")}
                    description="Allow combining Cash + KHQR + ABA on one receipt"
                    checked={isSettingEnabled(form.enable_split_payment)}
                    onChange={(v) => setBool("enable_split_payment", v)}
                  />
                </div>
              </Card>

              <Card>
                <h2 className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  KHQR / ABA & Cash Presets
                </h2>
                <div className="flex flex-col gap-4">
                  <Input
                    label={t("KHQR / Bakong Merchant Name")}
                    placeholder="e.g. PHNOM PENH COFFEE"
                    value={form.khqr_merchant_name ?? ""}
                    onChange={(e) =>
                      setField("khqr_merchant_name", e.target.value)
                    }
                  />
                  <Input
                    label={t("KHQR Account ID")}
                    placeholder="e.g. merchant@aba"
                    value={form.khqr_account_id ?? ""}
                    onChange={(e) => setField("khqr_account_id", e.target.value)}
                  />
                  <Input
                    label={t("KHQR / ABA QR Image URL")}
                    placeholder="https://.../khqr.png"
                    value={form.khqr_qr_image_url ?? ""}
                    onChange={(e) =>
                      setField("khqr_qr_image_url", e.target.value)
                    }
                  />
                  {form.khqr_qr_image_url && (
                    <div className="flex items-center gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={form.khqr_qr_image_url}
                        alt="KHQR preview"
                        className="h-20 w-20 rounded-lg border object-contain bg-white p-1"
                      />
                      <div className="text-xs text-zinc-500">
                        <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {form.khqr_merchant_name || form.store_name}
                        </p>
                        <p className="font-mono">{form.khqr_account_id}</p>
                        <p className="mt-1">Displayed automatically on POS checkout when KHQR / ABA is chosen.</p>
                      </div>
                    </div>
                  )}
                  <Input
                    label={t("Cash Quick-Tender Amounts (USD, comma-separated)")}
                    placeholder="1,5,10,20,50,100"
                    value={form.cash_quick_amounts ?? "1,5,10,20,50,100"}
                    onChange={(e) =>
                      setField("cash_quick_amounts", e.target.value)
                    }
                  />
                </div>
              </Card>
            </div>
          )}

          {/* 4. RECEIPTS & PRINTER + LIVE PREVIEW */}
          {activeTab === "receipts" && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <Card className="xl:col-span-7">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Select
                    label={t("Thermal Paper Size")}
                    value={form.receipt_paper_size ?? "80mm"}
                    onChange={(e) =>
                      setField(
                        "receipt_paper_size",
                        e.target.value as "80mm" | "58mm"
                      )
                    }
                  >
                    <option value="80mm">80mm Standard Thermal</option>
                    <option value="58mm">58mm Compact Thermal</option>
                  </Select>
                  <Input
                    label={t("Receipt Number Prefix")}
                    placeholder="REC-"
                    value={form.receipt_prefix ?? "REC-"}
                    onChange={(e) => setField("receipt_prefix", e.target.value)}
                  />
                  <Input
                    label={t("Print Copies")}
                    type="number"
                    min="1"
                    max="5"
                    value={form.receipt_copies ?? "1"}
                    onChange={(e) => setField("receipt_copies", e.target.value)}
                  />
                  <div className="flex items-end">
                    <div className="w-full">
                      <ToggleRow
                        label={t("Auto-Print After Checkout")}
                        checked={isSettingEnabled(form.receipt_auto_print, false)}
                        onChange={(v) => setBool("receipt_auto_print", v)}
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label={t("Receipt Header")}
                      value={form.receipt_header}
                      onChange={(e) => setField("receipt_header", e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label={t("Receipt Footer")}
                      value={form.receipt_footer}
                      onChange={(e) => setField("receipt_footer", e.target.value)}
                    />
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ToggleRow
                    label={t("Show Store Logo")}
                    checked={isSettingEnabled(form.receipt_show_logo)}
                    onChange={(v) => setBool("receipt_show_logo", v)}
                  />
                  <ToggleRow
                    label={t("Show VAT TIN")}
                    checked={isSettingEnabled(form.receipt_show_tax_id)}
                    onChange={(v) => setBool("receipt_show_tax_id", v)}
                  />
                  <ToggleRow
                    label={t("Show Cashier Name")}
                    checked={isSettingEnabled(form.receipt_show_cashier)}
                    onChange={(v) => setBool("receipt_show_cashier", v)}
                  />
                  <ToggleRow
                    label={t("Show Customer & Points")}
                    checked={isSettingEnabled(form.receipt_show_customer)}
                    onChange={(v) => setBool("receipt_show_customer", v)}
                  />
                  <ToggleRow
                    label={t("Show KHR Equivalent")}
                    checked={isSettingEnabled(form.receipt_show_khr)}
                    onChange={(v) => setBool("receipt_show_khr", v)}
                  />
                  <ToggleRow
                    label={t("Show Receipt Barcode")}
                    checked={isSettingEnabled(form.receipt_show_barcode)}
                    onChange={(v) => setBool("receipt_show_barcode", v)}
                  />
                </div>
              </Card>

              {/* LIVE RECEIPT PREVIEW */}
              <Card className="xl:col-span-5 flex flex-col items-center">
                <div className="mb-3 flex w-full items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    {t("Live Receipt Preview")}
                  </span>
                  <StatusBadge
                    label={form.receipt_paper_size ?? "80mm"}
                    tone="info"
                  />
                </div>

                <div
                  className={`w-full rounded-xl border border-dashed border-zinc-300 bg-white p-4 font-mono text-[11px] text-zinc-900 shadow-xs transition-all ${
                    form.receipt_paper_size === "58mm" ? "max-w-[240px]" : "max-w-[320px]"
                  }`}
                >
                  <div className="text-center">
                    {isSettingEnabled(form.receipt_show_logo) &&
                      form.store_logo_url && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={form.store_logo_url}
                          alt="Logo"
                          className="mx-auto mb-1.5 h-10 w-10 object-contain"
                        />
                      )}
                    <p className="text-sm font-bold">{form.store_name || "POS Store"}</p>
                    {form.store_legal_name && (
                      <p className="text-[10px] text-zinc-600">
                        {form.store_legal_name}
                      </p>
                    )}
                    {form.store_address && (
                      <p className="text-[10px] text-zinc-600">
                        {form.store_address}
                      </p>
                    )}
                    {form.store_phone && (
                      <p className="text-[10px] text-zinc-600">
                        Tel: {form.store_phone}
                      </p>
                    )}
                    {isSettingEnabled(form.receipt_show_tax_id) && form.tax_id && (
                      <p className="text-[10px] text-zinc-600">
                        VAT TIN: {form.tax_id}
                      </p>
                    )}
                    {form.receipt_header && (
                      <p className="mt-1 text-[10px] italic text-zinc-500">
                        {form.receipt_header}
                      </p>
                    )}
                  </div>

                  <div className="my-2 border-t border-dashed border-zinc-400" />

                  <div className="space-y-0.5 text-[10px] text-zinc-600">
                    <div className="flex justify-between">
                      <span>Receipt:</span>
                      <span className="font-semibold text-zinc-900">
                        {sampleReceiptNo}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Date:</span>
                      <span>{formatAppDateTime(new Date(), form)}</span>
                    </div>
                    {isSettingEnabled(form.receipt_show_cashier) && (
                      <div className="flex justify-between">
                        <span>Cashier:</span>
                        <span>John Cashier</span>
                      </div>
                    )}
                    {isSettingEnabled(form.receipt_show_customer) && (
                      <div className="flex justify-between">
                        <span>Customer:</span>
                        <span>Walk-in (120 pts)</span>
                      </div>
                    )}
                  </div>

                  <div className="my-2 border-t border-dashed border-zinc-400" />

                  <div className="space-y-1.5">
                    <div>
                      <p className="font-semibold">Iced Latte</p>
                      <div className="flex justify-between text-zinc-600">
                        <span>2 x $3.00</span>
                        <span className="font-semibold text-zinc-900">$6.00</span>
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold">Butter Croissant</p>
                      <div className="flex justify-between text-zinc-600">
                        <span>1 x $1.50</span>
                        <span className="font-semibold text-zinc-900">$1.50</span>
                      </div>
                    </div>
                  </div>

                  <div className="my-2 border-t border-dashed border-zinc-400" />

                  <div className="space-y-0.5">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>${sampleSubtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>
                        {form.tax_label || "VAT"} ({taxPct}%
                        {form.tax_mode === "inclusive" ? " incl." : ""})
                      </span>
                      <span>${sampleTax.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between pt-1 text-xs font-bold">
                      <span>TOTAL</span>
                      <span>${sampleGrand.toFixed(2)}</span>
                    </div>
                    {isSettingEnabled(form.receipt_show_khr) && (
                      <div className="flex justify-between text-[11px] font-semibold text-zinc-700">
                        <span>KHR (@{form.khr_exchange_rate})</span>
                        <span>{formatKhr(sampleGrand, form)}</span>
                      </div>
                    )}
                  </div>

                  <div className="my-2 border-t border-dashed border-zinc-400" />

                  {isSettingEnabled(form.receipt_show_barcode) && (
                    <div className="my-2 flex flex-col items-center">
                      <div className="flex h-7 w-40 items-stretch justify-center gap-[1.5px] overflow-hidden">
                        {Array.from({ length: 28 }).map((_, i) => (
                          <span
                            key={i}
                            className="bg-zinc-900"
                            style={{ width: i % 3 === 0 ? 3 : i % 2 === 0 ? 2 : 1 }}
                          />
                        ))}
                      </div>
                      <span className="mt-1 text-[9px] text-zinc-500">
                        {sampleReceiptNo}
                      </span>
                    </div>
                  )}

                  {form.receipt_footer && (
                    <p className="mt-2 text-center text-[10px] text-zinc-600">
                      {form.receipt_footer}
                    </p>
                  )}
                </div>
              </Card>
            </div>
          )}

          {/* 5. POS & SHIFT RULES */}
          {activeTab === "pos" && (
            <Card>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ToggleRow
                  label={t("Require Open Shift Before Checkout")}
                  description="Prevent sales when no register shift is currently open"
                  checked={isSettingEnabled(form.require_open_shift, false)}
                  onChange={(v) => setBool("require_open_shift", v)}
                />
                <ToggleRow
                  label={t("Blind Close Shift (Hide Expected Cash)")}
                  description="Hide expected drawer cash from cashiers when closing a shift"
                  checked={isSettingEnabled(form.blind_close_shift, false)}
                  onChange={(v) => setBool("blind_close_shift", v)}
                />
                <ToggleRow
                  label={t("Allow Negative Stock Sales")}
                  description="When disabled, checkout blocks products with insufficient stock"
                  checked={isSettingEnabled(form.allow_negative_stock, true)}
                  onChange={(v) => setBool("allow_negative_stock", v)}
                />
                <ToggleRow
                  label={t("Require Supervisor PIN for Manual Discounts")}
                  description="Prompt supervisor PIN when manual discount exceeds limit"
                  checked={isSettingEnabled(form.pin_required_discount, true)}
                  onChange={(v) => setBool("pin_required_discount", v)}
                />
                <ToggleRow
                  label={t("Require Supervisor PIN for Voids")}
                  description="Prompt supervisor PIN before voiding a completed sale"
                  checked={isSettingEnabled(form.pin_required_void, false)}
                  onChange={(v) => setBool("pin_required_void", v)}
                />
                <ToggleRow
                  label={t("Require Supervisor PIN for Refunds")}
                  description="Prompt supervisor PIN before issuing a customer refund"
                  checked={isSettingEnabled(form.pin_required_refund, false)}
                  onChange={(v) => setBool("pin_required_refund", v)}
                />
                <Input
                  label={t("Max Cashier Discount (%) Without PIN")}
                  type="number"
                  step="1"
                  min="0"
                  max="100"
                  value={form.max_cashier_discount_pct ?? "10"}
                  onChange={(e) =>
                    setField("max_cashier_discount_pct", e.target.value)
                  }
                />
                <Input
                  label={t("Cash Variance Alert Threshold ($)")}
                  type="number"
                  step="0.5"
                  min="0"
                  value={form.cash_variance_alert_threshold ?? "5"}
                  onChange={(e) =>
                    setField("cash_variance_alert_threshold", e.target.value)
                  }
                />
                <Input
                  label={t("Dine-in Service Charge (%)")}
                  type="number"
                  step="0.5"
                  min="0"
                  max="50"
                  value={form.service_charge_pct ?? "0"}
                  onChange={(e) =>
                    setField("service_charge_pct", e.target.value)
                  }
                />
              </div>
            </Card>
          )}

          {/* 6. INVENTORY & LOYALTY */}
          {activeTab === "inventory" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <h2 className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Inventory & Purchase Orders
                </h2>
                <div className="flex flex-col gap-4">
                  <Input
                    label={t("Default Low-Stock Threshold")}
                    type="number"
                    min="0"
                    value={form.low_stock_threshold ?? "10"}
                    onChange={(e) =>
                      setField("low_stock_threshold", e.target.value)
                    }
                  />
                  <Input
                    label={t("Expiry Alert Lead Days")}
                    type="number"
                    min="1"
                    value={form.expiry_alert_days ?? "30"}
                    onChange={(e) =>
                      setField("expiry_alert_days", e.target.value)
                    }
                  />
                  <Input
                    label={t("Purchase Order Prefix")}
                    placeholder="PO-"
                    value={form.po_prefix ?? "PO-"}
                    onChange={(e) => setField("po_prefix", e.target.value)}
                  />
                </div>
              </Card>

              <Card>
                <h2 className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Loyalty Program
                </h2>
                <div className="flex flex-col gap-4">
                  <ToggleRow
                    label={t("Enable Loyalty Program")}
                    description="Allow customers to earn & redeem points on POS sales"
                    checked={isSettingEnabled(form.loyalty_enabled, true)}
                    onChange={(v) => setBool("loyalty_enabled", v)}
                  />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label={t("Loyalty Points Earned per $1")}
                      type="number"
                      step="0.1"
                      min="0"
                      value={form.loyalty_earn_rate}
                      onChange={(e) =>
                        setField("loyalty_earn_rate", e.target.value)
                      }
                    />
                    <Input
                      label={t("Loyalty Point Value ($ per point)")}
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.loyalty_redeem_rate}
                      onChange={(e) =>
                        setField("loyalty_redeem_rate", e.target.value)
                      }
                    />
                    <Input
                      label={t("Minimum Points to Redeem")}
                      type="number"
                      min="0"
                      value={form.loyalty_min_redeem_points ?? "0"}
                      onChange={(e) =>
                        setField("loyalty_min_redeem_points", e.target.value)
                      }
                    />
                    <Input
                      label={t("Max Loyalty Redemption (% of Order)")}
                      type="number"
                      min="0"
                      max="100"
                      value={form.loyalty_max_redeem_pct ?? "100"}
                      onChange={(e) =>
                        setField("loyalty_max_redeem_pct", e.target.value)
                      }
                    />
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* 7. MODULES & FRANCHISE (#37) */}
          {activeTab === "modules" && (
            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card>
                  <h2 className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Tenant Subscription & Franchise Settings
                  </h2>
                  <div className="flex flex-col gap-4">
                    <Select
                      label="Tenant Plan Tier"
                      value={form.tenant_plan ?? "enterprise"}
                      onChange={(e) =>
                        setField(
                          "tenant_plan",
                          e.target.value as "starter" | "pro" | "enterprise"
                        )
                      }
                    >
                      <option value="starter">Starter (Single Outlet Core POS)</option>
                      <option value="pro">Pro (Multi-Outlet + Inventory + HRM)</option>
                      <option value="enterprise">Enterprise (Franchise + F&B + ERP/E-Com)</option>
                    </Select>
                    <Input
                      label="Franchise Royalty Rate (%)"
                      type="number"
                      step="0.25"
                      min="0"
                      max="100"
                      value={form.franchise_royalty_pct ?? "5"}
                      onChange={(e) =>
                        setField("franchise_royalty_pct", e.target.value)
                      }
                    />
                  </div>
                </Card>

                <Card>
                  <h2 className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Enabled Platform Modules
                  </h2>
                  <div className="flex flex-col gap-3">
                    <ToggleRow
                      label="Restaurant / F&B Module (Tables, KDS, Split Bill)"
                      description="Enable floor plan, kitchen display screen, dine-in service charge, and modifiers"
                      checked={isSettingEnabled(form.module_restaurant, true)}
                      onChange={(v) => setBool("module_restaurant", v)}
                    />
                    <ToggleRow
                      label="B2B Franchise & Royalty Accounting"
                      description="Enable multi-outlet franchise royalty tracking and consolidation"
                      checked={isSettingEnabled(form.module_franchise, true)}
                      onChange={(v) => setBool("module_franchise", v)}
                    />
                    <ToggleRow
                      label="HRM & Payroll Module"
                      description="Enable employee directory, departments, and payroll expense posting"
                      checked={isSettingEnabled(form.module_hrm, true)}
                      onChange={(v) => setBool("module_hrm", v)}
                    />
                    <ToggleRow
                      label="ERP & E-Commerce Integrations"
                      description="Enable QuickBooks/Xero/SAP GL exports and Shopify/WooCommerce sync"
                      checked={isSettingEnabled(form.module_integrations, true)}
                      onChange={(v) => setBool("module_integrations", v)}
                    />
                  </div>
                </Card>
              </div>

              {royaltyReport && (
                <Card>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold">
                        Franchise Royalty Consolidation ({royaltyReport.range.from} to {royaltyReport.range.to})
                      </h2>
                      <p className="text-xs text-zinc-500">
                        Royalty rate: {royaltyReport.royalty_pct}% · Total Due:{" "}
                        <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                          ${royaltyReport.total_royalty_due.toFixed(2)}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                          <th className="pb-2">Outlet</th>
                          <th className="pb-2 text-right">Orders</th>
                          <th className="pb-2 text-right">Gross Revenue</th>
                          <th className="pb-2 text-right">Royalty ({royaltyReport.royalty_pct}%)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                        {royaltyReport.outlets.map((o) => (
                          <tr key={o.outlet_id}>
                            <td className="py-2 font-medium">{o.outlet_name}</td>
                            <td className="py-2 text-right font-mono">{o.orders_count}</td>
                            <td className="py-2 text-right font-mono">${o.gross_revenue.toFixed(2)}</td>
                            <td className="py-2 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                              ${o.royalty_due.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </div>
          )}

          {/* 8. ERP & E-COMMERCE INTEGRATIONS (#41 & #42) */}
          {activeTab === "integrations" && (
            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card>
                  <h2 className="mb-3 text-sm font-semibold">
                    ERP & Accounting GL Export
                  </h2>
                  <div className="flex flex-col gap-4">
                    <ToggleRow
                      label="Enable ERP Accounting Connector"
                      checked={isSettingEnabled(form.erp_enabled, false)}
                      onChange={(v) => setBool("erp_enabled", v)}
                    />
                    <Select
                      label="ERP / Accounting Provider"
                      value={form.erp_provider ?? "quickbooks"}
                      onChange={(e) =>
                        setField(
                          "erp_provider",
                          e.target.value as "quickbooks" | "xero" | "sap"
                        )
                      }
                    >
                      <option value="quickbooks">QuickBooks Online (IIF / CSV)</option>
                      <option value="xero">Xero Accounting (Manual Journal CSV)</option>
                      <option value="sap">SAP Business One (GL Batch)</option>
                    </Select>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        disabled={exportingGl}
                        onClick={async () => {
                          setExportingGl(true);
                          try {
                            const res = await exportErpGl({
                              provider: form.erp_provider ?? "quickbooks",
                            });
                            setGlEntries(res.data.entries);
                            showToast(res.message, "success");
                            void loadEnterpriseData();
                          } catch (err) {
                            showToast(
                              err instanceof Error ? err.message : "GL export failed.",
                              "error"
                            );
                          } finally {
                            setExportingGl(false);
                          }
                        }}
                      >
                        <FiDownload className="h-4 w-4" />
                        <span>{exportingGl ? "Generating..." : "Generate GL Journal"}</span>
                      </Button>
                      {glEntries.length > 0 && (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            const header = "Date,AccountCode,AccountName,Debit,Credit,Memo";
                            const rows = glEntries.map(
                              (e) =>
                                `${e.date},${e.account_code},"${e.account_name}",${e.debit.toFixed(2)},${e.credit.toFixed(2)},"${e.memo}"`
                            );
                            const blob = new Blob([[header, ...rows].join("\n")], {
                              type: "text/csv;charset=utf-8;",
                            });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = `gl_journal_${form.erp_provider ?? "erp"}.csv`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                        >
                          Download CSV
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>

                <Card>
                  <h2 className="mb-3 text-sm font-semibold">
                    Omnichannel E-Commerce Sync
                  </h2>
                  <div className="flex flex-col gap-4">
                    <ToggleRow
                      label="Enable E-Commerce Store Sync"
                      checked={isSettingEnabled(form.ecom_enabled, false)}
                      onChange={(v) => setBool("ecom_enabled", v)}
                    />
                    <Select
                      label="E-Commerce Platform"
                      value={form.ecom_provider ?? "shopify"}
                      onChange={(e) =>
                        setField(
                          "ecom_provider",
                          e.target.value as "shopify" | "woocommerce"
                        )
                      }
                    >
                      <option value="shopify">Shopify</option>
                      <option value="woocommerce">WooCommerce</option>
                    </Select>
                    <Input
                      label="Store URL"
                      placeholder="https://my-store.myshopify.com"
                      value={form.ecom_store_url ?? ""}
                      onChange={(e) => setField("ecom_store_url", e.target.value)}
                    />
                    <div>
                      <Button
                        type="button"
                        disabled={syncingEcom}
                        onClick={async () => {
                          setSyncingEcom(true);
                          try {
                            const res = await syncEcommerceCatalog({
                              provider: form.ecom_provider ?? "shopify",
                              store_url: form.ecom_store_url || undefined,
                            });
                            showToast(res.message, "success");
                            void loadEnterpriseData();
                          } catch (err) {
                            showToast(
                              err instanceof Error ? err.message : "Sync failed.",
                              "error"
                            );
                          } finally {
                            setSyncingEcom(false);
                          }
                        }}
                      >
                        <FiRefreshCw className="h-4 w-4" />
                        <span>{syncingEcom ? "Syncing..." : "Sync Catalog & Stock Now"}</span>
                      </Button>
                    </div>
                  </div>
                </Card>
              </div>

              {glEntries.length > 0 && (
                <Card>
                  <h3 className="mb-3 text-sm font-semibold">Latest Generated GL Journal Preview</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                          <th className="pb-2">Account</th>
                          <th className="pb-2">Memo</th>
                          <th className="pb-2 text-right">Debit</th>
                          <th className="pb-2 text-right">Credit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                        {glEntries.map((entry, idx) => (
                          <tr key={idx}>
                            <td className="py-2 font-mono">
                              {entry.account_code} · {entry.account_name}
                            </td>
                            <td className="py-2 text-zinc-500">{entry.memo}</td>
                            <td className="py-2 text-right font-mono">${entry.debit.toFixed(2)}</td>
                            <td className="py-2 text-right font-mono">${entry.credit.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              <Card>
                <h3 className="mb-3 text-sm font-semibold">Integration Sync History ({syncLogs.length})</h3>
                {syncLogs.length === 0 ? (
                  <p className="text-xs text-zinc-500">No integration syncs or exports yet.</p>
                ) : (
                  <ul className="divide-y divide-zinc-100 text-xs dark:divide-zinc-800">
                    {syncLogs.map((log) => (
                      <li key={log.id} className="flex items-center justify-between py-2.5">
                        <div>
                          <p className="font-semibold uppercase">
                            {log.provider} · {log.direction} ({log.records_processed} records)
                          </p>
                          <p className="text-zinc-500">{log.summary}</p>
                        </div>
                        <span className="font-mono text-[11px] text-zinc-400">
                          {new Date(log.created_at).toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          )}

          {/* 9. APPEARANCE */}
          {activeTab === "appearance" && (
            <Card>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Select
                  label={t("Language")}
                  value={language}
                  onChange={(e) => {
                    const next = e.target.value as AppLanguage;
                    setLanguage(next);
                    setField("language", next);
                  }}
                >
                  <option value="en">English (EN)</option>
                  <option value="km">ភាសាខ្មែរ (Khmer)</option>
                </Select>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      {t("System Background Color")}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setBackgroundColor("default");
                        setField("background_color", "default");
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                    >
                      <FiRotateCcw className="h-3 w-3" />
                      <span>{t("Reset Default")}</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {BG_PRESETS.map((preset) => {
                      const active =
                        backgroundColor.toLowerCase() ===
                        preset.value.toLowerCase();
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          title={preset.label}
                          aria-label={preset.label}
                          onClick={() => {
                            setBackgroundColor(preset.value);
                            setField("background_color", preset.value);
                          }}
                          style={{ backgroundColor: preset.value }}
                          className={`h-8 w-8 rounded-xl border transition ${
                            active
                              ? "scale-110 border-emerald-600 ring-2 ring-emerald-500/40"
                              : "border-zinc-300 hover:scale-105 dark:border-zinc-700"
                          }`}
                        />
                      );
                    })}
                    <label
                      title={t("Custom Color")}
                      className="flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-mono text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    >
                      <input
                        type="color"
                        value={
                          backgroundColor === "default"
                            ? "#f8fafc"
                            : backgroundColor
                        }
                        onChange={(e) => {
                          setBackgroundColor(e.target.value);
                          setField("background_color", e.target.value);
                        }}
                        className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                      />
                      <span>
                        {backgroundColor === "default"
                          ? t("Default")
                          : backgroundColor}
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </form>
          )}
        </div>
      </div>
    </div>
  );
}
