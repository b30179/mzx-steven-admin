import Link from "next/link";
import { LocalizedCopy } from "@/components/i18n/localized-copy";
import { StevenShell } from "@/components/steven/steven-shell";
import { ScanReviewWorkspace } from "@/components/steven/scan-review-workspace";
import { loadQuote, loadReviewCandidate } from "@/lib/steven-quotes-adapter";

export const dynamic = "force-dynamic";

export default async function ScanReviewPage({ params }: { params: Promise<{ quoteId: string; candidateId: string }> }) {
  const { quoteId, candidateId } = await params;
  const result = await Promise.all([loadQuote(quoteId), loadReviewCandidate(quoteId, candidateId)])
    .then(([quote, candidate]) => ({ quote, candidate, error: null }))
    .catch((cause: unknown) => ({ quote: null, candidate: null, error: cause }));

  if (result.quote && result.candidate) {
    return (
      <StevenShell status="S2 文件候选 · 人工确认">
        <div className="dashboard-canvas scan-review-canvas"><ScanReviewWorkspace quote={result.quote} initialCandidate={result.candidate} /></div>
      </StevenShell>
    );
  }

  return (
    <StevenShell status="S2 文件候选 · PostgreSQL · HTTPS">
      <main className="dashboard-canvas"><section className="error-panel" role="alert"><div>
        <h2><LocalizedCopy text="无法载入扫描复核任务" /></h2>
        <p><LocalizedCopy text={result.error instanceof Error ? result.error.message : "未知错误"} /></p>
        <Link className="quote-link" href={`/dashboard/steven/quotes/${quoteId}`}><LocalizedCopy text="返回采购事项" /></Link>
      </div></section></main>
    </StevenShell>
  );
}
