import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, readJsonObject } from "@/lib/api";
import { createSession, hashToken, isSameOrigin, toPublicUser } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import type { User } from "@/lib/types";
import { cleanText } from "@/lib/validation";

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

  const tokenHash = hashToken(token);
  const passwordHash = await hashPassword(password);
  const now = new Date();

  const result = await mutateDb((db) => {
    const user = db.users.find(
      (item) =>
        item.resetTokenHash === tokenHash &&
        item.resetExpiresAt !== null &&
        new Date(item.resetExpiresAt).getTime() > now.getTime() &&
        item.active,
    );
    if (!user) {
      return { error: "This reset link is invalid or has expired. Request a new one." };
    }
    user.passwordHash = passwordHash;
    user.resetTokenHash = null;
    user.resetExpiresAt = null;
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
