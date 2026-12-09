"use client";
import { useMemo, useState } from "react";
import { securedFetch } from "@/lib/client-security";
import type { InventoryCount, InventoryImportBatch, InventoryItem, } from "@/lib/steven-inventory-adapter";
import { fixedCopy, systemMessageCopy } from "@/lib/i18n";
import { useLocale } from "@/components/i18n/locale-provider";
import { PaginationControls, STEVEN_PAGE_SIZE } from "@/components/steven/pagination-controls";
import { InventoryAiTools } from "@/components/steven/inventory-ai-tools";
const statusLabel: Record<string, string> = {
    draft: "草稿",
    submitted: "待审批",
    approved: "已批准",
    returned: "已退回",
};
type CountLineForm = {
    inventory_item_id: string;
    counted_quantity: string;
    confirmed_order_quantity: string;
    manual_reason: string;
    remark: string;
};
function today() {
    return new Date().toISOString().slice(0, 10);
}
function emptyLine(item: InventoryItem): CountLineForm {
    const suggested = Math.max(0, item.target_stock - item.book_quantity);
    return {
        inventory_item_id: item.id,
        counted_quantity: String(item.book_quantity),
        confirmed_order_quantity: String(suggested),
        manual_reason: "",
        remark: "",
    };
}
export function StevenInventoryList({ initialItems, initialCounts, }: {
    initialItems: InventoryItem[];
    initialCounts: InventoryCount[];
}) {
    const { locale } = useLocale();
    const label = (simplified: string) => fixedCopy(locale, simplified);
    const [items, setItems] = useState(initialItems);
    const [query, setQuery] = useState("");
    const [status, setStatus] = useState("all");
    const [itemPage, setItemPage] = useState(1);
    const [countPage, setCountPage] = useState(1);
    const inventoryLocations = useMemo(() => Array.from(new Set(items.map((item) => item.location.trim()).filter(Boolean))).sort(), [items]);
    const [dialog, setDialog] = useState<"item" | "count" | "import" | null>(null);
    const [editingItemId, setEditingItemId] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [exportBusy, setExportBusy] = useState(false);
    const [exportMessage, setExportMessage] = useState("");
    const [importFile, setImportFile] = useState<File | null>(null);
    const [importBatch, setImportBatch] = useState<InventoryImportBatch | null>(null);
    const [itemForm, setItemForm] = useState({
        sku: "DEMO-S3-PAPER-A4",
        item_name: "A4 影印纸（脱敏）",
        category: "办公耗材",
        location: "DEMO-STORE-A",
        book_quantity: "12",
        safety_stock: "10",
        target_stock: "30",
        status: "active",
    });
    const [countNumber, setCountNumber] = useState(`DEMO-S3-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`);
    const [countDate, setCountDate] = useState(today());
    const [countLines, setCountLines] = useState<CountLineForm[]>(initialItems.slice(0, 5).map(emptyLine));
    const filteredCounts = useMemo(() => initialCounts.filter((count) => {
        const matchesStatus = status === "all" || count.status === status;
        const text = `${count.count_number} ${count.lines.map((line) => line.item_name).join(" ")}`.toLowerCase();
        return matchesStatus && text.includes(query.toLowerCase());
    }), [initialCounts, query, status]);
    const paginatedItems = useMemo(() => items.slice((itemPage - 1) * STEVEN_PAGE_SIZE, itemPage * STEVEN_PAGE_SIZE), [itemPage, items]);
    const paginatedCounts = useMemo(() => filteredCounts.slice((countPage - 1) * STEVEN_PAGE_SIZE, countPage * STEVEN_PAGE_SIZE), [countPage, filteredCounts]);
    function updateItem(field: string, value: string) {
        setItemForm((current) => ({ ...current, [field]: value }));
    }
    function openNewItem() {
        setEditingItemId(null);
        setItemForm({
            sku: `DEMO-S3-${Date.now().toString().slice(-6)}`,
            item_name: "脱敏消耗品",
            category: "演示类别",
            location: "DEMO-STORE-A",
            book_quantity: "0",
            safety_stock: "5",
            target_stock: "10",
            status: "active",
        });
        setMessage("");
        setDialog("item");
    }
    function openEditItem(item: InventoryItem) {
        setEditingItemId(item.id);
        setItemForm({
            sku: item.sku,
            item_name: item.item_name,
            category: item.category,
            location: item.location,
            book_quantity: String(item.book_quantity),
            safety_stock: String(item.safety_stock),
            target_stock: String(item.target_stock),
            status: item.status,
        });
        setMessage("");
        setDialog("item");
    }
    async function saveItem() {
        setBusy(true);
        setMessage("");
        const response = await securedFetch(editingItemId ? `/api/steven/inventory-items/${editingItemId}` : "/api/steven/inventory-items", {
            method: editingItemId ? "PATCH" : "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                sku: itemForm.sku,
                item_name: itemForm.item_name,
                category: itemForm.category,
                location: itemForm.location,
                book_quantity: Number(itemForm.book_quantity),
                safety_stock: Number(itemForm.safety_stock),
                target_stock: Number(itemForm.target_stock),
                ...(editingItemId ? { status: itemForm.status } : { is_demo: true }),
            }),
        });
        const payload = await response.json().catch(() => null);
        setBusy(false);
        if (!response.ok) {
            setMessage(payload?.error?.message ?? label("\u5E93\u5B58\u54C1\u9879\u4FDD\u5B58\u5931\u8D25\u3002"));
            return;
        }
        setItems((current) => {
            const without = current.filter((item) => item.id !== payload.data.id);
            return [...without, payload.data].sort((left, right) => `${left.location}${left.sku}`.localeCompare(`${right.location}${right.sku}`, "zh-HK"));
        });
        setDialog(null);
    }
    function openNewCount() {
        setCountNumber(`DEMO-S3-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`);
        setCountDate(today());
        setCountLines(items.filter((item) => item.status === "active").slice(0, 5).map(emptyLine));
        setMessage("");
        setDialog("count");
    }
    function openImport() {
        setImportFile(null);
        setImportBatch(null);
        setMessage("");
        setDialog("import");
    }
    async function exportAllItems() {
        setExportBusy(true);
        setExportMessage("");
        const response = await securedFetch("/api/steven/inventory-items/export");
        if (!response.ok) {
            const payload = await response.json().catch(() => null);
            setExportBusy(false);
            setExportMessage(payload?.error?.message ?? label("全部库存 Excel 导出失败。"));
            return;
        }
        const blob = await response.blob();
        const disposition = response.headers.get("content-disposition") ?? "";
        const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1] ?? "steven-inventory-all.xlsx";
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
        setExportBusy(false);
        setExportMessage(label("全部库存 Excel 已导出。"));
    }
    async function preflightImport() {
        if (!importFile) {
            setMessage(label("\u8BF7\u5148\u9009\u62E9 XLSX \u6587\u4EF6\u3002"));
            return;
        }
        setBusy(true);
        setMessage("");
        const body = new FormData();
        body.append("file", importFile);
        const response = await securedFetch("/api/steven/inventory-items/import/preflight", {
            method: "POST",
            body,
        });
        const payload = await response.json().catch(() => null);
        setBusy(false);
        if (!response.ok) {
            setMessage(payload?.error?.message ?? label("\u5E93\u5B58 Excel \u9884\u68C0\u5931\u8D25\u3002"));
            return;
        }
        setImportBatch(payload.data);
    }
    async function confirmImport() {
        if (!importBatch || importBatch.invalid_count || importBatch.issues.length)
            return;
        setBusy(true);
        setMessage("");
        const response = await securedFetch(`/api/steven/inventory-items/import/${importBatch.id}/confirm`, {
            method: "POST",
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
            setBusy(false);
            setMessage(payload?.error?.message ?? label("\u5E93\u5B58 Excel \u786E\u8BA4\u5199\u5165\u5931\u8D25\u3002"));
            return;
        }
        const itemsResponse = await securedFetch("/api/steven/inventory-items");
        const itemsPayload = await itemsResponse.json().catch(() => null);
        setBusy(false);
        if (!itemsResponse.ok) {
            setImportBatch(payload.data);
            setMessage(itemsPayload?.error?.message ?? label("\u5BFC\u5165\u5DF2\u786E\u8BA4\uFF0C\u4F46\u5E93\u5B58\u5217\u8868\u5237\u65B0\u5931\u8D25\uFF0C\u8BF7\u91CD\u65B0\u8F7D\u5165\u9875\u9762\u3002"));
            return;
        }
        setItems(itemsPayload.data);
        setImportBatch(payload.data);
        setMessage(label(`已确认写入 ${payload.data.valid_count} 个脱敏库存品项。`));
    }
    function updateCountLine(index: number, field: keyof CountLineForm, value: string) {
        setCountLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, [field]: value } : line));
    }
    function addCountLine() {
        const used = new Set(countLines.map((line) => line.inventory_item_id));
        const item = items.find((candidate) => candidate.status === "active" && !used.has(candidate.id));
        if (item)
            setCountLines((current) => [...current, emptyLine(item)]);
    }
    async function createCount() {
        setBusy(true);
        setMessage("");
        const response = await securedFetch("/api/steven/inventory-counts", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                count_number: countNumber,
                count_date: countDate,
                is_demo: true,
                lines: countLines.map((line) => ({
                    inventory_item_id: line.inventory_item_id,
                    counted_quantity: Number(line.counted_quantity),
                    confirmed_order_quantity: Number(line.confirmed_order_quantity),
                    manual_reason: line.manual_reason,
                    remark: line.remark,
                })),
            }),
        });
        const payload = await response.json().catch(() => null);
        setBusy(false);
        if (!response.ok) {
            setMessage(payload?.error?.message ?? label("\u76D8\u70B9\u5355\u521B\u5EFA\u5931\u8D25\u3002"));
            return;
        }
        window.location.assign(`/dashboard/steven/inventory/${payload.data.id}`);
    }
    return <div className="quote-page inventory-page">
    <header className="quote-page-header">
      <div>
        <p className="eyebrow">Steven · S3</p>
        <h1>{label("\u6D88\u8017\u54C1\u5E93\u5B58")}</h1>
        <p>{label("\u7EF4\u62A4\u8131\u654F\u5E93\u5B58\u3001\u4EBA\u5DE5\u76D8\u70B9\u4E0E\u8865\u8D27\u786E\u8BA4\uFF1B\u7CFB\u7EDF\u53EA\u8BA1\u7B97\u5DEE\u5F02\u548C\u5EFA\u8BAE\uFF0C\u4E0D\u786E\u8BA4\u5B9E\u7269\u5E93\u5B58\u6216\u81EA\u52A8\u4E0B\u5355\u3002")}</p>
      </div>
      <div className="quote-actions">
        <button className="secondary-button" type="button" disabled={exportBusy} onClick={exportAllItems}>{exportBusy ? label("导出中…") : label("导出全部库存")}</button>
        <button className="secondary-button" type="button" onClick={openImport}>{label("Excel \u6279\u91CF\u5BFC\u5165")}</button>
        <InventoryAiTools locations={inventoryLocations} onCompleted={() => window.location.reload()} />
        <button className="secondary-button" type="button" onClick={openNewItem}>{label("\u65B0\u589E\u5E93\u5B58\u54C1\u9879")}</button>
        <button className="primary-button" type="button" disabled={!items.length} onClick={openNewCount}>{label("\u53D1\u8D77\u76D8\u70B9")}</button>
      </div>
    </header>
    {exportMessage && <p className={exportMessage.includes("失败") || exportMessage.includes("失敗") ? "form-error" : "form-note"} role="status">{systemMessageCopy(locale, exportMessage)}</p>}
    <section className="review-notice prominent">
      <strong>{label("\u5F53\u524D\u4F7F\u7528\u672C\u673A\u79BB\u7EBF\u8131\u654F\u6F14\u793A\u8D44\u6599")}</strong>
      <span>{label("PaddleOCR + DeepSeek 默认启用；所有 AI 结果须经人工确认")}</span>
    </section>
    <section className="quote-stat-grid">
      <article><span>{label("\u5E93\u5B58\u54C1\u9879")}</span><strong>{items.length}</strong></article>
      <article><span>{label("\u4F4E\u4E8E\u5B89\u5168\u5E93\u5B58")}</span><strong>{items.filter((item) => item.book_quantity < item.safety_stock).length}</strong></article>
      <article><span>{label("\u5F85\u5BA1\u6279\u76D8\u70B9")}</span><strong>{initialCounts.filter((item) => item.status === "submitted").length}</strong></article>
      <article><span>{label("\u5DF2\u6279\u51C6\u76D8\u70B9")}</span><strong>{initialCounts.filter((item) => item.status === "approved").length}</strong></article>
    </section>
    <section className="quote-panel">
      <div className="panel-heading"><div><p className="eyebrow">{label("SKU / \u5E93\u4F4D")}</p><h2>{label("\u5E93\u5B58\u54C1\u9879")}</h2></div><span className="security-note">{label("\u670D\u52A1\u7AEF NFKC + \u5927\u5C0F\u5199\u552F\u4E00")}</span></div>
      <div className="quote-table-wrap">
        <table className="quote-table inventory-item-table">
          <caption>{label("S3 \u5E93\u5B58\u54C1\u9879")}</caption>
          <thead><tr><th>{label("SKU / \u54C1\u9879")}</th><th>{label("\u7C7B\u522B")}</th><th>{label("\u5E93\u4F4D")}</th><th>{label("\u8D26\u9762\u91CF")}</th><th>{label("\u5B89\u5168 / \u76EE\u6807")}</th><th>{label("\u72B6\u6001")}</th><th /></tr></thead>
          <tbody>{paginatedItems.map((item) => <tr key={item.id}>
            <td><strong>{item.sku}</strong><small>{item.item_name}</small></td>
            <td>{item.category}</td><td>{item.location}</td>
            <td>{item.book_quantity}</td><td>{item.safety_stock} / {item.target_stock}</td>
            <td>{item.book_quantity < item.safety_stock ? <span className="quote-badge danger">{label("\u4F4E\u5E93\u5B58")}</span> : <span className="quote-badge ok">{label("\u6B63\u5E38")}</span>}</td>
            <td><button className="text-button" type="button" onClick={() => openEditItem(item)}>{label("\u7F16\u8F91")}</button></td>
          </tr>)}</tbody>
        </table>
      </div>
      <PaginationControls page={itemPage} totalItems={items.length} onPageChange={setItemPage} />
    </section>
    <section className="quote-panel">
      <div className="quote-toolbar">
        <input aria-label={label("\u641C\u7D22\u76D8\u70B9\u5355")} placeholder={label("\u641C\u7D22\u76D8\u70B9\u7F16\u53F7\u6216\u54C1\u9879")} value={query} onChange={(event) => { setQuery(event.target.value); setCountPage(1); }}/>
        <select aria-label={label("\u76D8\u70B9\u72B6\u6001\u7B5B\u9009")} value={status} onChange={(event) => { setStatus(event.target.value); setCountPage(1); }}>
          <option value="all">{label("\u5168\u90E8\u72B6\u6001")}</option><option value="draft">{label("\u8349\u7A3F")}</option><option value="submitted">{label("\u5F85\u5BA1\u6279")}</option><option value="approved">{label("\u5DF2\u6279\u51C6")}</option><option value="returned">{label("\u5DF2\u9000\u56DE")}</option>
        </select>
        <span className="security-note">{label("Excel \u5386\u53F2\u4E0D\u53EF\u8986\u76D6")}</span>
      </div>
      <div className="quote-table-wrap">
        <table className="quote-table">
          <caption>{label("S3 \u76D8\u70B9\u5355\u5217\u8868")}</caption>
          <thead><tr><th>{label("\u76D8\u70B9\u5355")}</th><th>{label("\u65E5\u671F")}</th><th>{label("\u660E\u7EC6")}</th><th>{label("\u4F4E\u5E93\u5B58")}</th><th>{label("\u8865\u8D27\u786E\u8BA4")}</th><th>{label("\u72B6\u6001")}</th><th /></tr></thead>
          <tbody>{paginatedCounts.map((count) => <tr key={count.id}>
            <td><strong>{count.count_number}</strong><small>{count.is_demo ? label("\u8131\u654F\u6F14\u793A\u8D44\u6599") : label("\u4EBA\u5DE5\u5F55\u5165")}</small></td>
            <td>{count.count_date}</td><td>{count.lines.length}{label(" \u9879")}</td>
            <td>{count.lines.filter((line) => line.is_low_stock).length}{label(" \u9879")}</td>
            <td>{count.lines.reduce((sum, line) => sum + line.confirmed_order_quantity, 0)}</td>
            <td><span className={`quote-badge inventory-status-${count.status}`}>{label(statusLabel[count.status] ?? count.status)}</span></td>
            <td><a className="quote-link" href={`/dashboard/steven/inventory/${count.id}`}>{label("\u6253\u5F00 \u2192")}</a></td>
          </tr>)}</tbody>
        </table>
        {!filteredCounts.length && <div className="quote-empty">{label("\u6682\u65E0\u7B26\u5408\u6761\u4EF6\u7684\u76D8\u70B9\u5355\u3002")}</div>}
      </div>
      <PaginationControls page={countPage} totalItems={filteredCounts.length} onPageChange={setCountPage} />
    </section>
    {dialog === "item" && <div className="modal-backdrop"><section className="confirm-dialog inventory-dialog" role="dialog" aria-modal="true">
      <p className="eyebrow">{label("\u663E\u5F0F\u4EBA\u5DE5\u7EF4\u62A4")}</p><h2>{editingItemId ? label("\u7F16\u8F91\u5E93\u5B58\u54C1\u9879") : label("\u65B0\u589E\u8131\u654F\u5E93\u5B58\u54C1\u9879")}</h2>
      <div className="tender-form-grid">
        <label className="field-label">SKU<input value={itemForm.sku} onChange={(event) => updateItem("sku", event.target.value)}/></label>
        <label className="field-label">{label("\u54C1\u9879\u540D\u79F0")}<input value={itemForm.item_name} onChange={(event) => updateItem("item_name", event.target.value)}/></label>
        <label className="field-label">{label("\u7C7B\u522B")}<input value={itemForm.category} onChange={(event) => updateItem("category", event.target.value)}/></label>
        <label className="field-label">{label("\u5E93\u4F4D")}<input value={itemForm.location} onChange={(event) => updateItem("location", event.target.value)}/></label>
        <label className="field-label">{label("\u8D26\u9762\u6570\u91CF")}<input type="number" min="0" step="1" value={itemForm.book_quantity} onChange={(event) => updateItem("book_quantity", event.target.value)}/></label>
        <label className="field-label">{label("\u5B89\u5168\u5E93\u5B58")}<input type="number" min="0" step="1" value={itemForm.safety_stock} onChange={(event) => updateItem("safety_stock", event.target.value)}/></label>
        <label className="field-label">{label("\u76EE\u6807\u5E93\u5B58")}<input type="number" min="0" step="1" value={itemForm.target_stock} onChange={(event) => updateItem("target_stock", event.target.value)}/></label>
        {editingItemId && <label className="field-label">{label("\u72B6\u6001")}<select value={itemForm.status} onChange={(event) => updateItem("status", event.target.value)}><option value="active">{label("\u542F\u7528")}</option><option value="inactive">{label("\u505C\u7528")}</option></select></label>}
      </div>
      <p className="form-note">{label("\u670D\u52A1\u7AEF\u91CD\u65B0\u6821\u9A8C\u975E\u8D1F\u6574\u6570\u3001\u76EE\u6807\u5E93\u5B58\u4E0E\u5B89\u5168\u5E93\u5B58\u3001SKU \u5F52\u4E00\u5316\u552F\u4E00\uFF1B\u524D\u7AEF\u503C\u4E0D\u4F5C\u4E3A\u53EF\u4FE1\u5BA1\u8BA1\u6216 actor\u3002")}</p>
      {message && <p className="form-error" role="alert">{systemMessageCopy(locale, message)}</p>}
      <div><button className="secondary-button" type="button" onClick={() => setDialog(null)}>{label("\u53D6\u6D88")}</button><button className="primary-button" type="button" disabled={busy} onClick={saveItem}>{busy ? label("\u4FDD\u5B58\u4E2D\u2026") : label("\u4EBA\u5DE5\u786E\u8BA4\u4FDD\u5B58")}</button></div>
    </section></div>}
    {dialog === "count" && <div className="modal-backdrop"><section className="confirm-dialog inventory-count-dialog" role="dialog" aria-modal="true">
      <p className="eyebrow">{label("\u4EBA\u5DE5\u53D1\u8D77\u76D8\u70B9")}</p><h2>{label("\u65B0\u5EFA\u8131\u654F\u76D8\u70B9\u5355")}</h2>
      <div className="inventory-count-meta">
        <label className="field-label">{label("\u76D8\u70B9\u5355\u7F16\u53F7")}<input value={countNumber} onChange={(event) => setCountNumber(event.target.value)}/></label>
        <label className="field-label">{label("\u76D8\u70B9\u65E5\u671F")}<input type="date" value={countDate} onChange={(event) => setCountDate(event.target.value)}/></label>
      </div>
      <div className="inventory-line-editor">{countLines.map((line, index) => {
                const item = items.find((candidate) => candidate.id === line.inventory_item_id);
                const counted = Number(line.counted_quantity || 0);
                const suggested = item ? Math.max(0, item.target_stock - counted) : 0;
                return <article key={`${line.inventory_item_id}-${index}`}>
          <div className="inventory-line-heading"><strong>{item?.sku ?? label("\u9009\u62E9\u54C1\u9879")}</strong><button className="text-button" type="button" onClick={() => setCountLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}>{label("\u79FB\u9664")}</button></div>
          <label className="field-label">{label("\u5E93\u5B58\u54C1\u9879")}<select value={line.inventory_item_id} onChange={(event) => updateCountLine(index, "inventory_item_id", event.target.value)}>{items.filter((candidate) => candidate.status === "active").map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.sku} · {candidate.item_name}</option>)}</select></label>
          <div className="inventory-line-grid">
            <label className="field-label">{label("\u8D26\u9762\u91CF")}<input readOnly value={item?.book_quantity ?? 0}/></label>
            <label className="field-label">{label("\u76D8\u70B9\u91CF")}<input type="number" min="0" step="1" value={line.counted_quantity} onChange={(event) => updateCountLine(index, "counted_quantity", event.target.value)}/></label>
            <label className="field-label">{label("\u7CFB\u7EDF\u5EFA\u8BAE")}<input readOnly value={suggested}/></label>
            <label className="field-label">{label("\u4EBA\u5DE5\u786E\u8BA4\u8865\u8D27")}<input type="number" min="0" step="1" value={line.confirmed_order_quantity} onChange={(event) => updateCountLine(index, "confirmed_order_quantity", event.target.value)}/></label>
          </div>
          <label className="field-label">{label("\u504F\u79BB\u7406\u7531")}<input placeholder={label("\u4EBA\u5DE5\u6570\u91CF\u4E0E\u7CFB\u7EDF\u5EFA\u8BAE\u4E0D\u540C\u65F6\u5FC5\u586B")} value={line.manual_reason} onChange={(event) => updateCountLine(index, "manual_reason", event.target.value)}/></label>
          <label className="field-label">{label("\u5907\u6CE8")}<input value={line.remark} onChange={(event) => updateCountLine(index, "remark", event.target.value)}/></label>
        </article>;
            })}</div>
      <button className="secondary-button" type="button" disabled={countLines.length >= items.filter((item) => item.status === "active").length} onClick={addCountLine}>{label("\uFF0B \u6DFB\u52A0 SKU")}</button>
      <p className="form-note">{label("\u5DEE\u5F02\u3001\u4F4E\u5E93\u5B58\u548C\u5EFA\u8BAE\u8BA2\u8D27\u91CF\u7531\u670D\u52A1\u7AEF\u6309\u5E93\u5B58\u5FEB\u7167\u91CD\u65B0\u8BA1\u7B97\uFF1B\u91CD\u590D SKU \u548C\u65E0\u7406\u7531\u504F\u79BB\u4F1A\u963B\u65AD\u6574\u7B14\u4E8B\u52A1\u3002")}</p>
      {message && <p className="form-error" role="alert">{systemMessageCopy(locale, message)}</p>}
      <div><button className="secondary-button" type="button" onClick={() => setDialog(null)}>{label("\u53D6\u6D88")}</button><button className="primary-button" type="button" disabled={busy || !countLines.length} onClick={createCount}>{busy ? label("\u521B\u5EFA\u4E2D\u2026") : label("\u786E\u8BA4\u521B\u5EFA\u76D8\u70B9")}</button></div>
    </section></div>}
    {dialog === "import" && <div className="modal-backdrop"><section className="confirm-dialog inventory-import-dialog" role="dialog" aria-modal="true">
      <p className="eyebrow">{label("\u53D7\u63A7\u6279\u91CF\u5199\u5165")}</p><h2>{label("\u5E93\u5B58 Excel \u6279\u91CF\u5BFC\u5165")}</h2>
      <div className="inventory-import-body">
        <label className="field-label">{label("\u9009\u62E9 XLSX \u6587\u4EF6\n          ")}<input accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" type="file" onChange={(event) => {
                setImportFile(event.target.files?.[0] ?? null);
                setImportBatch(null);
                setMessage("");
            }}/>
        </label>
        <p className="form-note">{label("\u56FA\u5B9A\u5217\uFF1Asku\u3001item_name\u3001category\u3001location\u3001book_quantity\u3001safety_stock\u3001target_stock\u3002\u9884\u68C0\u4E0D\u4F1A\u5199\u5165\u5E93\u5B58\uFF1B\u4EC5\u65E0\u5F02\u5E38\u6279\u6B21\u53EF\u7531\u4EBA\u5DE5\u786E\u8BA4\u5E76\u5728\u5355\u4E00\u4E8B\u52A1\u4E2D\u5199\u5165\u3002")}</p>
        {importBatch && <div className="inventory-import-summary" aria-live="polite">
          <article><span>{label("\u6587\u4EF6")}</span><strong>{importBatch.original_filename}</strong></article>
          <article><span>{label("\u603B\u884C\u6570")}</span><strong>{importBatch.row_count}</strong></article>
          <article><span>{label("\u6709\u6548")}</span><strong>{importBatch.valid_count}</strong></article>
          <article className={importBatch.invalid_count ? "has-error" : ""}><span>{label("\u5F02\u5E38")}</span><strong>{importBatch.invalid_count}</strong></article>
        </div>}
        {importBatch?.issues.map((issue) => <p className="inventory-import-error" key={`${issue.code}-${issue.row}-${issue.field}`}>{label("\n          \u6587\u4EF6\u963B\u65AD\uFF1A")}{systemMessageCopy(locale, issue.message)}
        </p>)}
        {importBatch && <div className="inventory-import-table-wrap">
          <table className="quote-table inventory-import-table">
            <caption>{label("\u5E93\u5B58 Excel \u5BFC\u5165\u9884\u68C0\u7ED3\u679C")}</caption>
            <thead><tr><th>{label("\u884C")}</th><th>{label("SKU / \u54C1\u9879")}</th><th>{label("\u7C7B\u522B / \u5E93\u4F4D")}</th><th>{label("\u8D26\u9762 / \u5B89\u5168 / \u76EE\u6807")}</th><th>{label("\u9884\u68C0")}</th></tr></thead>
            <tbody>{importBatch.rows.map((row) => <tr className={row.status === "invalid" ? "inventory-import-row-invalid" : ""} key={row.id}>
              <td>{row.row_number}</td>
              <td><strong>{String(row.values.sku ?? "")}</strong><small>{String(row.values.item_name ?? "")}</small></td>
              <td>{String(row.values.category ?? "")}<small>{String(row.values.location ?? "")}</small></td>
              <td>{String(row.values.book_quantity ?? "")} / {String(row.values.safety_stock ?? "")} / {String(row.values.target_stock ?? "")}</td>
              <td>{row.errors.length
                        ? <ul className="inventory-import-errors">{row.errors.map((error) => <li key={`${error.code}-${error.field}`}>{error.message}</li>)}</ul>
                        : <span className="quote-badge ok">{row.status === "confirmed" ? label("\u5DF2\u5199\u5165") : label("\u53EF\u5BFC\u5165")}</span>}
              </td>
            </tr>)}</tbody>
          </table>
        </div>}
        {message && <p className={importBatch?.status === "confirmed" ? "form-note" : "form-error"} role="alert">{systemMessageCopy(locale, message)}</p>}
      </div>
      <div>
        <button className="secondary-button" type="button" onClick={() => setDialog(null)}>{label("\u5173\u95ED")}</button>
        <button className="secondary-button" type="button" disabled={busy || !importFile} onClick={preflightImport}>{busy ? label("\u5904\u7406\u4E2D\u2026") : label("\u4E0A\u4F20\u5E76\u9884\u68C0")}</button>
        <button className="primary-button" type="button" disabled={busy || !importBatch || importBatch.status !== "preflight_ready" || importBatch.invalid_count > 0 || importBatch.issues.length > 0} onClick={confirmImport}>
          {importBatch?.status === "confirmed" ? label("\u5DF2\u786E\u8BA4\u5199\u5165") : label("\u4EBA\u5DE5\u786E\u8BA4\u5199\u5165")}
        </button>
      </div>
    </section></div>}
  </div>;
}
