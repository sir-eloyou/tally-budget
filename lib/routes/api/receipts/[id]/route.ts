import { NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { activityWardId } from "@/lib/wardScope";
import { canViewActivityFinancials } from "@/lib/permissions";
import { readReceiptFile, receiptContentDisposition } from "@/lib/receipts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  }

  const { id } = await params;
  const db = await getDb();
  const expense = db.expenses.find((item) => item.receipt.id === id);
  const activity = expense
    ? db.activities.find((item) => item.id === expense.activityId)
    : null;

  // Members and leaders from another organization get a 404 so the receipt's
  // existence isn't revealed.
  if (
    !expense ||
    !activity ||
    activityWardId(db, activity) !== user.wardId ||
    !canViewActivityFinancials(user, activity)
  ) {
    return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
  }

  try {
    const file = await readReceiptFile(expense.receipt);
    return new Response(file, {
      status: 200,
      headers: {
        "Content-Type": expense.receipt.mimeType,
        "Content-Length": String(file.byteLength),
        "Content-Disposition": receiptContentDisposition(expense.receipt.fileName),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json(
        { error: "The receipt file is missing from local storage." },
        { status: 404 },
      );
    }
    console.error("Could not read receipt:", error);
    return NextResponse.json(
      { error: "Could not open the receipt." },
      { status: 500 },
    );
  }
}

export { OPTIONS } from "@/lib/cors";
