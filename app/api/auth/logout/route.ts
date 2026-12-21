import { NextResponse } from "next/server";
import { isSameOrigin, destroySession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-site request blocked." },
      { status: 403 },
    );
  }
  await destroySession();
  return NextResponse.json({ ok: true });
}
