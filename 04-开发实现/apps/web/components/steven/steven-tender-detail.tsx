"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AiReviewPanel } from "@/components/steven/ai-review-panel";
import { ImageScanUpload, type UploadedScanDocument } from "@/components/steven/image-scan-upload";
import { TenderTemplateLivePreview } from "@/components/steven/tender-template-live-preview";
import { useLocale } from "@/components/i18n/locale-provider";
import { securedFetch } from "@/lib/client-security";
import { auditActionCopy, statusCopy, systemMessageCopy, ui } from "@/lib/i18n";
import type { TenderJob, TenderScanCandidate, TenderScanRevision, TenderTemplate, TenderVersion } from "@/lib/steven-tenders-adapter";

type AuditEvent = {
  id: string;
  actor: string;
  action: string;
  timestamp: string;
  request_id: string | null;
  before_after: Record<string, unknown>;
};

type TemplatePreview = {
  template_id: string;
  template_name: string;
  document_type: string;
  html: string;
  unresolved_variables: string[];
};

const scanFieldLabels: Record<Exclude<keyof TenderScanRevision, "uncertain_fields">, [string, string]> = {
  title: ["標題", "标题"],
  document_number: ["文書編號", "文书编号"],
  subject: ["事項名稱", "事项名称"],
  generated_date: ["生成日期", "生成日期"],
  deadline_date: ["截止日期", "截止日期"],
  budget_min: ["預算下限", "预算下限"],
  budget_max: ["預算上限", "预算上限"],
  location: ["地點", "地点"],
  supplier_names: ["供應商列表", "供应商列表"],
  controlled_clauses: ["受控條款", "受控条款"],
};

function normalizeScanRevision(candidate: TenderScanCandidate): TenderScanRevision {
  const source = candidate.human_revision_json ?? candidate.candidate_json;
  return {
    title: String(source.title ?? ""),
    document_number: String(source.document_number ?? ""),
    subject: String(source.subject ?? ""),
    generated_date: String(source.generated_date ?? ""),
    deadline_date: String(source.deadline_date ?? ""),
    budget_min: String(source.budget_min ?? ""),
    budget_max: String(source.budget_max ?? ""),
    location: String(source.location ?? ""),
    supplier_names: Array.isArray(source.supplier_names) ? source.supplier_names.map(String) : [],
    controlled_clauses: String(source.controlled_clauses ?? ""),
    uncertain_fields: Array.isArray(source.uncertain_fields) ? source.uncertain_fields.map(String) : [],
  };
}

const statusLabels: Record<string, [string, string]> = {
  draft: ["草稿", "草稿"],
  draft_error: ["草稿錯誤", "草稿错误"],
  submitted: ["待審批", "待审批"],
  approved: ["已批准", "已批准"],
  returned: ["已退回", "已退回"],
};

function tenderRevisionForm(tender: TenderJob) {
  return {
    template_id: tender.template_id,
    title: tender.title,
    document_number: tender.document_number,
    subject: tender.subject,
    generated_date: tender.generated_date,
    deadline_date: tender.deadline_date,
    budget_min: tender.budget_min,
    budget_max: tender.budget_max,
    location: tender.location,
    controlled_clauses: tender.controlled_clauses,
    rendered_body: tender.rendered_body ?? "",
    supplier_names: tender.suppliers.map((supplier) => supplier.supplier_name).join("\n"),
  };
}

