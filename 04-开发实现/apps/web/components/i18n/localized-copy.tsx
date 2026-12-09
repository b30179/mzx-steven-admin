"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { fixedCopy } from "@/lib/i18n";

export function LocalizedCopy({ text }: { text: string }) {
  const { locale } = useLocale();
  return <>{fixedCopy(locale, text)}</>;
}
