import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeApi, jsonError, readJsonObject } from "@/lib/api";
import { mutateDb } from "@/lib/db";
import { activityWardId } from "@/lib/wardScope";
import { formatCurrency } from "@/lib/format";
import {
  canDeleteExpense,
  canReviewExpense,
  canViewActivityFinancials,
} from "@/lib/permissions";
import { deleteReceiptFile } from "@/lib/receipts";
import type { Receipt } from "@/lib/types";
import { cleanText } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  if (action !== "verify" && action !== "reject" && action !== "reimburse") {
    return jsonError("Unknown expense action.", 400);
  }
  const note = cleanText(body.note, 240);

  const { id } = await params;

  const result = await mutateDb((db) => {
    const expense = db.expenses.find((item) => item.id === id);
    if (!expense) return { error: "Expense not found.", status: 404 };
    const activity = db.activities.find(
      (item) => item.id === expense.activityId,
    );
    if (
      !activity ||
      activityWardId(db, activity) !== actor.wardId ||
      !canViewActivityFinancials(actor, activity)
    ) {
      return { error: "Expense not found.", status: 404 };
    }
    if (!canReviewExpense(actor, activity)) {
      return {
        error:
          actor.role === "clerk"
            ? "This activity is closed, so its expenses can't be changed."
            : "Only the ward clerk can verify or reject expenses.",
        status: actor.role === "clerk" ? 409 : 403,
      };
    }

    const now = new Date().toISOString();
    const amount = formatCurrency(expense.amountCents, activity.currency);

    if (action === "verify") {
      if (expense.status === "reimbursed") {
        return {
          error: "Reimbursed expenses can't be changed.",
          status: 409,
        };
      }
      if (expense.status === "verified") {
        return { error: "This expense is already verified.", status: 409 };
      }
      expense.status = "verified";
      expense.reviewedBy = actor.id;
      expense.reviewedAt = now;
      expense.reviewNote = note;
      db.audit.push({
        id: randomUUID(),
        at: now,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "expense.verify",
        entityType: "expense",
        entityId: expense.id,
        summary: `Verified "${expense.title}" (${amount}) for "${activity.name}"`,
      });
    } else if (action === "reject") {
      if (expense.status === "reimbursed") {
        return {
          error: "Reimbursed expenses can't be rejected.",
          status: 409,
        };
      }
      if (note.length < 2) {
        return {
          error: "Add a short note explaining why the expense was rejected.",
          status: 400,
        };
      }
      expense.status = "rejected";
      expense.reviewedBy = actor.id;
      expense.reviewedAt = now;
      expense.reviewNote = note;
      db.audit.push({
        id: randomUUID(),
        at: now,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "expense.reject",
        entityType: "expense",
        entityId: expense.id,
        summary: `Rejected "${expense.title}" (${amount}) for "${activity.name}": ${note}`,
      });
    } else {
      if (expense.status !== "verified") {
        return {
          error: "Only verified expenses can be marked reimbursed.",
          status: 409,
        };
      }
      expense.status = "reimbursed";
      expense.reviewedAt = now;
      expense.reviewNote = note || expense.reviewNote;
      db.audit.push({
        id: randomUUID(),
        at: now,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: "expense.reimburse",
        entityType: "expense",
        entityId: expense.id,
        summary: `Marked "${expense.title}" (${amount}) reimbursed for "${activity.name}"`,
      });
    }

    return { expense };
  });

  if ("error" in result) {
    return jsonError(
      result.error ?? "Could not update the expense.",
      result.status ?? 400,
    );
  }
  return NextResponse.json({ expense: result.expense });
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
    const expenseIndex = db.expenses.findIndex((item) => item.id === id);
    if (expenseIndex === -1) {
      return { error: "Expense not found.", status: 404 };
    }
    const expense = db.expenses[expenseIndex];
    const activity = db.activities.find(
      (item) => item.id === expense.activityId,
    );
    if (
      !activity ||
      activityWardId(db, activity) !== actor.wardId ||
      !canViewActivityFinancials(actor, activity)
    ) {
      return { error: "Expense not found.", status: 404 };
    }
    if (!canDeleteExpense(actor, activity, expense)) {
      return {
        error:
          actor.role === "leader"
            ? activity.status === "closed"
              ? "This activity is closed. Ask the ward clerk to void the expense."
              : "This expense has already been reviewed. Ask the ward clerk to void it."
            : "Members can't delete expenses.",
        status: 403,
      };
    }

    const [removed] = db.expenses.splice(expenseIndex, 1);
    const wasReviewed =
      removed.status === "verified" ||
      removed.status === "reimbursed" ||
      removed.status === "rejected";
    db.audit.push({
      id: randomUUID(),
      at: new Date().toISOString(),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: wasReviewed ? "expense.void" : "expense.delete",
      entityType: "expense",
      entityId: removed.id,
      summary: `${wasReviewed ? "Voided" : "Deleted"} "${removed.title}" (${formatCurrency(removed.amountCents, activity.currency)}) on "${activity.name}"`,
    });
    return { receipt: removed.receipt as Receipt };
  });

  if ("error" in result) {
    return jsonError(
      result.error ?? "Could not delete the expense.",
      result.status ?? 400,
    );
  }

  await deleteReceiptFile(result.receipt);
  return NextResponse.json({ ok: true });
}

export { OPTIONS } from "@/lib/cors";
