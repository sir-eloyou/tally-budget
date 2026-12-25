import { NextResponse } from "next/server";
import { jsonError, readJsonObject } from "@/lib/api";
import { isSameOrigin } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { isSupabaseConfigured } from "@/lib/supabase";
import { recordEmailConfirmation } from "@/lib/verification";
import {
  isEmailOtpType,
  verifyEmailTokenHash,
  verifyRecoveryToken,
  type EmailOtpType,
} from "@/lib/supabaseAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INVALID =
  "This confirmation link is invalid or has expired. Ask for a new one.";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Cross-site request blocked.", 403);

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const accessToken =
    typeof body.accessToken === "string" ? body.accessToken : "";
  const tokenHash =
    typeof body.tokenHash === "string" ? body.tokenHash : "";
  if (!accessToken && !tokenHash) return jsonError(INVALID, 400);
  if (!isSupabaseConfigured()) {
    return jsonError("Email confirmation is not configured.", 503);
  }

  const requestedType =
    typeof body.type === "string" && isEmailOtpType(body.type)
      ? body.type
      : null;
  const tokenType: EmailOtpType = requestedType ?? "invite";

  const identity = tokenHash
    ? await verifyEmailTokenHash(tokenHash, tokenType)
    : await verifyRecoveryToken(accessToken);
  if (!identity) return jsonError(INVALID, 400);

  await mutateDb((db) => {
    const user = db.users.find(
      (item) => item.email.toLowerCase() === identity.email && item.active,
    );
    if (!user) return;
    recordEmailConfirmation(
      db,
      user,
      `Confirmed the email address for ${user.email}`,
    );
  });

  return NextResponse.json({ email: identity.email });
}

export { OPTIONS } from "@/lib/cors";
