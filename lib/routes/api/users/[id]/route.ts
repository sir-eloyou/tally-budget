import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeApi, jsonError, readJsonObject } from "@/lib/api";
import { mutateDb } from "@/lib/db";
import { canManageTeam } from "@/lib/permissions";
import {
  ROLE_LABELS,
  type Organization,
  type Role,
} from "@/lib/types";
import { isOrganization, isRole } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;
  const actor = auth.user;

  if (!canManageTeam(actor)) {
    return jsonError("Only the bishopric and ward clerk can manage accounts.", 403);
  }

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const { id } = await params;

  const result = await mutateDb((db) => {
    const target = db.users.find(
      (user) => user.id === id && user.wardId === actor.wardId,
    );
    if (!target) return { error: "Account not found.", status: 404 };

    const nextRole: Role = body.role === undefined ? target.role : (body.role as Role);
    if (!isRole(nextRole)) {
      return { error: "Choose a valid role.", status: 400 };
    }

    let nextOrganization: Organization | null =
      body.organization === undefined ? target.organization : null;
    if (nextRole === "leader") {
      const candidate =
        body.organization === undefined ? target.organization : body.organization;
      if (!isOrganization(candidate)) {
        return {
          error: "Choose the auxiliary or group this leader will manage.",
          status: 400,
        };
      }
      nextOrganization = candidate;
    }

    const nextActive: boolean =
      body.active === undefined ? target.active : Boolean(body.active);
    if (body.active !== undefined && typeof body.active !== "boolean") {
      return { error: "Invalid account status.", status: 400 };
    }

    if (target.id === actor.id && (nextRole !== target.role || !nextActive)) {
      return {
        error: "You can't change your own role or deactivate your own account.",
        status: 400,
      };
    }

    const remainingActiveBishopric = db.users.filter(
      (user) =>
        user.wardId === actor.wardId &&
        user.id !== target.id &&
        user.active &&
        user.role === "bishopric",
    ).length;
    if (
      target.active &&
      target.role === "bishopric" &&
      (nextRole !== "bishopric" || !nextActive) &&
      remainingActiveBishopric === 0
    ) {
      return {
        error: "Keep at least one active bishopric account.",
        status: 400,
      };
    }

    const changes: string[] = [];
    if (nextRole !== target.role) {
      changes.push(`role to ${ROLE_LABELS[nextRole]}`);
    }
    if (nextOrganization !== target.organization) {
      changes.push(
        nextOrganization ? `organization to ${nextOrganization}` : "organization removed",
      );
    }
    if (nextActive !== target.active) {
      changes.push(nextActive ? "reactivated" : "deactivated");
    }

    target.role = nextRole;
    target.organization = nextOrganization;
    target.active = nextActive;

    if (changes.length > 0) {
      db.audit.push({
        id: randomUUID(),
        at: new Date().toISOString(),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "user.update",
        entityType: "user",
        entityId: target.id,
        summary: `Updated ${target.name}: ${changes.join(", ")}`,
      });
    }

    const { passwordHash: _passwordHash, ...publicUser } = target;
    return { user: publicUser };
  });

  if ("error" in result) {
    return jsonError(result.error ?? "Could not update the account.", result.status ?? 400);
  }
  return NextResponse.json({ user: result.user });
}

export { OPTIONS } from "@/lib/cors";
