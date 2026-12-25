import { NextResponse } from "next/server";
import { jsonError, readJsonObject } from "@/lib/api";
import { createSession, toPublicUser } from "@/lib/auth";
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

  await createSession(result.user.id, request);
  return NextResponse.json({ user: toPublicUser(result.user) });
}

export { OPTIONS } from "@/lib/cors";
