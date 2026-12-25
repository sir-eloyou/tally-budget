import { randomUUID } from "node:crypto";
import { isLocalDb } from "./localDb";
import type { Database, User } from "./types";

// There is no `verified` column in the schema, so confirmation is derived from
// the audit log: an account counts as verified once an `account.confirm` entry
// for it exists.
export const CONFIRM_ACTION = "account.confirm";

export function isEmailConfirmed(
  db: Database,
  user: Pick<User, "id">,
): boolean {
  // Local mode has no mail service, so accounts are usable right away.
  if (isLocalDb()) return true;
  return db.audit.some(
    (entry) => entry.action === CONFIRM_ACTION && entry.entityId === user.id,
  );
}

/** Record that the address was proven. Must be called inside mutateDb. */
export function recordEmailConfirmation(
  db: Database,
  user: Pick<User, "id" | "name" | "role" | "email">,
  summary: string,
): void {
  if (isEmailConfirmed(db, user)) return;
  db.audit.push({
    id: randomUUID(),
    at: new Date().toISOString(),
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: CONFIRM_ACTION,
    entityType: "user",
    entityId: user.id,
    summary,
  });
}
