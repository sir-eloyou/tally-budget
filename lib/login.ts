import { getDb } from "./db";
import { verifyPassword } from "./password";
import type { User } from "./types";
import { isEmailConfirmed } from "./verification";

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

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded ? forwarded.split(",")[0].trim() : "local";
}

export type LoginOutcome =
  | { ok: true; user: User }
  | { ok: false; status: number; error: string; code?: string };

/**
 * Shared credential check for the web cookie login and the mobile bearer
 * login. Applies the same rate limiting and email-confirmation gate.
 */
export async function loginWithCredentials(
  emailInput: unknown,
  passwordInput: unknown,
  ip: string,
): Promise<LoginOutcome> {
  const email =
    typeof emailInput === "string" ? emailInput.trim().toLowerCase() : "";
  const password = typeof passwordInput === "string" ? passwordInput : "";
  if (!email || !password) {
    return { ok: false, status: 400, error: "Enter your email and password." };
  }

  const key = `${email}|${ip}`;
  const now = Date.now();
  if (recentFailures(key, now).length >= MAX_FAILED_ATTEMPTS) {
    return {
      ok: false,
      status: 429,
      error: "Too many sign-in attempts. Wait a few minutes and try again.",
    };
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
    return {
      ok: false,
      status: 401,
      error: "Email or password is incorrect.",
    };
  }

  if (!isEmailConfirmed(db, user)) {
    return {
      ok: false,
      status: 403,
      error:
        "Confirm your email address before signing in. Open the confirmation link we emailed you, or reset your password to verify it.",
      code: "email_unverified",
    };
  }

  attemptsStore().delete(key);
  return { ok: true, user };
}
