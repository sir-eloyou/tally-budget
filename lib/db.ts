import {
  isLocalDb,
  readLocalDb,
  writeLocalDb,
} from "./localDb";
import { isSupabaseConfigured, supabase } from "./supabase";
import type {
  Activity,
  AuditEntry,
  BudgetAllocation,
  Database,
  Expense,
  Invite,
  Session,
  User,
  Ward,
} from "./types";

// ---------------------------------------------------------------------------
// Row <-> domain mapping
// ---------------------------------------------------------------------------

type WardRow = {
  id: string;
  name: string;
  currency: string;
  created_at: string;
};
type UserRow = {
  id: string;
  ward_id: string;
  name: string;
  email: string;
  role: string;
  organization: string | null;
  password_hash: string;
  reset_token_hash: string | null;
  reset_expires_at: string | null;
  active: boolean;
  created_at: string;
};
type SessionRow = {
  id: string;
  user_id: string;
  created_at: string;
  expires_at: string;
};
type InviteRow = {
  id: string;
  ward_id: string;
  email: string;
  role: string;
  organization: string | null;
  token_hash: string;
  created_by: string | null;
  created_at: string;
  expires_at: string;
  used_at: string | null;
};
type AllocationRow = {
  id: string;
  ward_id: string | null;
  year: number;
  organization: string;
  amount_cents: number | string;
  currency: string;
  updated_by: string | null;
  updated_at: string;
};
type ActivityRow = {
  id: string;
  ward_id: string | null;
  name: string;
  description: string;
  category: string;
  currency: string;
  budget_cents: number | string;
  start_date: string;
  end_date: string | null;
  created_by: string;
  status: string;
  created_at: string;
};
type ExpenseRow = {
  id: string;
  activity_id: string;
  title: string;
  amount_cents: number | string;
  category: string;
  date: string;
  note: string;
  receipt: unknown;
  created_by: string;
  status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string;
  created_at: string;
};
type AuditRow = {
  id: string;
  at: string;
  actor_id: string;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
};

function rowToWard(r: WardRow): Ward {
  return { id: r.id, name: r.name, currency: r.currency as Ward["currency"], createdAt: r.created_at };
}
function wardToRow(w: Ward): WardRow {
  return { id: w.id, name: w.name, currency: w.currency, created_at: w.createdAt };
}

function rowToUser(r: UserRow): User {
  return {
    id: r.id,
    wardId: r.ward_id,
    name: r.name,
    email: r.email,
    role: r.role as User["role"],
    organization: r.organization as User["organization"],
    passwordHash: r.password_hash,
    resetTokenHash: r.reset_token_hash,
    resetExpiresAt: r.reset_expires_at,
    active: r.active,
    createdAt: r.created_at,
  };
}
function userToRow(u: User): UserRow {
  return {
    id: u.id,
    ward_id: u.wardId,
    name: u.name,
    email: u.email,
    role: u.role,
    organization: u.organization,
    password_hash: u.passwordHash,
    reset_token_hash: u.resetTokenHash,
    reset_expires_at: u.resetExpiresAt,
    active: u.active,
    created_at: u.createdAt,
  };
}

function rowToSession(r: SessionRow): Session {
  return { id: r.id, userId: r.user_id, createdAt: r.created_at, expiresAt: r.expires_at };
}
function sessionToRow(s: Session): SessionRow {
  return { id: s.id, user_id: s.userId, created_at: s.createdAt, expires_at: s.expiresAt };
}

function rowToInvite(r: InviteRow): Invite {
  return {
    id: r.id,
    wardId: r.ward_id,
    email: r.email,
    role: r.role as Invite["role"],
    organization: r.organization as Invite["organization"],
    tokenHash: r.token_hash,
    createdBy: r.created_by ?? "",
    createdAt: r.created_at,
    expiresAt: r.expires_at,
    usedAt: r.used_at,
  };
}
function inviteToRow(i: Invite): InviteRow {
  return {
    id: i.id,
    ward_id: i.wardId,
    email: i.email,
    role: i.role,
    organization: i.organization,
    token_hash: i.tokenHash,
    created_by: i.createdBy || null,
    created_at: i.createdAt,
    expires_at: i.expiresAt,
    used_at: i.usedAt,
  };
}

