import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/api";
import { getDb } from "@/lib/db";
import {
  canApproveActivity,
  canCloseActivity,
  canManageTeam,
  canReviewExpenses,
  canSetAllocations,
  canViewFinancials,
  isLeadership,
} from "@/lib/permissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;
  const user = auth.user;

  const db = await getDb();
  const ward = db.wards.find((item) => item.id === user.wardId) ?? null;

  return NextResponse.json({
    user,
    ward,
    capabilities: {
      isLeadership: isLeadership(user),
      canViewFinancials: canViewFinancials(user),
      canManageTeam: canManageTeam(user),
      canSetAllocations: canSetAllocations(user),
      canApproveActivity: canApproveActivity(user),
      canCloseActivity: canCloseActivity(user),
      canReviewExpenses: canReviewExpenses(user),
    },
  });
}

export { OPTIONS } from "@/lib/cors";
