import { normalizeCurrency } from "./currency";
import {
  ORGANIZATIONS,
  type BudgetAllocation,
  type CurrencyCode,
  type Database,
  type Organization,
} from "./types";
import { activitiesInWard, allocationsInWard, userIdsInWard } from "./wardScope";

export function currentYear(): number {
  return new Date().getFullYear();
}

export function activityYear(startDate: string): number {
  const year = Number(startDate.slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : currentYear();
}

export interface OrgBudgetSummary {
  organization: Organization;
  year: number;
  /** null when the bishopric has not set an allocation for this organization/year. */
  allocatedCents: number | null;
  currency: CurrencyCode;
  /** Sum of activity budgets planned or approved against this allocation. */
  budgetedCents: number;
  /** Verified + reimbursed expenses for the organization's activities this year. */
  spentCents: number;
  pendingCents: number;
  /** Allocation minus planned budgets; null when there is no allocation. */
  remainingToPlanCents: number | null;
  activityCount: number;
}

export function findOrgBudgetSummary(
  db: Database,
  organization: Organization,
  year: number,
  wardCurrency: CurrencyCode,
  wardId?: string,
): OrgBudgetSummary {
  const allocations = wardId ? allocationsInWard(db, wardId) : db.allocations;
  const allocation = allocations.find(
    (item) => item.organization === organization && item.year === year,
  );
  const currency = allocation
    ? normalizeCurrency(allocation.currency)
    : normalizeCurrency(wardCurrency);

  const activitiesSource = wardId ? activitiesInWard(db, wardId) : db.activities;
  const activities = activitiesSource.filter(
    (activity) =>
      activity.category === organization &&
      activity.startDate.slice(0, 4) === String(year) &&
      normalizeCurrency(activity.currency) === currency,
  );
  const activityIds = new Set(activities.map((activity) => activity.id));
  const expenses = db.expenses.filter((expense) =>
    activityIds.has(expense.activityId),
  );

  const budgetedCents = activities.reduce(
    (total, activity) => total + activity.budgetCents,
    0,
  );
  const spentCents = expenses
    .filter(
      (expense) =>
        expense.status === "verified" || expense.status === "reimbursed",
    )
    .reduce((total, expense) => total + expense.amountCents, 0);
  const pendingCents = expenses
    .filter((expense) => expense.status === "submitted")
    .reduce((total, expense) => total + expense.amountCents, 0);

  return {
    organization,
    year,
    allocatedCents: allocation ? allocation.amountCents : null,
    currency,
    budgetedCents,
    spentCents,
    pendingCents,
    remainingToPlanCents: allocation
      ? allocation.amountCents - budgetedCents
      : null,
    activityCount: activities.length,
  };
}

export function listOrgBudgetSummaries(
  db: Database,
  year: number,
  wardCurrency: CurrencyCode,
  wardId?: string,
): OrgBudgetSummary[] {
  return ORGANIZATIONS.map((organization) =>
    findOrgBudgetSummary(db, organization, year, wardCurrency, wardId),
  );
}

export function findWard(db: Database, wardId?: string) {
  if (wardId) return db.wards.find((ward) => ward.id === wardId) ?? null;
  return db.wards[0] ?? null;
}

export function findActiveAllocation(
  db: Database,
  organization: Organization,
  year: number,
): BudgetAllocation | null {
  return (
    db.allocations.find(
      (item) => item.organization === organization && item.year === year,
    ) ?? null
  );
}
