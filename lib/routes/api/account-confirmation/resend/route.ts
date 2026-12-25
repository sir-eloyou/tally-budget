import { NextResponse } from "next/server";
import { jsonError, readJsonObject } from "@/lib/api";
import { isSameOrigin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { siteOrigin } from "@/lib/site";
import { isSupabaseConfigured } from "@/lib/supabase";
import { sendAccountConfirmationEmail } from "@/lib/supabaseAuth";
import { isEmail } from "@/lib/validation";
import { isEmailConfirmed } from "@/lib/verification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Cross-site request blocked.", 403);

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!isEmail(email)) return jsonError("Enter a valid email address.", 400);
  if (!isSupabaseConfigured()) {
    return jsonError("Email confirmation is not configured.", 503);
  }

  // Unknown or already-confirmed addresses get the same answer so this cannot
  // be used to probe which emails have accounts.
  const db = await getDb();
  const user = db.users.find(
    (item) => item.email.toLowerCase() === email && item.active,
  );
  if (!user || isEmailConfirmed(db, user)) {
    return NextResponse.json({ sent: true });
  }

  const result = await sendAccountConfirmationEmail(
    user.email,
    `${siteOrigin(request)}/confirm-account`,
  ).catch(() => ({
    sent: false as const,
    code: "failed" as const,
    message: "The confirmation email could not be sent.",
  }));

  if (!result.sent) {
    return NextResponse.json(
      { error: result.message, code: result.code },
      { status: result.code === "rate_limited" ? 429 : 502 },
    );
  }
  return NextResponse.json({ sent: true });
}

export { OPTIONS } from "@/lib/cors";
