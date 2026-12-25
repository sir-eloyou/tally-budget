import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, readJsonObject } from "@/lib/api";
import { createSession, isSameOrigin, toPublicUser } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  setAuthPassword,
  verifyRecoveryToken,
  verifyRecoveryTokenHash,
} from "@/lib/supabaseAuth";
import { hashPassword } from "@/lib/password";
import { recordEmailConfirmation } from "@/lib/verification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INVALID_LINK =
  "This reset link is invalid or has expired. Request a new one.";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Cross-site request blocked.", 403);

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const accessToken =
    typeof body.accessToken === "string" ? body.accessToken : "";
  const tokenHash =
    typeof body.tokenHash === "string" ? body.tokenHash : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!accessToken && !tokenHash) return jsonError(INVALID_LINK, 400);
  if (password.length < 8) {
    return jsonError("Choose a password with at least 8 characters.", 400);
  }
  if (!isSupabaseConfigured()) {
    return jsonError("Password reset is not configured.", 503);
  }

  const identity = tokenHash
    ? await verifyRecoveryTokenHash(tokenHash)
    : await verifyRecoveryToken(accessToken);
  if (!identity) return jsonError(INVALID_LINK, 400);

  const passwordHash = await hashPassword(password);
  const now = new Date();

  const result = await mutateDb((db) => {
    const user = db.users.find(
      (item) =>
        item.email.toLowerCase() === identity.email && item.active,
    );
    if (!user) return { error: INVALID_LINK };

    user.passwordHash = passwordHash;
    user.resetTokenHash = null;
    user.resetExpiresAt = null;
    // Any outstanding reset or sign-in sessions no longer apply.
    db.sessions = db.sessions.filter((session) => session.userId !== user.id);
    db.audit.push({
      id: randomUUID(),
      at: now.toISOString(),
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: "password.reset.confirm",
      entityType: "user",
      entityId: user.id,
      summary: `Reset the password for ${user.email}`,
    });
    // Opening a reset link proves control of the mailbox, so it also confirms
    // an account whose original confirmation link expired.
    recordEmailConfirmation(
      db,
      user,
      `Confirmed ${user.email} by resetting the password`,
    );
    return { user };
  });

  if ("error" in result) {
    return jsonError(result.error ?? INVALID_LINK, 400);
  }

  await setAuthPassword(identity.authUserId, password);
  await createSession(result.user.id, request);
  return NextResponse.json({ user: toPublicUser(result.user) }, { status: 200 });
}

export { OPTIONS } from "@/lib/cors";
