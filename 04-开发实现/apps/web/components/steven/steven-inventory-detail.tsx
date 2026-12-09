"use client";
import Link from "next/link";
import { useState } from "react";
import { securedFetch } from "@/lib/client-security";
import type { InventoryCount, InventoryVersion } from "@/lib/steven-inventory-adapter";
import { auditActionCopy, fixedCopy, statusCopy, systemMessageCopy } from "@/lib/i18n";
import { useLocale } from "@/components/i18n/locale-provider";
type AuditEvent = {
    id: string;
    actor: string;
    action: string;
    timestamp: string;
    request_id: string | null;
};
const statusLabel: Record<string, string> = {
    draft: "草稿",
    submitted: "待审批",
    approved: "已批准",
    returned: "已退回",
};
export function StevenInventoryDetail({ initialCount }: {
    initialCount: InventoryCount;
}) {
    const { locale } = useLocale();
    const label = (simplified: string) => fixedCopy(locale, simplified);
    const [count, setCount] = useState(initialCount);
    const [editOpen, setEditOpen] = useState(false);
    const [decision, setDecision] = useState<"approve" | "return" | null>(null);
    const [opinion, setOpinion] = useState("");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{
        tone: "success" | "error";
        text: string;
    } | null>(null);
    const [audits, setAudits] = useState<AuditEvent[]>([]);
    const [auditOpen, setAuditOpen] = useState(false);
    const [lines, setLines] = useState(count.lines.map((line) => ({
        inventory_item_id: line.inventory_item_id,
        counted_quantity: String(line.counted_quantity),
        confirmed_order_quantity: String(line.confirmed_order_quantity),
        manual_reason: line.manual_reason ?? "",
        remark: line.remark ?? "",
    })));
    async function parseResponse(response: Response) {
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
            setMessage({ tone: "error", text: payload?.error?.message ?? label("\u64CD\u4F5C\u5931\u8D25\u3002") });
            return null;
        }
        return payload.data;
    }
    async function post(path: string, body?: unknown) {
        setBusy(true);
        setMessage(null);
        const response = await securedFetch(`/api/steven/inventory-counts/${count.id}/${path}`, {
            method: "POST",
            headers: body ? { "content-type": "application/json" } : undefined,
            body: body ? JSON.stringify(body) : undefined,
        });
        const data = await parseResponse(response);
        setBusy(false);
        if (data?.count)
            setCount(data.count);
        else if (data?.id === count.id)
            setCount(data);
        return data;
    }
    async function saveRevision() {
        setBusy(true);
        setMessage(null);
        const response = await securedFetch(`/api/steven/inventory-counts/${count.id}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                count_date: count.count_date,
                lines: lines.map((line) => ({
                    inventory_item_id: line.inventory_item_id,
                    counted_quantity: Number(line.counted_quantity),
                    confirmed_order_quantity: Number(line.confirmed_order_quantity),
                    manual_reason: line.manual_reason,
                    remark: line.remark,
                })),
            }),
        });
        const data = await parseResponse(response);
        setBusy(false);
        if (data) {
            setCount(data);
            setLines(data.lines.map((line: InventoryCount["lines"][number]) => ({
                inventory_item_id: line.inventory_item_id,
                counted_quantity: String(line.counted_quantity),
                confirmed_order_quantity: String(line.confirmed_order_quantity),
                manual_reason: line.manual_reason ?? "",
                remark: line.remark ?? "",
            })));
            setEditOpen(false);
            setMessage({ tone: "success", text: label("\u4EBA\u5DE5\u76D8\u70B9\u4FEE\u8BA2\u5DF2\u4FDD\u5B58\uFF0C\u5DEE\u5F02\u548C\u5EFA\u8BAE\u5DF2\u7531\u670D\u52A1\u7AEF\u91CD\u65B0\u8BA1\u7B97\u3002") });
        }
    }
    async function submit() {
        const data = await post("submit");
        if (data)
            setMessage({ tone: "success", text: label("\u76D8\u70B9\u5355\u5DF2\u63D0\u4EA4\uFF1B\u7CFB\u7EDF\u4E0D\u4F1A\u81EA\u52A8\u5BA1\u6279\u6216\u4E0B\u5355\u3002") });
    }
    async function decide() {
        if (decision === "return" && !opinion.trim()) {
            setMessage({ tone: "error", text: label("\u9000\u56DE\u5FC5\u987B\u586B\u5199\u610F\u89C1\u3002") });
            return;
        }
        const data = await post(decision === "approve" ? "approve" : "return", { opinion });
        if (data) {
            setDecision(null);
            setOpinion("");
            setMessage({ tone: "success", text: decision === "approve" ? label("\u72EC\u7ACB\u5BA1\u6279\u4EBA\u5DF2\u6279\u51C6\u76D8\u70B9\u5355\u3002") : label("\u76D8\u70B9\u5355\u5DF2\u9000\u56DE\u4FEE\u8BA2\u3002") });
        }
    }
    async function exportExcel() {
        const data = await post("export");
        if (data)
            setMessage({ tone: "success", text: label(`正式 Excel v${data.version.version_number} 已生成，历史版本未覆盖。`) });
    }
    async function loadAudits() {
        const response = await fetch(`/api/steven/inventory-counts/${count.id}/audit-events`, { cache: "no-store" });
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
            setMessage({ tone: "error", text: payload?.error?.message ?? label("\u5BA1\u8BA1\u8BB0\u5F55\u8F7D\u5165\u5931\u8D25\u3002") });
            return;
        }
        setAudits(payload.data);
        setAuditOpen(true);
    }
    function updateLine(index: number, field: string, value: string) {
        setLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, [field]: value } : line));
    }
    const editable = ["draft", "returned"].includes(count.status);
    const lowStockCount = count.lines.filter((line) => line.is_low_stock).length;
    return <div className="quote-page inventory-page">
    <header className="quote-detail-header">
      <div>
        <Link className="quote-back" href="/dashboard/steven/inventory">{label("\u2190 \u8FD4\u56DE\u5E93\u5B58\u4E0E\u76D8\u70B9")}</Link>
        <p className="eyebrow">Steven · S3 · {count.is_demo ? label("\u8131\u654F\u6F14\u793A") : label("\u4EBA\u5DE5\u5F55\u5165")}</p>
        <h1>{count.count_number}</h1>
        <p>{count.count_date} · {count.lines.length}{label(" \u4E2A SKU \u00B7 ")}{lowStockCount}{label(" \u9879\u4F4E\u5E93\u5B58")}</p>
      </div>
      <div className="quote-actions">
        <span className={`quote-badge inventory-status-${count.status}`}>{label(statusLabel[count.status] ?? count.status)}</span>
        <button className="secondary-button" type="button" disabled={!editable} onClick={() => setEditOpen(true)}>{label("\u4EBA\u5DE5\u4FEE\u8BA2\u76D8\u70B9")}</button>
      </div>
    </header>
    <section className="review-notice prominent">
      <strong>{label("\u7CFB\u7EDF\u5EFA\u8BAE\u4E0D\u7B49\u4E8E\u8865\u8D27\u51B3\u5B9A")}</strong>
      <span>{label("\u5DEE\u5F02\u3001\u4F4E\u5E93\u5B58\u548C\u5EFA\u8BAE\u8BA2\u8D27\u91CF\u7531\u670D\u52A1\u7AEF\u8BA1\u7B97\uFF1B\u4EBA\u5DE5\u786E\u8BA4\u3001\u63D0\u4EA4\u548C\u5BA1\u6279\u4FDD\u6301\u804C\u8D23\u5206\u79BB\uFF0C\u7CFB\u7EDF\u4E0D\u4F1A\u786E\u8BA4\u5B9E\u7269\u5E93\u5B58\u6216\u81EA\u52A8\u4E0B\u5355\u3002")}</span>
    </section>
    <section className="quote-stat-grid">
      <article><span>{label("\u76D8\u70B9\u660E\u7EC6")}</span><strong>{count.lines.length}</strong></article>
      <article><span>{label("\u4F4E\u5E93\u5B58")}</span><strong>{lowStockCount}</strong></article>
      <article><span>{label("\u5DEE\u5F02\u7EDD\u5BF9\u503C")}</span><strong>{count.lines.reduce((sum, line) => sum + Math.abs(line.difference_quantity), 0)}</strong></article>
      <article><span>{label("\u4EBA\u5DE5\u786E\u8BA4\u8865\u8D27")}</span><strong>{count.lines.reduce((sum, line) => sum + line.confirmed_order_quantity, 0)}</strong></article>
    </section>
    <section className="inventory-detail-grid">
      <div className="tender-main-column">
        <section className="quote-panel">
          <div className="panel-heading"><div><p className="eyebrow">{label("\u670D\u52A1\u7AEF\u8BA1\u7B97")}</p><h2>{label("\u76D8\u70B9\u5DEE\u5F02\u4E0E\u8865\u8D27\u786E\u8BA4")}</h2></div><span className="security-note">{label("OCR/AI live\uFF1A\u5173\u95ED")}</span></div>
          <div className="quote-table-wrap">
            <table className="quote-table inventory-count-table">
              <caption>{label("\u76D8\u70B9\u660E\u7EC6\u3001\u5DEE\u5F02\u548C\u8865\u8D27\u5EFA\u8BAE")}</caption>
              <thead><tr><th>{label("SKU / \u54C1\u9879")}</th><th>{label("\u5E93\u4F4D")}</th><th>{label("\u8D26\u9762")}</th><th>{label("\u76D8\u70B9")}</th><th>{label("\u5DEE\u5F02")}</th><th>{label("\u5B89\u5168 / \u76EE\u6807")}</th><th>{label("\u4F4E\u5E93\u5B58")}</th><th>{label("\u7CFB\u7EDF\u5EFA\u8BAE")}</th><th>{label("\u4EBA\u5DE5\u786E\u8BA4")}</th><th>{label("\u7406\u7531")}</th></tr></thead>
              <tbody>{count.lines.map((line) => <tr key={line.id}>
                <td><strong>{line.sku}</strong><small>{line.item_name}</small></td><td>{line.location}</td>
                <td>{line.book_quantity_snapshot}</td><td>{line.counted_quantity}</td>
                <td className={line.difference_quantity === 0 ? "" : line.difference_quantity < 0 ? "negative-quantity" : "positive-quantity"}>{line.difference_quantity > 0 ? `+${line.difference_quantity}` : line.difference_quantity}</td>
                <td>{line.safety_stock_snapshot} / {line.target_stock_snapshot}</td>
                <td>{line.is_low_stock ? <span className="quote-badge danger">{label("\u4F4E\u5E93\u5B58")}</span> : <span className="quote-badge ok">{label("\u6B63\u5E38")}</span>}</td>
                <td>{line.suggested_order_quantity}</td><td>{line.confirmed_order_quantity}</td>
                <td>{line.manual_reason || label("\u6309\u7CFB\u7EDF\u5EFA\u8BAE")}<small>{line.remark || label("\u65E0\u5907\u6CE8")}</small></td>
              </tr>)}</tbody>
            </table>
          </div>
        </section>
        <section className="quote-panel">
          <div className="panel-heading"><div><p className="eyebrow">{label("\u6B63\u5F0F\u6587\u4EF6")}</p><h2>{label("Excel \u7248\u672C\u5386\u53F2")}</h2></div><span className="count-pill">{count.versions.length}{label(" \u4E2A\u7248\u672C")}</span></div>
          <VersionHistory countId={count.id} versions={count.versions}/>
        </section>
      </div>
      <aside className="quote-side">
        <section className="quote-panel">
          <p className="eyebrow">{label("\u4EBA\u5DE5\u6D41\u7A0B")}</p><h2>{label("\u63D0\u4EA4\u3001\u5BA1\u6279\u4E0E\u5BFC\u51FA")}</h2>
          <dl className="quote-facts">
            <div><dt>{label("\u63D0\u4EA4\u4EBA")}</dt><dd>{count.submitted_by ?? label("\u5C1A\u672A\u63D0\u4EA4")}</dd></div>
            <div><dt>{label("\u5BA1\u6279\u4EBA")}</dt><dd>{count.decided_by ?? label("\u5C1A\u672A\u5904\u7406")}</dd></div>
            <div><dt>{label("\u5BA1\u6279\u610F\u89C1")}</dt><dd>{count.decision_opinion || "—"}</dd></div>
          </dl>
          <div className="stack-actions">
            <button className="secondary-button" type="button" disabled={!editable || busy} onClick={submit}>{label("\u63D0\u4EA4\u5BA1\u6279")}</button>
            <button className="secondary-button" type="button" disabled={count.status !== "submitted" || busy} onClick={() => setDecision("approve")}>{label("\u6279\u51C6")}</button>
            <button className="secondary-button danger-button" type="button" disabled={count.status !== "submitted" || busy} onClick={() => setDecision("return")}>{label("\u9000\u56DE")}</button>
            <button className="primary-button" type="button" disabled={count.status !== "approved" || busy} onClick={exportExcel}>{label("\u751F\u6210\u6B63\u5F0F Excel \u65B0\u7248\u672C")}</button>
          </div>
        </section>
        <section className="quote-panel">
          <p className="eyebrow">{label("\u53EF\u8FFD\u6EAF\u6027")}</p><h2>{label("\u5BA1\u8BA1\u4E0E\u8FB9\u754C")}</h2>
          <p className="form-note">{label("\u5173\u952E\u52A8\u4F5C\u8BB0\u5F55 request_id\u3001actor\u3001\u5BF9\u8C61\u548C\u7248\u672C\u53F7\uFF1B\u524D\u7AEF\u4E0D\u80FD\u63D0\u4EA4\u53EF\u4FE1\u5BA1\u6279\u72B6\u6001\u3001actor\u3001\u8DEF\u5F84\u6216\u7248\u672C\u53F7\u3002")}</p>
          <button className="secondary-button" type="button" onClick={loadAudits}>{label("\u67E5\u770B\u4E8B\u9879\u5BA1\u8BA1")}</button>
        </section>
      </aside>
    </section>
    {editOpen && <div className="modal-backdrop"><section className="confirm-dialog inventory-count-dialog" role="dialog" aria-modal="true">
      <p className="eyebrow">{label("\u4EBA\u5DE5\u4FEE\u8BA2")}</p><h2>{label("\u4FEE\u8BA2\u76D8\u70B9\u91CF\u4E0E\u8865\u8D27\u786E\u8BA4")}</h2>
      <div className="inventory-line-editor">{count.lines.map((source, index) => {
                const line = lines[index];
                return <article key={source.id}>
          <div className="inventory-line-heading"><strong>{source.sku} · {source.item_name}</strong><span>{source.location}</span></div>
          <div className="inventory-line-grid">
            <label className="field-label">{label("\u8D26\u9762\u5FEB\u7167")}<input readOnly value={source.book_quantity_snapshot}/></label>
            <label className="field-label">{label("\u672C\u6B21\u76D8\u70B9\u91CF")}<input type="number" min="0" step="1" value={line.counted_quantity} onChange={(event) => updateLine(index, "counted_quantity", event.target.value)}/></label>
            <label className="field-label">{label("\u539F\u7CFB\u7EDF\u5EFA\u8BAE")}<input readOnly value={source.suggested_order_quantity}/></label>
            <label className="field-label">{label("\u4EBA\u5DE5\u786E\u8BA4\u8865\u8D27")}<input type="number" min="0" step="1" value={line.confirmed_order_quantity} onChange={(event) => updateLine(index, "confirmed_order_quantity", event.target.value)}/></label>
          </div>
          <label className="field-label">{label("\u504F\u79BB\u7406\u7531")}<input placeholder={label("\u504F\u79BB\u91CD\u65B0\u8BA1\u7B97\u540E\u7684\u7CFB\u7EDF\u5EFA\u8BAE\u65F6\u5FC5\u586B")} value={line.manual_reason} onChange={(event) => updateLine(index, "manual_reason", event.target.value)}/></label>
          <label className="field-label">{label("\u5907\u6CE8")}<input value={line.remark} onChange={(event) => updateLine(index, "remark", event.target.value)}/></label>
        </article>;
            })}</div>
      <p className="form-note">{label("\u4FDD\u5B58\u65F6\u670D\u52A1\u7AEF\u4F7F\u7528\u5E93\u5B58\u5FEB\u7167\u91CD\u65B0\u8BA1\u7B97\u5DEE\u5F02\u3001\u4F4E\u5E93\u5B58\u548C\u5EFA\u8BAE\uFF1Bsubmitted / approved \u72B6\u6001\u4E0D\u53EF\u7531\u63D0\u4EA4\u4EBA\u4EFB\u610F\u4FEE\u6539\u3002")}</p>
      <div><button className="secondary-button" type="button" onClick={() => setEditOpen(false)}>{label("\u53D6\u6D88")}</button><button className="primary-button" type="button" disabled={busy} onClick={saveRevision}>{label("\u4EBA\u5DE5\u786E\u8BA4\u4FDD\u5B58")}</button></div>
    </section></div>}
    {decision && <div className="modal-backdrop"><section className="confirm-dialog" role="dialog" aria-modal="true">
      <p className="eyebrow">{label("\u72EC\u7ACB\u5BA1\u6279\u4EBA\u64CD\u4F5C")}</p><h2>{decision === "approve" ? label("\u6279\u51C6\u76D8\u70B9\u5355") : label("\u9000\u56DE\u76D8\u70B9\u5355")}</h2>
      <p>{decision === "approve" ? label("\u6279\u51C6\u540E Steven \u624D\u80FD\u751F\u6210\u6B63\u5F0F Excel\uFF1B\u63D0\u4EA4\u4EBA\u81EA\u5BA1\u4F1A\u7531\u670D\u52A1\u7AEF\u8FD4\u56DE 403\u3002") : label("\u9000\u56DE\u610F\u89C1\u5FC5\u586B\uFF1B\u9000\u56DE\u540E\u5FC5\u987B\u7531 Steven \u4FEE\u8BA2\u5E76\u91CD\u65B0\u63D0\u4EA4\u3002")}</p>
      <label className="field-label">{label("\u5BA1\u6279\u610F\u89C1")}<textarea value={opinion} onChange={(event) => setOpinion(event.target.value)}/></label>
      <div><button className="secondary-button" type="button" onClick={() => setDecision(null)}>{label("\u53D6\u6D88")}</button><button className="primary-button" type="button" disabled={busy} onClick={decide}>{label("\u786E\u8BA4")}</button></div>
    </section></div>}
    {auditOpen && <><button className="drawer-backdrop" aria-label={label("\u5173\u95ED\u5BA1\u8BA1\u8BB0\u5F55")} onClick={() => setAuditOpen(false)}/><aside className="review-drawer" role="dialog" aria-modal="true">
      <div className="drawer-header"><div><p className="eyebrow">{label("\u4E8B\u9879\u7EA7\u5BA1\u8BA1")}</p><h2>{label("\u5E93\u5B58\u76D8\u70B9\u64CD\u4F5C\u8BB0\u5F55")}</h2></div><button className="icon-button" type="button" onClick={() => setAuditOpen(false)}>×</button></div>
      <div className="drawer-body audit-list">{audits.map((event) => <article key={event.id}><strong>{auditActionCopy(locale, event.action)}</strong><span>{event.actor} · {new Date(event.timestamp).toLocaleString("zh-HK")}</span><span>request_id：{event.request_id ?? label("\u65E0")}</span></article>)}{!audits.length && <p>{label("\u6682\u65E0\u5F53\u524D\u76D8\u70B9\u4E8B\u9879\u5BA1\u8BA1\u4E8B\u4EF6\u3002")}</p>}</div>
    </aside></>}
    {message && <div className={`toast-region ${message.tone === "error" ? "error" : ""}`} role="status"><strong>{message.tone === "success" ? label("\u64CD\u4F5C\u5B8C\u6210") : label("\u64CD\u4F5C\u672A\u6267\u884C")}</strong><span>{systemMessageCopy(locale, message.text)}</span><button className="text-button" type="button" onClick={() => setMessage(null)}>{label("\u5173\u95ED")}</button></div>}
  </div>;
}
function VersionHistory({ countId, versions }: {
    countId: string;
    versions: InventoryVersion[];
}) {
    const { locale } = useLocale();
    const label = (simplified: string) => fixedCopy(locale, simplified);
    if (!versions.length)
        return <div className="quote-empty">{label("\u5C1A\u672A\u751F\u6210\u6B63\u5F0F Excel\u3002\u4EC5 approved \u72B6\u6001\u53EF\u5BFC\u51FA\u3002")}</div>;
    return <div className="tender-version-list">{versions.map((version) => <article key={version.id}>
    <div><strong>v{version.version_number} · {version.filename}</strong><span>{statusCopy(locale, version.status)} · {version.size_bytes ?? 0} bytes</span></div>
    <div><small>SHA-256 {version.sha256 ? `${version.sha256.slice(0, 20)}…` : label("\u5F85\u5B8C\u6210")}</small>{version.status === "ready" && <a className="quote-link" href={`/api/steven/inventory-counts/${countId}/versions/${version.version_number}/download`}>{label("\u4E0B\u8F7D Excel")}</a>}</div>
  </article>)}</div>;
}
