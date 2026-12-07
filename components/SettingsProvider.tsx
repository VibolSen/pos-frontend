"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useAuth } from "@/components/AuthProvider";
import { usePreferences } from "@/components/PreferencesProvider";
import { getSettings } from "@/lib/api";
import type { SystemSettings } from "@/lib/types";

export const DEFAULT_SETTINGS: SystemSettings = {
  store_name: "POS Store",
  store_legal_name: "",
  store_phone: "",
  store_email: "",
  store_address: "",
  store_website: "",
  tax_id: "",
  store_logo_url: "/logo/edc.svg",
  timezone: "Asia/Phnom_Penh",
  date_format: "DD/MM/YYYY",

  default_currency: "USD",
  dual_currency_display: "1",
  khr_exchange_rate: "4100",
  khr_rounding: "100",
  tax_rate: "0",
  tax_mode: "exclusive",
  tax_label: "VAT",

  enable_cash: "1",
  enable_khqr: "1",
  enable_aba_payway: "1",
  enable_split_payment: "1",
  khqr_merchant_name: "",
  khqr_account_id: "",
  khqr_qr_image_url: "",
  cash_quick_amounts: "1,5,10,20,50,100",

  receipt_paper_size: "80mm",
  receipt_prefix: "REC-",
  receipt_auto_print: "0",
  receipt_copies: "1",
  receipt_show_logo: "1",
  receipt_show_tax_id: "1",
  receipt_show_cashier: "1",
  receipt_show_customer: "1",
  receipt_show_khr: "1",
  receipt_show_barcode: "1",
  receipt_header: "Thank you for shopping!",
  receipt_footer: "Please come again!",

  require_open_shift: "0",
  blind_close_shift: "0",
  allow_negative_stock: "1",
  pin_required_discount: "1",
  pin_required_void: "0",
  pin_required_refund: "0",
  max_cashier_discount_pct: "10",

  low_stock_threshold: "10",
  expiry_alert_days: "30",
  po_prefix: "PO-",

  loyalty_enabled: "1",
  loyalty_earn_rate: "1",
  loyalty_redeem_rate: "0.05",
  loyalty_min_redeem_points: "0",
  loyalty_max_redeem_pct: "100",

  language: "en",
  background_color: "default",
};

export function isSettingEnabled(value?: string | null, fallback = true): boolean {
  if (value === undefined || value === null || value === "") return fallback;
  return value === "1" || value === "true";
}

export function convertUsdToKhr(
  usdAmount: number,
  settings?: Partial<SystemSettings> | null
): number {
  const rate = Number(settings?.khr_exchange_rate ?? 4100) || 4100;
  const rounding = Number(settings?.khr_rounding ?? 100) || 1;
  const raw = usdAmount * rate;
  if (rounding <= 1) return Math.round(raw);
  return Math.round(raw / rounding) * rounding;
}

export function formatKhr(
  usdAmount: number,
  settings?: Partial<SystemSettings> | null
): string {
  return `${convertUsdToKhr(usdAmount, settings).toLocaleString()} ៛`;
}

export function parseQuickCashAmounts(raw?: string): number[] {
  const parsed = (raw ?? "1,5,10,20,50,100")
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
  return parsed.length > 0 ? parsed : [1, 5, 10, 20, 50, 100];
}

export function formatAppDateTime(
  value?: string | Date | null,
  settings?: Partial<SystemSettings> | null
): string {
  if (!value) return "-";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  const dd = pad(d.getDate());
  const mm = pad(d.getMonth() + 1);
  const yyyy = d.getFullYear();
  const hh = pad(d.getHours());
  const mi = pad(d.getMinutes());
  const fmt = settings?.date_format ?? "DD/MM/YYYY";
  const datePart =
    fmt === "MM/DD/YYYY"
      ? `${mm}/${dd}/${yyyy}`
      : fmt === "YYYY-MM-DD"
      ? `${yyyy}-${mm}-${dd}`
      : `${dd}/${mm}/${yyyy}`;
  return `${datePart} ${hh}:${mi}`;
}

interface SettingsContextValue {
  settings: SystemSettings;
  loading: boolean;
  refreshSettings: () => Promise<SystemSettings | null>;
  applySettings: (next: SystemSettings) => void;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  loading: false,
  refreshSettings: async () => null,
  applySettings: () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { setLanguage, setBackgroundColor } = usePreferences();
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(false);

  const applySettings = useCallback(
    (next: SystemSettings) => {
      const merged = { ...DEFAULT_SETTINGS, ...next };
      setSettings(merged);
      if (merged.language === "en" || merged.language === "km") {
        setLanguage(merged.language);
      }
      if (merged.background_color) {
        setBackgroundColor(merged.background_color);
      }
    },
    [setBackgroundColor, setLanguage]
  );

  const refreshSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getSettings();
      const merged = { ...DEFAULT_SETTINGS, ...res.data };
      applySettings(merged);
      return merged;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, [applySettings]);

  useEffect(() => {
    if (!user) return;
    void refreshSettings();
  }, [user, refreshSettings]);

  return (
    <SettingsContext.Provider
      value={{ settings, loading, refreshSettings, applySettings }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
