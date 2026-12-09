"use client";

import { useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { securedFetch } from "@/lib/client-security";
import { systemMessageCopy, ui } from "@/lib/i18n";

export type SupplierSearchResult = {
  supplier_code: string;
  supplier_name: string;
  matched_items: string[];
  items: SupplierSearchItem[];
  last_quote_date: string;
  quote_count: number;
};

export type SupplierSearchItem = {
  item_code: string;
  item: string;
  specification: string;
  qty: string;
  unit: string;
};

export type SupplierReuseSelection = {
  supplier: SupplierSearchResult;
  item_codes: string[];
};

export function SupplierSearch({
  onReuse,
}: {
  onReuse?: (selection: SupplierReuseSelection) => void;
}) {
  const { locale } = useLocale();
  const label = (traditional: string, simplified: string) => ui(locale, traditional, simplified);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SupplierSearchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [inquirySupplier, setInquirySupplier] = useState<SupplierSearchResult | null>(null);
  const [inquiryPurpose, setInquiryPurpose] = useState("");
  const [inquiryDraft, setInquiryDraft] = useState("");
  const [inquiryBusy, setInquiryBusy] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const [reuseSupplierTarget, setReuseSupplierTarget] = useState<SupplierSearchResult | null>(null);
  const [selectedReuseItemCodes, setSelectedReuseItemCodes] = useState<string[]>([]);

  async function search() {
    const value = query.trim();
    if (!value) {
      setResults([]);
      setMessage(label("請輸入供應商、品項或規格關鍵字。", "请输入供应商、品项或规格关键字。"));
      return;
    }
    setBusy(true);
    setMessage("");
    const response = await fetch(`/api/steven/quotes/suppliers/search?q=${encodeURIComponent(value)}&limit=20`, {
      cache: "no-store",
    });
    const payload = await response.json().catch(() => null);
    setBusy(false);
    if (!response.ok) {
      setResults([]);
      setMessage(payload?.error?.message ?? label("歷史供應商搜尋失敗。", "历史供应商搜索失败。"));
      return;
    }
    setResults(payload.data ?? []);
    setMessage((payload.data?.length ?? 0) === 0 ? label("沒有符合條件的已批准歷史報價。", "没有符合条件的已批准历史报价。") : "");
  }

  function openReuseSupplier(result: SupplierSearchResult) {
    setReuseSupplierTarget(result);
    setSelectedReuseItemCodes(result.items.map((item) => item.item_code));
  }

  function toggleReuseItem(itemCode: string) {
    setSelectedReuseItemCodes((current) => current.includes(itemCode)
      ? current.filter((code) => code !== itemCode)
      : [...current, itemCode]);
  }

  function confirmReuseSupplier() {
    if (!reuseSupplierTarget) return;
    if (onReuse) {
      onReuse({ supplier: reuseSupplierTarget, item_codes: selectedReuseItemCodes });
      setReuseSupplierTarget(null);
      return;
    }
    const params = new URLSearchParams({
      supplier: reuseSupplierTarget.supplier_code,
      supplier_name: reuseSupplierTarget.supplier_name,
    });
    window.location.assign(`/dashboard/steven/quotes?${params.toString()}`);
  }

  function openInquiry(result: SupplierSearchResult) {
    setInquirySupplier(result);
    setInquiryPurpose(label("採購相關品項報價", "采购相关品项报价"));
    setInquiryDraft("");
    setCopyMessage("");
  }

  async function generateInquiry() {
    if (!inquirySupplier || !inquiryPurpose.trim()) return;
    setInquiryBusy(true);
    setCopyMessage("");
    const response = await securedFetch("/api/steven/quotes/inquiry-draft", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        supplier_name: inquirySupplier.supplier_name,
        items: inquirySupplier.matched_items,
        purpose: inquiryPurpose,
      }),
    });
    const payload = await response.json().catch(() => null);
    setInquiryBusy(false);
    if (!response.ok) {
      setCopyMessage(payload?.error?.message ?? label("詢價函草稿生成失敗。", "询价函草稿生成失败。"));
      return;
    }
    setInquiryDraft(payload.data?.text ?? "");
  }

  async function copyInquiry() {
    try {
      await navigator.clipboard.writeText(inquiryDraft);
      setCopyMessage(label("詢價函草稿已複製，系統沒有實際發送。", "询价函草稿已复制，系统没有实际发送。"));
    } catch {
      setCopyMessage(label("瀏覽器拒絕剪貼簿權限，請手動選取複製。", "浏览器拒绝剪贴板权限，请手动选取复制。"));
    }
  }

  return (
    <section className="quote-panel supplier-search-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">S2 · {label("歷史資料", "历史数据")}</p>
          <h2>{label("搜尋歷史供應商", "搜索历史供应商")}</h2>
        </div>
        <span className="security-note">approved / exported</span>
      </div>
      <p className="form-note">{label("只搜尋已批准或已匯出的歷史報價，可按供應商、品項或規格精確子串查找。", "只搜索已批准或已导出的历史报价，可按供应商、品项或规格精确子串查找。")}</p>
      <div className="supplier-search-form">
        <input
          aria-label={label("歷史供應商搜尋", "历史供应商搜索")}
          placeholder={label("例如：影印紙、A4、演示供應商", "例如：影印纸、A4、演示供应商")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") void search(); }}
        />
        <button className="secondary-button" type="button" disabled={busy} onClick={search}>
          {busy ? label("搜尋中…", "搜索中…") : label("搜尋", "搜索")}
        </button>
      </div>
      {message && <p className="form-note" role="status">{systemMessageCopy(locale, message)}</p>}
      {results.length > 0 && <div className="supplier-search-results">
        {results.map((result) => <article key={`${result.supplier_code}:${result.supplier_name}`}>
          <div>
            <strong>{result.supplier_name}</strong>
            <small>{result.supplier_code} · {label("歷史報價", "历史报价")} {result.quote_count} {label("次", "次")}</small>
          </div>
          <div className="supplier-search-items">
            {result.matched_items.map((item) => <span key={item}>{item}</span>)}
          </div>
          <div className="supplier-search-action">
            <small>{label("上次報價", "上次报价")}：{new Date(result.last_quote_date).toLocaleDateString(locale)}</small>
            <div className="header-actions"><button className="secondary-button" type="button" onClick={() => openInquiry(result)}>{label("詢價函", "询价函")}</button><button className="secondary-button" type="button" onClick={() => openReuseSupplier(result)}>{label("復用此供應商", "复用此供应商")}</button></div>
          </div>
        </article>)}
      </div>}
      {reuseSupplierTarget && <div className="modal-backdrop">
        <section className="confirm-dialog supplier-reuse-dialog" role="dialog" aria-modal="true">
          <p className="eyebrow">S2 · {label("歷史資料復用", "历史数据复用")}</p>
          <h2>{reuseSupplierTarget.supplier_name}</h2>
          <p className="form-note">{label("請勾選要帶入新採購事項的歷史品項。只復用品項基本資料，不複製舊價格、推薦或審批狀態。", "请勾选要带入新采购事项的历史品项。只复用品项基本资料，不复制旧价格、推荐或审批状态。")}</p>
          <div className="supplier-reuse-toolbar">
            <span>{label("已選", "已选")} {selectedReuseItemCodes.length} / {reuseSupplierTarget.items.length}</span>
            <div className="header-actions">
              <button className="text-button" type="button" onClick={() => setSelectedReuseItemCodes(reuseSupplierTarget.items.map((item) => item.item_code))}>{label("全選", "全选")}</button>
              <button className="text-button" type="button" onClick={() => setSelectedReuseItemCodes([])}>{label("全部取消", "全部取消")}</button>
            </div>
          </div>
          <div className="supplier-reuse-items">
            {reuseSupplierTarget.items.map((item) => <label key={item.item_code} className="supplier-reuse-item">
              <input type="checkbox" checked={selectedReuseItemCodes.includes(item.item_code)} onChange={() => toggleReuseItem(item.item_code)} />
              <span><strong>{item.item_code} · {item.item}</strong><small>{item.specification || label("無規格", "无规格")} · {label("數量", "数量")} {item.qty} {item.unit}</small></span>
            </label>)}
            {reuseSupplierTarget.items.length === 0 && <p className="form-note">{label("此供應商沒有可復用的已批准歷史品項；仍可只復用供應商身份。", "此供应商没有可复用的已批准历史品项；仍可只复用供应商身份。")}</p>}
          </div>
          <div className="header-actions"><button className="secondary-button" type="button" onClick={() => setReuseSupplierTarget(null)}>{label("取消", "取消")}</button><button className="primary-button" type="button" onClick={confirmReuseSupplier}>{selectedReuseItemCodes.length > 0 ? label("確認復用供應商與品項", "确认复用供应商与品项") : label("只復用供應商", "只复用供应商")}</button></div>
        </section>
      </div>}
      {inquirySupplier && <div className="modal-backdrop">
        <section className="confirm-dialog inquiry-dialog" role="dialog" aria-modal="true">
          <p className="eyebrow">DeepSeek · {label("詢價函草稿", "询价函草稿")}</p>
          <h2>{inquirySupplier.supplier_name}</h2>
          <p className="form-note">{label("只生成可複製文字，不會實際發送、下單或寫入推薦。", "只生成可复制文字，不会实际发送、下单或写入推荐。")}</p>
          <label className="field-label">{label("詢價用途", "询价用途")}<textarea value={inquiryPurpose} onChange={(event) => setInquiryPurpose(event.target.value)} /></label>
          <div className="supplier-search-items">{inquirySupplier.matched_items.map((item) => <span key={item}>{item}</span>)}</div>
          {inquiryDraft && <label className="field-label">{label("生成草稿", "生成草稿")}<textarea className="inquiry-draft-text" value={inquiryDraft} onChange={(event) => setInquiryDraft(event.target.value)} /></label>}
          {copyMessage && <p className="form-note" role="status">{copyMessage}</p>}
          <div className="header-actions"><button className="secondary-button" type="button" onClick={() => setInquirySupplier(null)}>{label("關閉", "关闭")}</button>{inquiryDraft && <button className="secondary-button" type="button" onClick={() => void copyInquiry()}>{label("複製", "复制")}</button>}<button className="primary-button" type="button" disabled={inquiryBusy || !inquiryPurpose.trim()} onClick={() => void generateInquiry()}>{inquiryBusy ? label("生成中…", "生成中…") : inquiryDraft ? label("重新生成", "重新生成") : label("生成詢價函", "生成询价函")}</button></div>
        </section>
      </div>}
    </section>
  );
}
