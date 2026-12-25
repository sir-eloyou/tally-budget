import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { isSupabaseConfigured } from "@/lib/supabase";
import { DEFAULT_CURRENCY } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public bootstrap info for the mobile app before sign-in. */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 },
    );
  }
  const db = await getDb();
  return NextResponse.json({
    needsSetup: db.users.length === 0,
    supabaseConfigured: true,
    defaultCurrency: DEFAULT_CURRENCY,
  });
}

export { OPTIONS } from "@/lib/cors";
