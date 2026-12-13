import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Returns true if the action may proceed. Fixed window counter in Postgres (public.rate_limit_hit).
 * Fails open with a log line if the database call itself errors, so an outage can't lock everyone out.
 */
export async function allow(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await createAdminClient().rpc("rate_limit_hit", {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("rate_limit_hit failed", error.message);
    return true;
  }
  return data === true;
}
