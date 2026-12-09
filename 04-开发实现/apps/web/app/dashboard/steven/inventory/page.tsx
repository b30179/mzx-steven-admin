import { LocalizedCopy } from "@/components/i18n/localized-copy";
import { StevenShell } from "@/components/steven/steven-shell";
import { StevenInventoryList } from "@/components/steven/steven-inventory-list";
import { loadInventoryCounts, loadInventoryItems, type InventoryCount, type InventoryItem } from "@/lib/steven-inventory-adapter";

export const dynamic = "force-dynamic";

export default async function StevenInventoryPage() {
  let items: InventoryItem[] = [];
  let counts: InventoryCount[] = [];
  let error = "";
  try {
    [items, counts] = await Promise.all([loadInventoryItems(), loadInventoryCounts()]);
  } catch (cause) {
    error = cause instanceof Error ? cause.message : "無法載入庫存與盤點。";
  }
  return <StevenShell status="S3 库存 · PostgreSQL · HTTPS"><div className="dashboard-canvas">{error ? <section className="error-panel" role="alert"><div><h2><LocalizedCopy text="无法载入消耗品库存" /></h2><p><LocalizedCopy text={error} /></p></div></section> : <StevenInventoryList initialItems={items} initialCounts={counts} />}</div></StevenShell>;
}
