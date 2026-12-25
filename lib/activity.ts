import { normalizeCurrency } from "./currency";
import { isLeadership } from "./permissions";
import { activitiesInWard } from "./wardScope";
import type {
  Activity,
  ActivityDetail,
  ActivitySummary,
  CurrencyCode,
  Database,
  Expense,
  PublicUser,
} from "./types";

function isCountedAsSpent(expense: Expense): boolean {
  return expense.status === "verified" || expense.status === "reimbursed";
}

export function summarizeActivity(
  activity: Activity,
  expenses: Expense[],
): ActivitySummary {
  const activityExpenses = expenses.filter(
    (expense) => expense.activityId === activity.id,
  );
  const spentCents = activityExpenses
    .filter(isCountedAsSpent)
    .reduce((total, expense) => total + expense.amountCents, 0);
  const pendingCents = activityExpenses
    .filter((expense) => expense.status === "submitted")
    .reduce((total, expense) => total + expense.amountCents, 0);

  return {
    ...activity,
    currency: normalizeCurrency(activity.currency),
    spentCents,
    pendingCents,
    remainingCents: activity.budgetCents - spentCents,
    percentUsed:
      activity.budgetCents > 0
        ? (spentCents / activity.budgetCents) * 100
        : 0,
    expenseCount: activityExpenses.length,
    receiptCount: activityExpenses.length,
  };
}

export function buildActivityDetail(
  db: Database,
  activityId: string,
): ActivityDetail | null {
  const activity = db.activities.find((item) => item.id === activityId);
  if (!activity) return null;

  const expenses = db.expenses
    .filter((expense) => expense.activityId === activityId)
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    );

  return {
    ...summarizeActivity(activity, db.expenses),
    expenses,
  };
}

export function listActivitySummaries(db: Database): ActivitySummary[] {
  return db.activities
    .map((activity) => summarizeActivity(activity, db.expenses))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Members and leadership see every activity; organization leaders only see
 * activities for their own auxiliary or group.
 */
export function listVisibleActivitySummaries(
  db: Database,
  user: PublicUser,
): ActivitySummary[] {
  const wardActivities = activitiesInWard(db, user.wardId);
  const wardDb = { ...db, activities: wardActivities };
  const summaries = listActivitySummaries(wardDb);
  if (user.role === "member" || isLeadership(user)) return summaries;
  return summaries.filter((activity) => activity.category === user.organization);
}

export interface CurrencyTotals {
  currency: CurrencyCode;
  budgetCents: number;
  spentCents: number;
  pendingCents: number;
  remainingCents: number;
  receiptCount: number;
  activityCount: number;
}

export function overallTotals(summaries: ActivitySummary[]): CurrencyTotals[] {
  const groups = new Map<CurrencyCode, CurrencyTotals>();

  for (const summary of summaries) {
    const currency = normalizeCurrency(summary.currency);
    let group = groups.get(currency);
    if (!group) {
      group = {
        currency,
        budgetCents: 0,
        spentCents: 0,
        pendingCents: 0,
        remainingCents: 0,
        receiptCount: 0,
        activityCount: 0,
      };
      groups.set(currency, group);
    }
    group.budgetCents += summary.budgetCents;
    group.spentCents += summary.spentCents;
    group.pendingCents += summary.pendingCents;
    group.receiptCount += summary.receiptCount;
    group.activityCount += 1;
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      remainingCents: group.budgetCents - group.spentCents,
    }))
    .sort(
      (a, b) =>
        b.budgetCents - a.budgetCents || a.currency.localeCompare(b.currency),
    );
}
