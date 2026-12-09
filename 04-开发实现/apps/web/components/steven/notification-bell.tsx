"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { notificationsChangedEvent } from "@/lib/notifications";

export function NotificationBell() {
  const { t } = useLocale();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    const load = () => fetch("/api/steven/notifications/unread-count", { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((payload) => { if (active) setCount(Number(payload?.data?.count ?? 0)); })
      .catch(() => undefined);
    const handleChanged = () => { void load(); };
    void load();
    const timer = window.setInterval(load, 30000);
    window.addEventListener(notificationsChangedEvent, handleChanged);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener(notificationsChangedEvent, handleChanged);
    };
  }, []);
  return <Link className="notification-bell" href="/dashboard/steven/notifications" aria-label={`${t("unreadNotifications")}：${count}`}>
    <span aria-hidden>◌</span>{count > 0 && <strong>{count > 99 ? "99+" : count}</strong>}
  </Link>;
}
