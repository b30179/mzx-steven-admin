import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const publicOrigin = process.env.STEVEN_PUBLIC_ORIGIN?.replace(/\/$/, "");
  if (!publicOrigin) return NextResponse.next();

  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",", 1)[0].trim().toLowerCase();
  if (forwardedProto === "https") return NextResponse.next();

  const destination = new URL(`${request.nextUrl.pathname}${request.nextUrl.search}`, publicOrigin);
  return NextResponse.redirect(destination, 308);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
