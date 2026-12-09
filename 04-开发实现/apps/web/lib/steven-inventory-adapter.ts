import { cookies } from "next/headers";

export interface InventoryItem {
  id: string;
  sku: string;
  item_name: string;
  category: string;
  location: string;
  book_quantity: number;
  safety_stock: number;
  target_stock: number;
  status: "active" | "inactive";
  is_demo: boolean;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface InventoryCountLine {
  id: string;
  inventory_item_id: string;
  sku: string;
  item_name: string;
  location: string;
  book_quantity_snapshot: number;
  safety_stock_snapshot: number;
  target_stock_snapshot: number;
  counted_quantity: number;
  difference_quantity: number;
  is_low_stock: boolean;
  suggested_order_quantity: number;
  confirmed_order_quantity: number;
  manual_reason: string | null;
  remark: string | null;
}

export interface InventoryVersion {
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
}

export interface InventoryCount {
  id: string;
  count_number: string;
  count_date: string;
  status: "draft" | "submitted" | "approved" | "returned";
  submitted_by: string | null;
  submitted_at: string | null;
  decided_by: string | null;
  decided_at: string | null;
  decision_opinion: string | null;
  is_demo: boolean;
  lines: InventoryCountLine[];
  versions: InventoryVersion[];
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface InventoryImportIssue {
  row: number;
  field: string;
  code: string;
  message: string;
}

export interface InventoryImportRow {
  id: string;
  row_number: number;
  raw_values: Record<string, string | number | boolean | null>;
  values: Record<string, string | number | boolean | null>;
  normalized_sku: string | null;
  status: "valid" | "invalid" | "confirmed";
  errors: InventoryImportIssue[];
  imported_item_id: string | null;
}

export interface InventoryImportBatch {
  id: string;
  original_filename: string;
  content_sha256: string;
  status: "preflight_ready" | "confirmed" | "rejected" | "failed";
  row_count: number;
  valid_count: number;
  invalid_count: number;
  issues: InventoryImportIssue[];
  rows: InventoryImportRow[];
  created_by: string;
  confirmed_by: string | null;
  request_id: string;
  created_at: string;
  confirmed_at: string | null;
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

export function loadInventoryItems(): Promise<InventoryItem[]> {
  return load("inventory-items", "库存品项载入失败");
}

export function loadInventoryCounts(): Promise<InventoryCount[]> {
  return load("inventory-counts", "盘点单载入失败");
}

export function loadInventoryCount(countId: string): Promise<InventoryCount> {
  return load(`inventory-counts/${countId}`, "盘点单载入失败");
}
