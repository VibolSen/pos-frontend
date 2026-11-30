"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { getSettings, getStoredToken } from "@/lib/api";
import { isDarkHex, translate, type AppLanguage } from "@/lib/i18n";

interface PreferencesContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  backgroundColor: string;
  setBackgroundColor: (color: string) => void;
  t: (text: string) => string;
}

const LANG_STORAGE_KEY = "pos_language";
const BG_STORAGE_KEY = "pos_bg_color";

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function applyBackgroundVar(color: string, syncTheme = false) {
  if (typeof document === "undefined") return;
  if (!color || color === "default") {
    document.documentElement.style.removeProperty("--background");
    return;
  }
  document.documentElement.style.setProperty("--background", color);
  if (syncTheme) {
    const nextTheme = isDarkHex(color) ? "dark" : "light";
    window.dispatchEvent(new CustomEvent("pos-theme-sync", { detail: nextTheme }));
  }
}

export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [language, setLanguageState] = useState<AppLanguage>("en");
  const [backgroundColor, setBackgroundColorState] = useState<string>("default");

  useEffect(() => {
    const savedLang = window.localStorage.getItem(LANG_STORAGE_KEY);
    const savedBg = window.localStorage.getItem(BG_STORAGE_KEY);

    if (savedLang === "en" || savedLang === "km") {
      document.documentElement.lang = savedLang;
      queueMicrotask(() => setLanguageState(savedLang));
    }
    if (savedBg) {
      applyBackgroundVar(savedBg, savedBg !== "default");
      queueMicrotask(() => setBackgroundColorState(savedBg));
    }

    function handleManualTheme(e: Event) {
      const nextTheme = (e as CustomEvent<"light" | "dark">).detail;
      setBackgroundColorState((current) => {
        if (!current || current === "default") return current;
        const colorIsDark = isDarkHex(current);
        if ((nextTheme === "dark" && !colorIsDark) || (nextTheme === "light" && colorIsDark)) {
          applyBackgroundVar("default");
          window.localStorage.setItem(BG_STORAGE_KEY, "default");
          return "default";
        }
        return current;
      });
    }

    window.addEventListener("pos-theme-manual", handleManualTheme);

    if (!getStoredToken()) {
      return () => window.removeEventListener("pos-theme-manual", handleManualTheme);
    }

    let cancelled = false;
    getSettings()
      .then((res) => {
        if (cancelled) return;
        const lang = res.data.language;
        if (lang === "en" || lang === "km") {
          setLanguageState(lang);
          document.documentElement.lang = lang;
          window.localStorage.setItem(LANG_STORAGE_KEY, lang);
        }
        if (res.data.background_color) {
          setBackgroundColorState(res.data.background_color);
          applyBackgroundVar(res.data.background_color, res.data.background_color !== "default");
          window.localStorage.setItem(BG_STORAGE_KEY, res.data.background_color);
        }
      })
      .catch(() => {
        // Ignore startup sync failures (e.g., expired token or offline)
      });

    return () => {
      cancelled = true;
      window.removeEventListener("pos-theme-manual", handleManualTheme);
    };
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    document.documentElement.lang = lang;
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  }, []);

  const setBackgroundColor = useCallback((color: string) => {
    const normalized = color || "default";
    setBackgroundColorState(normalized);
    applyBackgroundVar(normalized, normalized !== "default");
    window.localStorage.setItem(BG_STORAGE_KEY, normalized);
  }, []);

  const t = useCallback(
    (text: string) => translate(language, text),
    [language]
  );

  return (
    <PreferencesContext.Provider
      value={{ language, setLanguage, backgroundColor, setBackgroundColor, t }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used inside PreferencesProvider");
  }
  return ctx;
}

export function LanguageToggleButton() {
  const { language, setLanguage } = usePreferences();
  const nextLang: AppLanguage = language === "en" ? "km" : "en";

  return (
    <button
      type="button"
      onClick={() => setLanguage(nextLang)}
      aria-label={language === "en" ? "Switch to Khmer" : "Switch to English"}
      title={language === "en" ? "Switch to Khmer (ភាសាខ្មែរ)" : "Switch to English"}
      className="inline-flex items-center justify-center rounded-xl border border-zinc-200/80 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 shadow-2xs transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
    >
      {language === "en" ? "ខ្មែរ" : "EN"}
    </button>
  );
}
