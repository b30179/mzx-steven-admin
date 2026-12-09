"use client";

import { useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { securedFetch } from "@/lib/client-security";
import { systemMessageCopy, ui } from "@/lib/i18n";

type SmartField = "item" | "item_code" | "specification" | "qty" | "unit" | "location" | "safety_stock" | "target_stock" | "remark";
type SmartBatchRow = {
  row_number: number;
  values: Record<string, unknown>;
  status: string;
  errors: { message: string }[];
};
type SmartResponse = {
  headers: string[];
  sample_rows: Record<string, unknown>[];
  mapping: Record<string, SmartField>;
  unmapped_columns: string[];
  batch?: { id: string; status: string; invalid_count: number; issues: { message: string }[]; row_count: number; valid_count: number; rows: SmartBatchRow[] };
};
type QuickItem = {
  sku: string;
  item_name: string;
  category: string;
  location: string;
  unit: string;
  book_quantity: number;
  safety_stock: number;
  target_stock: number;
  is_demo: true;
};

const fieldOptions: Array<[SmartField, string, string]> = [
  ["item", "品項名稱", "品项名称"], ["item_code", "SKU／物資編碼", "SKU／物资编码"],
  ["specification", "規格／類別", "规格／类别"], ["qty", "帳面數量", "账面数量"],
  ["unit", "單位", "单位"], ["location", "庫位", "库位"],
  ["safety_stock", "安全庫存", "安全库存"], ["target_stock", "目標庫存", "目标库存"],
  ["remark", "備註", "备注"],
];

export function InventoryAiTools({ locations = [], onCompleted }: { locations?: string[]; onCompleted?: () => void }) {
  const { locale } = useLocale();
  const label = (traditional: string, simplified: string) => ui(locale, traditional, simplified);
  const [mode, setMode] = useState<"smart" | "quick" | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [smart, setSmart] = useState<SmartResponse | null>(null);
  const [mapping, setMapping] = useState<Record<string, SmartField | "">>({});
  const [quickText, setQuickText] = useState("");
  const [quickItems, setQuickItems] = useState<QuickItem[]>([]);

  function open(next: "smart" | "quick") {
    setMode(next); setMessage(""); setBusy(false);
    if (next === "smart") { setFile(null); setSmart(null); setMapping({}); }
    else { setQuickText(""); setQuickItems([]); }
  }

  async function analyzeWorkbook() {
    if (!file) { setMessage(label("請先選擇 XLSX 檔案。", "请先选择 XLSX 文件。")); return; }
    setBusy(true); setMessage("");
    const body = new FormData(); body.append("file", file);
    const response = await securedFetch("/api/steven/inventory-items/import/smart", { method: "POST", body });
    const payload = await response.json().catch(() => null); setBusy(false);
    if (!response.ok) { setMessage(systemMessageCopy(locale, payload?.error?.message ?? label("智能列映射失敗。", "智能列映射失败。"))); return; }
    setSmart(payload.data);
    setMapping(Object.fromEntries(payload.data.headers.map((header: string) => [header, payload.data.mapping[header] ?? ""])));
  }

  async function preflightMappedWorkbook() {
    if (!file || !smart) return;
    const selected = Object.values(mapping).filter(Boolean);
    if (new Set(selected).size !== selected.length) { setMessage(label("同一系統欄位不可重複映射。", "同一系统字段不可重复映射。")); return; }
    setBusy(true); setMessage("");
    const body = new FormData(); body.append("file", file);
    body.append("mapping_json", JSON.stringify(Object.fromEntries(Object.entries(mapping).filter(([, value]) => value))));
    const response = await securedFetch("/api/steven/inventory-items/import/smart", { method: "POST", body });
    const payload = await response.json().catch(() => null); setBusy(false);
    if (!response.ok) { setMessage(systemMessageCopy(locale, payload?.error?.message ?? label("映射預檢失敗。", "映射预检失败。"))); return; }
    setSmart(payload.data);
    setMessage(payload.data.batch?.invalid_count ? label("預檢發現異常，請修正原 Excel 後重新上傳。", "预检发现异常，请修正原 Excel 后重新上传。") : label("列映射與資料規則預檢通過，請人工確認寫入。", "列映射与数据规则预检通过，请人工确认写入。"));
  }

  async function confirmSmartImport() {
    if (!smart?.batch) return;
    setBusy(true); setMessage("");
    const response = await securedFetch(`/api/steven/inventory-items/import/${smart.batch.id}/confirm`, { method: "POST" });
    const payload = await response.json().catch(() => null); setBusy(false);
    if (!response.ok) { setMessage(systemMessageCopy(locale, payload?.error?.message ?? label("確認匯入失敗。", "确认导入失败。"))); return; }
    setMessage(label("智能匯入已在單一交易中寫入。", "智能导入已在单一事务中写入。"));
    onCompleted?.();
  }

  async function parseQuickEntry() {
    if (!quickText.trim()) return;
    setBusy(true); setMessage("");
    const response = await securedFetch("/api/steven/inventory-items/quick-entry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: quickText }) });
    const payload = await response.json().catch(() => null); setBusy(false);
    if (!response.ok) { setMessage(systemMessageCopy(locale, payload?.error?.message ?? label("快速錄入解析失敗。", "快速录入解析失败。"))); return; }
    const stamp = Date.now().toString().slice(-8);
    setQuickItems(payload.data.items.map((item: { item: string; location?: string | null; qty: number; unit?: string | null }, index: number) => ({
      sku: `DEMO-QUICK-${stamp}-${String(index + 1).padStart(2, "0")}`,
      item_name: item.item,
      category: label("快速錄入（待維護）", "快速录入（待维护）"),
      unit: item.unit ?? "",
      location: item.location ?? "", book_quantity: item.qty, safety_stock: 0, target_stock: item.qty, is_demo: true,
    })));
    if (payload.data.items.some((item: { location?: string | null }) => !item.location)) {
      setMessage(label("AI 已解析品項與數量；請補充庫位後再人工確認寫入。", "AI 已解析品项与数量；请补充库位后再人工确认写入。"));
    }
  }

  function updateQuick(index: number, field: keyof QuickItem, value: string) {
    setQuickItems(current => current.map((item, itemIndex) => itemIndex === index ? {
      ...item, [field]: ["book_quantity", "safety_stock", "target_stock"].includes(field) ? Number(value) : value,
    } : item));
  }

  function quickItemHasErrors(item: QuickItem) {
    return !item.sku.trim()
      || !item.item_name.trim()
      || !item.category.trim()
      || !item.location.trim()
      || !Number.isInteger(item.book_quantity)
      || !Number.isInteger(item.safety_stock)
      || !Number.isInteger(item.target_stock)
      || item.book_quantity < 0
      || item.safety_stock < 0
      || item.target_stock < item.safety_stock;
  }

  async function confirmQuickEntry() {
    if (quickItems.some(quickItemHasErrors)) {
      setMessage(label("請補齊必填欄位，並確認庫存數量為非負整數且目標庫存不低於安全庫存。", "请补齐必填字段，并确认库存数量为非负整数且目标库存不低于安全库存。"));
      return;
    }
    setBusy(true); setMessage("");
    const response = await securedFetch("/api/steven/inventory-items/quick-entry/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: quickItems.map(item => ({
          sku: item.sku,
          item_name: item.item_name,
          category: item.category,
          location: item.location,
          book_quantity: item.book_quantity,
          safety_stock: item.safety_stock,
          target_stock: item.target_stock,
          is_demo: item.is_demo,
        })),
      }),
    });
    const payload = await response.json().catch(() => null); setBusy(false);
    if (!response.ok) { setMessage(systemMessageCopy(locale, payload?.error?.message ?? label("快速錄入確認失敗。", "快速录入确认失败。"))); return; }
    setMessage(label(`已寫入 ${payload.data.length} 個庫存品項。`, `已写入 ${payload.data.length} 个库存品项。`));
    onCompleted?.();
  }

  return <>
    <button className="secondary-button" type="button" onClick={() => open("smart")}>{label("智能匯入", "智能导入")}</button>
    <button className="secondary-button" type="button" onClick={() => open("quick")}>{label("快速錄入", "快速录入")}</button>
    {mode && <div className="modal-backdrop"><section className="confirm-dialog inventory-ai-dialog" role="dialog" aria-modal="true">
      <p className="eyebrow">DeepSeek · {label("人工確認", "人工确认")}</p>
      <h2>{mode === "smart" ? label("Excel 智能列映射", "Excel 智能列映射") : label("自然語言快速錄入", "自然语言快速录入")}</h2>
      {mode === "smart" ? <div className="inventory-ai-body">
        <label className="field-label">XLSX<input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={event => { setFile(event.target.files?.[0] ?? null); setSmart(null); setMapping({}); }} /></label>
        <p className="form-note">{label("DeepSeek 只篩選並建議可用欄位；新 SKU 會新增，既有脫敏 Demo SKU 會受控更新，正式寫入仍須預檢及人工確認。", "DeepSeek 只筛选并建议可用字段；新 SKU 会新增，已有脱敏 Demo SKU 会受控更新，正式写入仍须预检及人工确认。")}</p>
        {smart && <div className="smart-mapping-grid">{smart.headers.map(header => <label className="field-label" key={header}><span>{header}</span><select value={mapping[header] ?? ""} onChange={event => setMapping(current => ({ ...current, [header]: event.target.value as SmartField | "" }))}><option value="">{label("不匯入", "不导入")}</option>{fieldOptions.map(([field, traditional, simplified]) => <option key={field} value={field}>{label(traditional, simplified)}</option>)}</select><small>{String(smart.sample_rows[0]?.[header] ?? label("無樣本", "无样本"))}</small></label>)}</div>}
        {smart?.batch && <div className="inventory-import-summary"><article><span>{label("總行數", "总行数")}</span><strong>{smart.batch.row_count}</strong></article><article><span>{label("有效", "有效")}</span><strong>{smart.batch.valid_count}</strong></article><article className={smart.batch.invalid_count ? "has-error" : ""}><span>{label("異常", "异常")}</span><strong>{smart.batch.invalid_count}</strong></article></div>}
        {smart?.batch?.issues.map((issue, index) => <p className="inventory-import-error" key={`${issue.message}-${index}`}>{systemMessageCopy(locale, issue.message)}</p>)}
        {smart?.batch?.rows?.length ? <div className="quick-entry-table-wrap"><table className="quote-table"><thead><tr><th>{label("列", "行")}</th><th>SKU</th><th>{label("品項", "品项")}</th><th>{label("動作", "动作")}</th><th>{label("結果", "结果")}</th></tr></thead><tbody>{smart.batch.rows.slice(0, 50).map(row => <tr key={row.row_number}><td>{row.row_number}</td><td>{String(row.values.sku ?? "-")}</td><td>{String(row.values.item_name ?? "-")}</td><td>{row.values._import_action === "update" ? label("更新", "更新") : label("新增", "新增")}</td><td>{row.errors.length ? row.errors.map(error => systemMessageCopy(locale, error.message)).join("；") : label("通過", "通过")}</td></tr>)}</tbody></table></div> : null}
      </div> : <div className="inventory-ai-body">
        <label className="field-label">{label("描述庫存品項與數量；庫位可稍後補充", "描述库存品项与数量；库位可稍后补充")}<textarea rows={4} placeholder={label("例如：A4 影印紙 20包；或 A4 影印紙 20包，庫位 DEMO-STORE-A", "例如：A4 影印纸 20包；或 A4 影印纸 20包，库位 DEMO-STORE-A")} value={quickText} onChange={event => setQuickText(event.target.value)} /></label>
        {quickItems.length > 0 && <div className="quick-entry-review-list">
          <datalist id="inventory-location-options">
            {locations.map(location => <option key={location} value={location} />)}
          </datalist>
          {quickItems.map((item, index) => {
            const skuMissing = !item.sku.trim();
            const itemNameMissing = !item.item_name.trim();
            const categoryMissing = !item.category.trim();
            const locationMissing = !item.location.trim();
            const targetBelowSafety = item.target_stock < item.safety_stock;
            return <article className={quickItemHasErrors(item) ? "has-error" : ""} key={`quick-item-${index}`}>
              <div className="quick-entry-review-heading">
                <strong>{label(`品項 ${index + 1}`, `品项 ${index + 1}`)}</strong>
                <span>{item.unit ? label(`AI 識別單位：${item.unit}`, `AI 识别单位：${item.unit}`) : label("AI 未識別單位", "AI 未识别单位")}</span>
              </div>
              <div className="quick-entry-fields">
                <label className={`field-label ${skuMissing ? "field-error" : ""}`}>SKU
                  <input aria-invalid={skuMissing} value={item.sku} onChange={event => updateQuick(index, "sku", event.target.value)} />
                </label>
                <label className={`field-label ${itemNameMissing ? "field-error" : ""}`}>{label("品項名稱", "品项名称")}
                  <input aria-invalid={itemNameMissing} value={item.item_name} onChange={event => updateQuick(index, "item_name", event.target.value)} />
                </label>
                <label className={`field-label ${categoryMissing ? "field-error" : ""}`}>{label("類別", "类别")}
                  <input aria-invalid={categoryMissing} value={item.category} onChange={event => updateQuick(index, "category", event.target.value)} />
                </label>
                <label className={`field-label ${locationMissing ? "field-error" : ""}`}>{label("庫位（必填）", "库位（必填）")}
                  <input
                    aria-invalid={locationMissing}
                    list="inventory-location-options"
                    placeholder={locations[0] ?? "DEMO-STORE-A"}
                    value={item.location}
                    onChange={event => updateQuick(index, "location", event.target.value)}
                  />
                  {locationMissing && <small>{label("請選擇或輸入庫位後再確認寫入。", "请选择或输入库位后再确认写入。")}</small>}
                </label>
                <label className="field-label">{label("帳面數量", "账面数量")}
                  <input type="number" min="0" step="1" value={item.book_quantity} onChange={event => updateQuick(index, "book_quantity", event.target.value)} />
                </label>
                <label className="field-label">{label("安全庫存", "安全库存")}
                  <input type="number" min="0" step="1" value={item.safety_stock} onChange={event => updateQuick(index, "safety_stock", event.target.value)} />
                </label>
                <label className={`field-label ${targetBelowSafety ? "field-error" : ""}`}>{label("目標庫存", "目标库存")}
                  <input aria-invalid={targetBelowSafety} type="number" min="0" step="1" value={item.target_stock} onChange={event => updateQuick(index, "target_stock", event.target.value)} />
                  {targetBelowSafety && <small>{label("目標庫存不得低於安全庫存。", "目标库存不得低于安全库存。")}</small>}
                </label>
                <label className="field-label quick-entry-unit">{label("識別單位（參考）", "识别单位（参考）")}
                  <input readOnly value={item.unit || label("未識別", "未识别")} />
                </label>
              </div>
            </article>;
          })}
        </div>}
      </div>}
      {message && <p className="form-note" role="status">{systemMessageCopy(locale, message)}</p>}
      <div><button className="secondary-button" type="button" onClick={() => setMode(null)}>{label("關閉", "关闭")}</button>{mode === "smart" ? <><button className="secondary-button" disabled={busy || !file} type="button" onClick={analyzeWorkbook}>{label("AI 分析欄位", "AI 分析字段")}</button><button className="secondary-button" disabled={busy || !smart} type="button" onClick={preflightMappedWorkbook}>{label("套用映射並預檢", "应用映射并预检")}</button><button className="primary-button" disabled={busy || !smart?.batch || smart.batch.invalid_count > 0 || smart.batch.issues.length > 0 || smart.batch.status !== "preflight_ready"} type="button" onClick={confirmSmartImport}>{label("人工確認寫入", "人工确认写入")}</button></> : <><button className="secondary-button" disabled={busy || !quickText.trim()} type="button" onClick={parseQuickEntry}>{label("AI 解析", "AI 解析")}</button><button className="primary-button" disabled={busy || !quickItems.length || quickItems.some(quickItemHasErrors)} type="button" onClick={confirmQuickEntry}>{label("人工確認寫入", "人工确认写入")}</button></>}</div>
    </section></div>}
  </>;
}
