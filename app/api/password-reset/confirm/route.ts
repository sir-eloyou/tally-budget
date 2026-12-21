import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, readJsonObject } from "@/lib/api";
import {
  createSession,
  isResetSessionId,
  isSameOrigin,
  resetSessionId,
  toPublicUser,
} from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { hashPassword } from "@/lib/password";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Cross-site request blocked.", 403);

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const token = typeof body.token === "string" ? body.token : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!token) return jsonError("This reset link is incomplete.", 400);
  if (password.length < 8) {
    return jsonError("Choose a password with at least 8 characters.", 400);
  }

  const passwordHash = await hashPassword(password);
  const now = new Date();

  const result = await mutateDb((db) => {
    const resetSession = db.sessions.find(
      (session) =>
        session.id === resetSessionId(token) &&
        new Date(session.expiresAt).getTime() > now.getTime(),
    );
    if (!resetSession) {
      return { error: "This reset link is invalid or has expired. Request a new one." };
    }
    const user = db.users.find(
      (item) => item.id === resetSession.userId && item.active,
    );
    if (!user) {
      return { error: "This reset link is invalid or has expired. Request a new one." };
    }

    user.passwordHash = passwordHash;
    user.resetTokenHash = null;
    user.resetExpiresAt = null;
    db.sessions = db.sessions.filter(
      (session) =>
        !(session.userId === user.id && isResetSessionId(session.id)),
    );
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
    return { user };
  });

  if ("error" in result) {
    return jsonError(result.error ?? "Could not reset the password.", 400);
  }

  await createSession(result.user.id, request);
  return NextResponse.json({ user: toPublicUser(result.user) }, { status: 200 });
}
