#!/usr/bin/env node
// End-to-end smoke test for the mobile API. Starts a dev server in local JSON
// mode on a free port, seeds a throwaway database, exercises login/session/
// role scoping/activities/allocations/expenses/receipts, then cleans up.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import {
  LOCAL_PASSWORD,
  LOCAL_USERS,
  seedLocalData,
} from "./seed-local.mjs";

const BISHOP = "bishopric@local.test";
const CLERK = "clerk@local.test";
const LEADER = "leader@local.test";
const MEMBER = "member@local.test";

async function freePort() {
  return await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => resolve(address.port));
    });
  });
}

const tempRoot = await mkdtemp(path.join(os.tmpdir(), "tally-mobile-test-"));
const dbFile = path.join(tempRoot, "db.json");
const uploadsDir = path.join(tempRoot, "uploads");
await seedLocalData(dbFile);

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");

let serverLog = "";
const child = spawn(process.execPath, [nextBin, "dev", "-p", String(port), "-H", "127.0.0.1"], {
  env: {
    ...process.env,
    TALLY_LOCAL_DB: "1",
    TALLY_LOCAL_DB_FILE: dbFile,
    TALLY_LOCAL_UPLOADS_DIR: uploadsDir,
    NEXT_TELEMETRY_DISABLED: "1",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
child.stdout.on("data", (chunk) => {
  serverLog += chunk.toString();
});
child.stderr.on("data", (chunk) => {
  serverLog += chunk.toString();
});

let serverExited = false;
child.on("exit", () => {
  serverExited = true;
});

async function waitForServer(timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (serverExited) throw new Error("Dev server exited before becoming ready");
    try {
      const response = await fetch(`${base}/api/mobile/bootstrap`);
      if (response.ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Timed out waiting for dev server");
}

async function api(pathname, { method = "GET", token, cookie, json, form, origin } = {}) {
  const headers = {};
  if (origin) headers.Origin = origin;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  let body;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  const response = await fetch(`${base}${pathname}`, { method, headers, body });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : await response.arrayBuffer();
  return { response, payload };
}

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name}`);
  } catch (error) {
    results.push({ name, ok: false, error });
    console.log(`  ✗ ${name}`);
    throw error;
  }
}

let exitCode = 0;
try {
  await waitForServer();
  console.log(`Testing ${base}`);

  let memberToken = "";
  let bishopToken = "";
  let leaderToken = "";
  let activityId = "";
  let receiptId = "";
  let receiptBytes = new Uint8Array();
  const today = new Date().toISOString().slice(0, 10);
  const pngBytes = Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    0x49, 0x48, 0x44, 0x52,
  ]);

  await check("bootstrap reports local mode ready with seeded ward", async () => {
    const { response, payload } = await api("/api/mobile/bootstrap");
    assert.equal(response.status, 200);
    assert.equal(payload.needsSetup, false);
    assert.equal(payload.supabaseConfigured, true);
    assert.equal(payload.defaultCurrency, "PHP");
  });

  await check("protected route rejects missing token", async () => {
    const { response } = await api("/api/me");
    assert.equal(response.status, 401);
  });

  await check("mobile login rejects a wrong password", async () => {
    const { response } = await api("/api/mobile/auth/login", {
      method: "POST",
      json: { email: MEMBER, password: "definitely-wrong" },
    });
    assert.equal(response.status, 401);
  });

  await check("member logs in with bearer token and gets no password hash", async () => {
    const { response, payload } = await api("/api/mobile/auth/login", {
      method: "POST",
      json: { email: MEMBER, password: LOCAL_PASSWORD },
    });
    assert.equal(response.status, 200);
    assert.equal(typeof payload.token, "string");
    assert.ok(payload.token.length > 20);
    assert.ok(payload.expiresAt);
    assert.equal(payload.user.email, MEMBER);
    assert.equal(payload.user.role, "member");
    assert.equal("passwordHash" in payload.user, false);
    assert.equal(payload.ward.name, "Local Test Ward");
    memberToken = payload.token;
  });

  await check("member /api/me reports member capabilities", async () => {
    const { response, payload } = await api("/api/me", { token: memberToken });
    assert.equal(response.status, 200);
    assert.equal(payload.user.email, MEMBER);
    assert.equal(payload.capabilities.isLeadership, false);
    assert.equal(payload.capabilities.canViewFinancials, false);
    assert.equal(payload.capabilities.canManageTeam, false);
  });

  await check("cross-origin web access requires an approved origin and a bearer session", async () => {
    const origin = "http://127.0.0.1:8080";
    const token = memberToken;
    const cookie = `tally_session=${token}`;
    const allowed = await api("/api/me", { origin, token });
    assert.equal(allowed.response.status, 200);
    assert.equal(allowed.response.headers.get("access-control-allow-origin"), origin);
    assert.equal((await api("/api/me", { origin, cookie })).response.status, 403);
    assert.equal((await api("/api/me", { origin: "https://unlisted.invalid", token })).response.status, 403);
    assert.equal((await api("/api/me", { origin, token: "expired", cookie })).response.status, 401);
  });

  await check("member cannot read team roster or allocations", async () => {
    const users = await api("/api/users", { token: memberToken });
    assert.equal(users.response.status, 403);
    const allocations = await api("/api/allocations", { token: memberToken });
    assert.equal(allocations.response.status, 403);
  });

  await check("member activity list hides budgets, totals and budget summaries", async () => {
    const { response, payload } = await api("/api/activities", { token: memberToken });
    assert.equal(response.status, 200);
    assert.equal(payload.activities.length, 1);
    const activity = payload.activities[0];
    activityId = activity.id;
    assert.equal(activity.name, "Youth Game Night");
    assert.equal("budgetCents" in activity, false);
    assert.equal("spentCents" in activity, false);
    assert.deepEqual(payload.totals, []);
    assert.deepEqual(payload.budgetSummaries, []);
    assert.equal(payload.permissions.canViewFinancials, false);
    assert.equal(payload.permissions.canViewBudget, false);
  });

  await check("member activity detail is non-financial and hides audit", async () => {
    const { response, payload } = await api(`/api/activities/${activityId}`, {
      token: memberToken,
    });
    assert.equal(response.status, 200);
    assert.equal(payload.financialsHidden, true);
    assert.equal("expenses" in payload.activity, false);
    assert.equal("budgetCents" in payload.activity, false);
    assert.deepEqual(payload.audit, []);
    assert.equal(payload.permissions.canLogExpense, false);
  });

  await check("bishopric and leader log in with bearer tokens", async () => {
    const bishop = await api("/api/mobile/auth/login", {
      method: "POST",
      json: { email: BISHOP, password: LOCAL_PASSWORD },
    });
    assert.equal(bishop.response.status, 200);
    assert.equal(bishop.payload.user.role, "bishopric");
    bishopToken = bishop.payload.token;

    const leader = await api("/api/mobile/auth/login", {
      method: "POST",
      json: { email: LEADER, password: LOCAL_PASSWORD },
    });
    assert.equal(leader.response.status, 200);
    assert.equal(leader.payload.user.role, "leader");
    leaderToken = leader.payload.token;
  });

  await check("bishopric sees team roster without password hashes", async () => {
    const { response, payload } = await api("/api/users", { token: bishopToken });
    assert.equal(response.status, 200);
    const emails = payload.users.map((user) => user.email).sort();
    assert.deepEqual(emails, [BISHOP, CLERK, LEADER, MEMBER].sort());
    for (const user of payload.users) {
      assert.equal("passwordHash" in user, false);
    }
  });

  await check("bishopric allocations validate year and allow editing", async () => {
    const year = new Date().getFullYear();
    const good = await api(`/api/allocations?year=${year}`, { token: bishopToken });
    assert.equal(good.response.status, 200);
    assert.equal(good.payload.canEdit, true);
    assert.equal(good.payload.allocations.length, 1);
    assert.equal(good.payload.allocations[0].organization, "Young Men");

    const bad = await api("/api/allocations?year=not-a-year", { token: bishopToken });
    assert.equal(bad.response.status, 400);
  });

  await check("leader allocations are scoped to their organization", async () => {
    const year = new Date().getFullYear();
    const { response, payload } = await api(`/api/allocations?year=${year}`, {
      token: leaderToken,
    });
    assert.equal(response.status, 200);
    assert.equal(payload.canEdit, false);
    assert.ok(payload.summaries.every((row) => row.organization === "Young Men"));
  });

  await check("bishopric activity list includes financials and budget summaries", async () => {
    const { response, payload } = await api("/api/activities", { token: bishopToken });
    assert.equal(response.status, 200);
    assert.equal(payload.permissions.canViewFinancials, true);
    assert.ok(payload.activities[0].budgetCents === 150000);
    assert.ok(Array.isArray(payload.totals));
    assert.ok(payload.budgetSummaries.some((row) => row.organization === "Young Men"));
  });

  await check("bishopric creates and approves an activity", async () => {
    const created = await api("/api/activities", {
      method: "POST",
      token: bishopToken,
      json: {
        name: "Smoke Test Activity",
        description: "Created by the mobile API smoke test",
        category: "Young Men",
        budget: "100.00",
        startDate: today,
        currency: "PHP",
      },
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.payload.activity.status, "planned");
    const id = created.payload.activity.id;

    const approved = await api(`/api/activities/${id}`, {
      method: "PATCH",
      token: bishopToken,
      json: { action: "approve" },
    });
    assert.equal(approved.response.status, 200);
    assert.equal(approved.payload.activity.status, "approved");
    activityId = id;
  });

  await check("leader logs an expense with a receipt", async () => {
    const form = new FormData();
    form.append("title", "Paper plates");
    form.append("amount", "25.50");
    form.append("category", "Supplies");
    form.append("date", today);
    form.append("note", "Smoke test expense");
    form.append("receipt", new Blob([pngBytes], { type: "image/png" }), "receipt.png");

    const { response, payload } = await api(`/api/activities/${activityId}/expenses`, {
      method: "POST",
      token: leaderToken,
      form,
    });
    assert.equal(response.status, 201);
    assert.equal(payload.expense.title, "Paper plates");
    assert.equal(payload.expense.amountCents, 2550);
    receiptId = payload.expense.receipt.id;
    assert.ok(receiptId);
  });

  await check("authorized bearer fetches receipt, member gets 404", async () => {
    const allowed = await api(`/api/receipts/${receiptId}`, { token: bishopToken });
    assert.equal(allowed.response.status, 200);
    assert.equal(allowed.response.headers.get("content-type"), "image/png");
    receiptBytes = new Uint8Array(allowed.payload);
    assert.deepEqual(receiptBytes, pngBytes);

    const denied = await api(`/api/receipts/${receiptId}`, { token: memberToken });
    assert.equal(denied.response.status, 404);
  });

  await check("activity detail for leadership shows expenses and audit", async () => {
    const { response, payload } = await api(`/api/activities/${activityId}`, {
      token: bishopToken,
    });
    assert.equal(response.status, 200);
    assert.equal(payload.financialsHidden, false);
    assert.equal(payload.activity.expenses.length, 1);
    assert.equal(payload.activity.expenses[0].title, "Paper plates");
    assert.ok(payload.audit.length >= 2);
    assert.equal(payload.permissions.canLogExpense, true);
  });

  await check("mobile logout revokes the bearer token", async () => {
    const logout = await api("/api/mobile/auth/logout", {
      method: "POST",
      token: memberToken,
    });
    assert.equal(logout.response.status, 200);
    const after = await api("/api/me", { token: memberToken });
    assert.equal(after.response.status, 401);
  });

  await check("web cookie login works even when tally_session is not first cookie", async () => {
    const login = await api("/api/auth/login", {
      method: "POST",
      json: { email: BISHOP, password: LOCAL_PASSWORD },
    });
    assert.equal(login.response.status, 200);
    const setCookie = login.response.headers.get("set-cookie") || "";
    const match = /tally_session=([^;]+)/.exec(setCookie);
    assert.ok(match, "login response should set tally_session");
    const cookie = `other=1; tally_session=${match[1]}`;
    const me = await api("/api/me", { cookie });
    assert.equal(me.response.status, 200);
    assert.equal(me.payload.user.email, BISHOP);
  });

  console.log(`\nAll ${results.length} checks passed.`);
} catch (error) {
  exitCode = 1;
  console.error("\nSmoke test failed:", error);
  console.error("\n--- dev server output ---\n" + serverLog.slice(-4000));
} finally {
  child.kill("SIGTERM");
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      resolve();
    }, 3000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
  await rm(tempRoot, { recursive: true, force: true });
}

process.exit(exitCode);
