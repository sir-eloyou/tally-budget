import { NextResponse } from "next/server";
import { jsonError, readJsonObject } from "@/lib/api";
import { createSessionToken, toPublicUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { clientIp, loginWithCredentials } from "@/lib/login";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const result = await loginWithCredentials(
    body.email,
    body.password,
    clientIp(request),
  );
  if (!result.ok) {
    if (result.code) {
      return NextResponse.json(
        { error: result.error, code: result.code },
        { status: result.status },
      );
    }
    return jsonError(result.error, result.status);
  }

  const session = await createSessionToken(result.user.id);
  const db = await getDb();
  const ward =
    db.wards.find((item) => item.id === result.user.wardId) ?? null;

  return NextResponse.json({
    token: session.token,
    expiresAt: session.expiresAt,
    user: toPublicUser(result.user),
    ward,
  });
}

export { OPTIONS } from "@/lib/cors";
