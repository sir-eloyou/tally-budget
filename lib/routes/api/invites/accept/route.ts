import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, readJsonObject } from "@/lib/api";
import { hashToken, isSameOrigin, toPublicUser } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { siteOrigin } from "@/lib/site";
import { sendAccountConfirmationEmail } from "@/lib/supabaseAuth";
import type { User } from "@/lib/types";
import { cleanText } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Cross-site request blocked.", 403);

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const token = typeof body.token === "string" ? body.token : "";
  const name = cleanText(body.name, 80);
  const password = typeof body.password === "string" ? body.password : "";

  if (!token) return jsonError("This invitation link is incomplete.", 400);
  if (name.length < 2) {
    return jsonError("Enter your name (at least 2 characters).", 400);
  }
  if (password.length < 8) {
    return jsonError("Choose a password with at least 8 characters.", 400);
  }

  const tokenHash = hashToken(token);
  const passwordHash = await hashPassword(password);
  const now = new Date();

  const result = await mutateDb((db) => {
    const invite = db.invites.find((item) => item.tokenHash === tokenHash);
    if (
      !invite ||
      invite.usedAt !== null ||
      new Date(invite.expiresAt).getTime() <= now.getTime()
    ) {
      return { error: "This invitation is invalid or has expired. Ask the ward clerk for a new one." };
    }
    if (db.users.some((user) => user.email.toLowerCase() === invite.email)) {
      return { error: "Someone with that email already has an account. Please sign in instead." };
    }

    const user: User = {
      id: randomUUID(),
      wardId: invite.wardId,
      name,
      email: invite.email,
      role: invite.role,
      organization: invite.organization,
      passwordHash,
      resetTokenHash: null,
      resetExpiresAt: null,
      active: true,
      createdAt: now.toISOString(),
    };
    invite.usedAt = now.toISOString();
    db.users.push(user);
    db.audit.push({
      id: randomUUID(),
      at: now.toISOString(),
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: "invite.accept",
      entityType: "user",
      entityId: user.id,
      summary: `Accepted the invitation as ${user.role}${user.organization ? ` (${user.organization})` : ""}`,
    });
    return { user };
  });

  if ("error" in result) {
    return jsonError(result.error ?? "Could not accept the invitation.", 400);
  }

  // The account stays locked until the emailed address is confirmed.
  const confirmationEmail = await sendAccountConfirmationEmail(
    result.user.email,
    `${siteOrigin(request)}/confirm-account`,
  ).catch(() => ({
    sent: false as const,
    code: "failed" as const,
    message: "The confirmation email could not be sent.",
  }));
  return NextResponse.json(
    {
      user: toPublicUser(result.user),
      requiresEmailConfirmation: true,
      confirmationEmail,
    },
    { status: 201 },
  );
}

export { OPTIONS } from "@/lib/cors";
