import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, readJsonObject } from "@/lib/api";
import { createSession, toPublicUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { isEmailConfirmed } from "@/lib/verification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FAILED_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000;

type GlobalWithAttempts = typeof globalThis & {
  __tallyLoginAttempts?: Map<string, number[]>;
};

function attemptsStore(): Map<string, number[]> {
  const store = globalThis as GlobalWithAttempts;
  if (!store.__tallyLoginAttempts) {
    store.__tallyLoginAttempts = new Map();
  }
  return store.__tallyLoginAttempts;
}

function recentFailures(key: string, now: number): number[] {
  const store = attemptsStore();
  const list = (store.get(key) ?? []).filter((at) => now - at < WINDOW_MS);
  store.set(key, list);
  return list;
}

export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) {
    return jsonError("Enter your email and password.", 400);
  }

  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : "local";
  const key = `${email}|${ip}`;
  const now = Date.now();
  if (recentFailures(key, now).length >= MAX_FAILED_ATTEMPTS) {
    return jsonError(
      "Too many sign-in attempts. Wait a few minutes and try again.",
      429,
    );
  }

  const db = await getDb();
  const user = db.users.find(
    (item) => item.email.toLowerCase() === email && item.active,
  );
  const valid = user
    ? await verifyPassword(password, user.passwordHash)
    : false;

  if (!user || !valid) {
    const store = attemptsStore();
    store.set(key, [...recentFailures(key, now), now]);
    return jsonError("Email or password is incorrect.", 401);
  }

  if (!isEmailConfirmed(db, user)) {
    return NextResponse.json(
      {
        error:
          "Confirm your email address before signing in. Open the confirmation link we emailed you, or reset your password to verify it.",
        code: "email_unverified",
      },
      { status: 403 },
    );
  }

  attemptsStore().delete(key);
  await createSession(user.id, request);
  return NextResponse.json({ user: toPublicUser(user) });
}
