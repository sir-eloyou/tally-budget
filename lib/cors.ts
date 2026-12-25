import { NextResponse } from "next/server";

export const CORS_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS";
export const CORS_HEADERS = "Authorization, Content-Type";
const LOOPBACK_ORIGIN =
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/**
 * API access is bearer-token based, so mobile web clients (Expo web on
 * localhost, or configured origins) can safely call it cross-origin.
 * Native clients do not send an Origin header.
 */
export function allowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  const configured = (process.env.CORS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (configured.includes(origin)) return origin;
  if (LOOPBACK_ORIGIN.test(origin)) return origin;
  return null;
}

export function applyCors(
  response: NextResponse,
  origin: string | null,
): NextResponse {
  const allowed = allowedOrigin(origin);
  if (!allowed) return response;
  response.headers.set("Access-Control-Allow-Origin", allowed);
  response.headers.set("Access-Control-Allow-Methods", CORS_METHODS);
  response.headers.set("Access-Control-Allow-Headers", CORS_HEADERS);
  response.headers.set("Access-Control-Max-Age", "600");
  response.headers.append("Vary", "Origin");
  return response;
}

export function OPTIONS(request: Request): NextResponse {
  return applyCors(
    new NextResponse(null, { status: 204 }),
    request.headers.get("origin"),
  );
}
