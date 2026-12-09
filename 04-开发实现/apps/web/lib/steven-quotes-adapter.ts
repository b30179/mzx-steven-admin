import { cookies } from "next/headers";

export interface QuoteItem { id: string; item_code: string; item: string; specification: string; qty: string; unit: string; }
export interface QuoteSupplier { id: string; supplier_code: string; supplier_name: string; currency: string; valid_until: string; freight: string; tax: string; subtotal: string; total: string; expired: boolean; }
export interface QuoteOffer { id: string; quote_supplier_id: string; quote_item_id: string; unit_price: string; line_total: string; remark: string; }
export interface QuoteRanking { rank: number; supplier_id: string; supplier_name: string; subtotal: string; freight: string; tax: string; total: string; expired: boolean; }
export interface QuoteJob {
  id: string; subject: string; currency: string; status: string; is_demo: boolean; demo_label: string | null;
  recommended_supplier_id: string | null; non_lowest_reason: string | null; approval_opinion: string | null; approval_id: string | null;
  items: QuoteItem[]; suppliers: QuoteSupplier[]; offer_lines: QuoteOffer[];
  comparison: { comparison_allowed: boolean; expected_offer_count: number; actual_offer_count: number; blocking_reasons: string[]; warnings: string[]; ranking: QuoteRanking[]; lowest_supplier_id: string | null };
  created_at: string; updated_at: string; created_by: string; updated_by: string;
}

export interface ReviewEvidence {
  field_path: string; page: number; original_text: string; bbox: number[]; confidence: number;
}

export interface ReviewCandidate {
  id: string; source_file_id: string; module: string; document_type: string; purpose: string;
  schema_name: string; schema_version: string; provider: string; model: string; status: string;
  candidate_json: Record<string, unknown>; human_revision_json: Record<string, unknown> | null;
  warnings: string[]; evidence: ReviewEvidence[]; reviewer_id: string | null;
  target_object_id: string | null; request_id: string; created_at: string; updated_at: string;
}

type ApiEnvelope<T> = { data: T };
const baseUrl = process.env.STEVEN_API_BASE_URL ?? "http://127.0.0.1:9000";
async function authHeaders(): Promise<HeadersInit | undefined> {
  const cookieHeader = (await cookies()).toString();
  return cookieHeader ? { cookie: cookieHeader } : undefined;
}

export async function loadQuotes(): Promise<QuoteJob[]> {
  const response = await fetch(`${baseUrl}/api/v1/steven/quotes`, { cache: "no-store", headers: await authHeaders() });
  if (!response.ok) throw new Error(`采购事项载入失败（HTTP ${response.status}）`);
  return (await response.json() as ApiEnvelope<QuoteJob[]>).data;
}

export async function loadQuote(quoteId: string): Promise<QuoteJob> {
  const response = await fetch(`${baseUrl}/api/v1/steven/quotes/${quoteId}`, { cache: "no-store", headers: await authHeaders() });
  if (!response.ok) throw new Error(`采购事项载入失败（HTTP ${response.status}）`);
  return (await response.json() as ApiEnvelope<QuoteJob>).data;
}

export async function loadReviewCandidate(quoteId: string, candidateId: string): Promise<ReviewCandidate> {
  const response = await fetch(`${baseUrl}/api/v1/steven/quotes/${quoteId}/scan-candidates/${candidateId}`, { cache: "no-store", headers: await authHeaders() });
  if (!response.ok) throw new Error(`扫描候选载入失败（HTTP ${response.status}）`);
  return (await response.json() as ApiEnvelope<ReviewCandidate>).data;
}
