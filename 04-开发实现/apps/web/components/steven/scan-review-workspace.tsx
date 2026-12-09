"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { securedFetch } from "@/lib/client-security";
import { fixedCopy, statusCopy, systemMessageCopy } from "@/lib/i18n";
import type { QuoteJob, ReviewCandidate } from "@/lib/steven-quotes-adapter";

type QuoteItemCandidate = {
  item_code: string;
  item: string;
  specification: string;
  qty: string;
  unit: string;
  unit_price: string;
};

type SupplierQuoteCandidate = {
  supplier_code: string;
  supplier_name: string;
  quote_date: string;
  currency: string;
  valid_until: string;
  freight: string;
  tax: string;
  items: QuoteItemCandidate[];
};

type QuotationCandidate = {
  quotes: SupplierQuoteCandidate[];
};

function textValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

function normalizeItem(value: unknown): QuoteItemCandidate {
  const item = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return {
    item_code: textValue(item.item_code),
    item: textValue(item.item),
    specification: textValue(item.specification),
    qty: textValue(item.qty),
    unit: textValue(item.unit),
    unit_price: textValue(item.unit_price),
  };
}

function normalizeSupplier(value: unknown): SupplierQuoteCandidate {
  const supplier = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return {
    supplier_code: textValue(supplier.supplier_code),
    supplier_name: textValue(supplier.supplier_name),
    quote_date: textValue(supplier.quote_date),
    currency: textValue(supplier.currency || "HKD"),
    valid_until: textValue(supplier.valid_until),
    freight: textValue(supplier.freight || "0"),
    tax: textValue(supplier.tax || "0"),
    items: Array.isArray(supplier.items) ? supplier.items.map(normalizeItem) : [],
  };
}

function normalizeCandidate(value: Record<string, unknown>): QuotationCandidate {
  if (Array.isArray(value.quotes)) {
    return { quotes: value.quotes.map(normalizeSupplier) };
  }
  return { quotes: [normalizeSupplier(value)] };
}

