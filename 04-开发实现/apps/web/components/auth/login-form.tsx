"use client";

import { FormEvent, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { systemMessageCopy, ui } from "@/lib/i18n";

export function LoginForm() {
  const { t, locale } = useLocale();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const response = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username, password }) });
    const payload = await response.json(); setBusy(false);
    if (!response.ok) { setError(payload?.error?.message ?? ui(locale, "登入失敗。請聯絡管理員確認帳戶狀態。", "登录失败。请联系管理员确认账户状态。")); return; }
    window.location.assign("/dashboard/steven");
  }
  return <form className="login-form" onSubmit={submit}>
    <label>{t("username")}<input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required /></label>
    <label>{t("password")}<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
    {error && <p className="form-error" role="alert">{systemMessageCopy(locale, error)}</p>}
    <button className="primary-button" disabled={busy} type="submit">{busy ? t("loggingIn") : t("login")}</button>
    <p className="login-note">{t("sessionNote")}</p>
  </form>;
}
