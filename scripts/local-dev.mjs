#!/usr/bin/env node
// Start `next dev` against the local JSON database (no Supabase needed).
// Seeds demo data on first run so the web UI and mobile API have something
// to work with. Extra arguments are passed through to `next dev`.
import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import path from "node:path";
import {
  LOCAL_PASSWORD,
  LOCAL_USERS,
  localDbPath,
  seedLocalData,
} from "./seed-local.mjs";

const dbFile = localDbPath();

let exists = true;
try {
  await access(dbFile);
} catch {
  exists = false;
}
if (!exists) {
  await seedLocalData(dbFile);
  console.log(`Seeded local database: ${dbFile}`);
}

console.log("Local mode is on (TALLY_LOCAL_DB=1). Demo accounts:");
for (const user of LOCAL_USERS) {
  console.log(`  ${user.email} / ${LOCAL_PASSWORD} (${user.role})`);
}

const env = {
  ...process.env,
  TALLY_LOCAL_DB: "1",
  TALLY_LOCAL_DB_FILE: dbFile,
};
if (!env.TALLY_LOCAL_UPLOADS_DIR) {
  env.TALLY_LOCAL_UPLOADS_DIR = path.join(process.cwd(), "data", "uploads");
}

const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [nextBin, "dev", ...process.argv.slice(2)], {
  stdio: "inherit",
  env,
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0));
});
