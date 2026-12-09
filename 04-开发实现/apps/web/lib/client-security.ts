const csrfCookieName = process.env.NEXT_PUBLIC_CSRF_COOKIE_NAME ?? "__Host-steven_csrf";
const csrfHeaderName = "X-CSRF-Token";
const legacyIdentityHeaders = new Set(["x-role", "x-actor", "x-acting-role", "x-acting-actor"]);
const unsafeMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function readCookie(name: string): string | null {
  const prefix = `${encodeURIComponent(name)}=`;
  const entry = document.cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(prefix));
  return entry ? decodeURIComponent(entry.slice(prefix.length)) : null;
}

export function securedFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  for (const name of legacyIdentityHeaders) {
    if (headers.has(name)) throw new Error("客户端不得传入身份或角色覆盖请求头。");
  }
  const method = (init.method ?? "GET").toUpperCase();
  if (unsafeMethods.has(method)) {
    const csrfToken = readCookie(csrfCookieName);
    if (csrfToken) headers.set(csrfHeaderName, csrfToken);
  }
  return fetch(input, { ...init, headers, credentials: "same-origin" });
}
