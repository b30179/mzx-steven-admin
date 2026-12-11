import Link from "next/link";
import { LocalizedCopy } from "@/components/i18n/localized-copy";
import { StevenShell } from "@/components/steven/steven-shell";
import { StevenTenderDetail } from "@/components/steven/steven-tender-detail";
import { loadTender, loadTenderExportPermission, loadTenderScanCandidates } from "@/lib/steven-tenders-adapter";

export const dynamic = "force-dynamic";

export default async function TenderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenderId: string }>;
  searchParams: Promise<{ scan?: string; candidate?: string }>;
}) {
  const [{ tenderId }, query] = await Promise.all([params, searchParams]);
  const [result, canExport] = await Promise.all([
    loadTender(tenderId)
      .then((tender) => ({ tender, error: null }))
      .catch((cause: unknown) => ({ tender: null, error: cause })),
    loadTenderExportPermission().catch(() => null),
  ]);

  if (result.tender) {
    const initialScanCandidate = query.scan === "1" && query.candidate
      ? await loadTenderScanCandidates(tenderId)
        .then((candidates) => candidates.find((candidate) => candidate.id === query.candidate) ?? null)
        .catch(() => null)
      : null;
    return (
      <StevenShell status="S1 文书 · Word 版本化">
        <div className="dashboard-canvas"><StevenTenderDetail key={result.tender.id} initialTender={result.tender} canExport={canExport} autoOpenScan={query.scan === "1"} initialScanCandidate={initialScanCandidate} /></div>
      </StevenShell>
    );
  }

  return (
    <StevenShell status="S1 文书 · PostgreSQL · HTTPS">
      <main className="dashboard-canvas"><section className="error-panel" role="alert"><div>
        <h2><LocalizedCopy text="无法载入文书事项" /></h2>
        <p><LocalizedCopy text={result.error instanceof Error ? result.error.message : "未知错误"} /></p>
        <Link className="quote-link" href="/dashboard/steven/tenders"><LocalizedCopy text="返回文书事项" /></Link>
      </div></section></main>
    </StevenShell>
  );
}
