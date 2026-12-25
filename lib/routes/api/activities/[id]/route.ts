import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeApi, jsonError, readJsonObject } from "@/lib/api";
import { buildActivityDetail, summarizeActivity } from "@/lib/activity";
import { getDb, mutateDb } from "@/lib/db";
import { activityWardId, auditInWard } from "@/lib/wardScope";
import {
  canApproveActivity,
  canCloseActivity,
  canDeleteActivity,
  canLogExpense,
  canReviewExpense,
  canViewActivity,
  canViewActivityFinancials,
} from "@/lib/permissions";
import { deleteReceiptFile } from "@/lib/receipts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;
  const user = auth.user;

  const { id } = await params;
  const db = await getDb();
  const detail = buildActivityDetail(db, id);

  if (
    !detail ||
    activityWardId(db, detail) !== user.wardId ||
    !canViewActivity(user, detail)
  ) {
    return jsonError("Activity not found.", 404);
  }

  const canSeeMoney = canViewActivityFinancials(user, detail);

  if (!canSeeMoney) {
    // Members and leaders outside the activity's organization never see
    // budgets, expenses, or receipts.
    return NextResponse.json({
      activity: {
        id: detail.id,
        wardId: detail.wardId,
        name: detail.name,
        description: detail.description,
        category: detail.category,
        startDate: detail.startDate,
        endDate: detail.endDate,
        createdBy: detail.createdBy,
        status: detail.status,
        createdAt: detail.createdAt,
      },
      audit: [],
      financialsHidden: true,
      permissions: {
        canViewFinancials: false,
        canLogExpense: false,
        canDeleteActivity: false,
        canApproveActivity: false,
        canCloseActivity: false,
        canReviewExpense: false,
      },
    });
  }

  const expenseIds = new Set(detail.expenses.map((expense) => expense.id));
  const audit = auditInWard(db, user.wardId)
    .filter(
      (entry) =>
        (entry.entityType === "activity" && entry.entityId === detail.id) ||
        (entry.entityType === "expense" && expenseIds.has(entry.entityId)),
    )
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 10);

  return NextResponse.json({
    activity: detail,
    audit,
    financialsHidden: false,
    permissions: {
      canViewFinancials: true,
      canLogExpense: canLogExpense(user, detail),
      canDeleteActivity: canDeleteActivity(user, detail, detail.expenseCount),
      canApproveActivity: canApproveActivity(user) && detail.status === "planned",
      canCloseActivity: canCloseActivity(user) && detail.status === "approved",
      canReviewExpense: canReviewExpense(user, detail),
    },
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;
  const actor = auth.user;

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const action = body.action;
  if (action !== "approve" && action !== "close") {
    return jsonError("Unknown activity action.", 400);
  }

  const { id } = await params;

  const result = await mutateDb((db) => {
    const activity = db.activities.find((item) => item.id === id);
    if (
      !activity ||
      activityWardId(db, activity) !== actor.wardId ||
      !canViewActivityFinancials(actor, activity)
    ) {
      return { error: "Activity not found.", status: 404 };
    }

    const now = new Date().toISOString();

    if (action === "approve") {
      if (!canApproveActivity(actor)) {
        return {
          error: "Only the bishopric can approve activity budgets.",
          status: 403,
        };
      }
      if (activity.status !== "planned") {
        return {
          error:
            activity.status === "approved"
              ? "This activity is already approved."
              : "This activity is closed and can't be approved again.",
          status: 409,
        };
      }
      activity.status = "approved";
      db.audit.push({
        id: randomUUID(),
        at: now,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "activity.approve",
        entityType: "activity",
        entityId: activity.id,
        summary: `Approved the budget for "${activity.name}"`,
      });
      return { activity: summarizeActivity(activity, db.expenses) };
    }

    if (!canCloseActivity(actor)) {
      return { error: "Only the ward clerk can close activities.", status: 403 };
    }
    if (activity.status !== "approved") {
      return {
        error:
          activity.status === "planned"
            ? "Approve the activity before closing it."
            : "This activity is already closed.",
        status: 409,
      };
    }
    const pending = db.expenses.filter(
      (expense) =>
        expense.activityId === activity.id && expense.status === "submitted",
    );
    if (pending.length > 0) {
      return {
        error:
          "Verify or reject the submitted expenses before closing this activity.",
        status: 409,
      };
    }
    activity.status = "closed";
    db.audit.push({
      id: randomUUID(),
      at: now,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: "activity.close",
      entityType: "activity",
      entityId: activity.id,
      summary: `Closed "${activity.name}"`,
    });
    return { activity: summarizeActivity(activity, db.expenses) };
  });

  if ("error" in result) {
    return jsonError(result.error ?? "Could not update the activity.", result.status ?? 400);
  }
  return NextResponse.json({ activity: result.activity });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;
  const actor = auth.user;

  const { id } = await params;

  const result = await mutateDb((db) => {
    const activityIndex = db.activities.findIndex((item) => item.id === id);
    if (activityIndex === -1) {
      return { error: "Activity not found.", status: 404 };
    }
    const activity = db.activities[activityIndex];
    if (
      activityWardId(db, activity) !== actor.wardId ||
      !canViewActivityFinancials(actor, activity)
    ) {
      return { error: "Activity not found.", status: 404 };
    }

    const activityExpenses = db.expenses.filter(
      (expense) => expense.activityId === id,
    );
    if (!canDeleteActivity(actor, activity, activityExpenses.length)) {
      return {
        error:
          actor.role === "leader"
            ? "You can only delete your own planned activities before they are approved or have expenses."
            : "Members can't delete activities.",
        status: 403,
      };
    }

    db.activities.splice(activityIndex, 1);
    db.expenses = db.expenses.filter((expense) => expense.activityId !== id);
    db.audit.push({
      id: randomUUID(),
      at: new Date().toISOString(),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: "activity.delete",
      entityType: "activity",
      entityId: activity.id,
      summary: `Deleted "${activity.name}"${
        activityExpenses.length > 0
          ? ` and its ${activityExpenses.length} ${activityExpenses.length === 1 ? "expense" : "expenses"}`
          : ""
      }`,
    });
    return { receipts: activityExpenses.map((expense) => expense.receipt) };
  });

  if ("error" in result) {
    return jsonError(result.error ?? "Could not delete the activity.", result.status ?? 400);
  }

  await Promise.all(result.receipts.map(deleteReceiptFile));
  return NextResponse.json({ ok: true });
}

export { OPTIONS } from "@/lib/cors";
