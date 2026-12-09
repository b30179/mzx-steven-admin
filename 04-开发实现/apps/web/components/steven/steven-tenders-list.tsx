"use client";

import { useEffect, useMemo, useState } from "react";
import { ImageScanUpload, type UploadedScanDocument } from "@/components/steven/image-scan-upload";
import { securedFetch } from "@/lib/client-security";
import { systemMessageCopy, ui } from "@/lib/i18n";
import { useLocale } from "@/components/i18n/locale-provider";
import { TenderTemplateLivePreview } from "@/components/steven/tender-template-live-preview";
import { TenderTemplateManager } from "@/components/steven/tender-template-manager";
import { PaginationControls, STEVEN_PAGE_SIZE } from "@/components/steven/pagination-controls";
import type { TenderJob, TenderTemplate } from "@/lib/steven-tenders-adapter";

const statusLabels: Record<string, [string, string]> = {
  draft: ["草稿", "草稿"],
  draft_error: ["草稿錯誤", "草稿错误"],
  submitted: ["待審批", "待审批"],
  approved: ["已批准", "已批准"],
  returned: ["已退回", "已退回"],
};

function isoDate(offsetDays = 0) {
  const value = new Date();
  value.setDate(value.getDate() + offsetDays);
  return value.toISOString().slice(0, 10);
}

