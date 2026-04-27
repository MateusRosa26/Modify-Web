import type { SupabaseClient } from "@supabase/supabase-js";

const WINDOW_SECONDS = 5 * 60;
const MAX_BATCHES = 100;

export async function checkAndRecord(
  db: SupabaseClient,
  ipHash: string
): Promise<{ allowed: boolean; remaining: number }> {
  const since = new Date(Date.now() - WINDOW_SECONDS * 1000).toISOString();
  const { count } = await db
    .from("analytics_rate_limit")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("hit_at", since);
  const used = count ?? 0;
  if (used >= MAX_BATCHES) return { allowed: false, remaining: 0 };
  await db.from("analytics_rate_limit").insert({ ip_hash: ipHash });
  return { allowed: true, remaining: MAX_BATCHES - used - 1 };
}
