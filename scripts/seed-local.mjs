#!/usr/bin/env node
// Seed the local JSON database used by `npm run dev:local` and the smoke test.
import { randomBytes, randomUUID, scrypt as scryptCallback } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const scrypt = promisify(scryptCallback);

export const LOCAL_PASSWORD = "password123";
export const LOCAL_WARD_ID = "11111111-1111-4111-8111-111111111111";
export const LOCAL_USERS = [
  {
    name: "Bishop Local",
    email: "bishopric@local.test",
    role: "bishopric",
    organization: null,
  },
  {
    name: "Clerk Local",
    email: "clerk@local.test",
    role: "clerk",
    organization: null,
  },
  {
    name: "Leader Local",
    email: "leader@local.test",
    role: "leader",
    organization: "Young Men",
  },
  {
    name: "Member Local",
    email: "member@local.test",
    role: "member",
    organization: null,
  },
];

export function localDbPath() {
  return (
    process.env.TALLY_LOCAL_DB_FILE ||
    path.join(process.cwd(), "data", "local-db.json")
  );
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export async function buildSeedDatabase() {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const year = new Date().getFullYear();
  const ward = {
    id: LOCAL_WARD_ID,
    name: "Local Test Ward",
    currency: "PHP",
    createdAt: now,
  };

  const users = [];
  const audit = [];
  for (const seedUser of LOCAL_USERS) {
    const user = {
      id: randomUUID(),
      wardId: ward.id,
      name: seedUser.name,
      email: seedUser.email,
      role: seedUser.role,
      organization: seedUser.organization,
      passwordHash: await hashPassword(LOCAL_PASSWORD),
      resetTokenHash: null,
      resetExpiresAt: null,
      active: true,
      createdAt: now,
    };
    users.push(user);
    audit.push({
      id: randomUUID(),
      at: now,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: "account.confirm",
      entityType: "user",
      entityId: user.id,
      summary: `Confirmed the email address for ${user.email}`,
    });
  }

  const bishop = users[0];
  const activity = {
    id: randomUUID(),
    wardId: ward.id,
    name: "Youth Game Night",
    description: "Seeded activity for local testing",
    category: "Young Men",
    currency: "PHP",
    budgetCents: 150000,
    startDate: today,
    endDate: null,
    createdBy: bishop.id,
    status: "approved",
    createdAt: now,
  };

  return {
    wards: [ward],
    users,
    sessions: [],
    invites: [],
    allocations: [
      {
        id: randomUUID(),
        wardId: ward.id,
        year,
        organization: "Young Men",
        amountCents: 300000,
        currency: "PHP",
        updatedBy: bishop.id,
        updatedAt: now,
      },
    ],
    audit: [
      {
        id: randomUUID(),
        at: now,
        actorId: bishop.id,
        actorName: bishop.name,
        actorRole: bishop.role,
        action: "ward.setup",
        entityType: "ward",
        entityId: ward.id,
        summary: `Set up ${ward.name} with the first bishopric account`,
      },
      ...audit,
      {
        id: randomUUID(),
        at: now,
        actorId: bishop.id,
        actorName: bishop.name,
        actorRole: bishop.role,
        action: "activity.create",
        entityType: "activity",
        entityId: activity.id,
        summary: `Created "${activity.name}" with a ₱1,500.00 budget`,
      },
      {
        id: randomUUID(),
        at: now,
        actorId: bishop.id,
        actorName: bishop.name,
        actorRole: bishop.role,
        action: "activity.approve",
        entityType: "activity",
        entityId: activity.id,
        summary: `Approved the budget for "${activity.name}"`,
      },
    ],
    activities: [activity],
    expenses: [],
  };
}

export async function seedLocalData(file = localDbPath()) {
  const db = await buildSeedDatabase();
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(db, null, 2)}\n`, "utf8");
  return db;
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  const file = localDbPath();
  await seedLocalData(file);
  console.log(`Seeded local database: ${file}`);
  console.log("Accounts (password: %s):", LOCAL_PASSWORD);
  for (const user of LOCAL_USERS) {
    console.log(`  ${user.email} — ${user.role}`);
  }
}
