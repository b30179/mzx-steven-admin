"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { securedFetch } from "@/lib/client-security";
import { statusCopy, systemMessageCopy, ui } from "@/lib/i18n";
import type { TenderJob } from "@/lib/steven-tenders-adapter";

type Decision = "accepted" | "ignored";

type Issue = {
  issue_id: string;
  category: string;
  severity: "error" | "warning" | "info";
  field_path: string;
  location: string;
  original_text: string;
  suggested_text: string;
  explanation: string;
};

type AppliedReplacement = {
  original_text: string;
  replacement_text: string;
  draft_sha256: string;
};

type Candidate = {
  id: string;
  status: string;
  provider: string;
  model: string;
  candidate_json: {
    issues: Issue[];
    summary: { error: number; warning: number; info: number; total: number };
  };
  human_revision_json: {
    decisions?: Record<string, Decision>;
    applied_replacements?: Record<string, AppliedReplacement>;
  } | null;
  warnings: string[];
  created_at: string;
};

type AiReviewPanelProps = {
  tenderId: string;
  hasDraft: boolean;
  onTenderUpdated: (tender: TenderJob) => void;
};

export function AiReviewPanel({ tenderId, hasDraft, onTenderUpdated }: AiReviewPanelProps) {
  const { locale, t } = useLocale();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replacementDrafts, setReplacementDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [busyIssueId, setBusyIssueId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  const applyCandidates = useCallback((records: Candidate[], preferredId?: string) => {
    setCandidates(records);
    setSelectedId((current) => preferredId ?? current ?? records[0]?.id ?? null);
  }, []);

  const load = useCallback(async (preferredId?: string) => {
    const response = await fetch(`/api/steven/tenders/${tenderId}/proofreading`, { cache: "no-store" });
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.error?.message ?? "proofreading_unavailable");
    applyCandidates(payload.data, preferredId);
  }, [applyCandidates, tenderId]);

  useEffect(() => {
    let active = true;
    fetch(`/api/steven/tenders/${tenderId}/proofreading`, { cache: "no-store" })
      .then(async (response) => ({ ok: response.ok, payload: await response.json().catch(() => null) }))
      .then(({ ok, payload }) => {
        if (!active) return;
        if (!ok) {
          setMessage({ tone: "error", text: payload?.error?.message ?? "proofreading_unavailable" });
          return;
        }
        applyCandidates(payload.data);
      })
      .catch(() => {
        if (active) setMessage({ tone: "error", text: "proofreading_unavailable" });
      });
    return () => {
      active = false;
    };
  }, [applyCandidates, tenderId]);

  const selected = useMemo(
    () => candidates.find((item) => item.id === selectedId) ?? candidates[0] ?? null,
    [candidates, selectedId],
  );
  const decisions = selected?.human_revision_json?.decisions ?? {};
  const appliedReplacements = selected?.human_revision_json?.applied_replacements ?? {};

  function replacementKey(candidateId: string, issueId: string) {
    return `${candidateId}:${issueId}`;
  }

  function replacementValue(issue: Issue) {
    if (!selected) return issue.suggested_text;
    const key = replacementKey(selected.id, issue.issue_id);
    return replacementDrafts[key] ?? appliedReplacements[issue.issue_id]?.replacement_text ?? issue.suggested_text;
  }

  async function start() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await securedFetch(`/api/steven/tenders/${tenderId}/proofreading`, { method: "POST" });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error?.message ?? ui(locale, "AI 校對失敗。", "AI 校对失败。"));
      }
      await load(payload.data.id);
      setMessage({ tone: "success", text: ui(locale, "AI 候選已建立；請逐條人工覆核。", "AI 候选已建立；请逐条人工复核。") });
    } catch (cause) {
      setMessage({ tone: "error", text: cause instanceof Error ? cause.message : "proofreading_unavailable" });
    } finally {
      setBusy(false);
    }
  }

  async function applyIssue(issue: Issue) {
    if (!selected) return;
    setBusyIssueId(issue.issue_id);
    setMessage(null);
    try {
      const response = await securedFetch(
        `/api/steven/tenders/${tenderId}/proofreading/${selected.id}/issues/${issue.issue_id}/apply`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ replacement_text: replacementValue(issue) }),
        },
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? "proofreading_apply_failed");
      onTenderUpdated(payload.data.tender);
      await load(selected.id);
      setMessage({
        tone: "success",
        text: ui(
          locale,
          "建議已寫入目前草稿；請繼續人工覆核，未解決標記仍會阻斷提交。",
          "建议已写入当前草稿；请继续人工复核，未解决标记仍会阻断提交。",
        ),
      });
    } catch (cause) {
      setMessage({ tone: "error", text: cause instanceof Error ? cause.message : "proofreading_apply_failed" });
    } finally {
      setBusyIssueId(null);
    }
  }

  async function ignore(issueId: string) {
    if (!selected) return;
    setBusyIssueId(issueId);
    setMessage(null);
    try {
      const next = { ...decisions, [issueId]: "ignored" as const };
      const response = await securedFetch(`/api/steven/tenders/${tenderId}/proofreading/${selected.id}/review`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decisions: next }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? "review_failed");
      await load(selected.id);
    } catch (cause) {
      setMessage({ tone: "error", text: cause instanceof Error ? cause.message : "review_failed" });
    } finally {
      setBusyIssueId(null);
    }
  }

  async function confirm() {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await securedFetch(`/api/steven/tenders/${tenderId}/proofreading/${selected.id}/confirm`, { method: "POST" });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? "confirm_failed");
      await load(selected.id);
      setMessage({
        tone: "success",
        text: ui(
          locale,
          "人工覆核已確認；已接受的建議已寫入草稿，忽略項目未寫入，審批與匯出仍由人工流程決定。",
          "人工复核已确认；已接受的建议已写入草稿，忽略项目未写入，审批与导出仍由人工流程决定。",
        ),
      });
    } catch (cause) {
      setMessage({ tone: "error", text: cause instanceof Error ? cause.message : "confirm_failed" });
    } finally {
      setBusy(false);
    }
  }

  const issues = selected?.candidate_json.issues ?? [];
  const complete = issues.every((issue) => Boolean(decisions[issue.issue_id]));

  return <section className="quote-panel ai-review-panel">
    <div className="panel-heading">
      <div><p className="eyebrow">DeepSeek · needs_review</p><h2>{t("aiProofreading")}</h2></div>
      <button className="secondary-button" type="button" disabled={busy || !hasDraft} onClick={start}>{busy ? t("loading") : t("startProofreading")}</button>
    </div>
    <p className="form-note">{ui(locale, "僅傳送脫敏草稿，檢查術語、格式、語法與未替換變數。接受前可調整替換內容；AI 不決定供應商、預算、審批或匯出。", "仅发送脱敏草稿，检查术语、格式、语法与未替换变量。接受前可调整替换内容；AI 不决定供应商、预算、审批或导出。")}</p>
    {!hasDraft && <div className="ai-disabled">{ui(locale, "請先生成草稿。", "请先生成草稿。")}</div>}
    {message && <p className={message.tone === "error" ? "form-error" : "success-banner"}>{systemMessageCopy(locale, message.text)}</p>}
    {candidates.length > 1 && <label className="field-label">{ui(locale, "校對批次", "校对批次")}<select value={selected?.id ?? ""} onChange={(event) => setSelectedId(event.target.value)}>{candidates.map((item) => <option key={item.id} value={item.id}>{new Date(item.created_at).toLocaleString(locale)} · {item.provider} · {statusCopy(locale, item.status)}</option>)}</select></label>}
    {selected && <>
      <div className="ai-review-summary"><span>{statusCopy(locale, "error")} {selected.candidate_json.summary.error}</span><span>{statusCopy(locale, "warning")} {selected.candidate_json.summary.warning}</span><span>{statusCopy(locale, "info")} {selected.candidate_json.summary.info}</span><strong>{statusCopy(locale, selected.status)}</strong></div>
      <div className="ai-issue-list">
        {issues.map((issue) => {
          const applied = Boolean(appliedReplacements[issue.issue_id]);
          const issueBusy = busyIssueId === issue.issue_id;
          const locked = selected.status !== "needs_review" || applied;
          return <article className={`ai-issue ${issue.severity}`} key={issue.issue_id}>
            <div className="ai-issue-heading"><span>{statusCopy(locale, issue.severity)}</span><strong>{issue.location || issue.field_path}</strong></div>
            <dl>
              <div><dt>{ui(locale, "原文", "原文")}</dt><dd>{issue.original_text || "—"}</dd></div>
              <div><dt>{ui(locale, "AI 建議", "AI 建议")}</dt><dd>{issue.suggested_text || "—"}</dd></div>
            </dl>
            <label className="field-label ai-replacement-field">
              {ui(locale, "人工確認後寫入草稿的內容", "人工确认后写入草稿的内容")}
              <textarea
                value={replacementValue(issue)}
                disabled={locked}
                onChange={(event) => {
                  if (!selected) return;
                  const key = replacementKey(selected.id, issue.issue_id);
                  setReplacementDrafts((current) => ({ ...current, [key]: event.target.value }));
                }}
              />
            </label>
            <p>{issue.explanation}</p>
            {applied && <p className="success-banner">{ui(locale, "已套用到目前草稿。", "已应用到当前草稿。")}</p>}
            <div className="ai-decision-actions">
              <button className={applied ? "primary-button" : "secondary-button"} disabled={locked || issueBusy} onClick={() => void applyIssue(issue)}>{issueBusy ? t("loading") : applied ? (ui(locale, "已接受並套用", "已接受并应用")) : t("accept")}</button>
              <button className={decisions[issue.issue_id] === "ignored" ? "primary-button" : "secondary-button"} disabled={selected.status !== "needs_review" || applied || issueBusy} onClick={() => void ignore(issue.issue_id)}>{t("ignore")}</button>
            </div>
          </article>;
        })}
        {!issues.length && <div className="quote-empty">{ui(locale, "未發現問題；仍需人工確認。", "未发现问题；仍需人工确认。")}</div>}
      </div>
      <button className="primary-button" type="button" disabled={busy || Boolean(busyIssueId) || selected.status !== "needs_review" || !complete} onClick={confirm}>{t("confirmReview")}</button>
    </>}
  </section>;
}