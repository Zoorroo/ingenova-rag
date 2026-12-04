import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv, supabaseSecretKey } from "./env";

/** Bypasses RLS. Only call it after an admin check, or from the signed ingest webhook. */
export function createAdminClient() {
  const { url } = supabaseEnv();
  return createClient(url, supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
