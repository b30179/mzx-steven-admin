"use client";

import { useMemo, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import { securedFetch } from "@/lib/client-security";
import { systemMessageCopy, ui } from "@/lib/i18n";
import type { TenderTemplate } from "@/lib/steven-tenders-adapter";

type TemplateForm = {
  name: string;
  document_type: string;
  template_body: string;
  keywords: string;
};

type TemplateManagerMode = "view" | "edit" | "create";

const emptyForm: TemplateForm = {
  name: "",
  document_type: "custom_document",
  template_body: "{{title}}\n\n事項名稱：{{subject}}\n生成日期：{{generated_date}}\n截止日期：{{deadline_date}}\n\n{{controlled_clauses}}",
  keywords: "",
};

function templateForm(template: TenderTemplate): TemplateForm {
  return {
    name: template.name,
    document_type: template.document_type,
    template_body: template.template_body,
    keywords: template.keywords.join("，"),
  };
}

function extractVariables(body: string) {
  return [...new Set([...body.matchAll(/{{\s*([A-Za-z0-9_]+)\s*}}/g)].map((match) => match[1]))];
}

function splitTags(value: string) {
  return [...new Set(value.split(/[，,；;\n]+/).map((item) => item.trim()).filter(Boolean))];
}

export function TenderTemplateManager({
  open,
  templates,
  onClose,
  onTemplatesChange,
}: {
  open: boolean;
  templates: TenderTemplate[];
  onClose: () => void;
  onTemplatesChange: (templates: TenderTemplate[]) => void;
}) {
  const { locale } = useLocale();
  const label = (traditional: string, simplified: string) => ui(locale, traditional, simplified);
  const initialTemplate = templates[0] ?? null;
  const [mode, setMode] = useState<TemplateManagerMode>(initialTemplate?.is_demo ? "view" : initialTemplate ? "edit" : "create");
  const [selectedId, setSelectedId] = useState<string | null>(initialTemplate?.id ?? null);
  const [editingId, setEditingId] = useState<string | null>(initialTemplate && !initialTemplate.is_demo ? initialTemplate.id : null);
  const [form, setForm] = useState<TemplateForm>(() => initialTemplate ? templateForm(initialTemplate) : { ...emptyForm });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const selectedTemplate = templates.find((template) => template.id === selectedId) ?? null;
  const readOnly = mode === "view";
  const variables = useMemo(() => extractVariables(form.template_body), [form.template_body]);
  const documentTypes = useMemo(() => {
    const values = templates.map((template) => template.document_type);
    return [...new Set([...values, "custom_document"])];
  }, [templates]);

  if (!open) return null;

  function startCreate() {
    setMode("create");
    setSelectedId(null);
    setEditingId(null);
    setForm({ ...emptyForm });
    setMessage(label("請填寫新範本資料；右側預覽會隨正文即時更新。", "请填写新模板资料；右侧预览会随正文实时更新。"));
  }

  function selectTemplate(template: TenderTemplate) {
    setSelectedId(template.id);
    setEditingId(template.is_demo ? null : template.id);
    setMode(template.is_demo ? "view" : "edit");
    setForm(templateForm(template));
    setMessage(template.is_demo ? label("DEMO 範本為受控唯讀範本，可查看正文與樣式預覽。", "DEMO 模板为受控只读模板，可查看正文与样式预览。") : "");
  }

  async function saveTemplate() {
    setBusy(true);
    setMessage("");
    const path = editingId ? `/api/steven/tenders/templates/${editingId}` : "/api/steven/tenders/templates";
    const response = await securedFetch(path, {
      method: editingId ? "PUT" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        document_type: form.document_type,
        template_body: form.template_body,
        variables,
        keywords: splitTags(form.keywords),
      }),
    });
    const payload = await response.json().catch(() => null);
    setBusy(false);
    if (!response.ok) {
      setMessage(payload?.error?.message ?? label("範本儲存失敗。", "模板保存失败。"));
      return;
    }
    const saved = payload.data as TenderTemplate;
    const nextTemplates = editingId
      ? templates.map((template) => template.id === saved.id ? saved : template)
      : [...templates, saved];
    onTemplatesChange(nextTemplates);
    setMessage(label("自訂範本已儲存。", "自定义模板已保存。"));
    setMode("edit");
    setSelectedId(saved.id);
    setEditingId(saved.id);
    setForm(templateForm(saved));
  }

  async function deleteTemplate(template: TenderTemplate) {
    if (template.is_demo || !window.confirm(label(`確定刪除自訂範本「${template.name}」？`, `确定删除自定义模板“${template.name}”？`))) return;
    setBusy(true);
    setMessage("");
    const response = await securedFetch(`/api/steven/tenders/templates/${template.id}`, { method: "DELETE" });
    const payload = await response.json().catch(() => null);
    setBusy(false);
    if (!response.ok) {
      setMessage(payload?.error?.message ?? label("範本刪除失敗。", "模板删除失败。"));
      return;
    }
    const nextTemplates = templates.filter((item) => item.id !== template.id);
    onTemplatesChange(nextTemplates);
    if (selectedId === template.id) {
      const fallback = nextTemplates[0] ?? null;
      if (fallback) selectTemplate(fallback);
      else startCreate();
    }
    setMessage(label("自訂範本已刪除。", "自定义模板已删除。"));
  }

  return <div className="modal-backdrop">
    <section className="confirm-dialog template-manager-dialog" role="dialog" aria-modal="true">
      <div className="panel-heading">
        <div><p className="eyebrow">S1 · Template</p><h2>{label("範本管理", "模板管理")}</h2></div>
        <button className="secondary-button" type="button" onClick={startCreate}>{label("新建範本", "新建模板")}</button>
      </div>
      <div className="template-manager-layout">
        <aside className="template-manager-list">
          {templates.map((template) => <article className={selectedId === template.id ? "active" : ""} key={template.id}>
            <button type="button" aria-pressed={selectedId === template.id} onClick={() => selectTemplate(template)}>
              <strong>{template.name}</strong><span>{template.document_type} · {template.is_demo ? "DEMO" : label("自訂", "自定义")}</span>
            </button>
            {!template.is_demo && <button className="text-button danger-text" type="button" disabled={busy} onClick={() => void deleteTemplate(template)}>{label("刪除", "删除")}</button>}
          </article>)}
        </aside>
        <div className="template-manager-editor">
          <div className="template-manager-editor-heading">
            <div>
              <span>{mode === "create" ? label("新建自訂範本", "新建自定义模板") : readOnly ? label("查看範本", "查看模板") : label("編輯自訂範本", "编辑自定义模板")}</span>
              <strong>{mode === "create" ? label("尚未命名", "尚未命名") : selectedTemplate?.name ?? form.name}</strong>
            </div>
            <span className={`status-badge ${readOnly ? "status-demo" : "status-custom"}`}>{readOnly ? label("唯讀 DEMO", "只读 DEMO") : mode === "create" ? label("新範本", "新模板") : label("可編輯", "可编辑")}</span>
          </div>
          <div className="tender-form-grid">
            <label className="field-label">{label("範本名稱", "模板名称")}<input readOnly={readOnly} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} /></label>
            <label className="field-label">{label("文書類型", "文书类型")}<select disabled={readOnly} value={form.document_type} onChange={(event) => setForm((current) => ({ ...current, document_type: event.target.value }))}>{documentTypes.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
            <label className="field-label tender-span-2">{label("關鍵詞（逗號分隔）", "关键词（逗号分隔）")}<input readOnly={readOnly} value={form.keywords} onChange={(event) => setForm((current) => ({ ...current, keywords: event.target.value }))} /></label>
            <label className="field-label tender-span-2">{label("範本正文", "模板正文")}<textarea className="template-body-editor" readOnly={readOnly} value={form.template_body} onChange={(event) => setForm((current) => ({ ...current, template_body: event.target.value }))} /></label>
          </div>
          <p className="form-note">{label("偵測到的變數", "检测到的变量")}：{variables.length ? variables.map((value) => `{{${value}}}`).join("、") : label("無", "无")}</p>
          <strong className="template-preview-label">{label("樣式預覽", "样式预览")}</strong>
          <div className="template-source-preview" aria-label={label("範本即時預覽", "模板实时预览")}>
            {form.template_body.split(/({{\s*[A-Za-z0-9_]+\s*}})/g).map((part, index) => part.startsWith("{{")
              ? <mark key={`${part}:${index}`}>{part}</mark>
              : <span key={`${part}:${index}`}>{part}</span>)}
          </div>
          {message && <p className="form-note" role="status">{systemMessageCopy(locale, message)}</p>}
          <div className="template-manager-actions">
            <button className="secondary-button" type="button" onClick={onClose}>{label("關閉", "关闭")}</button>
            {!readOnly && <button className="primary-button" type="button" disabled={busy || !form.name.trim() || !form.template_body.trim()} onClick={() => void saveTemplate()}>{busy ? label("處理中…", "处理中…") : editingId ? label("儲存修改", "保存修改") : label("建立自訂範本", "创建自定义模板")}</button>}
          </div>
        </div>
      </div>
    </section>
  </div>;
}
