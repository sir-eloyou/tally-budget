import { NextResponse, type NextRequest } from "next/server";
import { applyCors } from "@/lib/cors";

const SESSION_COOKIE = "tally_session";

/**
 * Optimistic page-level gate: signed-out visitors are sent to sign in.
 * Real session and role checks still run in every page and API route.
 */
export function proxy(request: NextRequest) {
  const origin = request.headers.get("origin");

  if (request.nextUrl.pathname.startsWith("/api/")) {
    if (request.method === "OPTIONS") {
      return applyCors(new NextResponse(null, { status: 204 }), origin);
    }
    return applyCors(NextResponse.next(), origin);
  }

  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  if (hasSession) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/api/:path*",
    "/",
    "/activities/:path*",
    "/team/:path*",
    "/budget/:path*",
  ],
};
