#!/usr/bin/env node
// Backfill visitor_profile from historical analytics_events.event_data.
// Idempotent — uses INSERT ... ON CONFLICT DO NOTHING.

import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

const PAGE = 1000;
let from = 0;
let totalInserted = 0;

for (;;) {
  const { data, error } = await db
    .from('analytics_events')
    .select('event_data, created_at, seller_id')
    .order('created_at', { ascending: true })
    .range(from, from + PAGE - 1);
  if (error) { console.error(error); process.exit(1); }
  if (!data || data.length === 0) break;

  const seen = new Map();
  for (const row of data) {
    const vid = row.event_data?.visitor_id;
    if (!vid) continue;
    if (!seen.has(vid)) seen.set(vid, row.created_at);
  }

  const payload = [...seen.entries()].map(([visitor_id, first_seen_at]) => ({
    visitor_id,
    first_seen_at,
    last_seen_at: first_seen_at,
    total_sessions: 1,
    total_events: 1,
    is_bot: false,
  }));

  if (payload.length > 0) {
    const { error: ierr, count } = await db
      .from('visitor_profile')
      .upsert(payload, { onConflict: 'visitor_id', ignoreDuplicates: true, count: 'exact' });
    if (ierr) { console.error(ierr); process.exit(1); }
    totalInserted += count ?? 0;
  }

  console.log(`Processed ${from + data.length} events; inserted ${totalInserted} visitor rows so far.`);
  if (data.length < PAGE) break;
  from += PAGE;
}

console.log(`Done. Total visitors inserted: ${totalInserted}`);
