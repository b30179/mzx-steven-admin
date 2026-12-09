"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { fixedCopy } from "@/lib/i18n";

export default function StevenDashboardError({ reset }: { reset: () => void }) {
  const { locale } = useLocale();
  const label = (simplified: string) => fixedCopy(locale, simplified);
  return <main className="phase-one-content"><section className="state" role="alert"><h1>{label("Dashboard 发生错误")}</h1><p>{label("请检查 Steven API 服务后重试。")}</p><button type="button" onClick={reset}>{label("重试")}</button></section></main>;
}