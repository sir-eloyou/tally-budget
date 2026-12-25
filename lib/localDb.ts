import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Database } from "./types";

/**
 * Local development mode: a JSON file instead of Supabase, enabled only when
 * TALLY_LOCAL_DB=1. Lets the web app and mobile API be exercised end to end
 * without any Supabase project.
 */
export function isLocalDb(): boolean {
  return process.env.TALLY_LOCAL_DB === "1";
}

export function localDbFile(): string {
  return (
    process.env.TALLY_LOCAL_DB_FILE ||
    path.join(process.cwd(), "data", "local-db.json")
  );
}

export function localUploadsDir(): string {
  return (
    process.env.TALLY_LOCAL_UPLOADS_DIR ||
    path.join(process.cwd(), "data", "uploads")
  );
}

export function createEmptyDatabase(): Database {
  return {
    wards: [],
    users: [],
    sessions: [],
    invites: [],
    allocations: [],
    audit: [],
    activities: [],
    expenses: [],
  };
}

export async function readLocalDb(): Promise<Database> {
  const file = localDbFile();
  try {
    const parsed = JSON.parse(await readFile(file, "utf8")) as Partial<Database>;
    return { ...createEmptyDatabase(), ...parsed };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return createEmptyDatabase();
    }
    throw error;
  }
}

export async function writeLocalDb(db: Database): Promise<void> {
  const file = localDbFile();
  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temp, `${JSON.stringify(db, null, 2)}\n`, "utf8");
  await rename(temp, file);
}
