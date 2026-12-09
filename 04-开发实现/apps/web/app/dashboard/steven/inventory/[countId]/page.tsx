import Link from "next/link";
import { LocalizedCopy } from "@/components/i18n/localized-copy";
import { StevenShell } from "@/components/steven/steven-shell";
import { StevenInventoryDetail } from "@/components/steven/steven-inventory-detail";
import { loadInventoryCount } from "@/lib/steven-inventory-adapter";

export const dynamic = "force-dynamic";

export default async function InventoryCountDetailPage({ params }: { params: Promise<{ countId: string }> }) {
  const { countId } = await params;
  const result = await loadInventoryCount(countId)
    .then((count) => ({ count, error: null }))
    .catch((cause: unknown) => ({ count: null, error: cause }));

  if (result.count) {
    return (
      <StevenShell status="S3 库存 · Excel 版本化">
        <div className="dashboard-canvas"><StevenInventoryDetail initialCount={result.count} /></div>
      </StevenShell>
    );
  }

  return (
    <StevenShell status="S3 库存 · PostgreSQL · HTTPS">
      <main className="dashboard-canvas"><section className="error-panel" role="alert"><div>
        <h2><LocalizedCopy text="无法载入盘点单" /></h2>
        <p><LocalizedCopy text={result.error instanceof Error ? result.error.message : "未知错误"} /></p>
        <Link className="quote-link" href="/dashboard/steven/inventory"><LocalizedCopy text="返回库存与盘点" /></Link>
      </div></section></main>
    </StevenShell>
  );
}
