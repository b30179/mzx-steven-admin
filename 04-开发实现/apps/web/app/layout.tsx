import type { Metadata } from "next";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Steven · 採購行政工作臺",
  description: "Steven AI 行政助手本機脫敏 Demo",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-TW"><body><LocaleProvider>{children}</LocaleProvider></body></html>;
}
