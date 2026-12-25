import type { Database, PublicUser } from "./types";

export function wardForUser(db: Database, user: Pick<PublicUser, "wardId">) {
  return db.wards.find((ward) => ward.id === user.wardId) ?? null;
}

export function userIdsInWard(db: Database, wardId: string): Set<string> {
  return new Set(db.users.filter((user) => user.wardId === wardId).map((user) => user.id));
}

export function activitiesInWard(db: Database, wardId: string) {
  return db.activities.filter((activity) => {
    if (activity.wardId) return activity.wardId === wardId;
    const userIds = userIdsInWard(db, wardId);
    return userIds.has(activity.createdBy);
  });
}

export function activityWardId(db: Database, activity: { wardId?: string | null; createdBy: string }) {
  if (activity.wardId) return activity.wardId;
  return db.users.find((user) => user.id === activity.createdBy)?.wardId ?? null;
}

export function expensesInWard(db: Database, wardId: string) {
  const activityIds = new Set(activitiesInWard(db, wardId).map((activity) => activity.id));
  return db.expenses.filter((expense) => activityIds.has(expense.activityId));
}

export function allocationsInWard(db: Database, wardId: string) {
  return db.allocations.filter((allocation) => {
    if (allocation.wardId) return allocation.wardId === wardId;
    const userIds = userIdsInWard(db, wardId);
    return userIds.has(allocation.updatedBy);
  });
}

export function invitesInWard(db: Database, wardId: string) {
  return db.invites.filter((invite) => invite.wardId === wardId);
}

export function usersInWard(db: Database, wardId: string) {
  return db.users.filter((user) => user.wardId === wardId);
}

export function auditInWard(db: Database, wardId: string) {
  const userIds = userIdsInWard(db, wardId);
  return db.audit.filter((entry) => userIds.has(entry.actorId));
}