function rowToAllocation(r: AllocationRow): BudgetAllocation {
  return {
    id: r.id,
    wardId: r.ward_id ?? "",
    year: r.year,
    organization: r.organization as BudgetAllocation["organization"],
    amountCents: Number(r.amount_cents),
    currency: r.currency as BudgetAllocation["currency"],
    updatedBy: r.updated_by ?? "",
    updatedAt: r.updated_at,
  };
}
function allocationToRow(a: BudgetAllocation): AllocationRow {
  return {
    id: a.id,
    ward_id: a.wardId || null,
    year: a.year,
    organization: a.organization,
    amount_cents: a.amountCents,
    currency: a.currency,
    updated_by: a.updatedBy || null,
    updated_at: a.updatedAt,
  };
}

function rowToActivity(r: ActivityRow): Activity {
  return {
    id: r.id,
    wardId: r.ward_id ?? "",
    name: r.name,
    description: r.description,
    category: r.category as Activity["category"],
    currency: r.currency as Activity["currency"],
    budgetCents: Number(r.budget_cents),
    startDate: r.start_date,
    endDate: r.end_date,
    createdBy: r.created_by,
    status: r.status as Activity["status"],
    createdAt: r.created_at,
  };
}
function activityToRow(a: Activity): ActivityRow {
  return {
    id: a.id,
    ward_id: a.wardId || null,
    name: a.name,
    description: a.description,
    category: a.category,
    currency: a.currency,
    budget_cents: a.budgetCents,
    start_date: a.startDate,
    end_date: a.endDate,
    created_by: a.createdBy,
    status: a.status,
    created_at: a.createdAt,
  };
}

function rowToExpense(r: ExpenseRow): Expense {
  return {
    id: r.id,
    activityId: r.activity_id,
    title: r.title,
    amountCents: Number(r.amount_cents),
    category: r.category as Expense["category"],
    date: r.date,
    note: r.note,
    receipt: r.receipt as Expense["receipt"],
    createdBy: r.created_by,
    status: r.status as Expense["status"],
    reviewedBy: r.reviewed_by,
    reviewedAt: r.reviewed_at,
    reviewNote: r.review_note,
    createdAt: r.created_at,
  };
}
function expenseToRow(e: Expense): ExpenseRow {
  return {
    id: e.id,
    activity_id: e.activityId,
    title: e.title,
    amount_cents: e.amountCents,
    category: e.category,
    date: e.date,
    note: e.note,
    receipt: e.receipt,
    created_by: e.createdBy,
    status: e.status,
    reviewed_by: e.reviewedBy,
    reviewed_at: e.reviewedAt,
    review_note: e.reviewNote,
    created_at: e.createdAt,
  };
}

function rowToAudit(r: AuditRow): AuditEntry {
  return {
    id: r.id,
    at: r.at,
    actorId: r.actor_id,
    actorName: r.actor_name,
    actorRole: r.actor_role as AuditEntry["actorRole"],
    action: r.action,
    entityType: r.entity_type as AuditEntry["entityType"],
    entityId: r.entity_id,
    summary: r.summary,
  };
}
function auditToRow(a: AuditEntry): AuditRow {
  return {
    id: a.id,
    at: a.at,
    actor_id: a.actorId,
    actor_name: a.actorName,
    actor_role: a.actorRole,
    action: a.action,
    entity_type: a.entityType,
    entity_id: a.entityId,
    summary: a.summary,
  };
}

// ---------------------------------------------------------------------------
// Read / write
// ---------------------------------------------------------------------------

type GlobalWithLock = typeof globalThis & { __tallyDatabaseLock?: Promise<void> };

async function withDatabaseLock<T>(task: () => Promise<T>): Promise<T> {
  const globalStore = globalThis as GlobalWithLock;
  const previous = globalStore.__tallyDatabaseLock ?? Promise.resolve();
  let release!: () => void;
  globalStore.__tallyDatabaseLock = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await task();
  } finally {
    release();
  }
}

async function readDatabase(): Promise<Database> {
  const [
    wardsRes,
    usersRes,
    sessionsRes,
    invitesRes,
    allocationsRes,
    activitiesRes,
    expensesRes,
    auditRes,
  ] = await Promise.all([
    supabase.from("wards").select("*"),
    supabase.from("users").select("*"),
    supabase.from("sessions").select("*"),
    supabase.from("invites").select("*"),
    supabase.from("allocations").select("*"),
    supabase.from("activities").select("*"),
    supabase.from("expenses").select("*"),
    supabase.from("audit_log").select("*"),
  ]);

  for (const res of [
    wardsRes,
    usersRes,
    sessionsRes,
    invitesRes,
    allocationsRes,
    activitiesRes,
    expensesRes,
    auditRes,
  ]) {
    if (res.error) throw new Error(res.error.message);
  }

  return {
    wards: (wardsRes.data as WardRow[]).map(rowToWard),
    users: (usersRes.data as UserRow[]).map(rowToUser),
    sessions: (sessionsRes.data as SessionRow[]).map(rowToSession),
    invites: (invitesRes.data as InviteRow[]).map(rowToInvite),
    allocations: (allocationsRes.data as AllocationRow[]).map(rowToAllocation),
    activities: (activitiesRes.data as ActivityRow[]).map(rowToActivity),
    expenses: (expensesRes.data as ExpenseRow[]).map(rowToExpense),
    audit: (auditRes.data as AuditRow[]).map(rowToAudit),
  };
}