export function StevenTenderDetail({
  initialTender,
  canExport,
  autoOpenScan = false,
  initialScanCandidate = null,
}: {
  initialTender: TenderJob;
  canExport: boolean | null;
  autoOpenScan?: boolean;
  initialScanCandidate?: TenderScanCandidate | null;
}) {
  const { locale } = useLocale();
  const label = (traditional: string, simplified: string) => ui(locale, traditional, simplified);
  const exportHandoff = label(
    "已批准。請登出並切回有匯出權限的操作員，重新開啟此文書後生成正式 Word。",
    "已批准。请退出并切回有导出权限的操作员，重新打开此文书后生成正式 Word。",
  );
  const [tender, setTender] = useState(initialTender);
  const [editOpen, setEditOpen] = useState(false);
  const [decision, setDecision] = useState<"approve" | "return" | null>(null);
  const [opinion, setOpinion] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [audits, setAudits] = useState<AuditEvent[]>([]);
  const [auditOpen, setAuditOpen] = useState(false);
  const [batchSupplierIds, setBatchSupplierIds] = useState<string[]>([]);
  const [form, setForm] = useState(() => tenderRevisionForm(initialTender));
  const [bodyDirty, setBodyDirty] = useState(false);
  const [scanOpen, setScanOpen] = useState(() => autoOpenScan && ["draft", "draft_error", "returned"].includes(initialTender.status));
  const [scanCandidate, setScanCandidate] = useState<TenderScanCandidate | null>(initialScanCandidate);
  const [scanRevision, setScanRevision] = useState<TenderScanRevision | null>(() => initialScanCandidate ? normalizeScanRevision(initialScanCandidate) : null);
  const [scanTemplateId, setScanTemplateId] = useState(initialTender.template_id);
  const [templates, setTemplates] = useState<TenderTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState(initialTender.template_id);
  const [templatePreview, setTemplatePreview] = useState<TemplatePreview | null>(null);
  const [templatePreviewOpen, setTemplatePreviewOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/steven/tender-templates", { cache: "no-store" })
      .then((response) => response.json().then((payload) => ({ response, payload })))
      .then(({ response, payload }) => {
        if (active && response.ok) setTemplates(payload.data ?? []);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  function commitTender(nextTender: TenderJob) {
    setTender(nextTender);
    setForm(tenderRevisionForm(nextTender));
    setSelectedTemplateId(nextTender.template_id);
    setBodyDirty(false);
  }

  function openRevision() {
    setForm(tenderRevisionForm(tender));
    setBodyDirty(false);
    setMessage(null);
    setEditOpen(true);
  }

  function cancelRevision() {
    setForm(tenderRevisionForm(tender));
    setBodyDirty(false);
    setEditOpen(false);
  }

  function update(field: keyof ReturnType<typeof tenderRevisionForm>, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    if (field === "rendered_body") setBodyDirty(true);
  }

  function changeRevisionTemplate(templateId: string) {
    setForm((current) => ({ ...current, template_id: templateId, rendered_body: "" }));
    setBodyDirty(false);
  }

  function openScan() {
    setScanTemplateId(tender.template_id);
    setScanCandidate(null);
    setScanRevision(null);
    setMessage(null);
    setScanOpen(true);
  }

  function closeScan() {
    setScanOpen(false);
    setScanCandidate(null);
    setScanRevision(null);
    setScanTemplateId(tender.template_id);
  }

  async function parseResponse(response: Response) {
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      setMessage({ tone: "error", text: payload?.error?.message ?? label("操作失敗。", "操作失败。") });
      return null;
    }
    return payload.data;
  }

  async function post(path: string, body?: unknown) {
    setBusy(true);
    setMessage(null);
    const response = await securedFetch(`/api/steven/tenders/${tender.id}/${path}`, {
      method: "POST",
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await parseResponse(response);
    setBusy(false);
    if (data?.tender) commitTender(data.tender);
    else if (data?.id === tender.id) commitTender(data);
    return data;
  }

  async function saveRevision() {
    if (bodyDirty && !form.rendered_body.trim()) {
      setMessage({ tone: "error", text: label("草稿正文不可為空；如需重建，請取消後使用「生成草稿」。", "草稿正文不可为空；如需重建，请取消后使用“生成草稿”。") });
      return;
    }
    setBusy(true);
    setMessage(null);
    const { rendered_body: renderedBody, ...controlledFields } = form;
    const response = await securedFetch(`/api/steven/tenders/${tender.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...controlledFields,
        ...(bodyDirty ? { rendered_body: renderedBody } : {}),
        budget_min: Number(form.budget_min),
        budget_max: Number(form.budget_max),
        supplier_names: form.supplier_names.split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
      }),
    });
    const data = await parseResponse(response);
    setBusy(false);
    if (data) {
      commitTender(data);
      setEditOpen(false);
      setMessage({ tone: "success", text: label("人工修訂已儲存；審批狀態已按規則重設。", "人工修订已保存；审批状态已按规则重置。") });
    }
  }

  async function preview() {
    const data = await post("preview");
    if (data) {
      commitTender(data.tender);
      setMessage({
        tone: data.valid ? "success" : "error",
        text: data.valid ? label("草稿已重新生成，可下載人工覆核。", "草稿已重新生成，可下载人工复核。") : `${label("存在未替換變數", "存在未替换变量")}：${data.unresolved_variables.join("、")}`,
      });
    }
  }

  async function submit() {
    const data = await post("submit");
    if (data) setMessage({ tone: "success", text: label("已提交審批；系統不會自動批准。", "已提交审批；系统不会自动批准。") });
  }

  async function decide() {
    if (decision === "return" && !opinion.trim()) {
      setMessage({ tone: "error", text: label("退回必須填寫意見。", "退回必须填写意见。") });
      return;
    }
    const data = await post(decision === "approve" ? "approve" : "return", { opinion });
    if (data) {
      setDecision(null);
      setOpinion("");
      setMessage({
        tone: "success",
        text: decision === "approve"
          ? (canExport ? label("已批准。可生成正式 Word 新版本。", "已批准。可生成正式 Word 新版本。") : exportHandoff)
          : label("已退回修訂。", "已退回修订。"),
      });
    }
  }

  async function exportWord() {
    const data = await post("export");
    if (data) {
      commitTender(data.tender);
      setMessage({ tone: "success", text: `正式 Word v${data.version.version_number} ${label("已生成，歷史版本未覆蓋。", "已生成，历史版本未覆盖。")}` });
    }
  }

  async function deleteTender() {
    if (!window.confirm(label(`確定刪除文書事項「${tender.title}」？此操作不可復原。`, `确定删除文书事项“${tender.title}”？此操作不可恢复。`))) return;
    setBusy(true);
    setMessage(null);
    const response = await securedFetch(`/api/steven/tenders/${tender.id}`, { method: "DELETE" });
    const data = await parseResponse(response);
    setBusy(false);
    if (data) window.location.href = "/dashboard/steven/tenders";
  }

  function toggleBatchSupplier(supplierId: string) {
    setBatchSupplierIds((current) => current.includes(supplierId)
      ? current.filter((value) => value !== supplierId)
      : [...current, supplierId]);
  }

  async function batchExportWord() {
    if (batchSupplierIds.length < 2) {
      setMessage({ tone: "error", text: label("批量匯出必須選擇至少 2 名供應商。", "批量导出必须选择至少 2 名供应商。") });
      return;
    }
    const data = await post("batch-export", { supplier_ids: batchSupplierIds });
    if (data) {
      commitTender(data.tender);
      setMessage({
        tone: "success",
        text: `${label("批次", "批次")} ${data.batch_id.slice(0, 8)} ${label("已生成", "已生成")} ${data.versions.length} ${label("份供應商獨立 Word。", "份供应商独立 Word。")}`,
      });
    }
  }

  async function createTenderScanCandidate(document: UploadedScanDocument) {
    setBusy(true);
    setMessage(null);
    const response = await securedFetch(`/api/steven/tenders/${tender.id}/scan`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ source_file_id: document.id }),
    });
    const data = await parseResponse(response);
    setBusy(false);
    if (data) {
      setScanCandidate(data);
      setScanRevision(normalizeScanRevision(data));
      setMessage({ tone: "success", text: label("掃描完成；請逐欄人工確認後再寫入文書。", "扫描完成；请逐字段人工确认后再写入文书。") });
    }
  }

  function updateScanRevision(field: Exclude<keyof TenderScanRevision, "uncertain_fields">, value: string | string[]) {
    setScanRevision((current) => current ? {
      ...current,
      [field]: value,
      uncertain_fields: current.uncertain_fields.filter((item) => item !== field),
    } : current);
  }

  async function saveScanCandidateRevision() {
    if (!scanCandidate || !scanRevision) return null;
    setBusy(true);
    setMessage(null);
    const response = await securedFetch(`/api/steven/tenders/${tender.id}/scan-candidates/${scanCandidate.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ revision: scanRevision }),
    });
    const data = await parseResponse(response);
    setBusy(false);
    if (data) {
      setScanCandidate(data);
      setScanRevision(normalizeScanRevision(data));
    }
    return data;
  }

  async function confirmTenderScanCandidate() {
    const saved = await saveScanCandidateRevision();
    if (!saved || !scanCandidate) return;
    setBusy(true);
    const response = await securedFetch(`/api/steven/tenders/${tender.id}/scan-candidates/${scanCandidate.id}/confirm`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ template_id: scanTemplateId }),
    });
    const data = await parseResponse(response);
    setBusy(false);
    if (data) {
      commitTender(data.tender);
      closeScan();
      const proofreadingText = data.proofreading?.status === "needs_review"
        ? label("已寫入受控欄位，並建立 AI 校對待覆核候選。", "已写入受控字段，并创建 AI 校对待复核候选。")
        : label("已寫入受控欄位；AI 校對啟動失敗，未偽裝成功。", "已写入受控字段；AI 校对启动失败，未伪装成功。");
      setMessage({ tone: data.proofreading?.status === "needs_review" ? "success" : "error", text: proofreadingText });
    }
  }

  async function loadTemplatePreview(templateId = selectedTemplateId) {
    if (!templateId) return;
    setBusy(true);
    setMessage(null);
    const response = await fetch(`/api/steven/tender-templates/${templateId}/preview?tender_id=${tender.id}`, { cache: "no-store" });
    const data = await parseResponse(response);
    setBusy(false);
    if (data) setTemplatePreview(data);
  }

  async function openTemplatePreview() {
    setTemplatePreviewOpen(true);
    await loadTemplatePreview(selectedTemplateId);
  }

  async function loadAudits() {
    const response = await fetch(`/api/steven/tenders/${tender.id}/audit-events`, { cache: "no-store" });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      setMessage({ tone: "error", text: payload?.error?.message ?? label("審計記錄載入失敗。", "审计记录载入失败。") });
      return;
    }
    setAudits(payload.data);
    setAuditOpen(true);
  }

  const editable = ["draft", "draft_error", "returned"].includes(tender.status);
  return <div className="quote-page tender-page">
    <header className="quote-detail-header">
      <div>
        <Link className="quote-back" href="/dashboard/steven/tenders">{label("← 返回文書事項", "← 返回文书事项")}</Link>
        <p className="eyebrow">Steven · S1 · {tender.is_demo ? label("脫敏演示", "脱敏演示") : label("人工錄入", "人工录入")}</p>
        <h1>{tender.title}</h1>
        <p>{tender.document_number} · {tender.subject}</p>
      </div>
      <div className="quote-actions">
        <span className={`quote-badge tender-status-${tender.status}`}>{label(...(statusLabels[tender.status] ?? [tender.status, tender.status]))}</span>
        <button className="secondary-button" type="button" disabled={!editable || busy} onClick={openScan}>{label("掃描導入", "扫描导入")}</button>
        <button className="secondary-button" type="button" disabled={busy} onClick={openTemplatePreview}>{label("範本即時預覽", "模板实时预览")}</button>
        <button className="secondary-button" type="button" disabled={!editable} onClick={openRevision}>{label("人工修訂", "人工修订")}</button>
        <button className="secondary-button" type="button" disabled={!editable || busy} onClick={preview}>{label("生成草稿", "生成草稿")}</button>
        <a className={`secondary-button tender-download ${!editable ? "disabled-link" : ""}`} aria-disabled={!editable} href={editable ? `/api/steven/tenders/${tender.id}/draft.docx` : undefined}>{label("下載草稿 Word", "下载草稿 Word")}</a>
        {tender.status !== "approved" && <button className="secondary-button danger-button" type="button" disabled={busy} onClick={() => void deleteTender()}>{label("刪除此文書", "删除此文书")}</button>}
        {tender.status === "approved" && canExport && <button
          className="primary-button"
          type="button"
          onClick={() => window.open(`/api/steven/tenders/${tender.id}/print-summary`, "_blank", "noopener,noreferrer")}
        >{label("打印全部", "打印全部")}</button>}
      </div>
    </header>
    <section className="review-notice prominent">
      <strong>{label("草稿與正式版嚴格分離", "草稿与正式版严格分离")}</strong>
      <span>{label("草稿僅供人工覆核；存在未替換變數、未提交、未批准或被退回時均不能正式匯出。", "草稿仅供人工复核；存在未替换变量、未提交、未批准或被退回时均不能正式导出。")}</span>
    </section>
    {tender.unresolved_variables.length > 0 && <section className="quote-blocker" role="alert">
      <strong>{label("草稿錯誤：存在未替換變數", "草稿错误：存在未替换变量")}</strong>
      {tender.unresolved_variables.map((value) => <span key={value}>{value}</span>)}
    </section>}
    <section className="tender-detail-grid">
      <div className="tender-main-column">
        <section className="quote-panel">
          <div className="panel-heading"><div><p className="eyebrow">{label("人工覆核", "人工复核")}</p><h2>{label("草稿預覽", "草稿预览")}</h2></div><span className="security-note">PaddleOCR + DeepSeek · needs_review</span></div>
          {tender.rendered_body ? <pre className="tender-preview">{tender.rendered_body}</pre> : <div className="quote-empty">{label("尚未生成草稿。請先人工核對欄位，再點擊「生成草稿」。", "尚未生成草稿。请先人工核对字段，再点击“生成草稿”。")}</div>}
        </section>
        <AiReviewPanel tenderId={tender.id} hasDraft={Boolean(tender.rendered_body)} onTenderUpdated={commitTender} />
        <section className="quote-panel">
          <div className="panel-heading"><div><p className="eyebrow">{label("正式文件", "正式文件")}</p><h2>{label("Word 版本歷史", "Word 版本历史")}</h2></div><span className="count-pill">{tender.versions.length} {label("個版本", "个版本")}</span></div>
          <VersionHistory tenderId={tender.id} versions={tender.versions} canExport={canExport === true} />
        </section>
      </div>
      <aside className="quote-side">
        <section className="quote-panel">
          <p className="eyebrow">{label("受控變數", "受控变量")}</p><h2>{label("文書資料", "文书资料")}</h2>
          <dl className="quote-facts">
            <div><dt>{label("生成日期", "生成日期")}</dt><dd>{tender.generated_date}</dd></div>
            <div><dt>{label("截止日期", "截止日期")}</dt><dd>{tender.deadline_date}</dd></div>
            <div><dt>{label("預算", "预算")}</dt><dd>{tender.currency} {tender.budget_min} – {tender.budget_max}</dd></div>
            <div><dt>{label("地點", "地点")}</dt><dd>{tender.location}</dd></div>
            <div><dt>{label("供應商", "供应商")}</dt><dd>{tender.suppliers.map((supplier) => supplier.supplier_name).join("、")}</dd></div>
          </dl>
        </section>
        <section className="quote-panel">
          <p className="eyebrow">{label("人工流程", "人工流程")}</p><h2>{label("提交、審批與匯出", "提交、审批与导出")}</h2>
          <dl className="quote-facts">
            <div><dt>{label("提交人", "提交人")}</dt><dd>{tender.submitted_by ?? label("尚未提交", "尚未提交")}</dd></div>
            <div><dt>{label("審批人", "审批人")}</dt><dd>{tender.decided_by ?? label("尚未處理", "尚未处理")}</dd></div>
            <div><dt>{label("審批意見", "审批意见")}</dt><dd>{tender.decision_opinion || "—"}</dd></div>
          </dl>
          {tender.status === "approved" && !canExport && <p className="form-note" id="tender-export-guide">
            {canExport === false ? exportHandoff : label("暫時無法確認匯出權限。請重新整理頁面。", "暂时无法确认导出权限。请刷新页面。")}
          </p>}
           <div className="stack-actions">
            <button className="secondary-button" type="button" disabled={!editable || busy || tender.status === "draft_error"} onClick={submit}>{label("提交審批", "提交审批")}</button>
            <button className="secondary-button" type="button" disabled={tender.status !== "submitted" || busy} onClick={() => setDecision("approve")}>{label("批准", "批准")}</button>
            <button className="secondary-button danger-button" type="button" disabled={tender.status !== "submitted" || busy} onClick={() => setDecision("return")}>{label("退回", "退回")}</button>
             <button className="primary-button" type="button" disabled={tender.status !== "approved" || !canExport || busy} aria-describedby={tender.status === "approved" && !canExport ? "tender-export-guide" : undefined} onClick={exportWord}>{label("生成正式 Word 新版本", "生成正式 Word 新版本")}</button>
           </div>
           <div className="tender-batch-export">
             <strong>{label("多供應商批量 Word", "多供应商批量 Word")}</strong>
             <span>{label("選擇至少 2 名供應商；系統為每名供應商生成獨立文件，名稱與條款互不串用。", "选择至少 2 名供应商；系统为每名供应商生成独立文件，名称与条款互不串用。")}</span>
             <div className="tender-supplier-checks">
               {tender.suppliers.map((supplier) => <label key={supplier.id}>
                 <input
                   type="checkbox"
                   checked={batchSupplierIds.includes(supplier.id)}
                   disabled={tender.status !== "approved" || !canExport || busy}
                   onChange={() => toggleBatchSupplier(supplier.id)}
                 />
                 <span>{supplier.supplier_name}</span>
               </label>)}
             </div>
             <button
               className="primary-button"
               type="button"
               disabled={tender.status !== "approved" || !canExport || busy || batchSupplierIds.length < 2}
               onClick={batchExportWord}
             >{label("批量生成", "批量生成")} {batchSupplierIds.length || ""} {label("份獨立 Word", "份独立 Word")}</button>
           </div>
        </section>
        <section className="quote-panel">
          <p className="eyebrow">{label("可追溯性", "可追溯性")}</p><h2>{label("審計與邊界", "审计与边界")}</h2>
          <p className="form-note">{label("關鍵動作記錄 request_id、actor、物件與版本；AI 不決定範本、供應商、預算、審批或匯出。", "关键动作记录 request_id、actor、对象与版本；AI 不决定模板、供应商、预算、审批或导出。")}</p>
          <button className="secondary-button" type="button" onClick={loadAudits}>{label("查看事項審計", "查看事项审计")}</button>
        </section>
      </aside>
    </section>
    {scanOpen && <div className="modal-backdrop"><section className="confirm-dialog tender-create-dialog tender-editor-dialog scan-candidate-dialog" role="dialog" aria-modal="true">
      <p className="eyebrow">PaddleOCR · needs_review</p><h2>{label("掃描文書並人工確認", "扫描文书并人工确认")}</h2>
      <div className="tender-editor-preview-layout scan-editor-preview-layout">
        <div className="scan-editor-column">
          {!scanCandidate && <ImageScanUpload
            documentType="tender_source"
            purpose="tender_source_extraction"
            disabled={busy}
            onUploaded={createTenderScanCandidate}
            onError={(text) => setMessage({ tone: "error", text })}
          />}
          {scanCandidate && scanRevision && <>
            <div className="review-notice prominent"><strong>{label("候選不會直接寫入正式文書", "候选不会直接写入正式文书")}</strong><span>{label("橙色欄位表示 OCR／規則無法確定；修改或確認後才可提交。", "橙色字段表示 OCR／规则无法确定；修改或确认后才可提交。")}</span></div>
            <div className="tender-form-grid scan-candidate-grid">
              {(Object.keys(scanFieldLabels) as Array<Exclude<keyof TenderScanRevision, "uncertain_fields">>).map((field) => {
                const uncertain = scanRevision.uncertain_fields.includes(field);
                const value = field === "supplier_names" ? scanRevision.supplier_names.join("\n") : scanRevision[field];
                const long = field === "supplier_names" || field === "controlled_clauses";
                return <label className={`field-label ${long ? "tender-span-2" : ""} ${uncertain ? "scan-field-uncertain" : ""}`} key={field}>
                  {label(...scanFieldLabels[field])}{uncertain && <span className="quote-badge warning">{label("待確認", "待确认")}</span>}
                  {long
                    ? <textarea value={String(value)} onChange={(event) => updateScanRevision(field, field === "supplier_names" ? event.target.value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean) : event.target.value)} />
                    : <input type={field.includes("date") ? "date" : field.startsWith("budget") ? "number" : "text"} min={field.startsWith("budget") ? "0" : undefined} value={String(value)} onChange={(event) => updateScanRevision(field, event.target.value)} />}
                </label>;
              })}
            </div>
            {scanRevision.uncertain_fields.length > 0 && <div className="quote-blocker"><strong>{label("仍待人工確認", "仍待人工确认")}</strong><span>{scanRevision.uncertain_fields.join("、")}</span></div>}
            <div><button className="secondary-button" type="button" disabled={busy} onClick={saveScanCandidateRevision}>{label("儲存候選修訂", "保存候选修订")}</button><button className="primary-button" type="button" disabled={busy || scanRevision.uncertain_fields.length > 0} onClick={confirmTenderScanCandidate}>{label("人工確認並寫入文書", "人工确认并写入文书")}</button></div>
          </>}
        </div>
        <TenderTemplateLivePreview
          templates={templates}
          templateId={scanTemplateId}
          tenderId={tender.id}
          draft={scanRevision ?? tenderRevisionForm(tender)}
          onTemplateChange={setScanTemplateId}
          compact
        />
      </div>
      <button className="text-button" type="button" disabled={busy} onClick={closeScan}>{label("關閉", "关闭")}</button>
    </section></div>}
    {templatePreviewOpen && <div className="modal-backdrop"><section className="confirm-dialog tender-create-dialog template-preview-dialog" role="dialog" aria-modal="true">
      <p className="eyebrow">HTML/CSS · {label("不生成 Word", "不生成 Word")}</p><h2>{label("三類文書範本即時預覽", "三类文书模板实时预览")}</h2>
      <div className="template-preview-layout">
        <div>
          <label className="field-label">{label("選擇範本", "选择模板")}<select value={selectedTemplateId} onChange={(event) => { setSelectedTemplateId(event.target.value); void loadTemplatePreview(event.target.value); }}>{templates.map((template) => <option key={template.id} value={template.id}>{template.name} · {template.document_type}</option>)}</select></label>
          <p className="form-note">{label("只預覽系統固定範本與目前受控變數；不轉換業務資料。", "只预览系统固定模板与当前受控变量；不转换业务数据。")}</p>
          {templatePreview?.unresolved_variables.length ? <div className="quote-blocker"><strong>{label("未替換佔位符", "未替换占位符")}</strong>{templatePreview.unresolved_variables.map((item) => <span key={item}>{item}</span>)}</div> : null}
        </div>
        <article className="template-preview-paper" dangerouslySetInnerHTML={{ __html: templatePreview?.html ?? label("正在載入預覽…", "正在加载预览…") }} />
      </div>
      <div><button className="secondary-button" type="button" onClick={() => setTemplatePreviewOpen(false)}>{label("關閉", "关闭")}</button></div>
    </section></div>}
    {editOpen && <div className="modal-backdrop"><section className="confirm-dialog tender-create-dialog tender-editor-dialog" role="dialog" aria-modal="true">
      <p className="eyebrow">{label("人工修訂", "人工修订")}</p><h2>{label("編輯受控變數與範本", "编辑受控变量与模板")}</h2>
      <div className="tender-editor-preview-layout">
        <div>
          <div className="tender-form-grid">
            <label className="field-label">{label("標題", "标题")}<input value={form.title} onChange={(event) => update("title", event.target.value)} /></label>
            <label className="field-label">{label("文書編號", "文书编号")}<input value={form.document_number} onChange={(event) => update("document_number", event.target.value)} /></label>
            <label className="field-label tender-span-2">{label("事項名稱", "事项名称")}<input value={form.subject} onChange={(event) => update("subject", event.target.value)} /></label>
            <label className="field-label">{label("生成日期", "生成日期")}<input type="date" value={form.generated_date} onChange={(event) => update("generated_date", event.target.value)} /></label>
            <label className="field-label">{label("截止日期", "截止日期")}<input type="date" value={form.deadline_date} onChange={(event) => update("deadline_date", event.target.value)} /></label>
            <label className="field-label">{label("預算下限（HKD）", "预算下限（HKD）")}<input type="number" min="0" step="0.01" value={form.budget_min} onChange={(event) => update("budget_min", event.target.value)} /></label>
            <label className="field-label">{label("預算上限（HKD）", "预算上限（HKD）")}<input type="number" min="0" step="0.01" value={form.budget_max} onChange={(event) => update("budget_max", event.target.value)} /></label>
            <label className="field-label tender-span-2">{label("地點", "地点")}<input value={form.location} onChange={(event) => update("location", event.target.value)} /></label>
            <label className="field-label">{label("供應商列表（每行一名）", "供应商列表（每行一名）")}<textarea value={form.supplier_names} onChange={(event) => update("supplier_names", event.target.value)} /></label>
            <label className="field-label">{label("受控條款", "受控条款")}<textarea value={form.controlled_clauses} onChange={(event) => update("controlled_clauses", event.target.value)} /></label>
            <label className="field-label tender-span-2">
              {label("草稿正文（可按 AI 建議繼續人工修訂）", "草稿正文（可按 AI 建议继续人工修订）")}
              <textarea
                className="tender-body-editor"
                value={form.rendered_body}
                disabled={!tender.rendered_body || form.template_id !== tender.template_id}
                placeholder={form.template_id !== tender.template_id ? label("已切換範本；儲存後請重新生成草稿。", "已切换模板；保存后请重新生成草稿。") : label("請先生成草稿，再在目前正文上人工修訂。", "请先生成草稿，再在当前正文上人工修订。")}
                onChange={(event) => update("rendered_body", event.target.value)}
              />
              <span className="form-note">{label("切換範本時不會沿用舊範本正文；儲存後必須重新生成草稿。", "切换模板时不会沿用旧模板正文；保存后必须重新生成草稿。")}</span>
            </label>
          </div>
        </div>
        <TenderTemplateLivePreview
          templates={templates}
          templateId={form.template_id}
          tenderId={tender.id}
          draft={{ ...form, currency: tender.currency }}
          onTemplateChange={changeRevisionTemplate}
        />
      </div>
      <div><button className="secondary-button" type="button" onClick={cancelRevision}>{label("取消", "取消")}</button><button className="primary-button" type="button" disabled={busy} onClick={saveRevision}>{label("人工確認儲存", "人工确认保存")}</button></div>
    </section></div>}
    {decision && <div className="modal-backdrop"><section className="confirm-dialog" role="dialog" aria-modal="true">
      <p className="eyebrow">{label("獨立審批人操作", "独立审批人操作")}</p><h2>{decision === "approve" ? label("批准文書", "批准文书") : label("退回修訂", "退回修订")}</h2>
      <p>{decision === "approve" ? label("批准後 Steven 才能生成正式 Word。提交人自審會由服務端返回 403。", "批准后 Steven 才能生成正式 Word。提交人自审会由服务端返回 403。") : label("退回意見為必填；退回後必須重新修訂、預覽和提交。", "退回意见为必填；退回后必须重新修订、预览和提交。")}</p>
      <label className="field-label">{label("審批意見", "审批意见")}<textarea value={opinion} onChange={(event) => setOpinion(event.target.value)} /></label>
      <div><button className="secondary-button" type="button" onClick={() => setDecision(null)}>{label("取消", "取消")}</button><button className="primary-button" type="button" disabled={busy} onClick={decide}>{label("確認", "确认")}</button></div>
    </section></div>}
    {auditOpen && <><button className="drawer-backdrop" aria-label={label("關閉審計記錄", "关闭审计记录")} onClick={() => setAuditOpen(false)} /><aside className="review-drawer" role="dialog" aria-modal="true">
      <div className="drawer-header"><div><p className="eyebrow">{label("事項級審計", "事项级审计")}</p><h2>{label("文書操作記錄", "文书操作记录")}</h2></div><button className="icon-button" type="button" onClick={() => setAuditOpen(false)}>×</button></div>
      <div className="drawer-body audit-list">{audits.map((event) => <article key={event.id}><strong>{auditActionCopy(locale, event.action)}</strong><span>{event.actor} · {new Date(event.timestamp).toLocaleString("zh-HK")}</span><span>request_id：{event.request_id ?? label("無", "无")}</span></article>)}{!audits.length && <p>{label("暫無目前事項審計事件。", "暂无当前事项审计事件。")}</p>}</div>
    </aside></>}
    {message && <div className={`toast-region ${message.tone === "error" ? "error" : ""}`} role="status"><strong>{message.tone === "success" ? label("操作完成", "操作完成") : label("操作未執行", "操作未执行")}</strong><span>{systemMessageCopy(locale, message.text)}</span><button className="text-button" type="button" onClick={() => setMessage(null)}>{label("關閉", "关闭")}</button></div>}
  </div>;
}

