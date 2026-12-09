"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { ui } from "@/lib/i18n";

export const STEVEN_PAGE_SIZE = 10;

export function PaginationControls({ page, totalItems, onPageChange, pageSize = STEVEN_PAGE_SIZE }: {
  page: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  pageSize?: number;
}) {
  const { locale } = useLocale();
  const label = (traditional: string, simplified: string) => ui(locale, traditional, simplified);
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(page, 1), totalPages);
  const start = (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);

  return <nav className="pagination-controls" aria-label={label("列表分頁", "列表分页")}>
    <span>{label(`顯示第 ${start}–${end} 條，共 ${totalItems} 條`, `显示第 ${start}–${end} 条，共 ${totalItems} 条`)}</span>
    <div>
      <button className="secondary-button" type="button" disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)}>{label("上一頁", "上一页")}</button>
      <strong>{label(`第 ${currentPage} / ${totalPages} 頁`, `第 ${currentPage} / ${totalPages} 页`)}</strong>
      <button className="secondary-button" type="button" disabled={currentPage >= totalPages} onClick={() => onPageChange(currentPage + 1)}>{label("下一頁", "下一页")}</button>
    </div>
  </nav>;
}
