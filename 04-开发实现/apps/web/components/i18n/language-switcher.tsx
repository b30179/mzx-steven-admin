"use client";

import { useLocale } from "@/components/i18n/locale-provider";

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useLocale();
  return <div className={`language-switcher ${compact ? "compact" : ""}`} aria-label={t("language")}>
    <button type="button" className={locale === "zh-TW" ? "active" : ""} onClick={() => setLocale("zh-TW")}>{t("traditional")}</button>
    <button type="button" className={locale === "zh-CN" ? "active" : ""} onClick={() => setLocale("zh-CN")}>{t("simplified")}</button>
  </div>;
}