function VersionHistory({ tenderId, versions, canExport }: { tenderId: string; versions: TenderVersion[]; canExport: boolean }) {
  const { locale } = useLocale();
  const label = (traditional: string, simplified: string) => ui(locale, traditional, simplified);
  if (!versions.length) return <div className="quote-empty">{label("尚未生成正式 Word。僅 approved 狀態可匯出。", "尚未生成正式 Word。仅 approved 状态可导出。")}</div>;
  return <div className="tender-version-list">{versions.map((version) => <article key={version.id}>
    <div><strong>v{version.version_number} · {version.filename}</strong><span>{statusCopy(locale, version.status)} · {version.size_bytes ?? 0} bytes</span></div>
    {version.supplier_name_snapshot && <small>{label("供應商", "供应商")}：{version.supplier_name_snapshot} · {label("批次", "批次")}：{version.export_batch_id?.slice(0, 8)}</small>}
    <div><small>SHA-256 {version.sha256 ? `${version.sha256.slice(0, 20)}…` : label("待完成", "待完成")}</small>{canExport && version.status === "ready" && <a className="quote-link" href={`/api/steven/tenders/${tenderId}/versions/${version.version_number}/download`}>{label("下載 Word", "下载 Word")}</a>}</div>
  </article>)}</div>;
}
