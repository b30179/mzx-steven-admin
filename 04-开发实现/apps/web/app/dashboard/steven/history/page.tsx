"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { StevenShell } from "@/components/steven/steven-shell";
import { auditActionCopy, fixedCopy, statusCopy, systemMessageCopy, ui } from "@/lib/i18n";

type History = {
  id: string;
  action: string;
  object_id: string;
  outcome: string;
  request_id: string | null;
  occurred_at: string;
  actor_display_name: string | null;
  actor_label: string | null;
};

function target(action: string, objectId: string) {
  if (action.startsWith("tender.")) return `/dashboard/steven/tenders/${objectId}`;
  if (action.startsWith("quote.")) return `/dashboard/steven/quotes/${objectId}`;
  if (action.startsWith("inventory.")) return `/dashboard/steven/inventory/${objectId}`;
  return "/dashboard/steven";
}

export default function HistoryPage() {
  const { locale, t } = useLocale();
  const [module, setModule] = useState("");
  const [records, setRecords] = useState<History[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const query = module ? `?module=${module}` : "";
    fetch(`/api/steven/history${query}`, { cache: "no-store" })
      .then(async (response) => ({ ok: response.ok, payload: await response.json().catch(() => null) }))
      .then(({ ok, payload }) => {
        if (!active) return;
        if (!ok) {
          setError(payload?.error?.message ?? "history_unavailable");
          return;
        }
        setError("");
        setRecords(payload.data);
      })
      .catch(() => {
        if (active) setError("history_unavailable");
      });
    return () => { active = false; };
  }, [module]);

  return (
    <StevenShell>
      <div className="dashboard-canvas feature-page">
        <header className="feature-header">
          <div>
            <p className="eyebrow">Steven · Audit Trail</p>
            <h1>{t("history")}</h1>
            <p>{ui(locale, "聚合 S1、S2、S3 的受控業務操作與 request_id。", "聚合 S1、S2、S3 的受控业务操作与 request_id。")}</p>
          </div>
          <label className="field-label feature-filter">
            {ui(locale, "模組", "模块")}
            <select value={module} onChange={(event) => setModule(event.target.value)}>
              <option value="">{t("allModules")}</option>
              <option value="s1">{t("s1")}</option>
              <option value="s2">{t("s2")}</option>
              <option value="s3">{t("s3")}</option>
            </select>
          </label>
        </header>
        {error && <p className="form-error">{systemMessageCopy(locale, error)}</p>}
        <div className="feature-list history-list">
          {records.map((record) => (
            <article key={record.id}>
              <span className={`outcome-pill ${record.outcome}`}>{statusCopy(locale, record.outcome)}</span>
              <div>
                <strong>{auditActionCopy(locale, record.action)}</strong>
                <span>{record.actor_display_name ?? record.actor_label ?? fixedCopy(locale, "系统")} · {new Date(record.occurred_at).toLocaleString(locale)}</span>
                <small>request_id: {record.request_id ?? "—"}</small>
              </div>
              <Link className="quote-link" href={target(record.action, record.object_id)}>{ui(locale, "查看事項", "查看事项")}</Link>
            </article>
          ))}
          {!records.length && !error && <div className="quote-empty">{t("noData")}</div>}
        </div>
      </div>
    </StevenShell>
  );
}
