import { cookies } from "next/headers";

export type DashboardTone = "warning" | "danger" | "neutral" | "success";

export interface ReviewFact { label: string; value: string; }
export interface StevenDashboard {
  actor: string;
  ai_enabled: boolean;
  metrics: Array<{ key: string; label: string; value: number; tone: DashboardTone; detail: string }>;
  priority_todos: Array<{ id: string; module: "tender" | "quote" | "inventory"; title: string; detail: string; status: string; due_label: string; action_label: string; review_sources: ReviewFact[]; review_rules: ReviewFact[]; exception?: string | null }>;
  activities: Array<{ id: string; action: string; detail: string; occurred_at: string }>;
  modules: Array<{ key: "tenders" | "quotes" | "inventory"; title: string; description: string; exception_count: number }>;
}

export type DashboardLoadResult =
  | { state: "ready"; dashboard: StevenDashboard }
  | { state: "error"; message: string };

export async function loadStevenDashboard(): Promise<DashboardLoadResult> {
  const apiBaseUrl = process.env.STEVEN_API_BASE_URL ?? "http://127.0.0.1:9000";
  try {
    const cookieHeader = (await cookies()).toString();
    const response = await fetch(`${apiBaseUrl}/api/v1/steven/dashboard`, { cache: "no-store", headers: cookieHeader ? { cookie: cookieHeader } : undefined });
    if (!response.ok) return { state: "error", message: `无法载入工作台（HTTP ${response.status}）。` };
    const payload = await response.json() as { data: StevenDashboard };
    return { state: "ready", dashboard: payload.data };
  } catch {
    return { state: "error", message: "无法连接 Steven API。请先启动 FastAPI 服务。" };
  }
}