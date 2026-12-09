"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { defaultLocale, isLocale, localeStorageKey, translate, type Locale, type MessageKey } from "@/lib/i18n";

type LocaleContextValue = { locale: Locale; setLocale: (locale: Locale) => void; t: (key: MessageKey) => string };
const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const stored = window.localStorage.getItem(localeStorageKey);
      if (active && isLocale(stored)) setLocaleState(stored);
    }, 0);
    const stored = window.localStorage.getItem(localeStorageKey);
    if (!isLocale(stored)) {
      fetch("/api/auth/settings", { credentials: "same-origin", cache: "no-store" })
        .then(async (response) => response.ok ? response.json() : null)
        .then((payload) => { if (active && isLocale(payload?.data?.locale)) setLocaleState(payload.data.locale); })
        .catch(() => undefined);
    }
    return () => { active = false; window.clearTimeout(timer); };
  }, []);
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  const setLocale = useCallback((nextLocale: Locale) => {
    window.localStorage.setItem(localeStorageKey, nextLocale);
    setLocaleState(nextLocale);
  }, []);
  const value = useMemo<LocaleContextValue>(() => ({ locale, setLocale, t: (key) => translate(locale, key) }), [locale, setLocale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const value = useContext(LocaleContext);
  if (!value) throw new Error("useLocale must be used within LocaleProvider");
  return value;
}
