import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, mutateDb } from "./db";
import type { PublicUser, User } from "./types";
import { isSupabaseConfigured } from "./supabase";
import { isEmailConfirmed } from "./verification";

export const SESSION_COOKIE = "tally_session";
const SESSION_DAYS = 7;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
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

export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

async function userForSessionToken(token: string): Promise<PublicUser | null> {
  if (!isSupabaseConfigured()) return null;

  const db = await getDb();
  const session = db.sessions.find((item) => item.id === hashToken(token));
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) return null;

  const user = db.users.find(
    (item) => item.id === session.userId && item.active,
  );
  // Unconfirmed accounts stay signed out even if they hold a session.
  if (!user || !isEmailConfirmed(db, user)) return null;
  return toPublicUser(user);
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return userForSessionToken(token);
}

/**
 * Authenticate a route-handler request from either a mobile bearer token or
 * the web session cookie. Token format is identical (hash stored in sessions).
 */
export async function getUserFromRequest(
  request: Request,
): Promise<PublicUser | null> {
  const token = bearerToken(request);
  if (token) return userForSessionToken(token);

  const cookieHeader = request.headers.get("cookie") ?? "";
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE && rest.length > 0) {
      return userForSessionToken(decodeURIComponent(rest.join("=")));
    }
  }
  return null;
}

/** Page-level guard: send signed-out visitors to the sign-in page. */
export async function requireUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

async function storeSession(
  userId: string,
): Promise<{ token: string; expiresAt: string }> {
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

  return { token, expiresAt: expires.toISOString() };
}

/** Create a session for a native client and return the bearer token. */
export async function createSessionToken(
  userId: string,
): Promise<{ token: string; expiresAt: string }> {
  return storeSession(userId);
}

export async function destroySessionToken(token: string): Promise<void> {
  const id = hashToken(token);
  await mutateDb((db) => {
    db.sessions = db.sessions.filter((session) => session.id !== id);
  });
}

export async function createSession(
  userId: string,
  request?: Request,
): Promise<void> {
  const { token, expiresAt } = await storeSession(userId);
  const expires = new Date(expiresAt);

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
  if (token) await destroySessionToken(token);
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
