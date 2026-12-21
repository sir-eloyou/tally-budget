import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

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

/**
 * Sent when an account is created. Supabase's invite mail is the only built-in
 * template that both creates the Auth account and emails a link, so the
 * confirmation uses it and lands on /confirm-account.
 */
export async function sendAccountConfirmationEmail(
  email: string,
  redirectTo: string,
): Promise<void> {
  const { error } = await authClient().auth.admin.inviteUserByEmail(email, {
    redirectTo,
  });
  if (error && !/already|registered|exists/i.test(error.message)) {
    throw new Error(error.message);
  }
}

/** Verify the invite-style confirmation token from that email. */
export async function verifyInviteTokenHash(
  tokenHash: string,
): Promise<RecoveryIdentity | null> {
  const { data, error } = await authClient().auth.verifyOtp({
    type: "invite",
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
