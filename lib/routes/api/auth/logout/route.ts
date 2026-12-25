import { NextResponse } from "next/server";
import {
  bearerToken,
  destroySession,
  destroySessionToken,
  isSameOrigin,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-site request blocked." },
      { status: 403 },
    );
  }
  const token = bearerToken(request);
  if (token) await destroySessionToken(token);
  await destroySession();
  return NextResponse.json({ ok: true });
}

export { OPTIONS } from "@/lib/cors";
