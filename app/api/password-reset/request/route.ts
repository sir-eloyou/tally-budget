import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, readJsonObject } from "@/lib/api";
import { isSameOrigin } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { isSupabaseConfigured } from "@/lib/supabase";
import { sendPasswordResetEmail } from "@/lib/supabaseAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function siteOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost || request.headers.get("host");
  if (host) {
    const forwardedProto = request.headers.get("x-forwarded-proto");
    const proto =
      forwardedProto?.split(",")[0].trim() ||
      (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
    return `${proto}://${host}`;
  }
  return new URL(request.url).origin;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("Cross-site request blocked.", 403);

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email) return jsonError("Enter your email address.", 400);

  const user = await mutateDb((db) => {
    const found = db.users.find(
      (item) => item.email.toLowerCase() === email && item.active,
    );
    if (!found) return null;

    db.audit.push({
      id: randomUUID(),
      at: new Date().toISOString(),
      actorId: found.id,
      actorName: found.name,
      actorRole: found.role,
      action: "password.reset.request",
      entityType: "user",
      entityId: found.id,
      summary: `Requested a password reset for ${found.email}`,
    });
    return { id: found.id, email: found.email };
  });

  // Don't leak whether an account exists.
  if (!user) return NextResponse.json({ ok: true });

  if (!isSupabaseConfigured()) {
    return jsonError("Password reset email is not configured.", 503);
  }

  try {
    await sendPasswordResetEmail(
      user.email,
      `${siteOrigin(request)}/reset-password/confirm`,
    );
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "";
    const limited = /rate|limit|too many/i.test(message);
    return jsonError(
      limited
        ? "Too many reset emails were requested. Wait a little and try again."
        : "Could not send the reset email right now. Please try again later.",
      limited ? 429 : 503,
    );
  }

  return NextResponse.json({ ok: true });
}
