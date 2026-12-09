"use client";

import { useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { securedFetch } from "@/lib/client-security";

export function LogoutButton() {
  const { t } = useLocale();
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try { await securedFetch("/api/auth/logout", { method: "POST" }); } finally { window.location.assign("/login"); }
  }
  return <button className="secondary-button compact-button" type="button" disabled={busy} onClick={logout}>{t("logout")}</button>;
}
