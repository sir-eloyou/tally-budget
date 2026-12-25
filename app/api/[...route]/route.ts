import { NextResponse } from "next/server";
import { applyCors } from "@/lib/cors";

import * as setup from "@/lib/routes/api/setup/route";
import * as authLogin from "@/lib/routes/api/auth/login/route";
import * as authLogout from "@/lib/routes/api/auth/logout/route";
import * as me from "@/lib/routes/api/me/route";
import * as mobileBootstrap from "@/lib/routes/api/mobile/bootstrap/route";
import * as mobileAuthLogin from "@/lib/routes/api/mobile/auth/login/route";
import * as mobileAuthLogout from "@/lib/routes/api/mobile/auth/logout/route";
import * as accountConfirmation from "@/lib/routes/api/account-confirmation/route";
import * as accountConfirmationResend from "@/lib/routes/api/account-confirmation/resend/route";
import * as activities from "@/lib/routes/api/activities/route";
import * as activityById from "@/lib/routes/api/activities/[id]/route";
import * as activityExpenses from "@/lib/routes/api/activities/[id]/expenses/route";
import * as expenseById from "@/lib/routes/api/expenses/[id]/route";
import * as allocations from "@/lib/routes/api/allocations/route";
import * as invites from "@/lib/routes/api/invites/route";
import * as inviteAccept from "@/lib/routes/api/invites/accept/route";
import * as inviteById from "@/lib/routes/api/invites/[id]/route";
import * as passwordResetRequest from "@/lib/routes/api/password-reset/request/route";
import * as passwordResetConfirm from "@/lib/routes/api/password-reset/confirm/route";
import * as receiptById from "@/lib/routes/api/receipts/[id]/route";
import * as users from "@/lib/routes/api/users/route";
import * as userById from "@/lib/routes/api/users/[id]/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type Handler = (
  request: Request,
  context: { params: Promise<Record<string, string>> },
) => Response | Promise<Response>;
type RouteModule = Record<string, unknown>;

interface RouteDefinition {
  segments: string[];
  module: RouteModule;
}

// Merged into one catch-all route handler so the deployment stays within
// Vercel Hobby's serverless function limit while keeping the same /api/* URLs.
const ROUTES: RouteDefinition[] = [
  { segments: ["setup"], module: setup },
  { segments: ["auth", "login"], module: authLogin },
  { segments: ["auth", "logout"], module: authLogout },
  { segments: ["me"], module: me },
  { segments: ["mobile", "bootstrap"], module: mobileBootstrap },
  { segments: ["mobile", "auth", "login"], module: mobileAuthLogin },
  { segments: ["mobile", "auth", "logout"], module: mobileAuthLogout },
  { segments: ["account-confirmation"], module: accountConfirmation },
  {
    segments: ["account-confirmation", "resend"],
    module: accountConfirmationResend,
  },
  { segments: ["activities"], module: activities },
  { segments: ["activities", "[id]"], module: activityById },
  { segments: ["activities", "[id]", "expenses"], module: activityExpenses },
  { segments: ["expenses", "[id]"], module: expenseById },
  { segments: ["allocations"], module: allocations },
  { segments: ["invites"], module: invites },
  { segments: ["invites", "accept"], module: inviteAccept },
  { segments: ["invites", "[id]"], module: inviteById },
  { segments: ["password-reset", "request"], module: passwordResetRequest },
  { segments: ["password-reset", "confirm"], module: passwordResetConfirm },
  { segments: ["receipts", "[id]"], module: receiptById },
  { segments: ["users"], module: users },
  { segments: ["users", "[id]"], module: userById },
];

function matchRoute(
  route: RouteDefinition,
  path: string[],
): Record<string, string> | null {
  if (route.segments.length !== path.length) return null;
  const params: Record<string, string> = {};
  for (let index = 0; index < route.segments.length; index += 1) {
    const segment = route.segments[index];
    if (segment.startsWith("[") && segment.endsWith("]")) {
      params[segment.slice(1, -1)] = path[index];
    } else if (segment !== path[index]) {
      return null;
    }
  }
  return params;
}

async function dispatch(
  request: Request,
  context: { params: Promise<{ route?: string[] }> },
  method: Method,
): Promise<Response> {
  const { route } = await context.params;
  const path = route ?? [];

  for (const definition of ROUTES) {
    const params = matchRoute(definition, path);
    if (!params) continue;
    const handler = definition.module[method] as Handler | undefined;
    if (!handler) {
      const allowed = (["GET", "POST", "PUT", "PATCH", "DELETE"] as Method[])
        .filter((candidate) => typeof definition.module[candidate] === "function")
        .join(", ");
      return NextResponse.json(
        { error: "Method not allowed." },
        { status: 405, headers: { Allow: allowed } },
      );
    }
    return handler(request, { params: Promise.resolve(params) });
  }

  return NextResponse.json({ error: "Not found." }, { status: 404 });
}

export function GET(request: Request, context: { params: Promise<{ route?: string[] }> }) {
  return dispatch(request, context, "GET");
}

export function POST(request: Request, context: { params: Promise<{ route?: string[] }> }) {
  return dispatch(request, context, "POST");
}

export function PUT(request: Request, context: { params: Promise<{ route?: string[] }> }) {
  return dispatch(request, context, "PUT");
}

export function PATCH(request: Request, context: { params: Promise<{ route?: string[] }> }) {
  return dispatch(request, context, "PATCH");
}

export function DELETE(request: Request, context: { params: Promise<{ route?: string[] }> }) {
  return dispatch(request, context, "DELETE");
}

export function OPTIONS(request: Request) {
  return applyCors(
    new NextResponse(null, { status: 204 }),
    request.headers.get("origin"),
  );
}
