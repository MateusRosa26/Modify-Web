import type { SupabaseClient } from "@supabase/supabase-js";

let cached: { date: string; salt: string; loadedAt: number } | null = null;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1h

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function genSalt(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export async function getDailySalt(db: SupabaseClient): Promise<string> {
  const today = todayUtc();
  if (cached && cached.date === today && Date.now() - cached.loadedAt < CACHE_TTL_MS) {
    return cached.salt;
  }
  const { data } = await db
    .from("analytics_salt_rotation")
    .select("salt")
    .eq("date", today)
    .maybeSingle();
  if (data?.salt) {
    cached = { date: today, salt: data.salt, loadedAt: Date.now() };
    return data.salt;
  }
  const fresh = genSalt();
  await db.from("analytics_salt_rotation").upsert(
    { date: today, salt: fresh },
    { onConflict: "date", ignoreDuplicates: true }
  );
  // Re-read to handle race where another instance won the upsert.
  const { data: confirmed } = await db
    .from("analytics_salt_rotation")
    .select("salt")
    .eq("date", today)
    .single();
  cached = { date: today, salt: confirmed!.salt, loadedAt: Date.now() };
  return confirmed!.salt;
}

// Test hook only — never call from production code.
export function __resetSaltCache(): void {
  cached = null;
}
