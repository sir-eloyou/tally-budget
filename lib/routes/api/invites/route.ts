import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeApi, jsonError, readJsonObject } from "@/lib/api";
import { generateToken, hashToken } from "@/lib/auth";
import { getDb, mutateDb } from "@/lib/db";
import { canManageTeam } from "@/lib/permissions";
import type { Invite, Organization, Role } from "@/lib/types";
import {
  isEmail,
  isOrganization,
  isRole,
} from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INVITE_DAYS = 7;

export async function POST(request: Request) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;
  const actor = auth.user;

  if (!canManageTeam(actor)) {
    return jsonError(
      "Only the bishopric and ward clerk can invite people.",
      403,
    );
  }

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const role = body.role;
  const organization = body.organization;

  if (!isEmail(email)) {
    return jsonError("Enter a valid email address.", 400);
  }
  if (!isRole(role)) {
    return jsonError("Choose a valid role.", 400);
  }
  let org: Organization | null = null;
  if (role === "leader") {
    if (!isOrganization(organization)) {
      return jsonError(
        "Choose the auxiliary or group this leader will manage.",
        400,
      );
    }
    org = organization;
  }

  const token = generateToken();
  const now = new Date();
  const expires = new Date(now.getTime() + INVITE_DAYS * 24 * 60 * 60 * 1000);

  const result = await mutateDb((db) => {
    const existing = db.users.find(
      (user) => user.email.toLowerCase() === email,
    );
    if (existing) return { error: "Someone with that email already has an account." };

    // Only one live invitation per email address.
    db.invites = db.invites.filter(
      (invite) => invite.email !== email || invite.usedAt !== null,
    );

    const invite: Invite = {
      id: randomUUID(),
      wardId: actor.wardId,
      email,
      role: role as Role,
      organization: org,
      tokenHash: hashToken(token),
      createdBy: actor.id,
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      usedAt: null,
    };
    db.invites.push(invite);
    db.audit.push({
      id: randomUUID(),
      at: now.toISOString(),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: "invite.create",
      entityType: "invite",
      entityId: invite.id,
      summary: `Invited ${email} as ${role}${org ? ` (${org})` : ""}`,
    });
    return { invite };
  });

  if ("error" in result) {
    return jsonError(result.error ?? "Could not create the invitation.", 400);
  }

  return NextResponse.json(
    {
      invite: {
        id: result.invite.id,
        email: result.invite.email,
        role: result.invite.role,
        organization: result.invite.organization,
        expiresAt: result.invite.expiresAt,
        token,
      },
    },
    { status: 201 },
  );
}

export async function GET(request: Request) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;
  if (!canManageTeam(auth.user)) {
    return jsonError("Only the bishopric and ward clerk can view invitations.", 403);
  }
  const db = await getDb();
  const now = Date.now();
  return NextResponse.json({
    invites: db.invites
      .filter(
        (invite) =>
          invite.wardId === auth.user.wardId &&
          invite.usedAt === null &&
          new Date(invite.expiresAt).getTime() > now,
      )
      .map((invite) => ({
        id: invite.id,
        email: invite.email,
        role: invite.role,
        organization: invite.organization,
        createdAt: invite.createdAt,
        expiresAt: invite.expiresAt,
      })),
  });
}

export { OPTIONS } from "@/lib/cors";
