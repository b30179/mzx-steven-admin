"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { CurrentUserBadge } from "@/components/auth/current-user-badge";
import { LogoutButton } from "@/components/auth/logout-button";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useLocale } from "@/components/i18n/locale-provider";
import { NotificationBell } from "@/components/steven/notification-bell";
import { OnboardingGuide } from "@/components/steven/onboarding-guide";
import { fixedCopy } from "@/lib/i18n";

const entries = [
  ["overview", "/dashboard/steven", "⌂"], ["tenders", "/dashboard/steven/tenders", "▤"],
  ["quotes", "/dashboard/steven/quotes", "⇄"], ["inventory", "/dashboard/steven/inventory", "▦"],
  ["notifications", "/dashboard/steven/notifications", "◉"], ["history", "/dashboard/steven/history", "◷"],
  ["settings", "/dashboard/steven/settings", "⚙"],
] as const;

export function StevenShell({ children, status = "本机 PostgreSQL · HTTPS" }: { children: React.ReactNode; status?: string }) {
  const pathname = usePathname();
  const { locale, t } = useLocale();
  const [showGuide, setShowGuide] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!window.localStorage.getItem("steven:onboarding:v1")) setShowGuide(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  function closeGuide() {
    window.localStorage.setItem("steven:onboarding:v1", "completed");
    setShowGuide(false);
  }
  return <div className="steven-app-shell">
    <aside className="steven-sidebar" aria-label={t("workspace")}>
      <div className="brand"><div className="brand-mark">S</div><div><strong>Steven</strong><span>{t("workspace")}</span></div></div>
      <p className="nav-label">{t("workspace")}</p>
      <nav><ul>{entries.map(([key, href, icon]) => {
        const active = href === "/dashboard/steven" ? pathname === href : pathname.startsWith(href);
        return <li key={href}><Link className={`nav-item ${active ? "active" : ""}`} href={href}><span aria-hidden>{icon}</span>{t(key)}</Link></li>;
      })}</ul></nav>
      <div className="sidebar-foot"><div><span className="presence-dot" />{t("demoBoundary")}</div><div className="sidebar-help-row"><button className="sidebar-help-button" type="button" aria-label={t("helpGuide")} title={t("helpGuide")} onClick={() => setShowGuide(true)}>?</button><LanguageSwitcher compact /></div></div>
    </aside>
    <main className="dashboard-main">
      <div className="topbar"><span className="topbar-context">{fixedCopy(locale, status)}</span><div><NotificationBell /><CurrentUserBadge /><LogoutButton /></div></div>
      {children}
    </main>
    <OnboardingGuide open={showGuide} onClose={closeGuide} />
  </div>;
}
