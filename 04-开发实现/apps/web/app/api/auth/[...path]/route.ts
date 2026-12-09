import { NextRequest } from "next/server";
import { buildProxyRequestHeaders, buildProxyResponseHeaders, rejectLegacyIdentityHeaders } from "@/lib/server-proxy-security";

const apiBaseUrl = process.env.STEVEN_API_BASE_URL ?? "http://127.0.0.1:9000";
type Context = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, context: Context) {
  const { path } = await context.params;
  const rejection = rejectLegacyIdentityHeaders(request);
  if (rejection) return rejection;
  const response = await fetch(`${apiBaseUrl}/api/v1/auth/${path.join("/")}`, {
    method: request.method,
    headers: buildProxyRequestHeaders(request),
    body: ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer(),
    cache: "no-store",
  });
  const responseHeaders = buildProxyResponseHeaders(response, ["content-type"]);
  return new Response(response.body, { status: response.status, headers: responseHeaders });
}

export const GET = proxy;
export const POST = proxy;

export const PATCH = proxy;
