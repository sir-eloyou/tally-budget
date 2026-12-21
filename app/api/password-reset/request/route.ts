import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, readJsonObject } from "@/lib/api";
import { generateToken, hashToken } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { isSameOrigin } from "@/lib/auth";
import type { User } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RESET_HOURS = 1;

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Cross-site request blocked.", 403);

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email) return jsonError("Enter your email address.", 400);

  const token = generateToken();
  const now = new Date();
  const expires = new Date(now.getTime() + RESET_HOURS * 60 * 60 * 1000);

  const found = await mutateDb((db) => {
    const user = db.users.find(
      (item) => item.email.toLowerCase() === email && item.active,
    );
    if (!user) return false;
    user.resetTokenHash = hashToken(token);
    user.resetExpiresAt = expires.toISOString();
    db.audit.push({
      id: randomUUID(),
      at: now.toISOString(),
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: "password.reset.request",
      entityType: "user",
      entityId: user.id,
      summary: `Requested a password reset for ${user.email}`,
    });
    return true;
  });

  // Don't leak whether an account exists; only return the token if it did.
  if (!found) {
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ ok: true, token });
}
