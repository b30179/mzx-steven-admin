import { NextRequest } from "next/server";

const legacyIdentityHeaders = ["x-role", "x-actor", "x-acting-role", "x-acting-actor"];
const forwardedRequestHeaders = ["content-type", "cookie", "origin", "referer", "x-csrf-token", "x-request-id"];

export function rejectLegacyIdentityHeaders(request: NextRequest): Response | null {
  const rejected = legacyIdentityHeaders.filter((name) => request.headers.has(name));
  if (rejected.length === 0) return null;
  return Response.json(
    {
      error: {
        code: "legacy_identity_headers_forbidden",
        message: "身份由服务端会话决定，不接受客户端身份或角色请求头。",
        details: { rejected_headers: rejected },
      },
    },
    { status: 400 },
  );
}

export function buildProxyRequestHeaders(request: NextRequest): Headers {
  const headers = new Headers();
  for (const name of forwardedRequestHeaders) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

export function buildProxyResponseHeaders(response: Response, names: string[]): Headers {
  const headers = new Headers();
  for (const name of names) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  const getSetCookie = (response.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  if (getSetCookie) {
    for (const cookie of getSetCookie.call(response.headers)) headers.append("set-cookie", cookie);
  } else {
    const cookie = response.headers.get("set-cookie");
    if (cookie) headers.append("set-cookie", cookie);
  }
  return headers;
}
