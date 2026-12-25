import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeApi, jsonError } from "@/lib/api";
import { getDb, mutateDb } from "@/lib/db";
import { activityWardId } from "@/lib/wardScope";
import { formatCurrency } from "@/lib/format";
import { canViewActivityFinancials } from "@/lib/permissions";
import {
  deleteReceiptFile,
  ReceiptValidationError,
  saveReceipt,
} from "@/lib/receipts";
import { MAX_RECEIPT_BYTES, type Expense } from "@/lib/types";
import {
  cleanText,
  isExpenseCategory,
  isValidDateString,
  parseMoneyToCents,
} from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;
  const user = auth.user;

  const { id: activityId } = await params;

  const db = await getDb();
  const activity = db.activities.find((item) => item.id === activityId);
  if (
    !activity ||
    activityWardId(db, activity) !== user.wardId ||
    !canViewActivityFinancials(user, activity)
  ) {
    return jsonError("Activity not found.", 404);
  }
  if (activity.status === "planned") {
    return jsonError(
      "This activity needs bishopric approval before expenses can be logged.",
      409,
    );
  }
  if (activity.status === "closed") {
    return jsonError(
      "This activity is closed. No more expenses can be logged.",
      409,
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_RECEIPT_BYTES + 1024 * 1024) {
    return jsonError(
      "That receipt is larger than 8 MB. Please upload a smaller file.",
      413,
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("Could not read the expense form. Please try again.", 400);
  }

  const title = cleanText(form.get("title"), 80);
  const amountCents = parseMoneyToCents(form.get("amount"));
  const category = form.get("category");
  const date = form.get("date");
  const note = cleanText(form.get("note"), 240);
  const receiptFile = form.get("receipt");

  if (title.length < 2) {
    return jsonError("Describe the expense in at least 2 characters.", 400);
  }
  if (amountCents === null || amountCents <= 0) {
    return jsonError(
      `Enter an amount greater than ${formatCurrency(0, activity.currency)}.`,
      400,
    );
  }
  if (!isExpenseCategory(category)) {
    return jsonError("Choose a valid expense category.", 400);
  }
  if (!isValidDateString(date)) {
    return jsonError("Choose a valid expense date.", 400);
  }
  if (!(receiptFile instanceof File) || receiptFile.size === 0) {
    return jsonError(
      "A receipt is required. Attach a photo or PDF of the receipt to log this expense.",
      400,
    );
  }

  let receipt;
  try {
    receipt = await saveReceipt(receiptFile);
  } catch (error) {
    if (error instanceof ReceiptValidationError) {
      return jsonError(error.message, 400);
    }
    console.error("Could not save receipt:", error);
    return jsonError("Could not save the receipt. Please try again.", 500);
  }

  const now = new Date().toISOString();
  const expense: Expense = {
    id: randomUUID(),
    activityId,
    title,
    amountCents,
    category,
    date,
    note,
    receipt,
    createdBy: user.id,
    status: "submitted",
    reviewedBy: null,
    reviewedAt: null,
    reviewNote: "",
    createdAt: now,
  };

  try {
    const saved = await mutateDb((db) => {
      const target = db.activities.find((item) => item.id === activityId);
      if (
        !target ||
        activityWardId(db, target) !== user.wardId ||
        !canViewActivityFinancials(user, target)
      )
        return "missing";
      if (target.status !== "approved") return "status";
      db.expenses.push(expense);
      db.audit.push({
        id: randomUUID(),
        at: now,
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: "expense.submit",
        entityType: "expense",
        entityId: expense.id,
        summary: `Logged "${expense.title}" (${formatCurrency(expense.amountCents, target.currency)}) for "${target.name}" — awaiting clerk verification`,
      });
      return "saved";
    });

    if (saved !== "saved") {
      await deleteReceiptFile(receipt);
      return saved === "status"
        ? jsonError(
            "This activity is no longer open for new expenses.",
            409,
          )
        : jsonError("Activity not found.", 404);
    }
  } catch (error) {
    await deleteReceiptFile(receipt);
    console.error("Could not save expense:", error);
    return jsonError("Could not save the expense. Please try again.", 500);
  }

  return NextResponse.json({ expense }, { status: 201 });
}

export { OPTIONS } from "@/lib/cors";
