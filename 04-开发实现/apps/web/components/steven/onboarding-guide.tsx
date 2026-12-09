"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { ui } from "@/lib/i18n";

const steps = [
  ["📄", "標書撰寫", "标书撰写", "選範本、填受控欄位、人工覆核後提交審批。", "选模板、填受控字段、人工复核后提交审批。"],
  ["💰", "採購比價", "采购比价", "錄入或掃描報價，完成人工推薦、審批與版本匯出。", "录入或扫描报价，完成人工推荐、审批与版本导出。"],
  ["📦", "庫存盤點", "库存盘点", "維護品項、發起盤點、確認補貨建議並匯出。", "维护品项、发起盘点、确认补货建议并导出。"],
] as const;

export function OnboardingGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { locale } = useLocale();
  const label = (traditional: string, simplified: string) => ui(locale, traditional, simplified);
  if (!open) return null;
  return <div className="modal-backdrop onboarding-backdrop">
    <section className="confirm-dialog onboarding-guide" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <p className="eyebrow">Steven · {label("首次使用引導", "首次使用引导")}</p>
      <h2 id="onboarding-title">{label("三步完成行政工作閉環", "三步完成行政工作闭环")}</h2>
      <p>{label("所有 OCR／AI 結果均須人工確認；審批與正式匯出仍由既有權限控制。", "所有 OCR／AI 结果均须人工确认；审批与正式导出仍由既有权限控制。")}</p>
      <div className="onboarding-steps">
        {steps.map(([emoji, traditionalTitle, simplifiedTitle, traditionalText, simplifiedText]) => <article key={traditionalTitle}>
          <span className="onboarding-emoji" aria-hidden>{emoji}</span>
          <div><strong>{label(traditionalTitle, simplifiedTitle)}</strong><p>{label(traditionalText, simplifiedText)}</p></div>
          <div className="onboarding-placeholder" aria-hidden>{label("畫面示意", "画面示意")}</div>
        </article>)}
      </div>
      <div className="onboarding-actions"><button className="primary-button" type="button" onClick={onClose}>{label("開始使用", "开始使用")}</button></div>
    </section>
  </div>;
}
