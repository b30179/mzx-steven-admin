import { LocalizedCopy } from "@/components/i18n/localized-copy";
import { StevenShell } from "@/components/steven/steven-shell";
import { StevenQuotesList } from "@/components/steven/steven-quotes-list";
import { loadQuotes, type QuoteJob } from "@/lib/steven-quotes-adapter";

export const dynamic = "force-dynamic";

export default async function StevenQuotesPage({
  searchParams,
}: {
  searchParams: Promise<{ supplier?: string; supplier_name?: string }>;
}) {
  const query = await searchParams;
  let quotes: QuoteJob[] = [];
  let error = "";
  try { quotes = await loadQuotes(); } catch (cause) { error = cause instanceof Error ? cause.message : "無法載入採購事項。"; }
  return <StevenShell status="S2 比价 · PostgreSQL · HTTPS"><div className="dashboard-canvas">{error ? <section className="error-panel" role="alert"><div><h2><LocalizedCopy text="无法载入采购比价" /></h2><p><LocalizedCopy text={error} /></p></div></section> : <StevenQuotesList initialQuotes={quotes} reuseSupplierCode={query.supplier} reuseSupplierName={query.supplier_name} />}</div></StevenShell>;
}