export function ScanReviewWorkspace({ quote, initialCandidate }: {
  quote: QuoteJob;
  initialCandidate: ReviewCandidate;
}) {
  const { locale } = useLocale();
  const label = (simplified: string) => fixedCopy(locale, simplified);
  const [candidate, setCandidate] = useState(initialCandidate);
  const [revision, setRevision] = useState<QuotationCandidate>(() => normalizeCandidate(
    initialCandidate.human_revision_json ?? initialCandidate.candidate_json,
  ));
  const [missingFields, setMissingFields] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const providerName = candidate.provider.toLowerCase();
  const sourceLabel = providerName.includes("mock")
    ? label("Mock / 缓存演示")
    : providerName.includes("paddle") || providerName.includes("deepseek")
      ? "PaddleOCR + DeepSeek"
      : label("受控 Provider");
  const missingValidUntilCount = useMemo(
    () => revision.quotes.filter((supplier) => !supplier.valid_until.trim()).length,
    [revision.quotes],
  );

  async function request(path: string, method: "PATCH" | "POST", body?: unknown) {
    const response = await securedFetch(`/api/steven/${path}`, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload?.error?.message ?? label("操作失败。"));
    }
    return payload.data;
  }

  function updateSupplier(index: number, field: keyof Omit<SupplierQuoteCandidate, "items">, value: string) {
    setRevision((current) => ({
      quotes: current.quotes.map((supplier, supplierIndex) => (
        supplierIndex === index ? { ...supplier, [field]: value } : supplier
      )),
    }));
    if (field === "valid_until") {
      setMissingFields((current) => {
        const next = new Set(current);
        next.delete(`valid_until-${index}`);
        return next;
      });
    }
  }

  function updateItem(supplierIndex: number, itemIndex: number, field: keyof QuoteItemCandidate, value: string) {
    setRevision((current) => ({
      quotes: current.quotes.map((supplier, currentSupplierIndex) => currentSupplierIndex === supplierIndex
        ? {
            ...supplier,
            items: supplier.items.map((item, currentItemIndex) => (
              currentItemIndex === itemIndex ? { ...item, [field]: value } : item
            )),
          }
        : supplier),
    }));
  }

  function validateRequiredDates(): boolean {
    const missing = revision.quotes
      .map((supplier, index) => supplier.valid_until.trim() ? null : `valid_until-${index}`)
      .filter((field): field is string => Boolean(field));
    setMissingFields(new Set(missing));
    if (missing.length === 0) return true;

    const firstIndex = Number(missing[0].split("-").at(-1));
    const supplierName = revision.quotes[firstIndex]?.supplier_name || label(`供应商 ${firstIndex + 1}`);
    setToast({ kind: "error", text: label(`请为“${supplierName}”选择报价有效期。`) });
    window.setTimeout(() => document.getElementById(missing[0])?.focus(), 0);
    return false;
  }

  async function saveRevision(showSuccess = true): Promise<ReviewCandidate | null> {
    setBusy(true);
    setToast(null);
    try {
      const data = await request(`quotes/${quote.id}/scan-candidates/${candidate.id}`, "PATCH", { revision });
      setCandidate(data);
      if (showSuccess) {
        setToast({ kind: "success", text: label("人工修订已保存，尚未写入正式报价。") });
      }
      return data;
    } catch (error) {
      setToast({ kind: "error", text: error instanceof Error ? error.message : label("人工修订保存失败。") });
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    setToast(null);
    if (!validateRequiredDates()) return;

    setBusy(true);
    try {
      const saved = await request(`quotes/${quote.id}/scan-candidates/${candidate.id}`, "PATCH", { revision });
      setCandidate(saved);
      await request(`quotes/${quote.id}/scan-candidates/${candidate.id}/confirm`, "POST");
      setToast({ kind: "success", text: label("候选已由人工确认并通过 S2 规则写入。") });
      window.setTimeout(() => { window.location.href = `/dashboard/steven/quotes/${quote.id}`; }, 600);
    } catch (error) {
      setToast({ kind: "error", text: error instanceof Error ? error.message : label("人工确认写入失败。") });
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    setBusy(true);
    setToast(null);
    try {
      const data = await request(`quotes/${quote.id}/scan-candidates/${candidate.id}/reject`, "POST");
      setCandidate(data);
      setToast({ kind: "success", text: label("候选已拒绝，未写入正式报价。") });
    } catch (error) {
      setToast({ kind: "error", text: error instanceof Error ? error.message : label("拒绝候选失败。") });
    } finally {
      setBusy(false);
    }
  }

  return <div className="scan-review-page">
    <header className="scan-review-header">
      <div>
        <Link className="quote-back" href={`/dashboard/steven/quotes/${quote.id}`}>{label("← 返回采购事项")}</Link>
        <p className="eyebrow">{label("Steven · 通用文档复核底座 · S2 切片")}</p>
        <h1>{label("报价扫描导入复核")}</h1>
        <p>{quote.subject}</p>
      </div>
      <div className="scan-status"><span className="quote-badge danger">{statusCopy(locale, candidate.status)}</span><small>{sourceLabel}</small></div>
    </header>

    <section className="review-notice prominent" role="alert">
      <strong>{label("OCR/AI 提取结果，必须人工确认")}</strong>
      <span>{label("请按供应商逐项核对名称、日期、金额和品项。缺少报价有效期时直接选择日期；AI 不参与推荐和审批。")}</span>
    </section>

    <div className="scan-review-grid">
      <section className="quote-panel scan-source">
        <div className="panel-heading"><div><p className="eyebrow">Source</p><h2>{label("原始报价文件")}</h2></div></div>
        <iframe title={label("脱敏报价原件")} src={`/api/steven/quotes/${quote.id}/scan-candidates/${candidate.id}/source`}/>
        <p className="form-note">{label("原件仅用于对照，不代表结构化结果正确。")}</p>
      </section>

      <section className="quote-panel">
        <div className="panel-heading"><div><p className="eyebrow">Evidence</p><h2>{label("OCR 证据与 AI 候选")}</h2></div></div>
        <dl className="candidate-meta">
          <div><dt>Provider / Model</dt><dd>{candidate.provider}<br />{candidate.model}</dd></div>
          <div><dt>Schema</dt><dd>{candidate.schema_name} · {candidate.schema_version}</dd></div>
          <div><dt>Request ID</dt><dd>{candidate.request_id}</dd></div>
        </dl>
        <div className="evidence-list">{candidate.evidence.map((item, index) => <article key={`${item.field_path}-${index}`}>
          <div><strong>{item.field_path}</strong><span>{label("第 ")}{item.page}{label(" 页 · 置信度 ")}{(item.confidence * 100).toFixed(0)}%</span></div>
          <p>{item.original_text}</p>
        </article>)}</div>
        <details><summary>{label("高级：查看 AI 候选 JSON")}</summary><pre>{JSON.stringify(revision, null, 2)}</pre></details>
      </section>

      <section className="quote-panel review-form-panel">
        <div className="panel-heading">
          <div><p className="eyebrow">Human Review</p><h2>{label("按供应商人工复核")}</h2></div>
          <span className={`review-completeness ${missingValidUntilCount ? "warning" : "complete"}`}>
            {missingValidUntilCount
              ? label(`尚有 ${missingValidUntilCount} 家缺少有效期`)
              : label("必填日期已完整")}
          </span>
        </div>

        <div className="supplier-review-list">
          {revision.quotes.map((supplier, supplierIndex) => {
            const validUntilField = `valid_until-${supplierIndex}`;
            const dateMissing = missingFields.has(validUntilField) || !supplier.valid_until.trim();
            return <article className="supplier-review-card" key={`${supplier.supplier_code}-${supplierIndex}`}>
              <header>
                <div><span>{label(`供应商 ${supplierIndex + 1}`)}</span><strong>{supplier.supplier_name || label("待填写供应商名称")}</strong></div>
                {dateMissing && <span className="field-warning">{label("请选择报价有效期")}</span>}
              </header>

              <div className="supplier-review-fields">
                <label className="field-label">{label("供应商编号")}<input value={supplier.supplier_code} onChange={(event) => updateSupplier(supplierIndex, "supplier_code", event.target.value)}/></label>
                <label className="field-label">{label("供应商名称")}<input value={supplier.supplier_name} onChange={(event) => updateSupplier(supplierIndex, "supplier_name", event.target.value)}/></label>
                <label className="field-label">{label("报价日期")}<input type="date" value={supplier.quote_date} onChange={(event) => updateSupplier(supplierIndex, "quote_date", event.target.value)}/></label>
                <label className={`field-label ${dateMissing ? "field-label-error" : ""}`}>{label("报价有效期（必填）")}<input id={validUntilField} aria-invalid={dateMissing} type="date" value={supplier.valid_until} onChange={(event) => updateSupplier(supplierIndex, "valid_until", event.target.value)}/></label>
                <label className="field-label">{label("币种")}<input value={supplier.currency} onChange={(event) => updateSupplier(supplierIndex, "currency", event.target.value.toUpperCase())}/></label>
                <label className="field-label">{label("运费")}<input inputMode="decimal" value={supplier.freight} onChange={(event) => updateSupplier(supplierIndex, "freight", event.target.value)}/></label>
                <label className="field-label">{label("税额")}<input inputMode="decimal" value={supplier.tax} onChange={(event) => updateSupplier(supplierIndex, "tax", event.target.value)}/></label>
              </div>

              <div className="supplier-items-table-wrap">
                <table className="supplier-items-table">
                  <thead><tr><th>{label("品项编码")}</th><th>{label("品项名称")}</th><th>{label("规格")}</th><th>{label("数量")}</th><th>{label("单位")}</th><th>{label("单价")}</th></tr></thead>
                  <tbody>{supplier.items.map((item, itemIndex) => <tr key={`${item.item_code}-${itemIndex}`}>
                    <td><input value={item.item_code} aria-label={label(`供应商 ${supplierIndex + 1} 品项 ${itemIndex + 1} 编码`)} onChange={(event) => updateItem(supplierIndex, itemIndex, "item_code", event.target.value)}/></td>
                    <td><input value={item.item} aria-label={label(`供应商 ${supplierIndex + 1} 品项 ${itemIndex + 1} 名称`)} onChange={(event) => updateItem(supplierIndex, itemIndex, "item", event.target.value)}/></td>
                    <td><input value={item.specification} aria-label={label(`供应商 ${supplierIndex + 1} 品项 ${itemIndex + 1} 规格`)} onChange={(event) => updateItem(supplierIndex, itemIndex, "specification", event.target.value)}/></td>
                    <td><input inputMode="decimal" value={item.qty} aria-label={label(`供应商 ${supplierIndex + 1} 品项 ${itemIndex + 1} 数量`)} onChange={(event) => updateItem(supplierIndex, itemIndex, "qty", event.target.value)}/></td>
                    <td><input value={item.unit} aria-label={label(`供应商 ${supplierIndex + 1} 品项 ${itemIndex + 1} 单位`)} onChange={(event) => updateItem(supplierIndex, itemIndex, "unit", event.target.value)}/></td>
                    <td><input inputMode="decimal" value={item.unit_price} aria-label={label(`供应商 ${supplierIndex + 1} 品项 ${itemIndex + 1} 单价`)} onChange={(event) => updateItem(supplierIndex, itemIndex, "unit_price", event.target.value)}/></td>
                  </tr>)}</tbody>
                </table>
              </div>
            </article>;
          })}
        </div>

        <div className="review-actions">
          <button className="secondary-button" disabled={busy || candidate.status !== "needs_review"} onClick={() => saveRevision()}>{label("保存人工修订")}</button>
          <button className="secondary-button danger-button" disabled={busy || candidate.status !== "needs_review"} onClick={reject}>{label("拒绝候选")}</button>
          <button className="primary-button" disabled={busy || candidate.status !== "needs_review"} onClick={confirm}>{label("保存并确认写入")}</button>
        </div>
        <p className="form-note">{label("点击确认时会自动保存当前表单；服务端仍会重新执行金额、币种、完整性、重复项与权限校验。")}</p>
      </section>
    </div>

    {toast && <div className={`toast-region ${toast.kind === "error" ? "error" : ""}`} role="status">
      <strong>{toast.kind === "success" ? label("操作完成") : label("操作未执行")}</strong>
      <span>{systemMessageCopy(locale, toast.text)}</span>
      <button className="text-button" onClick={() => setToast(null)}>{label("关闭")}</button>
    </div>}
  </div>;
}
