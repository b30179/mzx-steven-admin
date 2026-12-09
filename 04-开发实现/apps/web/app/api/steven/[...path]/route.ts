import { NextRequest } from "next/server";
import { buildProxyRequestHeaders, buildProxyResponseHeaders, rejectLegacyIdentityHeaders } from "@/lib/server-proxy-security";

const apiBaseUrl = process.env.STEVEN_API_BASE_URL ?? "http://127.0.0.1:9000";

type Context = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, context: Context) {
  const { path } = await context.params;
  const target = `${apiBaseUrl}/api/v1/steven/${path.join("/")}${request.nextUrl.search}`;
  const rejection = rejectLegacyIdentityHeaders(request);
  if (rejection) return rejection;
  const init: RequestInit = { method: request.method, headers: buildProxyRequestHeaders(request), cache: "no-store" };
  if (!['GET', 'HEAD'].includes(request.method)) init.body = await request.arrayBuffer();
  const response = await fetch(target, init);
  const responseHeaders = buildProxyResponseHeaders(response, ["content-type", "content-disposition"]);
  return new Response(response.body, { status: response.status, headers: responseHeaders });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
