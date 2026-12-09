"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { securedFetch } from "@/lib/client-security";
import type { QuoteJob, QuoteSupplier } from "@/lib/steven-quotes-adapter";
import { auditActionCopy, fixedCopy, statusCopy, systemMessageCopy } from "@/lib/i18n";
import { useLocale } from "@/components/i18n/locale-provider";
import { ImageScanUpload, type UploadedScanDocument } from "@/components/steven/image-scan-upload";
type Drawer = "entry" | "import" | "scan" | "exceptions" | "attachments" | "audit" | "versions" | null;
type AuditEvent = {
    actor: string;
    action: string;
    timestamp: string;
    before_after: Record<string, unknown>;
};
type Version = {
    version_number: number;
    filename: string;
    sha256: string;
    created_at: string;
};
type AiRecommendation = {
    recommendation: string;
    recommended_supplier_id: string;
    reason: string;
    ranking: Array<{ supplier_id: string; name: string; score: number; pros: string[]; cons: string[] }>;
};
function money(value: string | number) { return new Intl.NumberFormat("zh-HK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value)); }
function supplierName(suppliers: QuoteSupplier[], id: string | null) { return suppliers.find(s => s.id === id)?.supplier_name ?? "空白"; }
export function StevenQuoteDetail({ initialQuote, autoOpenScan = false, reuseSupplierCode, reuseSupplierName }: {
    initialQuote: QuoteJob;
    autoOpenScan?: boolean;
    reuseSupplierCode?: string;
    reuseSupplierName?: string;
}) {
    const { locale } = useLocale();
    const label = (simplified: string) => fixedCopy(locale, simplified);
    const [quote, setQuote] = useState(initialQuote);
    const [drawer, setDrawer] = useState<Drawer>(autoOpenScan ? "scan" : reuseSupplierCode ? "entry" : null);
    const [dialog, setDialog] = useState<"recommend" | "submit" | "approve" | "reject" | "export" | null>(null);
    const [selectedSupplier, setSelectedSupplier] = useState(quote.recommended_supplier_id ?? "");
    const [reason, setReason] = useState(quote.non_lowest_reason ?? "");
    const [opinion, setOpinion] = useState(quote.approval_opinion ?? "");
    const [approvalOpinion, setApprovalOpinion] = useState("");
    const [entryKind, setEntryKind] = useState<"item" | "supplier" | "offer">(reuseSupplierCode ? "supplier" : "item");
    const [entry, setEntry] = useState<Record<string, string>>({
        currency: quote.currency,
        ...(reuseSupplierCode ? {
            supplier_code: reuseSupplierCode,
            supplier_name: reuseSupplierName ?? "",
            freight: "0",
            tax: "0",
        } : {}),
    });
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<any>(null);
    const [audits, setAudits] = useState<AuditEvent[]>([]);
    const [versions, setVersions] = useState<Version[]>([]);
    const [toast, setToast] = useState<{
        kind: "success" | "error";
        text: string;
    } | null>(null);
    const [busy, setBusy] = useState(false);
    const [aiRecommendation, setAiRecommendation] = useState<AiRecommendation | null>(null);
    const [aiRecommendationBusy, setAiRecommendationBusy] = useState(false);
    const offers = useMemo(() => new Map(quote.offer_lines.map(line => [`${line.quote_supplier_id}:${line.quote_item_id}`, line])), [quote.offer_lines]);
    const isNonLowest = Boolean(selectedSupplier && quote.comparison.lowest_supplier_id && selectedSupplier !== quote.comparison.lowest_supplier_id);
    async function refresh() {
        const response = await fetch(`/api/steven/quotes/${quote.id}`, { cache: "no-store" });
        const payload = await response.json();
        if (response.ok)
            setQuote(payload.data);
    }
    async function post(path: string, body?: unknown, headers?: Record<string, string>) {
        setBusy(true);
        setToast(null);
        const response = await securedFetch(`/api/steven/${path}`, { method: "POST", headers: { ...(body ? { "content-type": "application/json" } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
        const payload = await response.json();
        setBusy(false);
        if (!response.ok) {
            setToast({ kind: "error", text: payload?.error?.message ?? label("\u64CD\u4F5C\u5931\u8D25\u3002") });
            return null;
        }
        if (payload.data?.quote)
            setQuote(payload.data.quote);
        else if (payload.data?.id === quote.id)
            setQuote(payload.data);
        return payload.data;
    }
    function updateEntry(field: string, value: string) { setEntry(current => ({ ...current, [field]: value })); }
    async function saveEntry() {
        let path = "";
        let body: Record<string, unknown> = {};
        if (entryKind === "item") {
            path = `quotes/${quote.id}/items`;
            body = { item_code: entry.item_code, item: entry.item, specification: entry.specification ?? "", qty: Number(entry.qty), unit: entry.unit };
        }
        if (entryKind === "supplier") {
            path = `quotes/${quote.id}/suppliers`;
            body = { supplier_code: entry.supplier_code, supplier_name: entry.supplier_name, currency: entry.currency || quote.currency, valid_until: entry.valid_until, freight: Number(entry.freight), tax: Number(entry.tax) };
        }
        if (entryKind === "offer") {
            path = `quotes/${quote.id}/offer-lines`;
            body = { quote_supplier_id: entry.quote_supplier_id, quote_item_id: entry.quote_item_id, unit_price: Number(entry.unit_price), remark: entry.remark ?? "" };
        }
        const data = await post(path, body);
        if (data) {
            setEntry({ currency: quote.currency });
            setToast({ kind: "success", text: label("\u7ED3\u6784\u5316\u6570\u636E\u5DF2\u4FDD\u5B58\uFF0C\u5E76\u91CD\u65B0\u8BA1\u7B97\u5B8C\u6574\u6027\u4E0E\u6392\u5E8F\u3002") });
        }
    }
    async function saveRecommendation() {
        if (!selectedSupplier)
            return setToast({ kind: "error", text: label("\u63A8\u8350\u4F9B\u5E94\u5546\u9ED8\u8BA4\u7A7A\u767D\uFF1B\u5982\u9700\u63D0\u4EA4\uFF0C\u8BF7\u7531\u4EBA\u5DE5\u9009\u62E9\u3002") });
        if (isNonLowest && (!reason.trim() || !opinion.trim()))
            return setToast({ kind: "error", text: label("\u9009\u62E9\u975E\u6700\u4F4E\u4EF7\u4F9B\u5E94\u5546\u65F6\uFF0C\u975E\u6700\u4F4E\u4EF7\u7406\u7531\u548C\u5BA1\u6279\u610F\u89C1\u4E24\u9879\u7F3A\u4E00\u4E0D\u53EF\u3002") });
        const data = await post(`quotes/${quote.id}/recommendation`, { recommended_supplier_id: selectedSupplier, non_lowest_reason: reason, approval_opinion: opinion });
        if (data) {
            setDialog(null);
            setToast({ kind: "success", text: label("\u4EBA\u5DE5\u63A8\u8350\u5DF2\u4FDD\u5B58\u5E76\u5199\u5165\u5BA1\u8BA1\u8BB0\u5F55\u3002") });
        }
    }
    async function analyzeRecommendation() {
        setAiRecommendationBusy(true);
        setToast(null);
        const response = await securedFetch(`/api/steven/quotes/${quote.id}/ai-recommend`, { method: "POST" });
        const payload = await response.json().catch(() => null);
        setAiRecommendationBusy(false);
        if (!response.ok) {
            setAiRecommendation(null);
            setToast({ kind: "error", text: payload?.error?.message ?? label("AI 分析推荐失败。") });
            return;
        }
        setAiRecommendation(payload.data as AiRecommendation);
    }
    function adoptAiRecommendation() {
        if (!aiRecommendation) return;
        setSelectedSupplier(aiRecommendation.recommended_supplier_id);
        setReason("");
        setOpinion("");
        setDialog("recommend");
    }
    async function submitApproval() { const data = await post(`quotes/${quote.id}/submit-approval`); if (data) {
        setDialog(null);
        setToast({ kind: "success", text: label("\u5DF2\u63D0\u4EA4\u4EBA\u5DE5\u5BA1\u6279\uFF1B\u7CFB\u7EDF\u6CA1\u6709\u81EA\u52A8\u6279\u51C6\u3002") });
    } }
    async function decideApproval() { if (!approvalOpinion.trim())
        return setToast({ kind: "error", text: label("\u8BF7\u586B\u5199\u5BA1\u6279\u610F\u89C1\u3002") }); const data = await post(`quotes/${quote.id}/${dialog === "reject" ? "reject" : "approve"}`, { opinion: approvalOpinion }); if (data) {
        setDialog(null);
        setToast({ kind: "success", text: label(dialog === "reject" ? "采购事项已退回，可重新提交。" : "审批人已明确批准。") });
    } }
    async function exportExcel() { const data = await post(`quotes/${quote.id}/export`); if (data) {
        setDialog(null);
        setToast({ kind: "success", text: label(`已创建新版本 ${data.version.filename}`) });
        await loadVersions();
    } }
    async function precheck() { if (!file)
        return setToast({ kind: "error", text: label("\u8BF7\u9009\u62E9 XLSX \u6216 UTF-8 CSV\u3002") }); setBusy(true); const form = new FormData(); form.append("quote_id", quote.id); form.append("file", file); const response = await securedFetch("/api/steven/quotes/import", { method: "POST", body: form }); const payload = await response.json(); setBusy(false); if (!response.ok)
        return setToast({ kind: "error", text: payload?.error?.message ?? label("\u9884\u68C0\u5931\u8D25\u3002") }); setPreview(payload.data); setToast({ kind: payload.data.valid ? "success" : "error", text: payload.data.valid ? label("\u9884\u68C0\u901A\u8FC7\uFF0C\u7B49\u5F85\u4EBA\u5DE5\u786E\u8BA4\u5199\u5165\u3002") : label("\u9884\u68C0\u6709\u963B\u65AD\u9519\u8BEF\uFF0C\u672A\u5199\u5165\u3002") }); }
    async function confirmImport() { if (!preview?.batch_id)
        return; const data = await post(`quotes/${quote.id}/confirm-import`, { batch_id: preview.batch_id }); if (data) {
        setPreview(null);
        setDrawer(null);
        setToast({ kind: "success", text: label("\u5DF2\u4EBA\u5DE5\u786E\u8BA4\u5199\u5165\uFF0C\u5E76\u751F\u6210\u5BA1\u8BA1\u4E8B\u4EF6\u3002") });
    } }
    async function createScanCandidate(document: UploadedScanDocument) {
        setBusy(true);
        setToast(null);
        const candidateResponse = await securedFetch(`/api/steven/quotes/${quote.id}/scan`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ source_file_id: document.id }),
        });
        const candidatePayload = await candidateResponse.json().catch(() => null);
        setBusy(false);
        if (!candidateResponse.ok) {
            setToast({ kind: "error", text: candidatePayload?.error?.message ?? label("扫描导入创建失败。") });
            return;
        }
        window.location.href = `/dashboard/steven/quotes/${quote.id}/scan-review/${candidatePayload.data.id}`;
    }
    async function loadAudits() { setDrawer("audit"); const response = await fetch(`/api/steven/quotes/${quote.id}/audit-events`, { cache: "no-store" }); const payload = await response.json(); if (response.ok)
        setAudits(payload.data); }
    async function loadVersions() { setDrawer("versions"); const response = await fetch(`/api/steven/quotes/${quote.id}/versions`, { cache: "no-store" }); const payload = await response.json(); if (response.ok)
        setVersions(payload.data); }
    async function deleteQuote() {
        if (!window.confirm(label(`确定删除采购事项“${quote.subject}”？此操作不可恢复。`)))
            return;
        setBusy(true);
        setToast(null);
        const response = await securedFetch(`/api/steven/quotes/${quote.id}`, { method: "DELETE" });
        const payload = await response.json().catch(() => null);
        setBusy(false);
        if (!response.ok) {
            setToast({ kind: "error", text: payload?.error?.message ?? label("删除失败。") });
            return;
        }
        window.location.href = "/dashboard/steven/quotes";
    }
    return <div className="quote-page">
    <header className="quote-detail-header"><div><Link className="quote-back" href="/dashboard/steven/quotes">{label("\u2190 \u8FD4\u56DE\u91C7\u8D2D\u4E8B\u9879")}</Link><p className="eyebrow">Steven · S2 · {quote.is_demo ? label("\u8131\u654F\u6F14\u793A") : label("\u4EBA\u5DE5\u5F55\u5165")}</p><h1>{quote.subject}</h1><p>{label("\u7CFB\u7EDF\u6700\u4F4E\u4EF7\uFF1A")}<strong>{supplierName(quote.suppliers, quote.comparison.lowest_supplier_id)}</strong>{label("\uFF1B\u4EBA\u5DE5\u63A8\u8350\uFF1A")}<strong>{supplierName(quote.suppliers, quote.recommended_supplier_id)}</strong></p></div><div className="quote-actions"><button className="secondary-button" onClick={() => setDrawer("scan")}>{label("\u626B\u63CF\u5BFC\u5165")}</button><button className="secondary-button" onClick={() => setDrawer("entry")}>{label("\u7ED3\u6784\u5316\u5F55\u5165")}</button><button className="secondary-button" onClick={() => setDrawer("import")}>{label("\u5BFC\u5165\u9884\u68C0")}</button><button className="secondary-button" onClick={() => setDrawer("exceptions")}>{label("\u5F02\u5E38 ")}{quote.comparison.blocking_reasons.length + quote.comparison.warnings.length}</button><button className="secondary-button" onClick={() => void analyzeRecommendation()} disabled={!quote.comparison.comparison_allowed || aiRecommendationBusy}>{aiRecommendationBusy ? label("AI 分析中…") : label("AI 分析推荐")}</button><button className="primary-button" onClick={() => setDialog("recommend")} disabled={!quote.comparison.comparison_allowed}>{label("\u4EBA\u5DE5\u63A8\u8350")}</button>{!(["approved", "exported"].includes(quote.status)) && <button className="secondary-button danger-button" type="button" disabled={busy} onClick={() => void deleteQuote()}>{label("删除此采购事项")}</button>}</div></header>
    {!quote.comparison.comparison_allowed && <section className="quote-blocker" role="alert"><strong>{label("\u5B8C\u6574\u6BD4\u8F83\u5DF2\u963B\u65AD")}</strong>{quote.comparison.blocking_reasons.map(reason => <span key={reason}>{reason}</span>)}</section>}
    {quote.comparison.warnings.length > 0 && <section className="quote-warning"><strong>{label("\u5F02\u5E38\u63D0\u9192")}</strong>{quote.comparison.warnings.map(warning => <span key={warning}>{warning}</span>)}</section>}
    {aiRecommendation && <section className="quote-panel ai-recommendation-card">
      <div className="panel-heading"><div><p className="eyebrow">DeepSeek · {label("仅供人工参考")}</p><h2>{label("AI 建议：")}{aiRecommendation.recommendation}</h2></div><span className="security-note">{label("未写入数据库")}</span></div>
      <p>{aiRecommendation.reason}</p>
      <div className="ai-ranking-grid">{aiRecommendation.ranking.map((entry, index) => <article key={entry.supplier_id}><strong>#{index + 1} · {entry.name}</strong><b>{entry.score}</b><small>{label("优点：")}{entry.pros.join("；") || label("无")}</small><small>{label("注意：")}{entry.cons.join("；") || label("无")}</small></article>)}</div>
      <div className="header-actions"><button className="secondary-button" type="button" onClick={() => setAiRecommendation(null)}>{label("忽略")}</button><button className="primary-button" type="button" onClick={adoptAiRecommendation}>{label("采纳并进入人工推荐")}</button></div>
    </section>}
    <section className="quote-detail-grid"><div className="quote-panel"><div className="panel-heading"><div><p className="eyebrow">{label("\u7ED3\u6784\u5316\u62A5\u4EF7")}</p><h2>{quote.suppliers.length}{label(" \u5BB6\u4F9B\u5E94\u5546 \u00D7 ")}{quote.items.length}{label(" \u4E2A\u54C1\u9879")}</h2></div><span className={`quote-badge ${quote.comparison.comparison_allowed ? "ok" : "danger"}`}>{quote.comparison.actual_offer_count}/{quote.comparison.expected_offer_count}{label(" \u6761\u552F\u4E00\u660E\u7EC6")}</span></div><div className="quote-table-wrap"><table className="quote-table matrix"><caption>{label("\u4F9B\u5E94\u5546\u4E0E\u54C1\u9879\u62A5\u4EF7\u77E9\u9635\uFF0C\u91D1\u989D\u4E3A HKD")}</caption><thead><tr><th>{label("\u54C1\u9879 / \u6570\u91CF")}</th>{quote.suppliers.map(supplier => <th key={supplier.id}>{supplier.supplier_name}<small>{supplier.currency}</small></th>)}</tr></thead><tbody>{quote.items.map(item => <tr key={item.id}><td><strong>{item.item}</strong><small>{item.item_code} · {item.qty} {item.unit}</small></td>{quote.suppliers.map(supplier => { const offer = offers.get(`${supplier.id}:${item.id}`); return <td key={supplier.id}>{offer ? <><strong>${money(offer.unit_price)}</strong><small>{label("\u884C\u603B\u4EF7 $")}{money(offer.line_total)}</small></> : <span className="missing-cell">{label("\u7F3A\u62A5\u4EF7")}</span>}</td>; })}</tr>)}</tbody></table></div></div>
      <aside className="quote-side"><section className="quote-panel"><div className="panel-heading"><div><p className="eyebrow">{label("\u7CFB\u7EDF\u8BA1\u7B97")}</p><h2>{label("\u4EF7\u683C\u6392\u5E8F")}</h2></div></div><ol className="ranking-list">{quote.comparison.ranking.map(entry => <li key={entry.supplier_id}><span>{entry.rank}</span><div><strong>{entry.supplier_name}</strong><small>{label("\u5C0F\u8BA1 $")}{money(entry.subtotal)}{label(" + \u8FD0\u8D39 $")}{money(entry.freight)}{label(" + \u7A0E\u8D39 $")}{money(entry.tax)}</small></div><b>${money(entry.total)}</b></li>)}</ol>{quote.comparison.ranking.length === 0 && <p className="form-note">{label("\u62A5\u4EF7\u4E0D\u5B8C\u6574\u6216\u5E01\u79CD\u4E0D\u4E00\u81F4\uFF0C\u4E0D\u4EA7\u751F\u6700\u4F4E\u4EF7\u7ED3\u8BBA\u3002")}</p>}</section>
      <section className="quote-panel"><p className="eyebrow">{label("\u4EBA\u5DE5\u6D41\u7A0B")}</p><h2>{label("\u786E\u8BA4\u4E0E\u5BFC\u51FA")}</h2><dl className="quote-facts"><div><dt>{label("\u63A8\u8350\u4F9B\u5E94\u5546")}</dt><dd>{supplierName(quote.suppliers, quote.recommended_supplier_id)}</dd></div><div><dt>{label("\u72B6\u6001")}</dt><dd>{statusCopy(locale, quote.status)}</dd></div><div><dt>{label("\u7A0E\u8D39\u53E3\u5F84")}</dt><dd>{label("\u4F9B\u5E94\u5546\u7EA7\u56FA\u5B9A\u91D1\u989D\uFF0C\u4EC5\u8BA1\u4E00\u6B21")}</dd></div></dl><div className="stack-actions"><button className="secondary-button" onClick={() => setDialog("submit")} disabled={!quote.recommended_supplier_id || quote.status !== "ready_for_review"}>{label("\u63D0\u4EA4\u5BA1\u6279")}</button><button className="secondary-button" onClick={() => setDialog("approve")} disabled={quote.status !== "pending_approval"}>{label("\u5BA1\u6279\u4EBA\u5904\u7406")}</button><button className="secondary-button danger-button" disabled={quote.status !== "pending_approval" || busy} onClick={() => setDialog("reject")}>{label("退回采购事项")}</button><button className="primary-button" onClick={() => setDialog("export")} disabled={!['approved', 'exported'].includes(quote.status)}>{label("\u7248\u672C\u5316\u5BFC\u51FA")}</button></div></section></aside>
    </section>
    <div className="quote-low-actions"><button onClick={() => setDrawer("attachments")}>{label("\u9644\u4EF6\u8BE6\u60C5")}</button><button onClick={loadAudits}>{label("\u5BA1\u8BA1\u8BB0\u5F55")}</button><button onClick={loadVersions}>{label("\u5BFC\u51FA\u7248\u672C")}</button></div>
    {drawer && <><button className="drawer-backdrop" aria-label={label("\u5173\u95ED\u62BD\u5C49")} onClick={() => setDrawer(null)}/><aside className="review-drawer quote-drawer" role="dialog" aria-modal="true"><div className="drawer-header"><div><p className="eyebrow">{label("\u4F4E\u9891\u64CD\u4F5C")}</p><h2>{drawer === "entry" ? label("\u7ED3\u6784\u5316\u5F55\u5165") : drawer === "import" ? label("\u5BFC\u5165\u9884\u68C0") : drawer === "scan" ? label("\u626B\u63CF\u5BFC\u5165") : drawer === "exceptions" ? label("\u5F02\u5E38\u8BE6\u60C5") : drawer === "attachments" ? label("\u9644\u4EF6\u8BE6\u60C5") : drawer === "audit" ? label("\u5BA1\u8BA1\u8BB0\u5F55") : label("\u5BFC\u51FA\u7248\u672C")}</h2></div><button className="icon-button" onClick={() => setDrawer(null)}>×</button></div>
      {drawer === "entry" && <div className="drawer-body"><p>{label("\u9010\u9879\u4EBA\u5DE5\u5F55\u5165\u3002\u670D\u52A1\u7AEF\u91CD\u65B0\u6821\u9A8C\u6570\u91CF\u3001\u91D1\u989D\u3001\u5E01\u79CD\u548C\u4F9B\u5E94\u5546+\u54C1\u9879\u552F\u4E00\u7EA6\u675F\u3002")}</p><label className="field-label">{label("\u6570\u636E\u7C7B\u578B")}<select value={entryKind} onChange={e => { setEntryKind(e.target.value as "item" | "supplier" | "offer"); setEntry({ currency: quote.currency }); }}><option value="item">{label("\u6807\u51C6\u54C1\u9879")}</option><option value="supplier">{label("\u4F9B\u5E94\u5546\u62A5\u4EF7\u5355")}</option><option value="offer">{label("\u62A5\u4EF7\u660E\u7EC6")}</option></select></label>
        {entryKind === "item" && <><label className="field-label">{label("\u54C1\u9879\u7F16\u7801")}<input value={entry.item_code ?? ""} onChange={e => updateEntry("item_code", e.target.value)}/></label><label className="field-label">{label("\u54C1\u9879\u540D\u79F0")}<input value={entry.item ?? ""} onChange={e => updateEntry("item", e.target.value)}/></label><label className="field-label">{label("\u89C4\u683C")}<input value={entry.specification ?? ""} onChange={e => updateEntry("specification", e.target.value)}/></label><label className="field-label">{label("\u6570\u91CF\uFF08\u5FC5\u987B\u5927\u4E8E 0\uFF09")}<input type="number" min="0.01" step="0.01" value={entry.qty ?? ""} onChange={e => updateEntry("qty", e.target.value)}/></label><label className="field-label">{label("\u5355\u4F4D")}<input value={entry.unit ?? ""} onChange={e => updateEntry("unit", e.target.value)}/></label></>}
        {entryKind === "supplier" && <><label className="field-label">{label("\u4F9B\u5E94\u5546\u7F16\u7801")}<input value={entry.supplier_code ?? ""} onChange={e => updateEntry("supplier_code", e.target.value)}/></label><label className="field-label">{label("\u4F9B\u5E94\u5546\u540D\u79F0")}<input value={entry.supplier_name ?? ""} onChange={e => updateEntry("supplier_name", e.target.value)}/></label><label className="field-label">{label("\u5E01\u79CD")}<input value={entry.currency ?? quote.currency} onChange={e => updateEntry("currency", e.target.value.toUpperCase())}/></label><label className="field-label">{label("\u62A5\u4EF7\u6709\u6548\u671F")}<input type="date" value={entry.valid_until ?? ""} onChange={e => updateEntry("valid_until", e.target.value)}/></label><label className="field-label">{label("\u4F9B\u5E94\u5546\u7EA7\u8FD0\u8D39")}<input type="number" min="0" step="0.01" value={entry.freight ?? ""} onChange={e => updateEntry("freight", e.target.value)}/></label><label className="field-label">{label("\u4F9B\u5E94\u5546\u7EA7\u7A0E\u8D39")}<input type="number" min="0" step="0.01" value={entry.tax ?? ""} onChange={e => updateEntry("tax", e.target.value)}/></label></>}
        {entryKind === "offer" && <><label className="field-label">{label("\u4F9B\u5E94\u5546")}<select value={entry.quote_supplier_id ?? ""} onChange={e => updateEntry("quote_supplier_id", e.target.value)}><option value="">{label("\u8BF7\u9009\u62E9")}</option>{quote.suppliers.map(s => <option key={s.id} value={s.id}>{s.supplier_name}</option>)}</select></label><label className="field-label">{label("\u54C1\u9879")}<select value={entry.quote_item_id ?? ""} onChange={e => updateEntry("quote_item_id", e.target.value)}><option value="">{label("\u8BF7\u9009\u62E9")}</option>{quote.items.map(item => <option key={item.id} value={item.id}>{item.item}</option>)}</select></label><label className="field-label">{label("\u5355\u4EF7")}<input type="number" min="0" step="0.01" value={entry.unit_price ?? ""} onChange={e => updateEntry("unit_price", e.target.value)}/></label><label className="field-label">{label("\u5907\u6CE8")}<textarea value={entry.remark ?? ""} onChange={e => updateEntry("remark", e.target.value)}/></label></>}
        <button className="primary-button" disabled={busy} onClick={saveEntry}>{label("\u4EBA\u5DE5\u786E\u8BA4\u4FDD\u5B58")}</button></div>}
      {drawer === "import" && <div className="drawer-body"><p>{label("\u4EC5\u63A5\u53D7\u6807\u51C6 XLSX \u6216 UTF-8 CSV\u3002\u9884\u68C0\u4E0D\u4F1A\u5199\u5165\uFF1B\u53EA\u6709\u65E0\u963B\u65AD\u9519\u8BEF\u65F6\uFF0C\u4EBA\u5DE5\u786E\u8BA4\u6309\u94AE\u624D\u53EF\u7528\u3002")}</p><input type="file" accept=".xlsx,.csv" onChange={e => setFile(e.target.files?.[0] ?? null)}/><button className="secondary-button" disabled={busy} onClick={precheck}>{label("\u6267\u884C\u9884\u68C0")}</button>{preview && <div className="preflight"><strong>{preview.valid ? label("\u9884\u68C0\u901A\u8FC7") : label("\u9884\u68C0\u963B\u65AD")}</strong><p>{preview.supplier_count}{label(" \u5BB6\u4F9B\u5E94\u5546 \u00D7 ")}{preview.item_count}{label(" \u4E2A\u54C1\u9879\uFF0C")}{preview.offer_count}/{preview.expected_offer_count}{label(" \u6761\u62A5\u4EF7\u3002")}</p>{preview.issues.map((issue: any, index: number) => <div className={`issue ${issue.severity}`} key={`${issue.code}-${index}`}>{issue.severity === "error" ? label("\u963B\u65AD") : label("\u8B66\u544A")} · {systemMessageCopy(locale, issue.message)}</div>)}<button className="primary-button" disabled={!preview.valid || busy} onClick={confirmImport}>{label("\u4EBA\u5DE5\u786E\u8BA4\u5199\u5165")}</button></div>}</div>}
      {drawer === "scan" && <div className="drawer-body">
        <div className="review-notice prominent">
          <strong>{label("本地 PaddleOCR + DeepSeek 结构化，必须人工确认")}</strong>
          <span>{label("只处理脱敏报价内容；AI 不推荐供应商、不审批、不下单。")}</span>
        </div>
        <p>{label("上传后只生成 needs_review 候选，不会直接写入正式报价表。")}</p>
        <ImageScanUpload
          documentType="supplier_quotation"
          purpose="quotation_extraction"
          disabled={busy}
          onUploaded={createScanCandidate}
          onError={(text) => setToast({ kind: "error", text })}
        />
      </div>}
      {drawer === "exceptions" && <div className="drawer-body">{[...quote.comparison.blocking_reasons, ...quote.comparison.warnings].map(item => <div className="issue error" key={item}>{item}</div>)}{quote.comparison.blocking_reasons.length + quote.comparison.warnings.length === 0 && <p>{label("\u5F53\u524D\u65E0\u5F02\u5E38\u3002")}</p>}</div>}
      {drawer === "attachments" && <div className="drawer-body"><p>{label("附件只用于留档，附件存在也不代表报价数据已经正确。")}</p><div className="ai-disabled"><strong>PaddleOCR / DeepSeek</strong><span>{label("扫描结果只进入待人工复核候选；人工确认前不会写入正式报价。")}</span></div></div>}
      {drawer === "audit" && <div className="drawer-body audit-list">{audits.map((event, index) => <article key={`${event.timestamp}-${index}`}><strong>{auditActionCopy(locale, event.action)}</strong><span>{event.actor} · {new Date(event.timestamp).toLocaleString("zh-HK")}</span></article>)}{audits.length === 0 && <p>{label("\u6682\u65E0\u5F53\u524D\u4E8B\u9879\u5BA1\u8BA1\u4E8B\u4EF6\u3002")}</p>}</div>}
      {drawer === "versions" && <div className="drawer-body audit-list">{versions.map(version => <article key={version.version_number}><strong>v{version.version_number} · {version.filename}</strong><span>SHA-256 {version.sha256.slice(0, 16)}…</span><a className="quote-link" href={`/api/steven/quotes/${quote.id}/versions/${version.version_number}/download`}>{label("\u4E0B\u8F7D\u53EF\u7F16\u8F91 Excel")}</a></article>)}{versions.length === 0 && <p>{label("\u5C1A\u672A\u6B63\u5F0F\u5BFC\u51FA\u3002")}</p>}</div>}
    </aside></>}
    {dialog && <div className="modal-backdrop"><section className="confirm-dialog" role="dialog" aria-modal="true"><p className="eyebrow">{label("\u663E\u5F0F\u4EBA\u5DE5\u786E\u8BA4")}</p><h2>{dialog === "recommend" ? label("\u586B\u5199\u4EBA\u5DE5\u63A8\u8350") : dialog === "submit" ? label("\u63D0\u4EA4\u5BA1\u6279") : dialog === "approve" ? label("\u5BA1\u6279\u4EBA\u5904\u7406") : dialog === "reject" ? label("退回采购事项") : label("\u521B\u5EFA\u65B0 Excel \u7248\u672C")}</h2>{dialog === "recommend" && <><label className="field-label">{label("\u63A8\u8350\u4F9B\u5E94\u5546")}<select value={selectedSupplier} onChange={e => setSelectedSupplier(e.target.value)}><option value="">{label("\u4FDD\u6301\u7A7A\u767D")}</option>{quote.suppliers.map(s => <option key={s.id} value={s.id}>{s.supplier_name}</option>)}</select></label>{isNonLowest && <><label className="field-label">{label("\u975E\u6700\u4F4E\u4EF7\u7406\u7531")}<textarea value={reason} onChange={e => setReason(e.target.value)}/></label><label className="field-label">{label("\u5BA1\u6279\u610F\u89C1")}<textarea value={opinion} onChange={e => setOpinion(e.target.value)}/></label></>}</>}{dialog === "submit" && <p>{label("\u63D0\u4EA4\u540E\u4EC5\u5EFA\u7ACB\u5F85\u5BA1\u6279\u4EFB\u52A1\uFF0C\u4E0D\u4F1A\u81EA\u52A8\u6279\u51C6\u3002")}</p>}{(dialog === "approve" || dialog === "reject") && <label className="field-label">{label("\u5BA1\u6279\u610F\u89C1")}<textarea value={approvalOpinion} onChange={e => setApprovalOpinion(e.target.value)}/></label>}{dialog === "export" && <p>{label("\u786E\u8BA4\u540E\u521B\u5EFA\u65B0\u7684\u53EF\u7F16\u8F91 XLSX \u7248\u672C\uFF0C\u7EDD\u4E0D\u8986\u76D6\u5DF2\u6709\u7248\u672C\u3002")}</p>}<div><button className="secondary-button" onClick={() => setDialog(null)}>{label("\u53D6\u6D88")}</button><button className="primary-button" disabled={busy} onClick={dialog === "recommend" ? saveRecommendation : dialog === "submit" ? submitApproval : dialog === "approve" || dialog === "reject" ? decideApproval : exportExcel}>{label("\u786E\u8BA4")}</button></div></section></div>}
    {toast && <div className={`toast-region ${toast.kind === "error" ? "error" : ""}`} role="status"><strong>{toast.kind === "success" ? label("\u64CD\u4F5C\u5B8C\u6210") : label("\u64CD\u4F5C\u672A\u6267\u884C")}</strong><span>{systemMessageCopy(locale, toast.text)}</span><button className="text-button" onClick={() => setToast(null)}>{label("\u5173\u95ED")}</button></div>}
  </div>;
}