// Columns the live database does not have yet (for example when a migration
// has not been applied). Writes retry without them so the app keeps working in
// single-ward fallback mode instead of failing every save.
const droppedColumns = new Map<string, Set<string>>();

export function isColumnDropped(table: string, column: string): boolean {
  return droppedColumns.get(table)?.has(column) ?? false;
}

function missingColumn(error: { message: string; code?: string }): string | null {
  const quoted = /Could not find the '([^']+)' column/.exec(error.message);
  if (quoted) return quoted[1];
  const qualified = /column ["']?(?:\w+\.)?["']?(\w+)["']? does not exist/.exec(
    error.message,
  );
  if (qualified) return qualified[1];
  return null;
}

async function syncTable<TDomain>(
  table: string,
  oldItems: TDomain[],
  newItems: TDomain[],
  toRow: (item: TDomain) => Record<string, unknown>,
) {
  const idOf = (item: TDomain) => (item as { id: string }).id;
  const newIds = new Set(newItems.map(idOf));
  const removed = oldItems.map(idOf).filter((id) => !newIds.has(id));
  if (removed.length > 0) {
    const { error } = await supabase.from(table).delete().in("id", removed);
    if (error) throw new Error(error.message);
  }

  // Only send rows that actually changed; unchanged rows must not be rewritten.
  const oldById = new Map(oldItems.map((item) => [idOf(item), item]));
  const changed = newItems.filter((item) => {
    const previous = oldById.get(idOf(item));
    return !previous || JSON.stringify(previous) !== JSON.stringify(item);
  });
  if (changed.length === 0) return;

  const rows = changed.map(toRow);
  let dropped = droppedColumns.get(table);
  if (!dropped) {
    dropped = new Set<string>();
    droppedColumns.set(table, dropped);
  }

  for (let attempt = 0; attempt < 10; attempt++) {
    const payload = rows.map((row) => {
      if (dropped.size === 0) return row;
      const clean = { ...row };
      for (const column of dropped) delete clean[column];
      return clean;
    });
    const { error } = await supabase
      .from(table)
      .upsert(payload as never, { onConflict: "id" });
    if (!error) return;

    const column = missingColumn(error);
    if (!column || !(column in rows[0])) throw new Error(error.message);
    dropped.add(column);
  }
  throw new Error(`Could not save ${table}: the database schema is out of date.`);
}

const emptyDatabase = (): Database => ({
  wards: [],
  users: [],
  sessions: [],
  invites: [],
  allocations: [],
  audit: [],
  activities: [],
  expenses: [],
});

export async function getDb(): Promise<Database> {
  if (isLocalDb()) return readLocalDb();
  if (!isSupabaseConfigured()) return emptyDatabase();
  return readDatabase();
}

export async function mutateDb<T>(
  mutator: (db: Database) => T | Promise<T>,
): Promise<T> {
  if (isLocalDb()) {
    return withDatabaseLock(async () => {
      const db = await readLocalDb();
      const result = await mutator(db);
      await writeLocalDb(db);
      return result;
    });
  }
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  return withDatabaseLock(async () => {
    const db = await readDatabase();
    const before = structuredClone(db);
    const result = await mutator(db);
    // Sequential on purpose: foreign keys mean a ward must exist before its
    // users, a user before a session, an activity before its expenses.
    await syncTable("wards", before.wards, db.wards, wardToRow);
    await syncTable("users", before.users, db.users, userToRow);
    await syncTable("sessions", before.sessions, db.sessions, sessionToRow);
    await syncTable("invites", before.invites, db.invites, inviteToRow);
    await syncTable("allocations", before.allocations, db.allocations, allocationToRow);
    await syncTable("activities", before.activities, db.activities, activityToRow);
    await syncTable("expenses", before.expenses, db.expenses, expenseToRow);
    await syncTable("audit_log", before.audit, db.audit, auditToRow);
    return result;
  });
}
