import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeApi, jsonError, readJsonObject } from "@/lib/api";
import {
  listVisibleActivitySummaries,
  overallTotals,
  summarizeActivity,
} from "@/lib/activity";
import {
  activityYear,
  currentYear,
  findOrgBudgetSummary,
  listOrgBudgetSummaries,
} from "@/lib/budget";
import { isCurrencyCode, normalizeCurrency } from "@/lib/currency";
import { getDb, mutateDb } from "@/lib/db";
import { formatCurrency } from "@/lib/format";
import {
  canManageTeam,
  canSetAllocations,
  canViewFinancials,
  canCreateActivityFor,
} from "@/lib/permissions";
import {
  DEFAULT_CURRENCY,
  type Activity,
  type ActivityCategory,
} from "@/lib/types";
import {
  cleanText,
  isActivityCategory,
  isOrganization,
  isValidDateString,
  parseMoneyToCents,
} from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;
  const user = auth.user;

  const db = await getDb();
  const visible = listVisibleActivitySummaries(db, user);
  // Members never receive budget or spending figures.
  const isMember = user.role === "member";
  const activities = isMember
    ? visible.map((activity) => ({
        id: activity.id,
        wardId: activity.wardId,
        name: activity.name,
        description: activity.description,
        category: activity.category,
        currency: activity.currency,
        startDate: activity.startDate,
        endDate: activity.endDate,
        createdBy: activity.createdBy,
        status: activity.status,
        createdAt: activity.createdAt,
      }))
    : visible;
  const totals = isMember ? [] : overallTotals(visible);
  const ward = db.wards.find((item) => item.id === user.wardId) ?? null;
  const wardCurrency = ward?.currency ?? DEFAULT_CURRENCY;
  const year = currentYear();

  const budgetSummaries = isMember
    ? []
    : listOrgBudgetSummaries(db, year, wardCurrency, user.wardId).filter(
        (item) =>
          user.role !== "leader" || item.organization === user.organization,
      );

  return NextResponse.json({
    activities,
    totals,
    year,
    wardCurrency,
    budgetSummaries,
    permissions: {
      canViewFinancials: canViewFinancials(user),
      canManageTeam: canManageTeam(user),
      canSetAllocations: canSetAllocations(user),
      canViewBudget: user.role !== "member",
      canCreateActivity:
        user.role === "bishopric" ||
        user.role === "clerk" ||
        (user.role === "leader" && user.organization !== null),
    },
  });
}

export async function POST(request: Request) {
  const auth = await authorizeApi(request);
  if (!auth.user) return auth.response;
  const user = auth.user;

  const body = await readJsonObject(request);
  if (!body) return jsonError("Invalid request body.", 400);

  const name = cleanText(body.name, 80);
  const description = cleanText(body.description, 280);
  const budgetCents = parseMoneyToCents(body.budget);
  const endDateValue = cleanText(body.endDate, 10);
  const currency = body.currency === undefined ? DEFAULT_CURRENCY : body.currency;

  if (name.length < 2) {
    return jsonError("Give the activity a name of at least 2 characters.", 400);
  }
  if (!isActivityCategory(body.category)) {
    return jsonError("Choose a valid activity category.", 400);
  }
  const category: ActivityCategory = body.category;
  if (!canCreateActivityFor(user, category)) {
    return jsonError(
      user.role === "leader"
        ? `As ${user.organization} leader you can only create ${user.organization} activities.`
        : "Members can't create activities.",
      403,
    );
  }
  if (!isCurrencyCode(currency)) {
    return jsonError("Choose a valid currency.", 400);
  }
  const currencyCode = normalizeCurrency(currency);
  if (budgetCents === null || budgetCents <= 0) {
    return jsonError(
      `Enter a budget greater than ${formatCurrency(0, currencyCode)}.`,
      400,
    );
  }
  if (!isValidDateString(body.startDate)) {
    return jsonError("Choose a valid start date.", 400);
  }
  if (endDateValue && !isValidDateString(endDateValue)) {
    return jsonError("Choose a valid end date, or leave it empty.", 400);
  }
  if (endDateValue && endDateValue < body.startDate) {
    return jsonError("The end date cannot be before the start date.", 400);
  }

  const startDate = body.startDate;
  const year = activityYear(startDate);
  const now = new Date().toISOString();

  const result = await mutateDb((db) => {
    if (isOrganization(category)) {
      const ward = db.wards.find((item) => item.id === user.wardId) ?? null;
      const summary = findOrgBudgetSummary(
        db,
        category,
        year,
        ward?.currency ?? DEFAULT_CURRENCY,
        user.wardId,
      );
      if (
        summary.allocatedCents !== null &&
        currencyCode === summary.currency &&
        summary.budgetedCents + budgetCents > summary.allocatedCents
      ) {
        const remaining = Math.max(
          summary.allocatedCents - summary.budgetedCents,
          0,
        );
        return {
          error: `${category} has ${formatCurrency(remaining, summary.currency)} left in its ${year} budget allocation. Choose a budget within that amount or ask the bishopric to adjust the allocation.`,
        };
      }
    }

    const activity: Activity = {
      id: randomUUID(),
      wardId: user.wardId,
      name,
      description,
      category,
      currency: currencyCode,
      budgetCents,
      startDate,
      endDate: endDateValue || null,
      createdBy: user.id,
      status: "planned",
      createdAt: now,
    };

    db.activities.push(activity);
    db.audit.push({
      id: randomUUID(),
      at: now,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: "activity.create",
      entityType: "activity",
      entityId: activity.id,
      summary: `Created "${activity.name}" with a ${formatCurrency(activity.budgetCents, activity.currency)} budget`,
    });

    return { activity };
  });

  if ("error" in result) {
    return jsonError(result.error ?? "Could not create the activity.", 400);
  }

  return NextResponse.json(
    { activity: summarizeActivity(result.activity, []) },
    { status: 201 },
  );
}

export { OPTIONS } from "@/lib/cors";
