"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { fixedCopy } from "@/lib/i18n";

export default function StevenDashboardLoading() {
  const { locale } = useLocale();
  const label = (simplified: string) => fixedCopy(locale, simplified);
  return <main className="phase-one-content"><section className="state" aria-busy="true"><h1>{label("正在加载 Steven 工作台")}</h1><p>{label("正在读取受权限保护的 Dashboard 数据。")}</p></section></main>;
}