import type {
  Activity,
  ActivityCategory,
  Expense,
  PublicUser,
} from "./types";

type Actor = Pick<PublicUser, "role" | "organization" | "id">;

/** Bishopric and ward clerk see every activity, budget, and receipt. */
export function isLeadership(actor: Actor): boolean {
  return actor.role === "bishopric" || actor.role === "clerk";
}

/** Leaders see their own organization's money; members never do. */
export function canViewFinancials(actor: Actor): boolean {
  return isLeadership(actor) || actor.role === "leader";
}

export function canManageTeam(actor: Actor): boolean {
  return isLeadership(actor);
}

export function canSetAllocations(actor: Actor): boolean {
  return actor.role === "bishopric";
}

export function canApproveActivity(actor: Actor): boolean {
  return actor.role === "bishopric";
}

export function canCloseActivity(actor: Actor): boolean {
  return actor.role === "clerk";
}

export function canReviewExpenses(actor: Actor): boolean {
  return actor.role === "clerk";
}

export function canCreateActivityFor(
  actor: Actor,
  category: ActivityCategory,
): boolean {
  if (isLeadership(actor)) return true;
  if (actor.role === "leader") return actor.organization === category;
  return false;
}

/** Every signed-in user may open an activity; members get the non-financial view. */
export function canViewActivity(
  actor: Actor,
  activity: Pick<Activity, "category">,
): boolean {
  if (actor.role === "member" || isLeadership(actor)) return true;
  return actor.role === "leader" && actor.organization === activity.category;
}

/** Whether the actor may see budgets, expenses, and receipts for an activity. */
export function canViewActivityFinancials(
  actor: Actor,
  activity: Pick<Activity, "category">,
): boolean {
  if (isLeadership(actor)) return true;
  return actor.role === "leader" && actor.organization === activity.category;
}

export function canLogExpense(
  actor: Actor,
  activity: Pick<Activity, "category" | "status">,
): boolean {
  if (!canViewActivityFinancials(actor, activity)) return false;
  return activity.status === "approved";
}

export function canDeleteActivity(
  actor: Actor,
  activity: Pick<Activity, "category" | "status">,
  expenseCount: number,
): boolean {
  if (isLeadership(actor)) return true;
  return (
    actor.role === "leader" &&
    actor.organization === activity.category &&
    activity.status === "planned" &&
    expenseCount === 0
  );
}

export function canDeleteExpense(
  actor: Actor,
  activity: Pick<Activity, "category" | "status">,
  expense: Pick<Expense, "status">,
): boolean {
  if (!canViewActivityFinancials(actor, activity)) return false;
  if (isLeadership(actor)) return true;
  if (activity.status === "closed") return false;
  return expense.status === "submitted" || expense.status === "rejected";
}

export function canReviewExpense(
  actor: Actor,
  activity: Pick<Activity, "status">,
): boolean {
  return canReviewExpenses(actor) && activity.status !== "closed";
}

/** Server-side guard for API routes that change data. */
export function canUseActivityApi(
  actor: Actor,
  activity: Pick<Activity, "category">,
): boolean {
  return canViewActivityFinancials(actor, activity);
}
