import { NextResponse } from "next/server";
import { authorizeApi, jsonError } from "@/lib/api";
import { toPublicUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canManageTeam } from "@/lib/permissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;

  if (!canManageTeam(auth.user)) {
    return jsonError("Only the bishopric and ward clerk can view the team.", 403);
  }

  const db = await getDb();
  const users = db.users
    .filter((item) => item.wardId === auth.user.wardId)
    // The mobile team roster mirrors the web panel: name, email, role,
    // organization, active, createdAt (never the password hash).
    .map((item) => {
      const publicUser = toPublicUser(item);
      return {
        id: publicUser.id,
        wardId: publicUser.wardId,
        name: publicUser.name,
        email: publicUser.email,
        role: publicUser.role,
        organization: publicUser.organization,
        active: publicUser.active,
        createdAt: publicUser.createdAt,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return NextResponse.json({ users });
}

export { OPTIONS } from "@/lib/cors";
