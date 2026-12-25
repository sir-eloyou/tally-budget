import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, readJsonObject } from "@/lib/api";
import { isSameOrigin, toPublicUser } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { siteOrigin } from "@/lib/site";
import { sendAccountConfirmationEmail } from "@/lib/supabaseAuth";
import type { PublicUser, Role, User, Ward } from "@/lib/types";
import { cleanText, isEmail } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SETUP_ROLES: Role[] = ["bishopric", "clerk"];

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return jsonError("Cross-site request blocked.", 403);
  }

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const wardName = cleanText(body.wardName, 80);
  const name = cleanText(body.name, 80);
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const role = body.role;

  if (wardName.length < 2) {
    return jsonError("Give the ward a name of at least 2 characters.", 400);
  }
  if (name.length < 2) {
    return jsonError("Enter your name (at least 2 characters).", 400);
  }
  if (!isEmail(email)) {
    return jsonError("Enter a valid email address.", 400);
  }
  if (password.length < 8) {
    return jsonError("Choose a password with at least 8 characters.", 400);
  }
  if (typeof role !== "string" || !SETUP_ROLES.includes(role as Role)) {
    return jsonError("Choose Bishopric or Ward clerk for the first account.", 400);
  }

  const passwordHash = await hashPassword(password);
  const now = new Date().toISOString();

  const created = await mutateDb((db) => {
    const existing = db.users.find(
      (user) => user.email.toLowerCase() === email,
    );
    if (existing) return null;

    const ward: Ward = {
      id: randomUUID(),
      name: wardName,
      currency: "PHP",
      createdAt: now,
    };
    const user: User = {
      id: randomUUID(),
      wardId: ward.id,
      name,
      email,
      role: role as Role,
      organization: null,
      passwordHash,
      resetTokenHash: null,
      resetExpiresAt: null,
      active: true,
      createdAt: now,
    };

    db.wards.push(ward);
    db.users.push(user);
    db.audit.push({
      id: randomUUID(),
      at: now,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: "ward.setup",
      entityType: "ward",
      entityId: ward.id,
      summary: `Set up ${ward.name} with the first ${role} account`,
    });
    return user;
  });

  if (!created) {
    return jsonError(
      "An account with that email already exists. Please sign in or use a different email.",
      409,
    );
  }

  // The account stays locked until the emailed address is confirmed.
  const confirmationEmail = await sendAccountConfirmationEmail(
    created.email,
    `${siteOrigin(request)}/confirm-account`,
  ).catch(() => ({
    sent: false as const,
    code: "failed" as const,
    message: "The confirmation email could not be sent.",
  }));
  const publicUser: PublicUser = toPublicUser(created);
  return NextResponse.json(
    { user: publicUser, requiresEmailConfirmation: true, confirmationEmail },
    { status: 201 },
  );
}

export { OPTIONS } from "@/lib/cors";
