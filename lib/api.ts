import { NextResponse } from "next/server";
import { getCurrentUser, isSameOrigin } from "./auth";
import type { PublicUser } from "./types";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export type ApiAuth =
  | { user: PublicUser; response: null }
  | { user: null; response: NextResponse };

/**
 * Every mutating API route starts here: blocks cross-site requests and
 * requires a signed-in, active user.
 */
export async function authorizeApi(request: Request): Promise<ApiAuth> {
  if (!isSameOrigin(request)) {
    return {
      user: null,
      response: jsonError("Cross-site request blocked.", 403),
    };
  }
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      response: jsonError("Please sign in to continue.", 401),
    };
  }
  return { user, response: null };
}
