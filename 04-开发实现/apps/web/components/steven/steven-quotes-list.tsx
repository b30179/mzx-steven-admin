"use client";

import { useMemo, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { PaginationControls, STEVEN_PAGE_SIZE } from "@/components/steven/pagination-controls";
import { SupplierSearch, type SupplierReuseSelection, type SupplierSearchResult } from "@/components/steven/supplier-search";
import { securedFetch } from "@/lib/client-security";
import { systemMessageCopy, ui } from "@/lib/i18n";
import type { QuoteJob } from "@/lib/steven-quotes-adapter";

const statusLabels: Record<string, [string, string]> = {
  draft: ["草稿", "草稿"],
  incomplete: ["報價不完整", "报价不完整"],
  ready_for_review: ["待人工覆核", "待人工复核"],
  pending_approval: ["待審批", "待审批"],
  approved: ["已批准", "已批准"],
  exported: ["已匯出", "已导出"],
};

function defaultValidUntil() {
  const value = new Date();
  value.setDate(value.getDate() + 30);
  return value.toISOString().slice(0, 10);
}

export function StevenQuotesList({
  initialQuotes,
  reuseSupplierCode,
  reuseSupplierName,
}: {
  initialQuotes: QuoteJob[];
  reuseSupplierCode?: string;
  reuseSupplierName?: string;
}) {
  const { locale } = useLocale();
  const label = (traditional: string, simplified: string) => ui(locale, traditional, simplified);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [records, setRecords] = useState(initialQuotes);
  const [showCreate, setShowCreate] = useState(Boolean(reuseSupplierCode));
  const [createMode, setCreateMode] = useState<"manual" | "scan">("manual");
  const [subject, setSubject] = useState("");
  const [currency, setCurrency] = useState("HKD");
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierSearchResult | null>(reuseSupplierCode ? {
    supplier_code: reuseSupplierCode,
    supplier_name: reuseSupplierName ?? reuseSupplierCode,
    matched_items: [],
    items: [],
    last_quote_date: "",
    quote_count: 0,
  } : null);
  const [selectedItemCodes, setSelectedItemCodes] = useState<string[]>([]);
  const [validUntil, setValidUntil] = useState(defaultValidUntil());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const quotes = useMemo(
    () => records.filter((quote) => (status === "all" || quote.status === status) && quote.subject.toLowerCase().includes(query.toLowerCase())),
    [records, query, status],
  );
  const paginatedQuotes = useMemo(
    () => quotes.slice((page - 1) * STEVEN_PAGE_SIZE, page * STEVEN_PAGE_SIZE),
    [page, quotes],
  );

  async function createQuote() {
    const resolvedSubject = subject.trim() || (createMode === "scan" ? `DEMO-S2-SCAN-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}` : "");
    if (!resolvedSubject) return setMessage(label("請填寫採購事項名稱。", "请填写采购事项名称。"));
    setBusy(true);
    setMessage(null);
    const response = await securedFetch("/api/steven/quotes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ subject: resolvedSubject, currency, is_demo: true }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setBusy(false);
      return setMessage(payload?.error?.message ?? label("建立失敗。", "创建失败。"));
    }
    if (selectedSupplier) {
      const supplierResponse = await securedFetch(`/api/steven/quotes/${payload.data.id}/reuse-supplier`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          supplier_code: selectedSupplier.supplier_code,
          supplier_name: selectedSupplier.supplier_name,
          valid_until: validUntil,
          item_codes: selectedItemCodes,
        }),
      });
      const supplierPayload = await supplierResponse.json().catch(() => null);
      if (!supplierResponse.ok) {
        setBusy(false);
        return setMessage(`${label("採購事項已建立，但歷史供應商與品項沒有寫入：", "采购事项已创建，但历史供应商与品项没有写入：")}${supplierPayload?.error?.message ?? label("請打開事項後重試。", "请打开事项后重试。")}`);
      }
    }
    setBusy(false);
    const params = new URLSearchParams();
    if (createMode === "scan") params.set("scan", "1");
    const suffix = params.size ? `?${params.toString()}` : "";
    window.location.href = `/dashboard/steven/quotes/${payload.data.id}${suffix}`;
  }

  function reuseSupplier(selection: SupplierReuseSelection) {
    setSelectedSupplier(selection.supplier);
    setSelectedItemCodes(selection.item_codes);
    setValidUntil(defaultValidUntil());
    setCreateMode("manual");
    setMessage(null);
    setShowCreate(true);
  }

  function openScanImport() {
    setMessage(null);
    setCreateMode("scan");
    setShowCreate(true);
  }

  return <div className="quote-page">
    <header className="quote-page-header">
      <div><p className="eyebrow">Steven · S2</p><h1>{label("採購比價", "采购比价")}</h1><p>{label("結構化錄入報價，由系統計算最低價排序；推薦供應商、審批與匯出必須人工確認。", "结构化录入报价，由系统计算最低价排序；推荐供应商、审批与导出必须人工确认。")}</p></div>
      <div className="header-actions"><button className="secondary-button" type="button" onClick={openScanImport}>{label("掃描新建", "扫描新建")}</button><button className="primary-button" type="button" onClick={() => { setCreateMode("manual"); setShowCreate(true); }}>{label("新建採購事項", "新建采购事项")}</button></div>
    </header>
    <section className="quote-stat-grid">
      <article><span>{label("採購事項", "采购事项")}</span><strong>{records.length}</strong></article>
      <article><span>{label("待補報價", "待补报价")}</span><strong>{records.filter((quote) => !quote.comparison.comparison_allowed).length}</strong></article>
      <article><span>{label("待審批", "待审批")}</span><strong>{records.filter((quote) => quote.status === "pending_approval").length}</strong></article>
      <article><span>{label("已匯出", "已导出")}</span><strong>{records.filter((quote) => quote.status === "exported").length}</strong></article>
    </section>
    <SupplierSearch onReuse={reuseSupplier} />
    {message && !showCreate && <p className="form-note" role="status">{systemMessageCopy(locale, message)}</p>}
    <section className="quote-panel">
      <div className="quote-toolbar">
        <input aria-label={label("搜尋採購事項", "搜索采购事项")} placeholder={label("搜尋採購事項", "搜索采购事项")} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
        <select aria-label={label("狀態篩選", "状态筛选")} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          <option value="all">{label("全部狀態", "全部状态")}</option><option value="incomplete">{label("報價不完整", "报价不完整")}</option><option value="ready_for_review">{label("待人工覆核", "待人工复核")}</option><option value="pending_approval">{label("待審批", "待审批")}</option><option value="approved">{label("已批准", "已批准")}</option><option value="exported">{label("已匯出", "已导出")}</option>
        </select>
        <span className="security-note">{label("脫敏演示資料", "脱敏演示数据")}</span>
      </div>
      <div className="quote-table-wrap">
        <table className="quote-table">
          <caption>{label("Steven 採購事項列表", "Steven 采购事项列表")}</caption>
          <thead><tr><th>{label("事項", "事项")}</th><th>{label("資料完整性", "数据完整性")}</th><th>{label("幣種", "币种")}</th><th>{label("人工推薦", "人工推荐")}</th><th>{label("狀態", "状态")}</th><th /></tr></thead>
          <tbody>{paginatedQuotes.map((quote) => <tr key={quote.id}>
            <td><strong>{quote.subject}</strong><small>{quote.demo_label ?? label("人工錄入", "人工录入")}</small></td>
            <td><span className={`quote-badge ${quote.comparison.comparison_allowed ? "ok" : "danger"}`}>{quote.comparison.actual_offer_count}/{quote.comparison.expected_offer_count} {label("條", "条")}</span></td>
            <td>{quote.currency}</td><td>{quote.recommended_supplier_id ? label("已填寫", "已填写") : label("空白", "空白")}</td>
            <td><span className={`quote-badge status-${quote.status}`}>{label(...(statusLabels[quote.status] ?? [quote.status, quote.status]))}</span></td>
            <td><a className="quote-link" href={`/dashboard/steven/quotes/${quote.id}`}>{label("開啟 →", "打开 →")}</a></td>
          </tr>)}</tbody>
        </table>
        {quotes.length === 0 && <div className="quote-empty">{label("沒有符合篩選條件的採購事項。", "没有符合筛选条件的采购事项。")}</div>}
      </div>
      <PaginationControls page={page} totalItems={quotes.length} onPageChange={setPage} />
    </section>
    {showCreate && <div className="modal-backdrop"><section className="confirm-dialog" role="dialog" aria-modal="true">
      <p className="eyebrow">{createMode === "scan" ? "PaddleOCR · needs_review" : label("人工建立", "人工建立")}</p>
      <h2>{createMode === "scan" ? label("掃描新建採購事項", "扫描新建采购事项") : label("新建採購事項", "新建采购事项")}</h2>
      <label className="field-label">{label("事項名稱", "事项名称")}<input placeholder={createMode === "scan" ? label("可留空，由系統建立脫敏掃描編號", "可留空，由系统创建脱敏扫描编号") : undefined} value={subject} onChange={(event) => setSubject(event.target.value)} /></label>
      <label className="field-label">{label("統一幣種", "统一币种")}<select value={currency} onChange={(event) => setCurrency(event.target.value)}><option>HKD</option><option>USD</option></select></label>
      {selectedSupplier && <label className="field-label">{label("報價有效期", "报价有效期")}<input type="date" value={validUntil} onChange={(event) => setValidUntil(event.target.value)} /></label>}
      <p className="form-note">{createMode === "scan" ? label("先建立新的採購事項並自動打開掃描；OCR/AI 結果只進入待人工覆核候選，確認前不寫入正式報價。", "先创建新的采购事项并自动打开扫描；OCR/AI 结果只进入待人工复核候选，确认前不写入正式报价。") : label("推薦供應商保持空白。建立後可手工錄入或使用標準 XLSX/CSV 預檢匯入。", "推荐供应商保持空白。创建后可手工录入或使用标准 XLSX/CSV 预检导入。")}</p>
      {selectedSupplier && <p className="review-notice compact">{label("建立後將寫入歷史供應商：", "创建后将写入历史供应商：")}<strong>{selectedSupplier.supplier_name}</strong><span>{selectedItemCodes.length > 0 ? label(`並復用 ${selectedItemCodes.length} 個已選品項的基本資料；不複製舊價格、推薦或審批狀態。`, `并复用 ${selectedItemCodes.length} 个已选品项的基本资料；不复制旧价格、推荐或审批状态。`) : label("只復用供應商身份，不複製舊價格、推薦或審批狀態。", "只复用供应商身份，不复制旧价格、推荐或审批状态。")}</span></p>}
      {message && <p className="form-error" role="alert">{systemMessageCopy(locale, message)}</p>}
      <div><button className="secondary-button" onClick={() => { setShowCreate(false); setSelectedSupplier(null); setSelectedItemCodes([]); }}>{label("取消", "取消")}</button><button className="primary-button" disabled={busy || Boolean(selectedSupplier && !validUntil)} onClick={createQuote}>{busy ? label("建立中…", "创建中…") : createMode === "scan" ? label("建立並開始掃描", "创建并开始扫描") : selectedSupplier ? label("建立並復用所選資料", "创建并复用所选数据") : label("確認建立", "确认创建")}</button></div>
    </section></div>}
  </div>;
}
