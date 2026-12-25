import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeApi, jsonError } from "@/lib/api";
import { mutateDb } from "@/lib/db";
import { canManageTeam } from "@/lib/permissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;
  const actor = auth.user;

  if (!canManageTeam(actor)) {
    return jsonError("Only the bishopric and ward clerk can revoke invitations.", 403);
  }

  const { id } = await params;
  const revoked = await mutateDb((db) => {
    const index = db.invites.findIndex(
      (invite) => invite.id === id && invite.wardId === actor.wardId,
    );
    if (index === -1) return null;
    const [invite] = db.invites.splice(index, 1);
    db.audit.push({
      id: randomUUID(),
      at: new Date().toISOString(),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: "invite.revoke",
      entityType: "invite",
      entityId: invite.id,
      summary: `Revoked the invitation for ${invite.email}`,
    });
    return invite;
  });

  if (!revoked) return jsonError("Invitation not found.", 404);
  return NextResponse.json({ ok: true });
}

export { OPTIONS } from "@/lib/cors";
