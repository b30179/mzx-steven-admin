"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { securedFetch } from "@/lib/client-security";
import { systemMessageCopy, ui } from "@/lib/i18n";
import type { TenderTemplate } from "@/lib/steven-tenders-adapter";

type PreviewResult = {
  template_id: string;
  template_name: string;
  document_type: string;
  html: string;
  unresolved_variables: string[];
};

export type TenderPreviewDraft = {
  title?: string;
  document_number?: string;
  subject?: string;
  generated_date?: string;
  deadline_date?: string;
  budget_min?: string | number;
  budget_max?: string | number;
  currency?: string;
  location?: string;
  controlled_clauses?: string;
  supplier_names?: string[] | string;
};

type Props = {
  templates: TenderTemplate[];
  templateId: string;
  draft: TenderPreviewDraft;
  onTemplateChange: (templateId: string) => void;
  tenderId?: string;
  compact?: boolean;
  unresolvedMode?: "blocking" | "pending-scan";
};

function normalizedDraft(draft: TenderPreviewDraft) {
  const result: Record<string, unknown> = {};
  for (const field of ["title", "document_number", "subject", "generated_date", "deadline_date", "currency", "location", "controlled_clauses"] as const) {
    const value = draft[field]?.trim();
    if (value) result[field] = value;
  }
  for (const field of ["budget_min", "budget_max"] as const) {
    const raw = draft[field];
    if (raw === "" || raw === undefined) continue;
    const value = Number(raw);
    if (Number.isFinite(value) && value >= 0) result[field] = value;
  }
  const suppliers = Array.isArray(draft.supplier_names)
    ? draft.supplier_names
    : String(draft.supplier_names ?? "").split(/\r?\n/);
  const cleanedSuppliers = suppliers.map((value) => value.trim()).filter(Boolean);
  if (cleanedSuppliers.length) result.supplier_names = cleanedSuppliers;
  return result;
}

export function TenderTemplateLivePreview({
  templates,
  templateId,
  draft,
  onTemplateChange,
  tenderId,
  compact = false,
  unresolvedMode = "blocking",
}: Props) {
  const { locale } = useLocale();
  const label = (traditional: string, simplified: string) => ui(locale, traditional, simplified);
  const serializedDraft = useMemo(() => JSON.stringify(normalizedDraft(draft)), [draft]);
  const previewFailureMessage = label("範本預覽失敗。", "模板预览失败。");
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const activePreview = preview?.template_id === templateId ? preview : null;

  useEffect(() => {
    if (!templateId) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const query = tenderId ? `?tender_id=${encodeURIComponent(tenderId)}` : "";
        const response = await securedFetch(`/api/steven/tender-templates/${templateId}/preview${query}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: serializedDraft,
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) throw new Error(payload?.error?.message ?? previewFailureMessage);
        setPreview(payload.data as PreviewResult);
      } catch (caught) {
        if (controller.signal.aborted) return;
        setPreview(null);
        setError(caught instanceof Error ? caught.message : previewFailureMessage);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [previewFailureMessage, serializedDraft, templateId, tenderId]);

  return <section className={`tender-live-preview ${compact ? "compact" : ""}`}>
    <label className="field-label">
      {label("範本格式", "模板格式")}
      <select value={templateId} onChange={(event) => onTemplateChange(event.target.value)}>
        {templates.map((template) => <option key={template.id} value={template.id}>{template.name} · {template.document_type}</option>)}
      </select>
    </label>
    <div className="tender-live-preview-heading">
      <strong>{label("即時效果預覽", "实时效果预览")}</strong>
      <span>{loading ? label("更新中…", "更新中…") : activePreview?.template_name ?? label("請選擇範本", "请选择模板")}</span>
    </div>
    {error && <p className="form-error" role="alert">{systemMessageCopy(locale, error)}</p>}
    {activePreview?.unresolved_variables.length ? <div className={unresolvedMode === "pending-scan" ? "template-preview-pending" : "quote-blocker compact-blocker"}>
      <strong>{unresolvedMode === "pending-scan"
        ? label("等待掃描後填入範本變數", "等待扫描后填入模板变量")
        : label("此範本仍有未替換變數", "此模板仍有未替换变量")}</strong>
      <span>{activePreview.unresolved_variables.join("、")}</span>
    </div> : null}
    <article
      className="template-preview-paper tender-live-preview-paper"
      aria-live="polite"
      dangerouslySetInnerHTML={{ __html: activePreview?.html ?? label("填寫資料後會在此即時顯示套版效果。", "填写数据后会在此实时显示套版效果。") }}
    />
  </section>;
}
