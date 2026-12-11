import { cookies } from "next/headers";

export interface TenderTemplate {
  id: string;
  code: string;
  version: number;
  name: string;
  document_type: string;
  template_body: string;
  variables: string[];
  is_demo: boolean;
  keywords: string[];
}

export interface TenderSupplier {
  id: string;
  supplier_name: string;
}

export interface TenderVersion {
  id: string;
  file_id: string | null;
  version_number: number;
  status: "reserved" | "ready" | "failed";
  filename: string;
  storage_key: string;
  mime_type: string;
  sha256: string | null;
  size_bytes: number | null;
  failure_reason: string | null;
  created_by: string;
  created_at: string;
  published_at: string | null;
  export_batch_id: string | null;
  supplier_id: string | null;
  supplier_name_snapshot: string | null;
}

export interface TenderJob {
  id: string;
  template_id: string;
  title: string;
  document_number: string;
  subject: string;
  generated_date: string;
  deadline_date: string;
  budget_min: string;
  budget_max: string;
  currency: string;
  location: string;
  controlled_clauses: string;
  status: "draft" | "draft_error" | "submitted" | "approved" | "returned";
  rendered_body: string | null;
  unresolved_variables: string[];
  submitted_by: string | null;
  submitted_at: string | null;
  decided_by: string | null;
  decided_at: string | null;
  decision_opinion: string | null;
  is_demo: boolean;
  suppliers: TenderSupplier[];
  versions: TenderVersion[];
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface TenderScanRevision {
  title: string;
  document_number: string;
  subject: string;
  generated_date: string;
  deadline_date: string;
  budget_min: string;
  budget_max: string;
  location: string;
  supplier_names: string[];
  controlled_clauses: string;
  uncertain_fields: string[];
}

export interface TenderScanCandidate {
  id: string;
  status: string;
  candidate_json: Partial<TenderScanRevision>;
  human_revision_json: Partial<TenderScanRevision> | null;
  warnings: string[];
}

type ApiEnvelope<T> = { data: T };
const baseUrl = process.env.STEVEN_API_BASE_URL ?? "http://127.0.0.1:9000";

async function authHeaders(): Promise<HeadersInit | undefined> {
  const cookieHeader = (await cookies()).toString();
  return cookieHeader ? { cookie: cookieHeader } : undefined;
}

async function load<T>(path: string, label: string): Promise<T> {
  const response = await fetch(`${baseUrl}/api/v1/steven/${path}`, {
    cache: "no-store",
    headers: await authHeaders(),
  });
  if (!response.ok) throw new Error(`${label}（HTTP ${response.status}）`);
  return (await response.json() as ApiEnvelope<T>).data;
}

export function loadTenderTemplates(): Promise<TenderTemplate[]> {
  return load("tender-templates", "文书模板载入失败");
}

export function loadTenders(): Promise<TenderJob[]> {
  return load("tenders", "文书事项载入失败");
}

export function loadTender(tenderId: string): Promise<TenderJob> {
  return load(`tenders/${tenderId}`, "文书事项载入失败");
}

export async function loadTenderExportPermission(): Promise<boolean> {
  const response = await fetch(`${baseUrl}/api/v1/auth/me`, {
    cache: "no-store",
    headers: await authHeaders(),
  });
  if (!response.ok) throw new Error("文书导出权限载入失败");
  const { data } = await response.json() as ApiEnvelope<{ permissions: string[] }>;
  return data.permissions.includes("steven:tenders:export");
}

export function loadTenderScanCandidates(tenderId: string): Promise<TenderScanCandidate[]> {
  return load(`tenders/${tenderId}/scan-candidates`, "扫描候选载入失败");
}
