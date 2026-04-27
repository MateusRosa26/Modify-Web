import type { SupabaseClient } from "@supabase/supabase-js";

const WINDOW_SECONDS = 5 * 60;
const MAX_BATCHES = 100;

// Atomic check-and-record via SQL RPC (resolves the TOCTOU between SELECT count + INSERT
// when two concurrent batches arrived at count=99 and both passed the previous check).
export async function checkAndRecord(
  db: SupabaseClient,
  ipHash: string
): Promise<{ allowed: boolean; remaining: number }> {
  const { data, error } = await db.rpc("check_and_record_rate_limit", {
    p_ip_hash: ipHash,
    p_window_seconds: WINDOW_SECONDS,
    p_max_batches: MAX_BATCHES,
  });
  if (error) {
    // Fail open on RPC errors so analytics keeps working when rate-limit table is unavailable.
    return { allowed: true, remaining: MAX_BATCHES };
  }
  const allowed = data === true;
  return { allowed, remaining: allowed ? MAX_BATCHES - 1 : 0 };
}
