import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, mutateDb } from "./db";
import type { PublicUser, User } from "./types";
import { isSupabaseConfigured } from "./supabase";

export const SESSION_COOKIE = "tally_session";
const SESSION_DAYS = 7;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

// Password reset links are stored as session rows whose id is prefixed, so they
// work with the existing schema and can never be mistaken for a login session.
const RESET_SESSION_PREFIX = "reset:";

export function resetSessionId(token: string): string {
  return RESET_SESSION_PREFIX + hashToken(token);
}

export function isResetSessionId(id: string): boolean {
  return id.startsWith(RESET_SESSION_PREFIX);
}

export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _passwordHash, ...publicUser } = user;
  return publicUser;
}

function isSecureRequest(request?: Request): boolean {
  if (!request) return false;
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  if (!isSupabaseConfigured()) return null;

  const db = await getDb();
  const session = db.sessions.find((item) => item.id === hashToken(token));
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) return null;

  const user = db.users.find(
    (item) => item.id === session.userId && item.active,
  );
  return user ? toPublicUser(user) : null;
}

/** Page-level guard: send signed-out visitors to the sign-in page. */
export async function requireUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function createSession(
  userId: string,
  request?: Request,
): Promise<void> {
  const token = generateToken();
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await mutateDb((db) => {
    db.sessions = db.sessions.filter(
      (session) => new Date(session.expiresAt).getTime() > now.getTime(),
    );
    db.sessions.push({
      id: hashToken(token),
      userId,
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
    });
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    expires,
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    const id = hashToken(token);
    await mutateDb((db) => {
      db.sessions = db.sessions.filter((session) => session.id !== id);
    });
  }
  cookieStore.delete(SESSION_COOKIE);
}

/**
 * Reject cross-site state-changing requests. Browsers always send `Origin`
 * on cross-origin POST/PATCH/PUT/DELETE, so a mismatch means CSRF.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    const forwardedHost = request.headers.get("x-forwarded-host");
    const host = forwardedHost || request.headers.get("host");
    return originUrl.host === host;
  } catch {
    return false;
  }
}
