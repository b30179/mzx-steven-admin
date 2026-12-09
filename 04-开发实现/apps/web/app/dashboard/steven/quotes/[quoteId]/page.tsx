import Link from "next/link";
import { LocalizedCopy } from "@/components/i18n/localized-copy";
import { StevenShell } from "@/components/steven/steven-shell";
import { StevenQuoteDetail } from "@/components/steven/steven-quote-detail";
import { loadQuote } from "@/lib/steven-quotes-adapter";

export const dynamic = "force-dynamic";

export default async function QuoteDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ quoteId: string }>;
  searchParams: Promise<{ scan?: string; supplier?: string; supplier_name?: string }>;
}) {
  const [{ quoteId }, query] = await Promise.all([params, searchParams]);
  const result = await loadQuote(quoteId)
    .then((quote) => ({ quote, error: null }))
    .catch((cause: unknown) => ({ quote: null, error: cause }));

  if (result.quote) {
    return (
      <StevenShell status="S2 比价 · 供应商级税费">
        <div className="dashboard-canvas"><StevenQuoteDetail initialQuote={result.quote} autoOpenScan={query.scan === "1"} reuseSupplierCode={query.supplier} reuseSupplierName={query.supplier_name} /></div>
      </StevenShell>
    );
  }

  return (
    <StevenShell status="S2 比价 · PostgreSQL · HTTPS">
      <main className="dashboard-canvas"><section className="error-panel" role="alert"><div>
        <h2><LocalizedCopy text="无法载入采购事项" /></h2>
        <p><LocalizedCopy text={result.error instanceof Error ? result.error.message : "未知错误"} /></p>
        <Link className="quote-link" href="/dashboard/steven/quotes"><LocalizedCopy text="返回采购事项" /></Link>
      </div></section></main>
    </StevenShell>
  );
}
