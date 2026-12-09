"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { StevenShell } from "@/components/steven/steven-shell";
import { securedFetch } from "@/lib/client-security";
import { announceNotificationsChanged } from "@/lib/notifications";
import { fixedCopy, systemMessageCopy, ui } from "@/lib/i18n";

type Notification = {
  id: string;
  module: "s1" | "s2" | "s3";
  event_type: string;
  target_path: string;
  read_at: string | null;
  created_at: string;
  actor_display_name: string | null;
};

const eventLabels: Record<string, [string, string]> = {
  "tender.submit": ["文書已提交審批", "文书已提交审批"],
  "tender.approve": ["文書已批准", "文书已批准"],
  "tender.return": ["文書已退回", "文书已退回"],
  "quote.submit": ["比價已提交審批", "比价已提交审批"],
  "quote.approve": ["比價已批准", "比价已批准"],
  "quote.reject": ["比價已退回", "比价已退回"],
  "inventory.count.submit": ["盤點已提交審批", "盘点已提交审批"],
  "inventory.count.approve": ["盤點已批准", "盘点已批准"],
  "inventory.count.return": ["盤點已退回", "盘点已退回"],
};

export default function NotificationsPage() {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [records, setRecords] = useState<Notification[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<"unread" | "read">("unread");

  const load = useCallback(async () => {
    const response = await fetch("/api/steven/notifications", { cache: "no-store" });
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.error?.message ?? "notifications_unavailable");
    setError("");
    setRecords(payload.data);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/steven/notifications", { cache: "no-store" })
      .then(async (response) => ({ ok: response.ok, payload: await response.json().catch(() => null) }))
      .then(({ ok, payload }) => {
        if (!active) return;
        if (!ok) {
          setError(payload?.error?.message ?? "notifications_unavailable");
          return;
        }
        setRecords(payload.data);
      })
      .catch(() => { if (active) setError("notifications_unavailable"); });
    return () => { active = false; };
  }, []);

  async function markRead(id: string) {
    setNotice("");
    try {
      const response = await securedFetch(`/api/steven/notifications/${id}/read`, { method: "POST" });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? "notification_update_failed");
      setRecords((current) => current.map((record) => record.id === id
        ? { ...record, read_at: record.read_at ?? new Date().toISOString() }
        : record));
      setError("");
      announceNotificationsChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "notification_update_failed");
    }
  }

  async function markAll() {
    setNotice("");
    const unreadCount = records.filter((record) => !record.read_at).length;
    if (!unreadCount) {
      setError("");
      setNotice(ui(locale, "目前沒有未讀通知。", "目前没有未读通知。"));
      return;
    }
    setBusy(true);
    try {
      const response = await securedFetch("/api/steven/notifications/read-all", { method: "POST" });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? "notification_update_failed");
      const updated = Number(payload?.data?.updated ?? 0);
      const readAt = new Date().toISOString();
      setRecords((current) => current.map((record) => record.read_at ? record : { ...record, read_at: readAt }));
      await load();
      announceNotificationsChanged();
      setNotice(ui(locale, `已將 ${updated} 則通知標示為已讀。`, `已将 ${updated} 条通知标为已读。`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "notification_update_failed");
    } finally {
      setBusy(false);
    }
  }

  const unreadRecords = records.filter((record) => !record.read_at);
  const readRecords = records.filter((record) => Boolean(record.read_at));
  const visibleRecords = view === "unread" ? unreadRecords : readRecords;

  return <StevenShell><div className="dashboard-canvas feature-page">
    <header className="feature-header">
      <div>
        <p className="eyebrow">Steven · Notifications</p>
        <h1>{t("notifications")}</h1>
        <p>{ui(locale, "審批動作產生的個人通知；點擊後跳轉至對應事項。", "审批动作生成的个人通知；点击后跳转至对应事项。")}</p>
      </div>
      <div className="feature-filter">
        <button className={view === "unread" ? "primary-button" : "secondary-button"} type="button" aria-pressed={view === "unread"} onClick={() => setView("unread")}>
          {ui(locale, `未讀 (${unreadRecords.length})`, `未读 (${unreadRecords.length})`)}
        </button>
        <button className={view === "read" ? "primary-button" : "secondary-button"} type="button" aria-pressed={view === "read"} onClick={() => setView("read")}>
          {ui(locale, `已讀歷史 (${readRecords.length})`, `已读历史 (${readRecords.length})`)}
        </button>
        <button className="secondary-button" type="button" disabled={busy} onClick={markAll}>
          {busy ? ui(locale, "處理中…", "处理中…") : t("markAllRead")}
        </button>
      </div>
    </header>
    {error && <p className="form-error" role="alert">{systemMessageCopy(locale, error)}</p>}
    {notice && <p className="success-banner" aria-live="polite">{notice}</p>}
    <div className="feature-list">
      {visibleRecords.map((record) => <article className={record.read_at ? "" : "is-unread"} key={record.id}>
        <span className="module-pill">{record.module.toUpperCase()}</span>
        <div>
          <strong>{eventLabels[record.event_type] ? ui(locale, eventLabels[record.event_type][0], eventLabels[record.event_type][1]) : fixedCopy(locale, record.event_type)}</strong>
          <span>{record.actor_display_name ?? fixedCopy(locale, "系统")} · {new Date(record.created_at).toLocaleString(locale)}</span>
        </div>
        <Link className="quote-link" href={record.target_path} onClick={async (event) => {
          event.preventDefault();
          await markRead(record.id);
          router.push(record.target_path);
        }}>{ui(locale, "開啟", "打开")}</Link>
      </article>)}
      {!visibleRecords.length && !error && <div className="quote-empty">{view === "unread"
        ? ui(locale, "目前沒有未讀通知。", "目前没有未读通知。")
        : ui(locale, "尚無已讀通知。", "尚无已读通知。")}</div>}
    </div>
  </div></StevenShell>;
}
