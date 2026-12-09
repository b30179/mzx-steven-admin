"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";
import type { DashboardLoadResult, StevenDashboard } from "@/lib/steven-dashboard-adapter";
import { auditActionCopy, fixedCopy, statusCopy, ui as localizedUi } from "@/lib/i18n";

type DashboardTodo = StevenDashboard["priority_todos"][number];

const metricIcons: Record<string, string> = {
  "pending-approval": "✓",
  "missing-quotes": "⇄",
  "low-stock": "!",
  "monthly-exports": "↗",
};

const moduleIcons = {
  tender: "▤",
  quote: "⇄",
  inventory: "▦",
} as const;

export function StevenDashboardStructure({ result }: { result: DashboardLoadResult }) {
  const { locale } = useLocale();
  const ui = (traditional: string, simplified: string) => localizedUi(locale, traditional, simplified);
  const [selectedTodo, setSelectedTodo] = useState<DashboardTodo | null>(null);

  if (result.state === "error") {
    return (
      <div className="dashboard-canvas">
        <section className="error-panel" role="alert">
          <span aria-hidden>!</span>
          <div>
            <h2>{ui("暫時無法載入工作臺", "暂时无法载入工作台")}</h2>
            <p>{fixedCopy(locale, result.message)}</p>
            <p>{ui("請確認 Steven API 已啟動後重試。", "请确认 Steven API 已启动后重试。")} </p>
          </div>
        </section>
      </div>
    );
  }

  const dashboard = result.dashboard;

  return (
    <div className="dashboard-canvas">
      <section className="dashboard-header">
        <div>
          <p className="eyebrow">Steven · {ui("行政工作臺", "行政工作台")}</p>
          <h1>{ui("今日優先處理", "今日优先处理")}</h1>
          <p className="subtitle">
            {ui(
              "集中查看待辦、例外與最近活動；所有建議均須人工覆核。",
              "集中查看待办、异常与最近活动；所有建议均须人工复核。",
            )}
          </p>
        </div>
        <div className="header-actions">
          <Link className="primary-button" href="/dashboard/steven/tenders">＋ {ui("新建文書", "新建文书")}</Link>
          <Link className="secondary-button" href="/dashboard/steven/quotes">{ui("採購比價", "采购比价")}</Link>
          <Link className="secondary-button" href="/dashboard/steven/inventory">{ui("庫存盤點", "库存盘点")}</Link>
        </div>
      </section>

      <section className="review-banner" aria-label={ui("人工覆核邊界", "人工复核边界")}>
        <span aria-hidden>◇</span>
        <div>
          <strong>{ui("人工決策仍是正式流程的必要步驟", "人工决策仍是正式流程的必要步骤")}</strong>
          <p>{ui("系統不會自動審批、選擇供應商、下單或確認庫存。", "系统不会自动审批、选择供应商、下单或确认库存。")} </p>
        </div>
      </section>

      <section className="metric-grid" aria-label={ui("工作臺摘要", "工作台摘要")}>
        {dashboard.metrics.map((metric) => (
          <article key={metric.key} className={`metric-card ${metric.tone}`}>
            <div>
              <span className="metric-label">{fixedCopy(locale, metric.label)}</span>
              <strong>{metric.value}</strong>
            </div>
            <p>{fixedCopy(locale, metric.detail)}</p>
            <span className="metric-icon" aria-hidden>{metricIcons[metric.key] ?? "•"}</span>
          </article>
        ))}
      </section>

      <section className="dashboard-grid">
        <article className="panel priority-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Priority</p>
              <h2>{ui("待辦與例外", "待办与异常")}</h2>
            </div>
            <span className="count-pill">{dashboard.priority_todos.length} {ui("項", "项")}</span>
          </div>
          {dashboard.priority_todos.length ? (
            <ul className="todo-list">
              {dashboard.priority_todos.map((todo) => (
                <li key={todo.id}>
                  <span className={`todo-module ${todo.module}`} aria-hidden>{moduleIcons[todo.module]}</span>
                  <div className="todo-copy">
                    <div className="todo-title-row">
                      <h3>{todo.title}</h3>
                      <span className={`status-badge ${todo.module}`}>{statusCopy(locale, todo.status)}</span>
                    </div>
                    <p>{todo.detail}</p>
                    <span className="due-label">{fixedCopy(locale, todo.due_label)}</span>
                  </div>
                  <button className="review-button" type="button" onClick={() => setSelectedTodo(todo)}>
                    {fixedCopy(locale, todo.action_label)}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="quote-empty">{ui("目前沒有待辦。", "目前没有待办。")} </div>
          )}
        </article>

        <article className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Audit</p>
              <h2>{ui("最近活動", "最近活动")}</h2>
            </div>
            <Link className="quote-link" href="/dashboard/steven/history">{ui("查看歷史", "查看历史")}</Link>
          </div>
          <ul className="activity-list">
            {dashboard.activities.map((activity) => (
              <li key={activity.id}>
                <span className="activity-dot" />
                <div>
                  <strong>{auditActionCopy(locale, activity.action)}</strong>
                  <p>{activity.detail}</p>
                  <time>{activity.occurred_at}</time>
                </div>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="module-section">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Steven Modules</p>
            <h2>{ui("三個業務模組", "三个业务模块")}</h2>
          </div>
          <span className="security-note">{ui("共用安全與審計底座", "共用安全与审计底座")}</span>
        </div>
        <div className="module-grid">
          {dashboard.modules.map((module) => {
            const href = module.key === "tenders"
              ? "/dashboard/steven/tenders"
              : module.key === "quotes"
                ? "/dashboard/steven/quotes"
                : "/dashboard/steven/inventory";
            const icon = module.key === "tenders" ? moduleIcons.tender : module.key === "quotes" ? moduleIcons.quote : moduleIcons.inventory;

            return (
              <article key={module.key} className="module-card">
                <span className="module-icon" aria-hidden>{icon}</span>
                <h3>{fixedCopy(locale, module.title)}</h3>
                <p>{fixedCopy(locale, module.description)}</p>
                <div>
                  <span className={module.exception_count ? "exception-count" : "ok-count"}>
                    {module.exception_count ? `${module.exception_count} ${ui("項待處理", "项待处理")}` : ui("目前無異常", "目前无异常")}
                  </span>
                  <Link className="quote-link" href={href}>{ui("進入模組", "进入模块")} →</Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {selectedTodo && (
        <>
          <button className="drawer-backdrop" aria-label={ui("關閉詳情", "关闭详情")} onClick={() => setSelectedTodo(null)} />
          <aside className="review-drawer" role="dialog" aria-modal="true" aria-label={selectedTodo.title}>
            <div className="drawer-header">
              <div>
                <p className="eyebrow">{ui("人工覆核", "人工复核")}</p>
                <h2>{selectedTodo.title}</h2>
              </div>
              <button className="icon-button" type="button" onClick={() => setSelectedTodo(null)} aria-label={ui("關閉", "关闭")}>×</button>
            </div>
            <p className="drawer-intro">{selectedTodo.detail}</p>
            {selectedTodo.exception && (
              <div className="exception-box">
                <strong>{ui("例外提示", "异常提示")}</strong>
                <p>{selectedTodo.exception}</p>
              </div>
            )}
            <dl className="detail-list">
              {[...selectedTodo.review_sources, ...selectedTodo.review_rules].map((row) => (
                <div key={`${row.label}-${row.value}`}>
                  <dt>{fixedCopy(locale, row.label)}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
            <div className="ai-disabled">
              <strong>AI / OCR</strong>
              <span>{ui("僅產生待人工覆核候選，不執行審批或業務決策。", "仅生成待人工复核候选，不执行审批或业务决策。")} </span>
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
