"use client";

import { FormEvent, useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { StevenShell } from "@/components/steven/steven-shell";
import { securedFetch } from "@/lib/client-security";
import { systemMessageCopy, ui, type Locale } from "@/lib/i18n";

export default function SettingsPage() {
  const { locale, setLocale, t } = useLocale();
  const [displayName, setDisplayName] = useState("");
  const [selectedLocale, setSelectedLocale] = useState<Locale>(locale);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    fetch("/api/auth/settings", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload?.error?.message);
        setDisplayName(payload.data.display_name);
        setSelectedLocale(payload.data.locale);
      })
      .catch((cause: unknown) => setError(cause instanceof Error && cause.message ? cause.message : "settings_unavailable"));
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    const response = await securedFetch("/api/auth/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ display_name: displayName, locale: selectedLocale }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      setError(payload?.error?.message ?? "settings_update_failed");
      return;
    }
    const savedLocale = payload.data.locale as Locale;
    setLocale(savedLocale);
    setDisplayName(payload.data.display_name);
    setMessage(ui(savedLocale, "個人設定已儲存並寫入審計。", "个人设置已保存并写入审计。"));
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (newPassword !== confirmPassword) {
      setError(ui(locale, "兩次輸入的新密碼不一致。", "两次输入的新密码不一致。"));
      return;
    }
    const response = await securedFetch("/api/auth/change-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      setError(payload?.error?.message ?? "password_change_failed");
      return;
    }
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setMessage(ui(locale, "密碼已修改；其他 Session 已撤銷。", "密码已修改；其他 Session 已撤销。"));
  }

  return (
    <StevenShell>
      <div className="dashboard-canvas feature-page">
        <header className="feature-header">
          <div>
            <p className="eyebrow">Steven · Profile</p>
            <h1>{t("settings")}</h1>
            <p>{ui(locale, "語言與顯示名稱屬個人偏好；修改密碼需要驗證舊密碼。", "语言与显示名称属于个人偏好；修改密码需要验证旧密码。")}</p>
          </div>
        </header>
        {error && <p className="form-error">{systemMessageCopy(locale, error)}</p>}
        {message && <p className="success-banner">{message}</p>}
        <div className="settings-grid">
          <form className="quote-panel settings-form" onSubmit={save}>
            <h2>{ui(locale, "介面偏好", "界面偏好")}</h2>
            <label className="field-label">{t("displayName")}<input value={displayName} onChange={(event) => setDisplayName(event.target.value)} required /></label>
            <label className="field-label">{t("language")}<select value={selectedLocale} onChange={(event) => setSelectedLocale(event.target.value as Locale)}><option value="zh-TW">繁體中文</option><option value="zh-CN">{ui(locale, "簡體中文", "简体中文")}</option></select></label>
            <button className="primary-button" type="submit">{t("saveSettings")}</button>
          </form>
          <form className="quote-panel settings-form" onSubmit={changePassword}>
            <h2>{t("changePassword")}</h2>
            <label className="field-label">{t("oldPassword")}<input type="password" autoComplete="current-password" value={oldPassword} onChange={(event) => setOldPassword(event.target.value)} required /></label>
            <label className="field-label">{t("newPassword")}<input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={6} required /></label>
            <label className="field-label">{t("confirmPassword")}<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={6} required /></label>
            <button className="primary-button" type="submit">{t("changePassword")}</button>
          </form>
        </div>
      </div>
    </StevenShell>
  );
}
