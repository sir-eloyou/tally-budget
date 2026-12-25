import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { isLocalDb } from "./localDb";

// Recovery verification signs a client in, and a signed-in client sends that
// user's JWT on every later query. Use a throwaway client for auth calls so the
// shared service-role client used by the database layer stays service-role.
function authClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase is not configured.");
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// Supabase Auth only sends mail for accounts it owns. The app keeps its own
// `users` table, so each account is mirrored into Supabase Auth (same email,
// random password nobody knows) purely so Supabase can deliver the recovery
// email. Sign-in still uses the app's own password hash.
export async function ensureAuthUser(email: string): Promise<void> {
  const password = randomBytes(24).toString("base64url");
  const { error } = await authClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error && !/already|registered|exists/i.test(error.message)) {
    throw new Error(error.message);
  }
}

export async function sendPasswordResetEmail(
  email: string,
  redirectTo: string,
): Promise<void> {
  await ensureAuthUser(email);
  const { error } = await authClient().auth.resetPasswordForEmail(email, {
    redirectTo,
  });
  if (error) throw new Error(error.message);
}

export type ConfirmationSendResult =
  | { sent: true }
  | { sent: false; code: "rate_limited" | "failed"; message: string };

const ALREADY_REGISTERED = /already|registered|exists/i;
const RATE_LIMITED = /rate limit|too many requests/i;

function sendFailure(message: string): ConfirmationSendResult {
  if (RATE_LIMITED.test(message)) {
    return {
      sent: false,
      code: "rate_limited",
      message:
        "The mail service is rate-limiting confirmation emails right now. Try again in a few minutes.",
    };
  }
  return { sent: false, code: "failed", message };
}

/**
 * Sent when an account is created. Supabase's invite mail both creates the Auth
 * account and emails a link, so it is tried first. When the Auth mirror already
 * exists (a password reset created it, or an earlier signup) invite mail is
 * refused, so fall back to a magic link, which also proves the address and
 * lands on /confirm-account.
 */
export async function sendAccountConfirmationEmail(
  email: string,
  redirectTo: string,
): Promise<ConfirmationSendResult> {
  // Local mode skips email confirmation entirely (see isEmailConfirmed).
  if (isLocalDb()) return { sent: true };
  const invite = await authClient().auth.admin.inviteUserByEmail(email, {
    redirectTo,
  });
  if (!invite.error) return { sent: true };
  if (!ALREADY_REGISTERED.test(invite.error.message)) {
    return sendFailure(invite.error.message);
  }

  const link = await authClient().auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirectTo, shouldCreateUser: false },
  });
  if (!link.error) return { sent: true };
  return sendFailure(link.error.message);
}

const EMAIL_OTP_TYPES = ["invite", "magiclink", "signup", "recovery"] as const;
export type EmailOtpType = (typeof EMAIL_OTP_TYPES)[number];

export function isEmailOtpType(value: string): value is EmailOtpType {
  return (EMAIL_OTP_TYPES as readonly string[]).includes(value);
}

/** Verify the token from an invite, magic-link, or signup email. */
export async function verifyEmailTokenHash(
  tokenHash: string,
  type: EmailOtpType,
): Promise<RecoveryIdentity | null> {
  const { data, error } = await authClient().auth.verifyOtp({
    type,
    token_hash: tokenHash,
  });
  if (error || !data.user?.email) return null;
  return { authUserId: data.user.id, email: data.user.email.toLowerCase() };
}

export interface RecoveryIdentity {
  authUserId: string;
  email: string;
}

/**
 * A recovery link lands on our page with the Supabase session tokens in the
 * URL fragment. The access token is proof of identity; ask Supabase who it is.
 */
export async function verifyRecoveryToken(
  accessToken: string,
): Promise<RecoveryIdentity | null> {
  const { data, error } = await authClient().auth.getUser(accessToken);
  if (error || !data.user?.email) return null;
  return { authUserId: data.user.id, email: data.user.email.toLowerCase() };
}

/**
 * The `?token_hash=` form of the recovery link (the layout recommended for
 * server-side apps) is verified with verifyOtp instead of reading a fragment.
 */
export async function verifyRecoveryTokenHash(
  tokenHash: string,
): Promise<RecoveryIdentity | null> {
  const { data, error } = await authClient().auth.verifyOtp({
    type: "recovery",
    token_hash: tokenHash,
  });
  if (error || !data.user?.email) return null;
  return { authUserId: data.user.id, email: data.user.email.toLowerCase() };
}

/** Keep the mirrored Auth password in step; failure here is not fatal. */
export async function setAuthPassword(
  authUserId: string,
  password: string,
): Promise<void> {
  try {
    await authClient().auth.admin.updateUserById(authUserId, { password });
  } catch {
    // The app's own password hash is what actually gates sign-in.
  }
}
