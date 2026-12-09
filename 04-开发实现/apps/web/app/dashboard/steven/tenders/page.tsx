import { LocalizedCopy } from "@/components/i18n/localized-copy";
import { StevenShell } from "@/components/steven/steven-shell";
import { StevenTendersList } from "@/components/steven/steven-tenders-list";
import { loadTenders, loadTenderTemplates, type TenderJob, type TenderTemplate } from "@/lib/steven-tenders-adapter";

export const dynamic = "force-dynamic";

export default async function StevenTendersPage() {
  let tenders: TenderJob[] = [];
  let templates: TenderTemplate[] = [];
  let error = "";
  try {
    [tenders, templates] = await Promise.all([loadTenders(), loadTenderTemplates()]);
  } catch (cause) {
    error = cause instanceof Error ? cause.message : "無法載入文書事項。";
  }
  return <StevenShell status="S1 文书 · PostgreSQL · HTTPS"><div className="dashboard-canvas">{error ? <section className="error-panel" role="alert"><div><h2><LocalizedCopy text="无法载入标书／文书" /></h2><p><LocalizedCopy text={error} /></p></div></section> : <StevenTendersList initialTenders={tenders} templates={templates} />}</div></StevenShell>;
}
