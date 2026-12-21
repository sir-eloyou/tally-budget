import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "tally_session";

/**
 * Optimistic page-level gate: signed-out visitors are sent to sign in.
 * Real session and role checks still run in every page and API route.
 */
export function proxy(request: NextRequest) {
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  if (hasSession) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/", "/activities/:path*", "/team/:path*", "/budget/:path*"],
};
