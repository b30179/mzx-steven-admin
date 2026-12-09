"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { ui } from "@/lib/i18n";

type Principal = { username: string; display_name: string; roles: string[] };

export function CurrentUserBadge() {
  const { locale } = useLocale();
  const [principal, setPrincipal] = useState<Principal | null>(null);
  const [failed, setFailed] = useState(false);
  const roleLabels = useMemo<Record<string, string>>(() => ({
    operator: ui(locale, "業務操作員", "业务操作员"),
    approver: ui(locale, "審批人", "审批人"),
    admin: ui(locale, "管理員", "管理员"),
  }), [locale]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("current_user_unavailable");
        const payload = await response.json();
        if (active) setPrincipal(payload.data as Principal);
      })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);

  const roleText = principal?.roles.map((role) => roleLabels[role] ?? role).join(" / ") ?? "";
  if (!principal) return <span className="current-user-loading">{failed ? ui(locale, "已登入", "已登录") : ui(locale, "正在讀取使用者…", "正在读取用户…")}</span>;
  const displayName = principal.display_name || principal.username;
  const initials = Array.from(displayName).slice(0, 2).join("").toUpperCase();
  return <div className="current-user-badge" title={`${ui(locale, "使用者名稱", "用户名")}：${principal.username}`}>
    <span className="current-user-avatar" aria-hidden>{initials}</span>
    <span className="current-user-copy"><strong>{displayName}</strong><span>{roleText}</span></span>
  </div>;
}
