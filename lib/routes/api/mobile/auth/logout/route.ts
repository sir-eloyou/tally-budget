import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api";
import { bearerToken, destroySessionToken } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const token = bearerToken(request);
  if (!token) return jsonError("Please sign in to continue.", 401);
  await destroySessionToken(token);
  return NextResponse.json({ ok: true });
}

export { OPTIONS } from "@/lib/cors";
