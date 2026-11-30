"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { FiRotateCcw, FiSave } from "react-icons/fi";
import { usePreferences } from "@/components/PreferencesProvider";
import { useToast } from "@/components/ToastProvider";
import { Button, Card, Input, PageHeader, Select } from "@/components/ui";
import { getSettings, updateSettings } from "@/lib/api";
import { BG_PRESETS, type AppLanguage } from "@/lib/i18n";

export default function AdminSettingsPage() {
  const { showToast } = useToast();
  const { language, setLanguage, backgroundColor, setBackgroundColor, t } =
    usePreferences();

  const [storeName, setStoreName] = useState("POS Store");
  const [taxRate, setTaxRate] = useState("0");
  const [khrRate, setKhrRate] = useState("4100");
  const [earnRate, setEarnRate] = useState("1");
  const [redeemRate, setRedeemRate] = useState("0.05");
  const [receiptHeader, setReceiptHeader] = useState("");
  const [receiptFooter, setReceiptFooter] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getSettings();
      setStoreName(res.data.store_name);
      setTaxRate(res.data.tax_rate);
      setKhrRate(res.data.khr_exchange_rate);
      setEarnRate(res.data.loyalty_earn_rate);
      setRedeemRate(res.data.loyalty_redeem_rate);
      setReceiptHeader(res.data.receipt_header);
      setReceiptFooter(res.data.receipt_footer);
      if (res.data.language === "en" || res.data.language === "km") {
        setLanguage(res.data.language);
      }
      if (res.data.background_color) {
        setBackgroundColor(res.data.background_color);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t("Failed to load settings."),
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [setBackgroundColor, setLanguage, showToast, t]);

  useEffect(() => {
    const tmr = setTimeout(loadSettings, 0);
    return () => clearTimeout(tmr);
  }, [loadSettings]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        store_name: storeName,
        tax_rate: taxRate,
        khr_exchange_rate: khrRate,
        loyalty_earn_rate: earnRate,
        loyalty_redeem_rate: redeemRate,
        receipt_header: receiptHeader,
        receipt_footer: receiptFooter,
        language,
        background_color: backgroundColor,
      });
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

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("System Settings")}
        subtitle={t(
          "Configure tax rates, currency exchange, loyalty rules, receipt defaults, language, and background color"
        )}
      />

      <Card>
        {loading ? (
          <p className="text-sm text-zinc-500">{t("Loading settings...")}</p>
        ) : (
          <form onSubmit={handleSave} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Select
              label={t("Language")}
              value={language}
              onChange={(e) => setLanguage(e.target.value as AppLanguage)}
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
                  onClick={() => setBackgroundColor("default")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  <FiRotateCcw className="h-3 w-3" />
                  <span>{t("Reset Default")}</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {BG_PRESETS.map((preset) => {
                  const active =
                    backgroundColor.toLowerCase() === preset.value.toLowerCase();
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      title={preset.label}
                      aria-label={preset.label}
                      onClick={() => setBackgroundColor(preset.value)}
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
                    value={backgroundColor === "default" ? "#f8fafc" : backgroundColor}
                    onChange={(e) => setBackgroundColor(e.target.value)}
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span>{backgroundColor === "default" ? t("Default") : backgroundColor}</span>
                </label>
              </div>
            </div>

            <Input label={t("Store Name")} value={storeName} onChange={(e) => setStoreName(e.target.value)} />
            <Input label={t("Default Tax Rate (%)")} type="number" step="0.01" min="0" max="100" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
            <Input label={t("USD to KHR Exchange Rate")} type="number" step="1" min="1" value={khrRate} onChange={(e) => setKhrRate(e.target.value)} />
            <Input label={t("Loyalty Points Earned per $1")} type="number" step="0.1" min="0" value={earnRate} onChange={(e) => setEarnRate(e.target.value)} />
            <Input label={t("Loyalty Point Value ($ per point)")} type="number" step="0.01" min="0" value={redeemRate} onChange={(e) => setRedeemRate(e.target.value)} />
            <Input label={t("Receipt Header")} value={receiptHeader} onChange={(e) => setReceiptHeader(e.target.value)} />
            <div className="sm:col-span-2">
              <Input label={t("Receipt Footer")} value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" disabled={saving}>
                <FiSave className="h-4 w-4" />
                <span>{saving ? t("Saving...") : t("Save Settings")}</span>
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
