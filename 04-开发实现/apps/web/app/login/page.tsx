"use client";

import { LoginForm } from "@/components/auth/login-form";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useLocale } from "@/components/i18n/locale-provider";

export default function LoginPage() {
  const { t } = useLocale();
  return <main className="login-page"><div className="login-language"><LanguageSwitcher /></div><section className="login-card"><div className="brand-mark">S</div><p className="eyebrow">Steven · Local Demo</p><h1>{t("loginTitle")}</h1><p>{t("loginIntro")}</p><LoginForm /></section></main>;
}
