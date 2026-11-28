"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { FiSave } from "react-icons/fi";
import { useToast } from "@/components/ToastProvider";
import { Button, Card, Input, PageHeader } from "@/components/ui";
import { getSettings, updateSettings } from "@/lib/api";

export default function AdminSettingsPage() {
  const { showToast } = useToast();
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
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load settings.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const t = setTimeout(loadSettings, 0);
    return () => clearTimeout(t);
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
      });
      showToast("System settings saved.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save settings.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="System Settings"
        subtitle="Configure tax rates, currency exchange, loyalty rules, and receipt defaults"
      />

      <Card>
        {loading ? (
          <p className="text-sm text-zinc-500">Loading settings...</p>
        ) : (
          <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Store Name" value={storeName} onChange={(e) => setStoreName(e.target.value)} />
            <Input label="Default Tax Rate (%)" type="number" step="0.01" min="0" max="100" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
            <Input label="USD to KHR Exchange Rate" type="number" step="1" min="1" value={khrRate} onChange={(e) => setKhrRate(e.target.value)} />
            <Input label="Loyalty Points Earned per $1" type="number" step="0.1" min="0" value={earnRate} onChange={(e) => setEarnRate(e.target.value)} />
            <Input label="Loyalty Point Value ($ per point)" type="number" step="0.01" min="0" value={redeemRate} onChange={(e) => setRedeemRate(e.target.value)} />
            <Input label="Receipt Header" value={receiptHeader} onChange={(e) => setReceiptHeader(e.target.value)} />
            <div className="sm:col-span-2">
              <Input label="Receipt Footer" value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" disabled={saving}>
                <FiSave className="h-4 w-4" />
                <span>{saving ? "Saving..." : "Save Settings"}</span>
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
