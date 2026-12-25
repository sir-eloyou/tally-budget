import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isLocalDb } from "./localDb";

let _client: SupabaseClient | null = null;
let _checked = false;

export function isSupabaseConfigured(): boolean {
  if (isLocalDb()) return true;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(url && key);
}

function getClient(): SupabaseClient {
  if (_client) return _client;
  if (!_checked) {
    _checked = true;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (url && key) {
      _client = createClient(url, key, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
    }
  }
  if (!_client) {
    throw new Error(
      "Missing SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and/or SUPABASE_SERVICE_ROLE_KEY environment variable.",
    );
  }
  return _client;
}

// Lazy proxy: property access creates the client on first use, so importing this
// module never throws (builds/dev can run without credentials configured).
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getClient();
    const value = (client as unknown as Record<string | symbol, unknown>)[prop];
    if (typeof value === "function") return (value as (...args: unknown[]) => unknown).bind(client);
    return value;
  },
});
