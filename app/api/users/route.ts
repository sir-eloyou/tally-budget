import { NextResponse } from "next/server";
import { authorizeApi, jsonError } from "@/lib/api";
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
    .map((item) => {
      const { passwordHash: _ph, ...pub } = item;
      return pub;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return NextResponse.json({ users });
}