export function StevenTendersList({
  initialTenders,
  templates,
}: {
  initialTenders: TenderJob[];
  templates: TenderTemplate[];
}) {
  const { locale } = useLocale();
  const label = (traditional: string, simplified: string) => ui(locale, traditional, simplified);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [records, setRecords] = useState(initialTenders);
  const [templateRecords, setTemplateRecords] = useState(templates);
  const [showTemplateManager, setShowTemplateManager] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [createMode, setCreateMode] = useState<"manual" | "scan">("manual");
  const [scanTemplateId, setScanTemplateId] = useState(templateRecords[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [recommendations, setRecommendations] = useState<TenderTemplate[]>([]);
  const [recommendationQuery, setRecommendationQuery] = useState("");
  const [recommendationLoading, setRecommendationLoading] = useState(false);
  const [form, setForm] = useState({
    template_id: templateRecords[0]?.id ?? "",
    title: "脱敏采购／服务邀请文书",
    document_number: `DEMO-S1-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`,
    subject: "脱敏设施保养服务",
    generated_date: isoDate(),
    deadline_date: isoDate(3),
    budget_min: "1000",
    budget_max: "3000",
    location: "演示地点 A（脱敏）",
    supplier_names: "演示供应商甲\n演示供应商乙\n演示供应商丙",
    controlled_clauses: "仅接受脱敏演示资料；所有内容必须由人工复核，系统不会自动审批或发送。",
  });
  const tenders = useMemo(
    () => records.filter((tender) => {
      const matchesStatus = status === "all" || tender.status === status;
      const text = `${tender.title} ${tender.document_number} ${tender.subject}`.toLowerCase();
      return matchesStatus && text.includes(query.toLowerCase());
    }),
    [records, query, status],
  );
  const paginatedTenders = useMemo(
    () => tenders.slice((page - 1) * STEVEN_PAGE_SIZE, page * STEVEN_PAGE_SIZE),
    [page, tenders],
  );
  const normalizedSubject = form.subject.trim();
  const visibleRecommendations = showCreate && recommendationQuery === normalizedSubject ? recommendations : [];
  const visibleRecommendationLoading = showCreate && Boolean(normalizedSubject) && recommendationLoading;

  function update(field: string, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  useEffect(() => {
    const subject = form.subject.trim();
    if (!showCreate || createMode !== "manual" || !subject) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setRecommendationQuery(subject);
      setRecommendations([]);
      setRecommendationLoading(true);
      try {
        const response = await fetch(`/api/steven/tenders/templates/recommend?q=${encodeURIComponent(subject)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => null);
        if (response.ok) setRecommendations(payload?.data ?? []);
        else setRecommendations([]);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) setRecommendations([]);
      } finally {
        if (!controller.signal.aborted) setRecommendationLoading(false);
      }
    }, 300);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [createMode, form.subject, showCreate]);

  async function createTender() {
    setBusy(true);
    setMessage("");
    const supplierNames = form.supplier_names.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
    const response = await securedFetch("/api/steven/tenders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...form,
        budget_min: Number(form.budget_min),
        budget_max: Number(form.budget_max),
        currency: "HKD",
        supplier_names: supplierNames,
        is_demo: true,
      }),
    });
    const payload = await response.json().catch(() => null);
    setBusy(false);
    if (!response.ok) {
      setMessage(payload?.error?.message ?? label("文書事項建立失敗。", "文书事项创建失败。"));
      return;
    }
    window.location.assign(`/dashboard/steven/tenders/${payload.data.id}`);
  }

  async function createScannedTender(document: UploadedScanDocument) {
    setBusy(true);
    setMessage("");
    const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
    const createResponse = await securedFetch("/api/steven/tenders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        template_id: scanTemplateId,
        title: "SCAN-PENDING（脱敏）",
        document_number: `DEMO-S1-SCAN-${stamp}`,
        subject: "待扫描人工确认（脱敏）",
        generated_date: isoDate(),
        deadline_date: isoDate(3),
        budget_min: 0,
        budget_max: 0,
        currency: "HKD",
        location: "待扫描人工确认（脱敏）",
        supplier_names: ["待扫描人工确认供应商（脱敏）"],
        controlled_clauses: "扫描内容尚未人工确认，不得提交、审批或导出。",
        is_demo: true,
      }),
    });
    const created = await createResponse.json().catch(() => null);
    if (!createResponse.ok) {
      setBusy(false);
      setMessage(created?.error?.message ?? label("掃描事項初始化失敗。", "扫描事项初始化失败。"));
      return;
    }

    const tenderId = String(created.data.id);
    const scanResponse = await securedFetch(`/api/steven/tenders/${tenderId}/scan`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ source_file_id: document.id }),
    });
    const candidate = await scanResponse.json().catch(() => null);
    if (!scanResponse.ok) {
      await securedFetch(`/api/steven/tenders/${tenderId}`, { method: "DELETE" }).catch(() => null);
      setBusy(false);
      setMessage(candidate?.error?.message ?? label("掃描識別失敗，未保留臨時文書。", "扫描识别失败，未保留临时文书。"));
      return;
    }

    window.location.assign(`/dashboard/steven/tenders/${tenderId}?scan=1&candidate=${encodeURIComponent(candidate.data.id)}`);
  }

  function openScanImport() {
    setMessage("");
    setScanTemplateId(form.template_id || templateRecords[0]?.id || "");
    setCreateMode("scan");
    setShowCreate(true);
  }

  return <div className="quote-page tender-page">
    <header className="quote-page-header">
      <div>
        <p className="eyebrow">Steven · S1</p>
        <h1>{label("標書／文書", "标书／文书")}</h1>
        <p>{label("支援掃描導入、智能範本推薦、批量列印與 AI 校對；人工修訂和審批後才可生成正式 Word。", "支持扫描导入、智能模板推荐、批量打印与 AI 校对；人工修订和审批后才可生成正式 Word。")}</p>
      </div>
      <div className="header-actions">
        <button className="secondary-button" type="button" onClick={() => setShowTemplateManager(true)}>
          {label("管理範本", "管理模板")}
        </button>
        <button className="secondary-button" type="button" disabled={!templateRecords.length} onClick={openScanImport}>
          {label("掃描新建", "扫描新建")}
        </button>
        <button className="primary-button" type="button" disabled={!templateRecords.length} onClick={() => { setCreateMode("manual"); setShowCreate(true); }}>
          {label("新建文書事項", "新建文书事项")}
        </button>
      </div>
    </header>
    <section className="review-notice prominent">
      <strong>{label("目前為本機離線脫敏 Demo", "当前为本机离线脱敏 Demo")}</strong>
      <span>{label("PaddleOCR + DeepSeek 預設啟用；所有 AI 結果須經人工確認，不能直接寫入正式文書。", "PaddleOCR + DeepSeek 默认启用；所有 AI 结果须经人工确认，不能直接写入正式文书。")}</span>
    </section>
    <section className="quote-stat-grid">
      <article><span>{label("文書事項", "文书事项")}</span><strong>{records.length}</strong></article>
      <article><span>{label("草稿錯誤", "草稿错误")}</span><strong>{records.filter((item) => item.status === "draft_error").length}</strong></article>
      <article><span>{label("待審批", "待审批")}</span><strong>{records.filter((item) => item.status === "submitted").length}</strong></article>
      <article><span>{label("已批准", "已批准")}</span><strong>{records.filter((item) => item.status === "approved").length}</strong></article>
    </section>
    {message && !showCreate && <p className="form-note" role="status">{systemMessageCopy(locale, message)}</p>}
    <section className="quote-panel">
      <div className="quote-toolbar">
        <input aria-label={label("搜尋文書事項", "搜索文书事项")} placeholder={label("搜尋標題、編號或事項", "搜索标题、编号或事项")} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
        <select aria-label={label("狀態篩選", "状态筛选")} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          <option value="all">{label("全部狀態", "全部状态")}</option>
          <option value="draft">{label("草稿", "草稿")}</option>
          <option value="draft_error">{label("草稿錯誤", "草稿错误")}</option>
          <option value="submitted">{label("待審批", "待审批")}</option>
          <option value="approved">{label("已批准", "已批准")}</option>
          <option value="returned">{label("已退回", "已退回")}</option>
        </select>
        <span className="security-note">{label("Word 歷史版本不可覆蓋", "Word 历史版本不可覆盖")}</span>
      </div>
      <div className="quote-table-wrap">
        <table className="quote-table">
          <caption>{label("Steven S1 文書事項列表", "Steven S1 文书事项列表")}</caption>
          <thead><tr><th>{label("文書", "文书")}</th><th>{label("事項", "事项")}</th><th>{label("截止日期", "截止日期")}</th><th>{label("供應商", "供应商")}</th><th>{label("狀態", "状态")}</th><th /></tr></thead>
          <tbody>{paginatedTenders.map((tender) => <tr key={tender.id}>
            <td><strong>{tender.title}</strong><small>{tender.document_number}</small></td>
            <td>{tender.subject}<small>{tender.is_demo ? label("脫敏演示資料", "脱敏演示资料") : label("人工錄入", "人工录入")}</small></td>
            <td>{tender.deadline_date}</td>
            <td>{tender.suppliers.length} {label("家", "家")}</td>
            <td><span className={`quote-badge tender-status-${tender.status}`}>{label(...(statusLabels[tender.status] ?? [tender.status, tender.status]))}</span></td>
            <td><a className="quote-link" href={`/dashboard/steven/tenders/${tender.id}`}>{label("開啟 →", "打开 →")}</a></td>
          </tr>)}</tbody>
        </table>
        {!tenders.length && <div className="quote-empty">{label("沒有符合篩選條件的文書事項。", "没有符合筛选条件的文书事项。")}</div>}
      </div>
      <PaginationControls page={page} totalItems={tenders.length} onPageChange={setPage} />
    </section>
    {showCreate && <div className="modal-backdrop">
      <section className="confirm-dialog tender-create-dialog tender-editor-dialog" role="dialog" aria-modal="true">
        <p className="eyebrow">{createMode === "scan" ? "PaddleOCR · needs_review" : label("明確人工建立", "显式人工建立")}</p>
        <h2>{createMode === "scan" ? label("掃描新建脫敏文書", "扫描新建脱敏文书") : label("新建脫敏文書事項", "新建脱敏文书事项")}</h2>
        {createMode === "scan" ? <div className="tender-editor-preview-layout scan-editor-preview-layout">
          <div className="scan-editor-column">
            <div className="review-notice prominent">
              <strong>{label("先掃描，再人工確認建立", "先扫描，再人工确认创建")}</strong>
              <span>{label("此入口不使用演示預填資料；上傳後由 PaddleOCR 提取內容，所有欄位仍須人工確認。", "此入口不使用演示预填数据；上传后由 PaddleOCR 提取内容，所有字段仍须人工确认。")}</span>
            </div>
            <ImageScanUpload
              documentType="tender_source"
              purpose="tender_source_extraction"
              disabled={busy || !scanTemplateId}
              onUploaded={createScannedTender}
              onError={setMessage}
            />
          </div>
          <TenderTemplateLivePreview
            templates={templateRecords}
            templateId={scanTemplateId}
            draft={{ currency: "HKD" }}
            onTemplateChange={setScanTemplateId}
            compact
            unresolvedMode="pending-scan"
          />
        </div> : <div className="tender-editor-preview-layout">
          <div>
            <div className="tender-form-grid">
              <label className="field-label">{label("標題", "标题")}<input value={form.title} onChange={(event) => update("title", event.target.value)} /></label>
              <label className="field-label">{label("文書編號", "文书编号")}<input value={form.document_number} onChange={(event) => update("document_number", event.target.value)} /></label>
              <div className="template-recommendation-field">
                <label className="field-label">{label("事項名稱", "事项名称")}<input value={form.subject} onChange={(event) => update("subject", event.target.value)} /></label>
                <div className="template-recommendations" aria-live="polite">
                  <span>{visibleRecommendationLoading ? label("正在推薦範本…", "正在推荐模板…") : label("智能範本推薦", "智能模板推荐")}</span>
                  {!visibleRecommendationLoading && visibleRecommendations.length === 0 && <small>{label("輸入採購、報價或方案等關鍵字後顯示。", "输入采购、报价或方案等关键字后显示。")}</small>}
                  {visibleRecommendations.map((template) => <button
                    className={form.template_id === template.id ? "active" : ""}
                    type="button"
                    key={template.id}
                    onClick={() => update("template_id", template.id)}
                  >{template.name}</button>)}
                </div>
              </div>
              <label className="field-label">{label("生成日期", "生成日期")}<input type="date" value={form.generated_date} onChange={(event) => update("generated_date", event.target.value)} /></label>
              <label className="field-label">{label("截止日期", "截止日期")}<input type="date" value={form.deadline_date} onChange={(event) => update("deadline_date", event.target.value)} /></label>
              <label className="field-label">{label("預算下限（HKD）", "预算下限（HKD）")}<input type="number" min="0" step="0.01" value={form.budget_min} onChange={(event) => update("budget_min", event.target.value)} /></label>
              <label className="field-label">{label("預算上限（HKD）", "预算上限（HKD）")}<input type="number" min="0" step="0.01" value={form.budget_max} onChange={(event) => update("budget_max", event.target.value)} /></label>
              <label className="field-label tender-span-2">{label("地點", "地点")}<input value={form.location} onChange={(event) => update("location", event.target.value)} /></label>
              <label className="field-label">{label("供應商列表（每行一名）", "供应商列表（每行一名）")}<textarea value={form.supplier_names} onChange={(event) => update("supplier_names", event.target.value)} /></label>
              <label className="field-label">{label("受控條款", "受控条款")}<textarea value={form.controlled_clauses} onChange={(event) => update("controlled_clauses", event.target.value)} /></label>
            </div>
            <p className="form-note">{label("服務端會重新校驗日期、預算、重複供應商及未替換變數；前端結果不作為可信審批依據。", "服务端会重新校验日期、预算、重复供应商及未替换变量；前端结果不作为可信审批依据。")}</p>
          </div>
          <TenderTemplateLivePreview
            templates={templateRecords}
            templateId={form.template_id}
            draft={{ ...form, currency: "HKD" }}
            onTemplateChange={(templateId) => update("template_id", templateId)}
          />
        </div>}
        {message && <p className="form-error" role="alert">{systemMessageCopy(locale, message)}</p>}
        <div><button className="secondary-button" type="button" disabled={busy} onClick={() => setShowCreate(false)}>{label("取消", "取消")}</button>{createMode === "manual" && <button className="primary-button" type="button" disabled={busy} onClick={createTender}>{busy ? label("建立中…", "创建中…") : label("確認建立", "确认创建")}</button>}</div>
      </section>
    </div>}
    <TenderTemplateManager
      open={showTemplateManager}
      templates={templateRecords}
      onClose={() => setShowTemplateManager(false)}
      onTemplatesChange={(nextTemplates) => {
        setTemplateRecords(nextTemplates);
        if (!nextTemplates.some((template) => template.id === form.template_id)) {
          update("template_id", nextTemplates[0]?.id ?? "");
        }
      }}
    />
  </div>;
}
