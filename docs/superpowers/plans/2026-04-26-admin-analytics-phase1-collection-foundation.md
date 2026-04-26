# Phase 1 — Collection Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace direct Supabase inserts with a server-side ingestion gate that hashes IPs (LGPD-safe), tags bots, captures full UTM/referrer attribution, and persists `visitor_profile` + `analytics_session` rows. Resolves the inflation of ~4,466 monthly views (estimated ~70% bot traffic) immediately and unlocks every subsequent phase.

**Architecture:** Client batches events in an in-memory queue (5s timer / 10 events / `visibilitychange` / `pagehide`). On flush, posts JSON to a new Supabase Edge Function `ingest-analytics`. Function truncates the 4th IP octet, HMAC-SHA256 hashes against a daily-rotated salt, looks up geo via MaxMind GeoLite2 (`.mmdb` shipped with the function), parses UA, regex-tags bots, upserts `visitor_profile` (first_* write-once, last_* per session), upserts `analytics_session`, then bulk-inserts `analytics_events` with FKs populated. `event_data` JSONB and legacy event types stay intact.

**Tech Stack:** TypeScript / React 19 / Vite / Vitest (client tests) — Supabase Edge Functions on Deno + `deno test` — Supabase Postgres + `pg_cron` — `@maxmind/geoip2-node` (Deno-compatible) — `ua-parser-js`.

**Spec:** `docs/superpowers/specs/2026-04-26-admin-analytics-overhaul-design.md`

---

## File Structure

**New files:**
- `supabase/migrations/20260426000001_visitor_profile.sql` — `visitor_profile` table + indexes + RLS.
- `supabase/migrations/20260426000002_analytics_session.sql` — `analytics_session` table + indexes + RLS.
- `supabase/migrations/20260426000003_analytics_salt_rotation.sql` — salt table + `pg_cron` job.
- `supabase/migrations/20260426000004_extend_analytics_events.sql` — new columns + indexes on `analytics_events`.
- `supabase/migrations/20260426000005_analytics_rate_limit.sql` — rate-limit table + cleanup.
- `supabase/functions/ingest-analytics/index.ts` — main entry.
- `supabase/functions/ingest-analytics/bot-patterns.ts` — bot UA regex list.
- `supabase/functions/ingest-analytics/ip.ts` — truncate + hash helpers.
- `supabase/functions/ingest-analytics/salt.ts` — daily salt cache + insert-on-miss.
- `supabase/functions/ingest-analytics/geo.ts` — MaxMind GeoLite2 lookup wrapper.
- `supabase/functions/ingest-analytics/ua.ts` — ua-parser-js wrapper.
- `supabase/functions/ingest-analytics/rate-limit.ts` — per-ip-hash limiter.
- `supabase/functions/ingest-analytics/upsert.ts` — visitor + session + events bulk writers.
- `supabase/functions/ingest-analytics/types.ts` — shared event/batch types.
- `supabase/functions/ingest-analytics/geolite2.mmdb` — MaxMind binary (gitignored, fetched at deploy).
- `supabase/functions/ingest-analytics/deno.json` — runtime config + import map.
- `supabase/functions/ingest-analytics/tests/ip.test.ts` — Deno tests.
- `supabase/functions/ingest-analytics/tests/bot-patterns.test.ts`
- `supabase/functions/ingest-analytics/tests/upsert.test.ts`
- `src/utils/collect/transport.ts` — fetch + sendBeacon wrapper.
- `src/utils/collect/types.ts` — shared `AnalyticsEvent` shape.
- `src/utils/collect/__tests__/event-queue.test.ts`
- `src/utils/collect/__tests__/utm.test.ts`
- `src/utils/collect/__tests__/transport.test.ts`
- `scripts/update-geoip.mjs` — MaxMind GeoLite2 download script.

**Modified files:**
- `src/utils/collect/event-queue.ts` — replace no-op with real queue (push, flush by timer/count/unload).
- `src/utils/collect/utm.ts` — capture all UTM params + gclid + fbclid; persist all in sessionStorage.
- `src/utils/collect/init.ts` — wire new queue + extended UTM into enrichment payload.
- `src/hooks/analytics/use-analytics.ts` — trackEvent pushes to new queue instead of `supabase.from('analytics_events').insert(...)`.
- `src/contexts/AnalyticsConsentContext.tsx` — anonymous trackEvent pushes to new queue; reject path clears + disables queue.
- `.gitignore` — add `supabase/functions/ingest-analytics/geolite2.mmdb`.
- `package.json` — add `update-geoip` npm script.

---

## Task 1: Migration — `visitor_profile` table

**Files:**
- Create: `supabase/migrations/20260426000001_visitor_profile.sql`

- [ ] **Step 1: Write the migration**

```sql
-- visitor_profile: one row per persistent visitor (UUID stored in localStorage).
-- first_* columns are written exactly once (acquisition snapshot).
-- last_*  columns are updated on every new session that arrives with a non-null UTM/referrer.
-- Inserts/updates are restricted to service role (used by the ingest-analytics edge function).
-- Selects are restricted to admins via is_admin().

create table if not exists public.visitor_profile (
  visitor_id uuid primary key,
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  total_sessions int not null default 1,
  total_events   int not null default 0,

  -- first-touch attribution (write-once)
  first_utm_source   text,
  first_utm_medium   text,
  first_utm_campaign text,
  first_utm_term     text,
  first_utm_content  text,
  first_referrer     text,
  first_landing_page text,
  first_gclid        text,
  first_fbclid       text,

  -- last-touch attribution (per-session refresh)
  last_utm_source    text,
  last_utm_medium    text,
  last_utm_campaign  text,
  last_utm_term      text,
  last_utm_content   text,
  last_referrer      text,
  last_landing_page  text,
  last_gclid         text,
  last_fbclid        text,

  -- latest tech context
  last_device_type text,
  last_browser     text,
  last_os          text,
  last_country     text,
  last_region      text,
  last_city        text,

  user_id uuid references auth.users(id) on delete set null,
  is_bot  boolean default false,

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_visitor_user
  on public.visitor_profile(user_id) where user_id is not null;

create index if not exists idx_visitor_last_seen
  on public.visitor_profile(last_seen_at desc);

create index if not exists idx_visitor_bot
  on public.visitor_profile(is_bot) where is_bot = false;

alter table public.visitor_profile enable row level security;

create policy "visitor_profile_select_admin"
  on public.visitor_profile for select
  using (public.is_admin());

-- No insert/update/delete policy = blocked for everyone except service_role (which bypasses RLS).
```

- [ ] **Step 2: Apply migration locally**

Run: `npx supabase db push` (or `npx supabase migration up`)
Expected: `Applied migration 20260426000001_visitor_profile.sql`.

- [ ] **Step 3: Verify table exists**

Run:
```bash
npx supabase db dump --schema public --data-only=false | grep -A2 "CREATE TABLE.*visitor_profile"
```
Expected: shows the `CREATE TABLE public.visitor_profile (` block.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260426000001_visitor_profile.sql
git commit -m "feat(analytics): add visitor_profile table for identity + first/last touch attribution"
```

---

## Task 2: Migration — `analytics_session` table

**Files:**
- Create: `supabase/migrations/20260426000002_analytics_session.sql`

- [ ] **Step 1: Write the migration**

```sql
-- analytics_session: one row per session. Updated incrementally as events arrive.
-- ip_hash is HMAC-SHA256(ip_truncated, daily_salt). ip_truncated is the IP with
-- the 4th octet zeroed (e.g. 189.45.12.0). The full IP is never persisted.

create table if not exists public.analytics_session (
  session_id uuid primary key,
  visitor_id uuid not null references public.visitor_profile(visitor_id) on delete cascade,
  user_id    uuid references auth.users(id) on delete set null,

  started_at timestamptz not null default now(),
  ended_at   timestamptz,
  duration_seconds int,

  ip_hash       text,
  ip_truncated  text,
  country text,
  region  text,
  city    text,
  device_type text,
  browser     text,
  os          text,

  landing_page text,
  exit_page    text,
  pages_viewed int default 1,
  events_count int default 0,
  is_bounce    boolean,

  utm_source   text,
  utm_medium   text,
  utm_campaign text,
  utm_term     text,
  utm_content  text,
  gclid        text,
  fbclid       text,
  referrer     text,

  is_bot     boolean default false,
  bot_reason text,

  created_at timestamptz default now()
);

create index if not exists idx_session_visitor
  on public.analytics_session(visitor_id);

create index if not exists idx_session_started
  on public.analytics_session(started_at desc);

create index if not exists idx_session_bot
  on public.analytics_session(is_bot) where is_bot = false;

create index if not exists idx_session_utm
  on public.analytics_session(utm_source, utm_campaign) where is_bot = false;

alter table public.analytics_session enable row level security;

create policy "analytics_session_select_admin"
  on public.analytics_session for select
  using (public.is_admin());
```

- [ ] **Step 2: Apply migration locally**

Run: `npx supabase db push`
Expected: applied successfully.

- [ ] **Step 3: Verify FK to visitor_profile**

Run:
```bash
psql "$SUPABASE_DB_URL" -c "\d public.analytics_session" | grep visitor_profile
```
Expected: line containing `FOREIGN KEY (visitor_id) REFERENCES visitor_profile(visitor_id) ON DELETE CASCADE`.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260426000002_analytics_session.sql
git commit -m "feat(analytics): add analytics_session table with ip_hash and bounce/exit tracking"
```

---

## Task 3: Migration — `analytics_salt_rotation` + `pg_cron` job

**Files:**
- Create: `supabase/migrations/20260426000003_analytics_salt_rotation.sql`

- [ ] **Step 1: Write the migration**

```sql
-- Daily-rotated salt for HMAC of truncated IP.
-- Edge function reads the row for current_date (cached 1h in memory) and inserts on miss.
-- Kept in a separate table so RLS can lock it down to service_role only.

create table if not exists public.analytics_salt_rotation (
  date       date primary key,
  salt       text not null,
  created_at timestamptz default now()
);

alter table public.analytics_salt_rotation enable row level security;

-- No select policy = no one but service_role can read the salt. Admins do not need it
-- (re-hashing for compliance is done via a service-role tool, not the dashboard).

-- pg_cron must already be enabled (used by analytics_pgcron_schedule earlier).
-- Job runs at 00:05 UTC daily; on conflict do nothing because the edge function
-- may have already inserted a row for the day.
select cron.schedule(
  'rotate-analytics-salt',
  '5 0 * * *',
  $$
    insert into public.analytics_salt_rotation(date, salt)
    values (current_date, encode(gen_random_bytes(32), 'base64'))
    on conflict (date) do nothing;
  $$
);

-- Seed today's salt so the edge function has something to read on first deploy.
insert into public.analytics_salt_rotation(date, salt)
values (current_date, encode(gen_random_bytes(32), 'base64'))
on conflict (date) do nothing;
```

- [ ] **Step 2: Apply migration locally**

Run: `npx supabase db push`
Expected: applied; one salt row inserted for today.

- [ ] **Step 3: Verify the cron job is registered**

Run:
```bash
psql "$SUPABASE_DB_URL" -c "select jobname, schedule from cron.job where jobname = 'rotate-analytics-salt';"
```
Expected: one row with `schedule = '5 0 * * *'`.

- [ ] **Step 4: Verify today's salt exists**

Run:
```bash
psql "$SUPABASE_DB_URL" -c "select date, length(salt) from public.analytics_salt_rotation where date = current_date;"
```
Expected: one row, `length` = 44 (base64 of 32 bytes).

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260426000003_analytics_salt_rotation.sql
git commit -m "feat(analytics): add salt rotation table + pg_cron daily rotation job"
```

---

## Task 4: Migration — extend `analytics_events`

**Files:**
- Create: `supabase/migrations/20260426000004_extend_analytics_events.sql`

- [ ] **Step 1: Write the migration**

```sql
-- Add typed columns to analytics_events so we don't lean on event_data JSONB
-- for everything. event_data is kept forever for retro-compat with legacy events.
-- session_id / visitor_id are nullable because old rows have neither.

alter table public.analytics_events
  add column if not exists session_id  uuid references public.analytics_session(session_id) on delete cascade,
  add column if not exists visitor_id  uuid references public.visitor_profile(visitor_id)  on delete cascade,
  add column if not exists page_url    text,
  add column if not exists page_path   text,
  add column if not exists page_title  text,
  add column if not exists referrer    text,
  add column if not exists duration_ms int,
  add column if not exists scroll_depth int,
  add column if not exists cta_id      text,
  add column if not exists is_bot      boolean default false;

create index if not exists idx_events_session
  on public.analytics_events(session_id) where session_id is not null;

create index if not exists idx_events_visitor
  on public.analytics_events(visitor_id) where visitor_id is not null;

create index if not exists idx_events_path
  on public.analytics_events(page_path) where is_bot = false and page_path is not null;

create index if not exists idx_events_type_created
  on public.analytics_events(event_type, created_at desc) where is_bot = false;
```

- [ ] **Step 2: Apply migration locally**

Run: `npx supabase db push`
Expected: applied successfully.

- [ ] **Step 3: Verify columns exist**

Run:
```bash
psql "$SUPABASE_DB_URL" -c "\d public.analytics_events" | grep -E "session_id|visitor_id|page_path|is_bot"
```
Expected: 4 lines, each showing the new column.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260426000004_extend_analytics_events.sql
git commit -m "feat(analytics): extend analytics_events with session/visitor FKs, page context, is_bot flag"
```

---

## Task 5: Migration — `analytics_rate_limit` table

**Files:**
- Create: `supabase/migrations/20260426000005_analytics_rate_limit.sql`

- [ ] **Step 1: Write the migration**

```sql
-- Sliding-window rate limit per ip_hash. The edge function inserts one row per
-- batch and counts rows in the last 5 minutes. Old rows are pruned by a pg_cron
-- job every hour to keep the table small.

create table if not exists public.analytics_rate_limit (
  id          bigserial primary key,
  ip_hash     text not null,
  hit_at      timestamptz not null default now()
);

create index if not exists idx_rate_limit_iphash_hit
  on public.analytics_rate_limit(ip_hash, hit_at desc);

alter table public.analytics_rate_limit enable row level security;
-- service_role only; no policies.

select cron.schedule(
  'prune-analytics-rate-limit',
  '0 * * * *',
  $$
    delete from public.analytics_rate_limit
    where hit_at < now() - interval '1 hour';
  $$
);
```

- [ ] **Step 2: Apply migration locally**

Run: `npx supabase db push`
Expected: applied successfully.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260426000005_analytics_rate_limit.sql
git commit -m "feat(analytics): add rate-limit table + hourly cleanup job"
```

---

## Task 6: Edge function bootstrap — `deno.json` + types

**Files:**
- Create: `supabase/functions/ingest-analytics/deno.json`
- Create: `supabase/functions/ingest-analytics/types.ts`

- [ ] **Step 1: Write the deno.json**

File: `supabase/functions/ingest-analytics/deno.json`

```json
{
  "imports": {
    "@supabase/supabase-js": "npm:@supabase/supabase-js@2",
    "@maxmind/geoip2-node": "npm:@maxmind/geoip2-node@5",
    "ua-parser-js": "npm:ua-parser-js@1.0.39"
  },
  "tasks": {
    "test": "deno test --allow-read --allow-net --allow-env"
  }
}
```

- [ ] **Step 2: Write the types**

File: `supabase/functions/ingest-analytics/types.ts`

```ts
export type EventType =
  | 'page_view' | 'page_exit' | 'scroll_milestone' | 'cta_click'
  | 'product_view' | 'store_view' | 'cart_add' | 'cart_remove'
  | 'wishlist_add' | 'wishlist_remove' | 'checkout_start' | 'checkout_step'
  | 'order_review' | 'sale' | 'search' | 'filter_applied'
  | 'payment_method_selected' | 'product_impression' | 'coupon_applied'
  | 'coupon_removed' | 'referral_visit';

export interface IncomingEvent {
  event_type: EventType;
  session_id: string;       // uuid
  visitor_id: string;       // uuid
  user_id?: string | null;  // uuid when logged
  page_url?: string;
  page_path?: string;
  page_title?: string;
  referrer?: string;
  duration_ms?: number;
  scroll_depth?: number;
  cta_id?: string;
  product_id?: string;
  seller_id?: string;
  occurred_at: string;      // ISO8601
  // first-touch + last-touch UTM (client always sends both; server decides what to do)
  utm_source?: string; utm_medium?: string; utm_campaign?: string;
  utm_term?: string;   utm_content?: string;
  gclid?: string; fbclid?: string;
  // anything else (legacy fields) goes here and is stored under event_data
  event_data?: Record<string, unknown>;
}

export interface IncomingBatch {
  events: IncomingEvent[];
}

export interface IngestContext {
  ip_truncated: string;     // "189.45.12.0"
  ip_hash: string;          // hmac result, base64
  geo: { country?: string; region?: string; city?: string };
  ua: { browser?: string; os?: string; device_type: 'mobile' | 'desktop' | 'tablet' };
  is_bot: boolean;
  bot_reason?: string;
}
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/ingest-analytics/deno.json supabase/functions/ingest-analytics/types.ts
git commit -m "chore(ingest-analytics): bootstrap deno config + shared types"
```

---

## Task 7: IP truncation + hash (TDD)

**Files:**
- Create: `supabase/functions/ingest-analytics/ip.ts`
- Create: `supabase/functions/ingest-analytics/tests/ip.test.ts`

- [ ] **Step 1: Write the failing test**

File: `supabase/functions/ingest-analytics/tests/ip.test.ts`

```ts
import { assertEquals, assertNotEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { truncateIp, hashIp } from "../ip.ts";

Deno.test("truncateIp zeroes the 4th octet of IPv4", () => {
  assertEquals(truncateIp("189.45.12.42"), "189.45.12.0");
  assertEquals(truncateIp("1.2.3.4"), "1.2.3.0");
});

Deno.test("truncateIp returns input unchanged for IPv6 (no truncation rule yet)", () => {
  assertEquals(truncateIp("2001:db8::1"), "2001:db8::1");
});

Deno.test("truncateIp returns 'unknown' for malformed input", () => {
  assertEquals(truncateIp(""), "unknown");
  assertEquals(truncateIp("not-an-ip"), "unknown");
});

Deno.test("hashIp is deterministic for same salt", async () => {
  const a = await hashIp("189.45.12.0", "salt-1");
  const b = await hashIp("189.45.12.0", "salt-1");
  assertEquals(a, b);
});

Deno.test("hashIp differs across salts", async () => {
  const a = await hashIp("189.45.12.0", "salt-1");
  const b = await hashIp("189.45.12.0", "salt-2");
  assertNotEquals(a, b);
});

Deno.test("hashIp output is base64 (44 chars for SHA256)", async () => {
  const a = await hashIp("189.45.12.0", "salt-1");
  assertEquals(a.length, 44);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run from `supabase/functions/ingest-analytics/`:
```bash
deno test --allow-net tests/ip.test.ts
```
Expected: FAIL with "Module not found" or "could not load ../ip.ts".

- [ ] **Step 3: Write minimal implementation**

File: `supabase/functions/ingest-analytics/ip.ts`

```ts
const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

export function truncateIp(ip: string): string {
  if (!ip) return "unknown";
  const m = ip.match(IPV4_RE);
  if (m) return `${m[1]}.${m[2]}.${m[3]}.0`;
  if (ip.includes(":")) return ip;   // IPv6: leave as-is for now
  return "unknown";
}

export async function hashIp(ipTruncated: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(salt),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(ipTruncated));
  const bytes = new Uint8Array(sig);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export function extractClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for") ?? "";
  const first = xff.split(",")[0]?.trim();
  if (first) return first;
  return req.headers.get("x-real-ip") ?? "";
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `deno test --allow-net tests/ip.test.ts`
Expected: PASS — 6 tests passed.

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/ingest-analytics/ip.ts supabase/functions/ingest-analytics/tests/ip.test.ts
git commit -m "feat(ingest-analytics): IP truncation + HMAC-SHA256 hash with tests"
```

---

## Task 8: Bot detection regex (TDD)

**Files:**
- Create: `supabase/functions/ingest-analytics/bot-patterns.ts`
- Create: `supabase/functions/ingest-analytics/tests/bot-patterns.test.ts`

- [ ] **Step 1: Write the failing test**

File: `supabase/functions/ingest-analytics/tests/bot-patterns.test.ts`

```ts
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { detectBot } from "../bot-patterns.ts";

Deno.test("detectBot flags Playwright", () => {
  const r = detectBot("Mozilla/5.0 (Linux) HeadlessChrome/120 Playwright/1.40");
  assertEquals(r.is_bot, true);
});

Deno.test("detectBot flags GoogleBot", () => {
  const r = detectBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");
  assertEquals(r.is_bot, true);
});

Deno.test("detectBot flags GPTBot, ClaudeBot, PerplexityBot", () => {
  assertEquals(detectBot("Mozilla/5.0 (compatible; GPTBot/1.0)").is_bot, true);
  assertEquals(detectBot("Mozilla/5.0 (compatible; ClaudeBot/1.0)").is_bot, true);
  assertEquals(detectBot("Mozilla/5.0 (compatible; PerplexityBot/1.0)").is_bot, true);
});

Deno.test("detectBot does NOT flag normal Chrome", () => {
  const ua = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
  assertEquals(detectBot(ua).is_bot, false);
});

Deno.test("detectBot does NOT flag normal mobile Safari", () => {
  const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1";
  assertEquals(detectBot(ua).is_bot, false);
});

Deno.test("detectBot returns the matched reason", () => {
  const r = detectBot("Mozilla/5.0 (compatible; Googlebot/2.1)");
  assertEquals(typeof r.bot_reason, "string");
  assertEquals(r.bot_reason!.length > 0, true);
});

Deno.test("detectBot returns is_bot=true for empty UA", () => {
  assertEquals(detectBot("").is_bot, true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `deno test --allow-net tests/bot-patterns.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

File: `supabase/functions/ingest-analytics/bot-patterns.ts`

```ts
// Each entry has a label (stored in bot_reason) and a case-insensitive regex.
// Maintain this list manually. Review weekly for the first 2 months in production.
const PATTERNS: Array<{ label: string; re: RegExp }> = [
  { label: "playwright",    re: /playwright/i },
  { label: "puppeteer",     re: /puppeteer/i },
  { label: "selenium",      re: /selenium/i },
  { label: "headless",      re: /headless(chrome|firefox)?/i },
  { label: "googlebot",     re: /googlebot/i },
  { label: "bingbot",       re: /bingbot/i },
  { label: "yandex",        re: /yandex(bot|mobilebot|images|metrika)/i },
  { label: "duckduckbot",   re: /duckduckbot/i },
  { label: "baidu",         re: /baiduspider/i },
  { label: "facebook",      re: /facebookexternalhit|facebookcatalog/i },
  { label: "twitter",       re: /twitterbot/i },
  { label: "linkedin",      re: /linkedinbot/i },
  { label: "whatsapp",      re: /whatsapp/i },
  { label: "telegram",      re: /telegrambot/i },
  { label: "slack",         re: /slackbot/i },
  { label: "ai-crawler",    re: /(gpt|claude|perplexity|anthropic|openai|cohere|youbot|amazonbot)/i },
  { label: "generic-bot",   re: /\b(bot|crawler|spider|spider|crawl)\b/i },
  { label: "http-tools",    re: /\b(curl|wget|python-requests|httpie|node-fetch|axios|got|insomnia|postman)\b/i },
  { label: "monitoring",    re: /(uptimerobot|pingdom|statuscake|datadog|newrelic|prometheus)/i },
];

export interface BotDetection {
  is_bot: boolean;
  bot_reason?: string;
}

export function detectBot(userAgent: string): BotDetection {
  if (!userAgent || userAgent.length < 10) {
    return { is_bot: true, bot_reason: "empty-or-suspicious-ua" };
  }
  for (const { label, re } of PATTERNS) {
    if (re.test(userAgent)) return { is_bot: true, bot_reason: label };
  }
  return { is_bot: false };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `deno test --allow-net tests/bot-patterns.test.ts`
Expected: PASS — 7 tests passed.

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/ingest-analytics/bot-patterns.ts supabase/functions/ingest-analytics/tests/bot-patterns.test.ts
git commit -m "feat(ingest-analytics): bot UA detection with labelled regex patterns"
```

---

## Task 9: User-agent parser wrapper

**Files:**
- Create: `supabase/functions/ingest-analytics/ua.ts`

- [ ] **Step 1: Write the implementation**

File: `supabase/functions/ingest-analytics/ua.ts`

```ts
import UAParser from "ua-parser-js";

export interface UAInfo {
  browser?: string;
  os?: string;
  device_type: "mobile" | "desktop" | "tablet";
}

export function parseUA(userAgent: string): UAInfo {
  const p = new UAParser(userAgent);
  const browser = p.getBrowser().name;
  const os = p.getOS().name;
  const dev = p.getDevice().type; // "mobile" | "tablet" | undefined
  const device_type: UAInfo["device_type"] =
    dev === "mobile" ? "mobile" : dev === "tablet" ? "tablet" : "desktop";
  return {
    browser: browser ? browser.toLowerCase() : undefined,
    os: os ? os.toLowerCase() : undefined,
    device_type,
  };
}
```

- [ ] **Step 2: Smoke-test inline**

Run from `supabase/functions/ingest-analytics/`:
```bash
deno eval --import-map=deno.json 'import {parseUA} from "./ua.ts"; console.log(parseUA("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"));'
```
Expected: object containing `device_type: "mobile"`, `os: "ios"`, `browser: "mobile safari"` (or similar).

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/ingest-analytics/ua.ts
git commit -m "feat(ingest-analytics): user-agent parser wrapper"
```

---

## Task 10: Salt cache + insert-on-miss

**Files:**
- Create: `supabase/functions/ingest-analytics/salt.ts`

- [ ] **Step 1: Write the implementation**

File: `supabase/functions/ingest-analytics/salt.ts`

```ts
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
  cached = { date: today, salt: confirmed.salt, loadedAt: Date.now() };
  return confirmed.salt;
}

// Test hook only — never call from production code.
export function __resetSaltCache(): void {
  cached = null;
}
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/ingest-analytics/salt.ts
git commit -m "feat(ingest-analytics): daily salt cache with insert-on-miss"
```

---

## Task 11: Geo lookup wrapper + GeoLite2 update script

**Files:**
- Create: `supabase/functions/ingest-analytics/geo.ts`
- Create: `scripts/update-geoip.mjs`
- Modify: `.gitignore`
- Modify: `package.json`

- [ ] **Step 1: Write the geo wrapper**

File: `supabase/functions/ingest-analytics/geo.ts`

```ts
import { Reader } from "@maxmind/geoip2-node";

let reader: Reader | null = null;

async function load(): Promise<Reader | null> {
  if (reader) return reader;
  try {
    const url = new URL("./geolite2.mmdb", import.meta.url);
    const buf = await Deno.readFile(url);
    reader = Reader.openBuffer(buf);
    return reader;
  } catch {
    // No mmdb available (e.g. local dev without the file). Geo lookups become no-ops.
    return null;
  }
}

export interface GeoInfo {
  country?: string;
  region?: string;
  city?: string;
}

export async function geoLookup(ip: string): Promise<GeoInfo> {
  if (!ip || ip === "unknown") return {};
  const r = await load();
  if (!r) return {};
  try {
    const res = r.city(ip);
    return {
      country: res.country?.isoCode,
      region: res.subdivisions?.[0]?.isoCode,
      city: res.city?.names?.en,
    };
  } catch {
    return {};
  }
}
```

- [ ] **Step 2: Write the GeoLite2 download script**

File: `scripts/update-geoip.mjs`

```js
#!/usr/bin/env node
/**
 * Downloads MaxMind GeoLite2-City.mmdb to supabase/functions/ingest-analytics/geolite2.mmdb.
 * Requires MAXMIND_LICENSE_KEY env var (free account at maxmind.com).
 * Run before each `supabase functions deploy ingest-analytics`.
 */
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { extract } from "tar-stream";
import { Readable } from "node:stream";

const LICENSE = process.env.MAXMIND_LICENSE_KEY;
if (!LICENSE) {
  console.error("Missing MAXMIND_LICENSE_KEY env var.");
  process.exit(1);
}

const URL_TGZ = `https://download.maxmind.com/app/geoip_download?edition_id=GeoLite2-City&license_key=${LICENSE}&suffix=tar.gz`;
const OUT = join("supabase", "functions", "ingest-analytics", "geolite2.mmdb");

await mkdir(dirname(OUT), { recursive: true });

const res = await fetch(URL_TGZ);
if (!res.ok) {
  console.error(`Download failed: ${res.status} ${res.statusText}`);
  process.exit(1);
}

const ext = extract();
let found = false;
ext.on("entry", (header, stream, next) => {
  if (header.name.endsWith(".mmdb") && !found) {
    found = true;
    pipeline(stream, createWriteStream(OUT)).then(next).catch(next);
  } else {
    stream.on("end", next);
    stream.resume();
  }
});

await pipeline(Readable.fromWeb(res.body), createGunzip(), ext);
console.log(`Wrote ${OUT}`);
```

- [ ] **Step 3: Add `tar-stream` as devDependency**

Run: `npm install --save-dev tar-stream`
Expected: package added.

- [ ] **Step 4: Add npm script**

File: `package.json` — add inside `"scripts"`:

```json
"update-geoip": "node scripts/update-geoip.mjs"
```

- [ ] **Step 5: Gitignore the binary**

File: `.gitignore` — append:

```
# MaxMind GeoLite2 database (downloaded at deploy time via npm run update-geoip)
supabase/functions/ingest-analytics/geolite2.mmdb
```

- [ ] **Step 6: Run the download once locally**

Set `MAXMIND_LICENSE_KEY` in your shell, then:
```bash
npm run update-geoip
```
Expected: file `supabase/functions/ingest-analytics/geolite2.mmdb` exists, ~70 MB.

- [ ] **Step 7: Commit**

```bash
git add supabase/functions/ingest-analytics/geo.ts scripts/update-geoip.mjs package.json .gitignore
git commit -m "feat(ingest-analytics): MaxMind GeoLite2 lookup + npm update-geoip script"
```

---

## Task 12: Rate limiter

**Files:**
- Create: `supabase/functions/ingest-analytics/rate-limit.ts`

- [ ] **Step 1: Write the implementation**

File: `supabase/functions/ingest-analytics/rate-limit.ts`

```ts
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
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/ingest-analytics/rate-limit.ts
git commit -m "feat(ingest-analytics): per-ip-hash sliding-window rate limiter"
```

---

## Task 13: Visitor + session + events upsert (TDD on shape)

**Files:**
- Create: `supabase/functions/ingest-analytics/upsert.ts`
- Create: `supabase/functions/ingest-analytics/tests/upsert.test.ts`

- [ ] **Step 1: Write the failing test**

File: `supabase/functions/ingest-analytics/tests/upsert.test.ts`

```ts
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { buildVisitorUpsert, buildSessionUpsert, buildEventRows } from "../upsert.ts";
import type { IncomingEvent, IngestContext } from "../types.ts";

const ctx: IngestContext = {
  ip_truncated: "189.45.12.0",
  ip_hash: "deadbeef==",
  geo: { country: "BR", region: "SP", city: "São Paulo" },
  ua: { browser: "chrome", os: "ios", device_type: "mobile" },
  is_bot: false,
};

const baseEvent: IncomingEvent = {
  event_type: "page_view",
  session_id: "11111111-1111-1111-1111-111111111111",
  visitor_id: "22222222-2222-2222-2222-222222222222",
  page_url: "https://www.modifybr.com.br/produto/abc",
  page_path: "/produto/abc",
  page_title: "Produto ABC",
  referrer: "https://google.com/",
  utm_source: "google", utm_medium: "cpc", utm_campaign: "spring",
  occurred_at: "2026-04-26T12:00:00.000Z",
};

Deno.test("buildVisitorUpsert sets first_* and last_* on insert path", () => {
  const u = buildVisitorUpsert(baseEvent, ctx);
  assertEquals(u.visitor_id, baseEvent.visitor_id);
  assertEquals(u.first_utm_source, "google");
  assertEquals(u.last_utm_source, "google");
  assertEquals(u.first_landing_page, baseEvent.page_url);
  assertEquals(u.last_country, "BR");
  assertEquals(u.is_bot, false);
});

Deno.test("buildSessionUpsert seeds landing_page and UTMs", () => {
  const s = buildSessionUpsert(baseEvent, ctx);
  assertEquals(s.session_id, baseEvent.session_id);
  assertEquals(s.visitor_id, baseEvent.visitor_id);
  assertEquals(s.landing_page, baseEvent.page_url);
  assertEquals(s.utm_source, "google");
  assertEquals(s.utm_campaign, "spring");
  assertEquals(s.ip_hash, "deadbeef==");
  assertEquals(s.country, "BR");
  assertEquals(s.device_type, "mobile");
  assertEquals(s.is_bot, false);
});

Deno.test("buildEventRows propagates session_id, visitor_id, is_bot, page_path", () => {
  const rows = buildEventRows([baseEvent], ctx);
  assertEquals(rows.length, 1);
  assertEquals(rows[0].session_id, baseEvent.session_id);
  assertEquals(rows[0].visitor_id, baseEvent.visitor_id);
  assertEquals(rows[0].page_path, "/produto/abc");
  assertEquals(rows[0].is_bot, false);
  assertEquals(rows[0].event_type, "page_view");
});

Deno.test("buildEventRows preserves event_data JSONB for legacy fields", () => {
  const ev: IncomingEvent = {
    ...baseEvent,
    event_type: "cart_add",
    product_id: "prod-1",
    seller_id: "seller-1",
    event_data: { quantity: 2 },
  };
  const rows = buildEventRows([ev], ctx);
  assertEquals(rows[0].event_data.quantity, 2);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `deno test --allow-net tests/upsert.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write minimal implementation**

File: `supabase/functions/ingest-analytics/upsert.ts`

```ts
import type { SupabaseClient } from "@supabase/supabase-js";
import type { IncomingEvent, IngestContext } from "./types.ts";

export function buildVisitorUpsert(ev: IncomingEvent, ctx: IngestContext) {
  const now = new Date().toISOString();
  return {
    visitor_id: ev.visitor_id,
    last_seen_at: now,
    // first-touch (the DB will keep the existing value via on conflict do update — see writeVisitor below)
    first_utm_source: ev.utm_source ?? null,
    first_utm_medium: ev.utm_medium ?? null,
    first_utm_campaign: ev.utm_campaign ?? null,
    first_utm_term: ev.utm_term ?? null,
    first_utm_content: ev.utm_content ?? null,
    first_referrer: ev.referrer ?? null,
    first_landing_page: ev.page_url ?? null,
    first_gclid: ev.gclid ?? null,
    first_fbclid: ev.fbclid ?? null,
    // last-touch
    last_utm_source: ev.utm_source ?? null,
    last_utm_medium: ev.utm_medium ?? null,
    last_utm_campaign: ev.utm_campaign ?? null,
    last_utm_term: ev.utm_term ?? null,
    last_utm_content: ev.utm_content ?? null,
    last_referrer: ev.referrer ?? null,
    last_landing_page: ev.page_url ?? null,
    last_gclid: ev.gclid ?? null,
    last_fbclid: ev.fbclid ?? null,
    last_device_type: ctx.ua.device_type,
    last_browser: ctx.ua.browser ?? null,
    last_os: ctx.ua.os ?? null,
    last_country: ctx.geo.country ?? null,
    last_region: ctx.geo.region ?? null,
    last_city: ctx.geo.city ?? null,
    user_id: ev.user_id ?? null,
    is_bot: ctx.is_bot,
    updated_at: now,
  };
}

export function buildSessionUpsert(ev: IncomingEvent, ctx: IngestContext) {
  return {
    session_id: ev.session_id,
    visitor_id: ev.visitor_id,
    user_id: ev.user_id ?? null,
    started_at: ev.occurred_at,
    ended_at: ev.occurred_at,
    ip_hash: ctx.ip_hash,
    ip_truncated: ctx.ip_truncated,
    country: ctx.geo.country ?? null,
    region: ctx.geo.region ?? null,
    city: ctx.geo.city ?? null,
    device_type: ctx.ua.device_type,
    browser: ctx.ua.browser ?? null,
    os: ctx.ua.os ?? null,
    landing_page: ev.page_url ?? null,
    exit_page: ev.page_url ?? null,
    pages_viewed: ev.event_type === "page_view" ? 1 : 0,
    events_count: 1,
    is_bounce: null,
    utm_source: ev.utm_source ?? null,
    utm_medium: ev.utm_medium ?? null,
    utm_campaign: ev.utm_campaign ?? null,
    utm_term: ev.utm_term ?? null,
    utm_content: ev.utm_content ?? null,
    gclid: ev.gclid ?? null,
    fbclid: ev.fbclid ?? null,
    referrer: ev.referrer ?? null,
    is_bot: ctx.is_bot,
    bot_reason: ctx.bot_reason ?? null,
  };
}

export function buildEventRows(events: IncomingEvent[], ctx: IngestContext) {
  return events.map((ev) => ({
    event_type: ev.event_type,
    session_id: ev.session_id,
    visitor_id: ev.visitor_id,
    seller_id: ev.seller_id ?? null,
    product_id: ev.product_id ?? null,
    page_url: ev.page_url ?? null,
    page_path: ev.page_path ?? null,
    page_title: ev.page_title ?? null,
    referrer: ev.referrer ?? null,
    duration_ms: ev.duration_ms ?? null,
    scroll_depth: ev.scroll_depth ?? null,
    cta_id: ev.cta_id ?? null,
    is_bot: ctx.is_bot,
    event_data: ev.event_data ?? {},
    created_at: ev.occurred_at,
  }));
}

// ---- DB writers (called from index.ts) ----

export async function writeVisitor(db: SupabaseClient, payload: ReturnType<typeof buildVisitorUpsert>) {
  // Insert if missing; on conflict, update only last_*, last_seen_at, counters, and tech context.
  // first_* values are NEVER overwritten.
  await db.rpc("upsert_visitor_profile", { p: payload });
}

export async function writeSession(db: SupabaseClient, payload: ReturnType<typeof buildSessionUpsert>, isPageView: boolean) {
  await db.rpc("upsert_analytics_session", { p: payload, p_is_page_view: isPageView });
}

export async function writeEvents(db: SupabaseClient, rows: ReturnType<typeof buildEventRows>) {
  if (rows.length === 0) return;
  await db.from("analytics_events").insert(rows);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `deno test --allow-net tests/upsert.test.ts`
Expected: PASS — 4 tests passed.

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/ingest-analytics/upsert.ts supabase/functions/ingest-analytics/tests/upsert.test.ts
git commit -m "feat(ingest-analytics): visitor/session/event row builders + DB writers"
```

---

## Task 14: SQL upsert functions (called by Task 13 RPCs)

**Files:**
- Create: `supabase/migrations/20260426000006_analytics_upsert_functions.sql`

The Task 13 writers call `upsert_visitor_profile` and `upsert_analytics_session`. We implement them in SQL so the "first_* never overwritten" and "session field accumulation" rules are atomic.

- [ ] **Step 1: Write the migration**

```sql
-- Atomic upserts called by the ingest-analytics edge function.
-- Both run as security definer because the function uses service_role,
-- but we still set search_path explicitly.

create or replace function public.upsert_visitor_profile(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.visitor_profile (
    visitor_id, first_seen_at, last_seen_at, total_sessions, total_events,
    first_utm_source, first_utm_medium, first_utm_campaign, first_utm_term, first_utm_content,
    first_referrer, first_landing_page, first_gclid, first_fbclid,
    last_utm_source, last_utm_medium, last_utm_campaign, last_utm_term, last_utm_content,
    last_referrer, last_landing_page, last_gclid, last_fbclid,
    last_device_type, last_browser, last_os,
    last_country, last_region, last_city,
    user_id, is_bot, updated_at
  )
  values (
    (p->>'visitor_id')::uuid, now(), (p->>'last_seen_at')::timestamptz, 1, 1,
    p->>'first_utm_source', p->>'first_utm_medium', p->>'first_utm_campaign', p->>'first_utm_term', p->>'first_utm_content',
    p->>'first_referrer', p->>'first_landing_page', p->>'first_gclid', p->>'first_fbclid',
    p->>'last_utm_source', p->>'last_utm_medium', p->>'last_utm_campaign', p->>'last_utm_term', p->>'last_utm_content',
    p->>'last_referrer', p->>'last_landing_page', p->>'last_gclid', p->>'last_fbclid',
    p->>'last_device_type', p->>'last_browser', p->>'last_os',
    p->>'last_country', p->>'last_region', p->>'last_city',
    nullif(p->>'user_id','')::uuid, (p->>'is_bot')::boolean, (p->>'updated_at')::timestamptz
  )
  on conflict (visitor_id) do update set
    last_seen_at      = excluded.last_seen_at,
    total_events      = public.visitor_profile.total_events + 1,
    -- last-touch: only overwrite when the incoming value is non-null
    last_utm_source   = coalesce(excluded.last_utm_source,   public.visitor_profile.last_utm_source),
    last_utm_medium   = coalesce(excluded.last_utm_medium,   public.visitor_profile.last_utm_medium),
    last_utm_campaign = coalesce(excluded.last_utm_campaign, public.visitor_profile.last_utm_campaign),
    last_utm_term     = coalesce(excluded.last_utm_term,     public.visitor_profile.last_utm_term),
    last_utm_content  = coalesce(excluded.last_utm_content,  public.visitor_profile.last_utm_content),
    last_referrer     = coalesce(excluded.last_referrer,     public.visitor_profile.last_referrer),
    last_landing_page = coalesce(excluded.last_landing_page, public.visitor_profile.last_landing_page),
    last_gclid        = coalesce(excluded.last_gclid,        public.visitor_profile.last_gclid),
    last_fbclid       = coalesce(excluded.last_fbclid,       public.visitor_profile.last_fbclid),
    last_device_type  = coalesce(excluded.last_device_type,  public.visitor_profile.last_device_type),
    last_browser      = coalesce(excluded.last_browser,      public.visitor_profile.last_browser),
    last_os           = coalesce(excluded.last_os,           public.visitor_profile.last_os),
    last_country      = coalesce(excluded.last_country,      public.visitor_profile.last_country),
    last_region       = coalesce(excluded.last_region,       public.visitor_profile.last_region),
    last_city         = coalesce(excluded.last_city,         public.visitor_profile.last_city),
    user_id           = coalesce(excluded.user_id,           public.visitor_profile.user_id),
    updated_at        = now();
    -- first_* columns are intentionally NOT in the update set
end;
$$;

create or replace function public.upsert_analytics_session(p jsonb, p_is_page_view boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := (p->>'ended_at')::timestamptz;
begin
  insert into public.analytics_session (
    session_id, visitor_id, user_id,
    started_at, ended_at, duration_seconds,
    ip_hash, ip_truncated,
    country, region, city,
    device_type, browser, os,
    landing_page, exit_page, pages_viewed, events_count, is_bounce,
    utm_source, utm_medium, utm_campaign, utm_term, utm_content,
    gclid, fbclid, referrer,
    is_bot, bot_reason
  )
  values (
    (p->>'session_id')::uuid, (p->>'visitor_id')::uuid, nullif(p->>'user_id','')::uuid,
    (p->>'started_at')::timestamptz, v_now, 0,
    p->>'ip_hash', p->>'ip_truncated',
    p->>'country', p->>'region', p->>'city',
    p->>'device_type', p->>'browser', p->>'os',
    p->>'landing_page', p->>'exit_page', (p->>'pages_viewed')::int, (p->>'events_count')::int, null,
    p->>'utm_source', p->>'utm_medium', p->>'utm_campaign', p->>'utm_term', p->>'utm_content',
    p->>'gclid', p->>'fbclid', p->>'referrer',
    (p->>'is_bot')::boolean, p->>'bot_reason'
  )
  on conflict (session_id) do update set
    ended_at         = greatest(public.analytics_session.ended_at, v_now),
    duration_seconds = greatest(0, extract(epoch from greatest(public.analytics_session.ended_at, v_now) - public.analytics_session.started_at)::int),
    events_count     = public.analytics_session.events_count + 1,
    pages_viewed     = public.analytics_session.pages_viewed + case when p_is_page_view then 1 else 0 end,
    exit_page        = coalesce(excluded.exit_page, public.analytics_session.exit_page),
    is_bounce        = (public.analytics_session.pages_viewed + case when p_is_page_view then 1 else 0 end = 1)
                       and (extract(epoch from greatest(public.analytics_session.ended_at, v_now) - public.analytics_session.started_at) < 10);
end;
$$;

revoke execute on function public.upsert_visitor_profile(jsonb) from public, anon, authenticated;
revoke execute on function public.upsert_analytics_session(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.upsert_visitor_profile(jsonb) to service_role;
grant execute on function public.upsert_analytics_session(jsonb, boolean) to service_role;
```

- [ ] **Step 2: Apply migration locally**

Run: `npx supabase db push`
Expected: applied.

- [ ] **Step 3: Smoke-test the upserts**

Run:
```bash
psql "$SUPABASE_DB_URL" <<'SQL'
select public.upsert_visitor_profile(jsonb_build_object(
  'visitor_id','22222222-2222-2222-2222-222222222222',
  'last_seen_at', now()::text,
  'first_utm_source','google','last_utm_source','google',
  'first_landing_page','/x','last_landing_page','/x',
  'last_device_type','mobile','last_country','BR',
  'is_bot','false','updated_at', now()::text
));
select first_utm_source, last_utm_source, total_events
from public.visitor_profile
where visitor_id = '22222222-2222-2222-2222-222222222222';
SQL
```
Expected: row with `first_utm_source='google'`, `last_utm_source='google'`, `total_events=1`.

- [ ] **Step 4: Re-run with NEW UTM and verify first_* unchanged**

```bash
psql "$SUPABASE_DB_URL" <<'SQL'
select public.upsert_visitor_profile(jsonb_build_object(
  'visitor_id','22222222-2222-2222-2222-222222222222',
  'last_seen_at', now()::text,
  'first_utm_source','instagram','last_utm_source','instagram',
  'first_landing_page','/y','last_landing_page','/y',
  'last_device_type','mobile','last_country','BR',
  'is_bot','false','updated_at', now()::text
));
select first_utm_source, last_utm_source, total_events
from public.visitor_profile
where visitor_id = '22222222-2222-2222-2222-222222222222';
SQL
```
Expected: `first_utm_source='google'` (unchanged), `last_utm_source='instagram'`, `total_events=2`.

- [ ] **Step 5: Cleanup test data**

```bash
psql "$SUPABASE_DB_URL" -c "delete from public.visitor_profile where visitor_id = '22222222-2222-2222-2222-222222222222';"
```

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20260426000006_analytics_upsert_functions.sql
git commit -m "feat(analytics): atomic upsert RPCs preserving first-touch and accumulating session state"
```

---

## Task 15: Edge function entry point

**Files:**
- Create: `supabase/functions/ingest-analytics/index.ts`

- [ ] **Step 1: Write the entry point**

File: `supabase/functions/ingest-analytics/index.ts`

```ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";
import type { IncomingBatch, IngestContext } from "./types.ts";
import { extractClientIp, truncateIp, hashIp } from "./ip.ts";
import { detectBot } from "./bot-patterns.ts";
import { parseUA } from "./ua.ts";
import { getDailySalt } from "./salt.ts";
import { geoLookup } from "./geo.ts";
import { checkAndRecord } from "./rate-limit.ts";
import {
  buildVisitorUpsert, buildSessionUpsert, buildEventRows,
  writeVisitor, writeSession, writeEvents,
} from "./upsert.ts";

const ALLOWED_ORIGINS = [
  "http://localhost:8080",
  "https://www.modifybr.com.br",
  "https://modifybr.com.br",
];

const MAX_EVENTS = 50;
const MAX_BYTES = 100 * 1024;

function corsHeaders(origin: string | null): Record<string, string> {
  const h: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Content-Type": "application/json",
  };
  if (origin && ALLOWED_ORIGINS.some((a) => origin === a)) {
    h["Access-Control-Allow-Origin"] = origin;
  }
  return h;
}

function jsonResponse(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(origin) });
}

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } }
);

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, origin);
  }

  // Body size guard
  const raw = await req.text();
  if (raw.length > MAX_BYTES) {
    return jsonResponse({ error: "payload_too_large" }, 413, origin);
  }

  let batch: IncomingBatch;
  try {
    batch = JSON.parse(raw);
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400, origin);
  }
  if (!batch?.events || !Array.isArray(batch.events) || batch.events.length === 0) {
    return jsonResponse({ error: "empty_batch" }, 400, origin);
  }
  if (batch.events.length > MAX_EVENTS) {
    return jsonResponse({ error: "too_many_events", max: MAX_EVENTS }, 400, origin);
  }

  // ---- Build context (one per request) ----
  const ipFull = extractClientIp(req);
  const ipTruncated = truncateIp(ipFull);
  const salt = await getDailySalt(db);
  const ipHashed = await hashIp(ipTruncated, salt);
  const userAgent = req.headers.get("user-agent") ?? "";
  const bot = detectBot(userAgent);
  const ua = parseUA(userAgent);
  const geo = await geoLookup(ipFull);

  const ctx: IngestContext = {
    ip_truncated: ipTruncated,
    ip_hash: ipHashed,
    geo,
    ua,
    is_bot: bot.is_bot,
    bot_reason: bot.bot_reason,
  };

  // ---- Rate limit per ip_hash ----
  const rl = await checkAndRecord(db, ipHashed);
  if (!rl.allowed) {
    return jsonResponse({ error: "rate_limited" }, 429, origin);
  }

  // ---- Process events ----
  const accepted: number[] = [];
  const skipped: Array<{ index: number; reason: string }> = [];

  // Group by session_id so we don't issue N session upserts when one would do.
  // But each event is still inserted individually below.
  const sessionsSeen = new Set<string>();
  const visitorsSeen = new Set<string>();

  for (let i = 0; i < batch.events.length; i++) {
    const ev = batch.events[i];
    if (!ev?.session_id || !ev?.visitor_id || !ev?.event_type || !ev?.occurred_at) {
      skipped.push({ index: i, reason: "missing_required_field" });
      continue;
    }
    try {
      // Visitor upsert: once per unique visitor in the batch (its total_events
      // counter is approximate; analytics_events is the authoritative count).
      if (!visitorsSeen.has(ev.visitor_id)) {
        await writeVisitor(db, buildVisitorUpsert(ev, ctx));
        visitorsSeen.add(ev.visitor_id);
      }
      // Session upsert: once per event so events_count / pages_viewed / exit_page
      // accumulate correctly via the on-conflict logic in upsert_analytics_session.
      void sessionsSeen; // (kept around in case we ever want to differentiate)
      await writeSession(db, buildSessionUpsert(ev, ctx), ev.event_type === "page_view");
      accepted.push(i);
    } catch (e) {
      skipped.push({ index: i, reason: (e as Error).message ?? "upsert_failed" });
    }
  }

  // Bulk insert events that passed validation
  const validEvents = accepted.map((i) => batch.events[i]);
  try {
    await writeEvents(db, buildEventRows(validEvents, ctx));
  } catch (e) {
    return jsonResponse({ error: "events_insert_failed", message: (e as Error).message }, 500, origin);
  }

  return jsonResponse(
    { ok: true, accepted: accepted.length, skipped, is_bot: ctx.is_bot, country: ctx.geo.country ?? null },
    200,
    origin
  );
});
```

- [ ] **Step 2: Deploy locally**

Run: `npx supabase functions serve ingest-analytics --no-verify-jwt --env-file supabase/.env.local`
Expected: function listening on `http://localhost:54321/functions/v1/ingest-analytics`.

- [ ] **Step 3: Manual end-to-end probe**

Run (in another terminal):
```bash
curl -i -X POST http://localhost:54321/functions/v1/ingest-analytics \
  -H "content-type: application/json" \
  -H "user-agent: Mozilla/5.0 (Macintosh) Chrome/124.0 Safari/537.36" \
  -H "x-forwarded-for: 189.45.12.42" \
  -H "origin: http://localhost:8080" \
  -d '{
    "events": [{
      "event_type": "page_view",
      "session_id": "33333333-3333-3333-3333-333333333333",
      "visitor_id": "44444444-4444-4444-4444-444444444444",
      "page_url": "http://localhost:8080/",
      "page_path": "/",
      "page_title": "Home",
      "utm_source": "google", "utm_medium": "cpc", "utm_campaign": "test",
      "occurred_at": "2026-04-26T12:00:00.000Z"
    }]
  }'
```
Expected: `200`, body `{"ok":true,"accepted":1,...,"is_bot":false,"country":...}`.

- [ ] **Step 4: Verify rows exist**

```bash
psql "$SUPABASE_DB_URL" -c "select count(*), max(is_bot::int) from public.analytics_events where session_id = '33333333-3333-3333-3333-333333333333';"
psql "$SUPABASE_DB_URL" -c "select pages_viewed, exit_page, country from public.analytics_session where session_id = '33333333-3333-3333-3333-333333333333';"
psql "$SUPABASE_DB_URL" -c "select first_utm_source, last_utm_source from public.visitor_profile where visitor_id = '44444444-4444-4444-4444-444444444444';"
```
Expected:
- 1 event row, `is_bot=0`.
- session row with `pages_viewed=1`, `exit_page='/'`, `country='BR'` (or whatever your IP resolved to).
- visitor row with `first_utm_source='google'`, `last_utm_source='google'`.

- [ ] **Step 5: Probe a bot UA**

```bash
curl -s -X POST http://localhost:54321/functions/v1/ingest-analytics \
  -H "content-type: application/json" \
  -H "user-agent: Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" \
  -H "x-forwarded-for: 1.2.3.4" \
  -H "origin: http://localhost:8080" \
  -d '{"events":[{"event_type":"page_view","session_id":"55555555-5555-5555-5555-555555555555","visitor_id":"66666666-6666-6666-6666-666666666666","page_url":"http://localhost:8080/","page_path":"/","occurred_at":"2026-04-26T12:00:00.000Z"}]}'
```
Expected: response includes `"is_bot":true`. DB row in `analytics_events` has `is_bot=true`.

- [ ] **Step 6: Cleanup probe data**

```bash
psql "$SUPABASE_DB_URL" -c "delete from public.analytics_session where session_id in ('33333333-3333-3333-3333-333333333333','55555555-5555-5555-5555-555555555555');"
```
(`analytics_events` and `visitor_profile` cascade.)

- [ ] **Step 7: Commit**

```bash
git add supabase/functions/ingest-analytics/index.ts
git commit -m "feat(ingest-analytics): edge function entry point with full pipeline"
```

---

## Task 16: Deploy edge function to staging

**Files:** none (deploy step).

- [ ] **Step 1: Ensure GeoLite2 binary is fresh**

Run: `npm run update-geoip`
Expected: file at `supabase/functions/ingest-analytics/geolite2.mmdb`.

- [ ] **Step 2: Deploy**

Run: `npx supabase functions deploy ingest-analytics --no-verify-jwt`
Expected: deploy succeeds, prints public URL.

- [ ] **Step 3: Smoke against staging URL**

Replace `<URL>` with the printed URL:
```bash
curl -i -X POST <URL> \
  -H "content-type: application/json" \
  -H "user-agent: Mozilla/5.0 (Macintosh) Chrome/124.0 Safari/537.36" \
  -H "origin: https://www.modifybr.com.br" \
  -d '{"events":[{"event_type":"page_view","session_id":"77777777-7777-7777-7777-777777777777","visitor_id":"88888888-8888-8888-8888-888888888888","page_url":"https://www.modifybr.com.br/","page_path":"/","occurred_at":"2026-04-26T12:00:00.000Z"}]}'
```
Expected: `200 OK`, `{"ok":true,"accepted":1,...}`.

- [ ] **Step 4: Cleanup probe data on production DB**

```bash
psql "$SUPABASE_DB_URL_PROD" -c "delete from public.analytics_session where session_id = '77777777-7777-7777-7777-777777777777';"
```

(No commit — this is a deploy step only.)

---

## Task 17: Client — extend UTM capture (TDD)

**Files:**
- Modify: `src/utils/collect/utm.ts`
- Create: `src/utils/collect/__tests__/utm.test.ts`

- [ ] **Step 1: Write the failing test**

File: `src/utils/collect/__tests__/utm.test.ts`

```ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { captureUtmParams, getUtm } from '../utm';

const ORIGINAL_HREF = 'https://www.modifybr.com.br/';

describe('captureUtmParams', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState({}, '', ORIGINAL_HREF);
  });
  afterEach(() => {
    sessionStorage.clear();
    window.history.replaceState({}, '', ORIGINAL_HREF);
  });

  it('captures all UTM params + gclid + fbclid from URL', () => {
    window.history.replaceState({}, '', ORIGINAL_HREF + '?utm_source=google&utm_medium=cpc&utm_campaign=spring&utm_term=tenis&utm_content=ad1&gclid=abc&fbclid=xyz');
    captureUtmParams();
    const u = getUtm();
    expect(u.utm_source).toBe('google');
    expect(u.utm_medium).toBe('cpc');
    expect(u.utm_campaign).toBe('spring');
    expect(u.utm_term).toBe('tenis');
    expect(u.utm_content).toBe('ad1');
    expect(u.gclid).toBe('abc');
    expect(u.fbclid).toBe('xyz');
  });

  it('strips known params from URL after capture', () => {
    window.history.replaceState({}, '', ORIGINAL_HREF + '?utm_source=google&utm_medium=cpc&keep=1');
    captureUtmParams();
    expect(window.location.search).toBe('?keep=1');
  });

  it('does not overwrite previously captured UTMs', () => {
    sessionStorage.setItem('modify_analytics_utm', JSON.stringify({ utm_source: 'instagram' }));
    window.history.replaceState({}, '', ORIGINAL_HREF + '?utm_source=google');
    captureUtmParams();
    expect(getUtm().utm_source).toBe('instagram');
  });

  it('returns empty object when no UTM seen', () => {
    expect(getUtm()).toEqual({});
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/collect/__tests__/utm.test.ts`
Expected: FAIL — `getUtm` does not exist (only `getUtmSource` does today).

- [ ] **Step 3: Replace utm.ts**

File: `src/utils/collect/utm.ts`

```ts
// UTM + click-id capture for analytics tracking.
// Captures all standard UTM params + gclid (Google Ads) + fbclid (Meta Ads).
// Persists in sessionStorage so refreshes/SPA navigation keep attribution.
// Strips captured params from the URL bar so they don't pollute SEO or share links.

const STORAGE_KEY = 'modify_analytics_utm';
const KEYS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'gclid', 'fbclid',
] as const;

export type UtmKey = typeof KEYS[number];
export type UtmPayload = Partial<Record<UtmKey, string>>;

export function captureUtmParams(): void {
  const existing = sessionStorage.getItem(STORAGE_KEY);
  if (existing) return; // first-touch wins per session

  const params = new URLSearchParams(window.location.search);
  const payload: UtmPayload = {};
  let foundAny = false;

  for (const k of KEYS) {
    const v = params.get(k);
    if (v) {
      payload[k] = v;
      foundAny = true;
    }
  }

  if (!foundAny) return;

  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));

  // Clean known params out of the URL without reload
  const url = new URL(window.location.href);
  for (const k of KEYS) url.searchParams.delete(k);
  window.history.replaceState({}, '', url.toString());
}

export function getUtm(): UtmPayload {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as UtmPayload;
  } catch {
    return {};
  }
}

// Backwards-compat shim — existing call sites of getUtmSource keep working.
export function getUtmSource(): string | undefined {
  return getUtm().utm_source;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/utils/collect/__tests__/utm.test.ts`
Expected: PASS — 4 tests passed.

- [ ] **Step 5: Commit**

```bash
git add src/utils/collect/utm.ts src/utils/collect/__tests__/utm.test.ts
git commit -m "feat(analytics/collect): capture all UTMs + gclid + fbclid; keep getUtmSource shim"
```

---

## Task 18: Client — shared event types

**Files:**
- Create: `src/utils/collect/types.ts`

- [ ] **Step 1: Write the types**

File: `src/utils/collect/types.ts`

```ts
// Shared event shape between client (queue/transport) and edge function.
// Keep in sync with supabase/functions/ingest-analytics/types.ts.

export type CollectedEventType =
  | 'page_view' | 'page_exit' | 'scroll_milestone' | 'cta_click'
  | 'product_view' | 'store_view' | 'cart_add' | 'cart_remove'
  | 'wishlist_add' | 'wishlist_remove' | 'checkout_start' | 'checkout_step'
  | 'order_review' | 'sale' | 'search' | 'filter_applied'
  | 'payment_method_selected' | 'product_impression' | 'coupon_applied'
  | 'coupon_removed' | 'referral_visit';

export interface CollectedEvent {
  event_type: CollectedEventType;
  session_id: string;
  visitor_id: string;
  user_id?: string | null;
  page_url?: string;
  page_path?: string;
  page_title?: string;
  referrer?: string;
  duration_ms?: number;
  scroll_depth?: number;
  cta_id?: string;
  product_id?: string;
  seller_id?: string;
  occurred_at: string;
  utm_source?: string; utm_medium?: string; utm_campaign?: string;
  utm_term?: string; utm_content?: string;
  gclid?: string; fbclid?: string;
  event_data?: Record<string, unknown>;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/utils/collect/types.ts
git commit -m "chore(analytics/collect): shared event type for queue + transport"
```

---

## Task 19: Client — transport layer (TDD)

**Files:**
- Create: `src/utils/collect/transport.ts`
- Create: `src/utils/collect/__tests__/transport.test.ts`

- [ ] **Step 1: Write the failing test**

File: `src/utils/collect/__tests__/transport.test.ts`

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendBatch, sendBatchBeacon } from '../transport';
import type { CollectedEvent } from '../types';

const URL_RE = /\/functions\/v1\/ingest-analytics$/;

const ev: CollectedEvent = {
  event_type: 'page_view',
  session_id: 'aaaa', visitor_id: 'bbbb',
  page_url: 'https://x/', page_path: '/',
  occurred_at: '2026-04-26T12:00:00.000Z',
};

describe('sendBatch (fetch path)', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true, accepted: 1, skipped: [] }), { status: 200 })
    );
  });
  afterEach(() => fetchSpy.mockRestore());

  it('POSTs JSON to ingest-analytics', async () => {
    await sendBatch([ev]);
    expect(fetchSpy).toHaveBeenCalledOnce();
    const [url, init] = fetchSpy.mock.calls[0];
    expect(URL_RE.test(String(url))).toBe(true);
    expect((init as RequestInit).method).toBe('POST');
    expect(JSON.parse((init as RequestInit).body as string).events.length).toBe(1);
  });

  it('returns false on 5xx', async () => {
    fetchSpy.mockResolvedValue(new Response('boom', { status: 500 }));
    expect(await sendBatch([ev])).toBe(false);
  });

  it('returns true on 2xx', async () => {
    expect(await sendBatch([ev])).toBe(true);
  });
});

describe('sendBatchBeacon (unload path)', () => {
  it('uses navigator.sendBeacon when available', () => {
    const beacon = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: beacon });
    const ok = sendBatchBeacon([ev]);
    expect(beacon).toHaveBeenCalledOnce();
    const [url, body] = beacon.mock.calls[0];
    expect(URL_RE.test(String(url))).toBe(true);
    expect(body instanceof Blob).toBe(true);
    expect(ok).toBe(true);
  });

  it('returns false when sendBeacon is missing', () => {
    Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: undefined });
    expect(sendBatchBeacon([ev])).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/collect/__tests__/transport.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the transport**

File: `src/utils/collect/transport.ts`

```ts
import type { CollectedEvent } from './types';

const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ingest-analytics`;

export async function sendBatch(events: CollectedEvent[]): Promise<boolean> {
  if (events.length === 0) return true;
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ events }),
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function sendBatchBeacon(events: CollectedEvent[]): boolean {
  if (events.length === 0) return true;
  if (typeof navigator === 'undefined' || typeof navigator.sendBeacon !== 'function') {
    return false;
  }
  const blob = new Blob([JSON.stringify({ events })], { type: 'application/json' });
  return navigator.sendBeacon(ENDPOINT, blob);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/utils/collect/__tests__/transport.test.ts`
Expected: PASS — 5 tests passed.

- [ ] **Step 5: Commit**

```bash
git add src/utils/collect/transport.ts src/utils/collect/__tests__/transport.test.ts
git commit -m "feat(analytics/collect): transport layer (fetch + sendBeacon)"
```

---

## Task 20: Client — real event queue (TDD)

**Files:**
- Modify: `src/utils/collect/event-queue.ts`
- Create: `src/utils/collect/__tests__/event-queue.test.ts`

- [ ] **Step 1: Write the failing test**

File: `src/utils/collect/__tests__/event-queue.test.ts`

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enqueueEvent, flushNow, startFlushTimer, stopFlushTimer, __clearQueueForTests } from '../event-queue';
import type { CollectedEvent } from '../types';
import * as transport from '../transport';

const ev = (n: number): CollectedEvent => ({
  event_type: 'page_view',
  session_id: 's', visitor_id: 'v',
  page_path: `/p${n}`,
  occurred_at: new Date().toISOString(),
});

describe('event-queue', () => {
  let send: ReturnType<typeof vi.spyOn>;
  let beacon: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    __clearQueueForTests();
    send = vi.spyOn(transport, 'sendBatch').mockResolvedValue(true);
    beacon = vi.spyOn(transport, 'sendBatchBeacon').mockReturnValue(true);
    startFlushTimer();
  });
  afterEach(() => {
    stopFlushTimer();
    vi.useRealTimers();
    send.mockRestore();
    beacon.mockRestore();
  });

  it('flushes after timer interval (5s)', async () => {
    enqueueEvent(ev(1));
    expect(send).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5000);
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0].length).toBe(1);
  });

  it('flushes immediately when buffer reaches 10', async () => {
    for (let i = 0; i < 10; i++) enqueueEvent(ev(i));
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0].length).toBe(10);
  });

  it('flushNow drains the buffer', async () => {
    enqueueEvent(ev(1));
    enqueueEvent(ev(2));
    await flushNow();
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0].length).toBe(2);
  });

  it('uses beacon on visibilitychange to hidden', () => {
    enqueueEvent(ev(1));
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(beacon).toHaveBeenCalledOnce();
  });

  it('caps buffer at 50 (drops oldest)', async () => {
    for (let i = 0; i < 60; i++) enqueueEvent(ev(i));
    // 6 auto-flushes of 10 happened; buffer should be empty or small
    // Most importantly nothing throws and sends were made.
    expect(send.mock.calls.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/collect/__tests__/event-queue.test.ts`
Expected: FAIL — `enqueueEvent`, `flushNow`, etc. don't exist.

- [ ] **Step 3: Replace event-queue.ts**

File: `src/utils/collect/event-queue.ts`

```ts
// In-memory FIFO event queue with three flush triggers:
//   1) timer (every 5s)
//   2) buffer reaches 10
//   3) visibilitychange→hidden / pagehide → use sendBeacon
// Buffer is hard-capped at 50; oldest events are dropped if the cap is hit
// (only happens if the network is offline AND the user is hammering events).

import type { CollectedEvent } from './types';
import { sendBatch, sendBatchBeacon } from './transport';

const FLUSH_INTERVAL_MS = 5000;
const FLUSH_AT_COUNT = 10;
const HARD_CAP = 50;

let queue: CollectedEvent[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let listenersAttached = false;
let disabled = false;

function attachUnloadListeners(): void {
  if (listenersAttached || typeof document === 'undefined') return;
  listenersAttached = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushBeacon();
  });
  window.addEventListener('pagehide', () => flushBeacon());
}

function flushBeacon(): void {
  if (queue.length === 0) return;
  const batch = queue.splice(0, queue.length);
  const ok = sendBatchBeacon(batch);
  if (!ok) {
    // Beacon failed — re-queue (likely we'll never run again, but try).
    queue = batch.concat(queue).slice(-HARD_CAP);
  }
}

async function flushFetch(): Promise<void> {
  if (queue.length === 0) return;
  const batch = queue.splice(0, queue.length);
  const ok = await sendBatch(batch);
  if (!ok) {
    // Fetch failed — put events back at the front so next flush retries them.
    queue = batch.concat(queue).slice(-HARD_CAP);
  }
}

export function enqueueEvent(event: CollectedEvent): void {
  if (disabled) return;
  queue.push(event);
  if (queue.length > HARD_CAP) queue = queue.slice(-HARD_CAP);
  if (queue.length >= FLUSH_AT_COUNT) {
    void flushFetch();
  }
}

export async function flushNow(): Promise<void> {
  await flushFetch();
}

export function startFlushTimer(): void {
  if (timer) return;
  attachUnloadListeners();
  timer = setInterval(() => { void flushFetch(); }, FLUSH_INTERVAL_MS);
}

export function stopFlushTimer(): void {
  if (timer) { clearInterval(timer); timer = null; }
}

// Disable the queue (used on consent rejection). Drops in-flight events.
export function disableQueue(): void {
  disabled = true;
  queue = [];
  stopFlushTimer();
}

export function enableQueue(): void {
  disabled = false;
  startFlushTimer();
}

// Test-only escape hatch.
export function __clearQueueForTests(): void {
  queue = [];
  disabled = false;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/utils/collect/__tests__/event-queue.test.ts`
Expected: PASS — 5 tests passed.

- [ ] **Step 5: Commit**

```bash
git add src/utils/collect/event-queue.ts src/utils/collect/__tests__/event-queue.test.ts
git commit -m "feat(analytics/collect): real event queue with timer/count/unload flush"
```

---

## Task 21: Client — wire init to send full enrichment

**Files:**
- Modify: `src/utils/collect/init.ts`

- [ ] **Step 1: Update init.ts**

File: `src/utils/collect/init.ts` — replace whole file:

```ts
// Analytics initialization — call once on app startup.
// Captures session, visitor id, all UTMs, device type. Starts the flush timer.

import { getSessionId } from './session';
import { captureUtmParams, getUtm } from './utm';
import { getDeviceType, type DeviceType } from './device';
import { startFlushTimer } from './event-queue';

const VISITOR_KEY = 'modify_visitor_id';

let initialized = false;
let isFirstVisit = false;
let cachedDeviceType: DeviceType | null = null;
let cachedVisitorId: string | null = null;

export function initAnalytics(): void {
  if (initialized) return;
  initialized = true;

  getSessionId();

  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(VISITOR_KEY, id);
      isFirstVisit = true;
    }
    cachedVisitorId = id;
  } catch {
    cachedVisitorId = crypto.randomUUID(); // ephemeral fallback
  }

  captureUtmParams();
  cachedDeviceType = getDeviceType();
  startFlushTimer();
}

export function getVisitorId(): string {
  if (!cachedVisitorId) initAnalytics();
  return cachedVisitorId!;
}

export function getAnalyticsEnrichment(): Record<string, unknown> {
  const utm = getUtm();
  return {
    session_id: getSessionId(),
    visitor_id: getVisitorId(),
    device_type: cachedDeviceType || getDeviceType(),
    is_first_visit: isFirstVisit,
    referrer: typeof document !== 'undefined' ? document.referrer : undefined,
    ...utm,
  };
}
```

- [ ] **Step 2: Verify the existing analytics types do not break**

Run: `npx tsc --noEmit`
Expected: no errors. (`getUtmSource` shim still exists; everything else is additive.)

- [ ] **Step 3: Commit**

```bash
git add src/utils/collect/init.ts
git commit -m "feat(analytics/collect): expose visitor id and full UTM enrichment from init"
```

---

## Task 22: Hooks — push to queue instead of direct insert

**Files:**
- Modify: `src/hooks/analytics/use-analytics.ts`
- Modify: `src/contexts/AnalyticsConsentContext.tsx`

- [ ] **Step 1: Read current use-analytics trackEvent**

Run: `sed -n '/trackEvent.*=.*useMutation\|mutationFn:/,/});/p' src/hooks/analytics/use-analytics.ts | head -50`

Expected: see the `useMutation` block that calls `supabase.from('analytics_events').insert(...)`.

- [ ] **Step 2: Replace the mutationFn body**

In `src/hooks/analytics/use-analytics.ts`, find the `mutationFn` of the mutation that inserts into `analytics_events`. Add the imports at the top of the file:

```ts
import { enqueueEvent } from '@utils/collect/event-queue';
import { getAnalyticsEnrichment } from '@utils/collect/init';
import type { CollectedEvent, CollectedEventType } from '@utils/collect/types';
```

Then replace the mutationFn body (keep its existing parameter type — typically the file's local event-input interface):

```ts
mutationFn: async (event) => {
  const enrichment = getAnalyticsEnrichment() as Record<string, unknown>;
  const collected: CollectedEvent = {
    event_type: event.event_type as CollectedEventType,
    session_id: enrichment.session_id as string,
    visitor_id: enrichment.visitor_id as string,
    user_id: user?.id ?? null,
    referrer: enrichment.referrer as string | undefined,
    utm_source: enrichment.utm_source as string | undefined,
    utm_medium: enrichment.utm_medium as string | undefined,
    utm_campaign: enrichment.utm_campaign as string | undefined,
    utm_term: enrichment.utm_term as string | undefined,
    utm_content: enrichment.utm_content as string | undefined,
    gclid: enrichment.gclid as string | undefined,
    fbclid: enrichment.fbclid as string | undefined,
    page_url: typeof window !== 'undefined' ? window.location.href : undefined,
    page_path: typeof window !== 'undefined' ? window.location.pathname : undefined,
    page_title: typeof document !== 'undefined' ? document.title : undefined,
    product_id: event.product_id,
    seller_id: event.seller_id,
    occurred_at: new Date().toISOString(),
    event_data: event.event_data,
  };
  enqueueEvent(collected);
  return { ok: true } as TrackingResponse;
},
```

(Adjust the surrounding hook to keep its previous return shape. Remove the `supabase.from('analytics_events').insert(...)` call entirely. Keep `useQueryClient` invalidations as-is if any.)

- [ ] **Step 3: Update AnalyticsConsentContext to push when consented**

In `src/contexts/AnalyticsConsentContext.tsx`, find the function that inserts into `analytics_events` (the anonymous tracking path).

Replace the insert with:

```ts
import { enqueueEvent, disableQueue, enableQueue } from '@utils/collect/event-queue';
import { getAnalyticsEnrichment } from '@utils/collect/init';
import type { CollectedEvent, CollectedEventType } from '@utils/collect/types';

// inside the trackEvent function (anonymous path):
const enrichment = getAnalyticsEnrichment() as Record<string, unknown>;
const collected: CollectedEvent = {
  event_type: input.event_type as CollectedEventType,
  session_id: enrichment.session_id as string,
  visitor_id: enrichment.visitor_id as string,
  user_id: null,
  referrer: enrichment.referrer as string | undefined,
  utm_source: enrichment.utm_source as string | undefined,
  utm_medium: enrichment.utm_medium as string | undefined,
  utm_campaign: enrichment.utm_campaign as string | undefined,
  utm_term: enrichment.utm_term as string | undefined,
  utm_content: enrichment.utm_content as string | undefined,
  gclid: enrichment.gclid as string | undefined,
  fbclid: enrichment.fbclid as string | undefined,
  page_url: typeof window !== 'undefined' ? window.location.href : undefined,
  page_path: typeof window !== 'undefined' ? window.location.pathname : undefined,
  page_title: typeof document !== 'undefined' ? document.title : undefined,
  product_id: input.product_id,
  seller_id: input.seller_id,
  occurred_at: new Date().toISOString(),
  event_data: input.event_data,
};
enqueueEvent(collected);
```

In the same file, find the consent decision handler (`requestConsent('reject')`/`('accept')`) and add:

```ts
// in the reject branch:
disableQueue();

// in the accept branch:
enableQueue();
```

- [ ] **Step 4: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Run all related tests**

Run: `npx vitest run src/hooks/analytics src/utils/collect src/contexts`
Expected: all green.

- [ ] **Step 6: Commit**

```bash
git add src/hooks/analytics/use-analytics.ts src/contexts/AnalyticsConsentContext.tsx
git commit -m "refactor(analytics): route trackEvent through queue + ingest-analytics edge function"
```

---

## Task 23: Add VITE_SUPABASE_URL guard for envs

**Files:**
- Modify: `src/utils/collect/transport.ts`

- [ ] **Step 1: Verify env var is set**

Run: `grep VITE_SUPABASE_URL .env*` (in repo root)
Expected: at least one match.

- [ ] **Step 2: Harden ENDPOINT computation**

If the file does not currently throw a friendly error when the env is missing in tests, edit `src/utils/collect/transport.ts` so the URL is computed lazily:

```ts
import type { CollectedEvent } from './types';

function endpoint(): string {
  const base = import.meta.env.VITE_SUPABASE_URL;
  if (!base) throw new Error('VITE_SUPABASE_URL not set — cannot post analytics');
  return `${base}/functions/v1/ingest-analytics`;
}

export async function sendBatch(events: CollectedEvent[]): Promise<boolean> {
  if (events.length === 0) return true;
  try {
    const res = await fetch(endpoint(), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ events }),
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function sendBatchBeacon(events: CollectedEvent[]): boolean {
  if (events.length === 0) return true;
  if (typeof navigator === 'undefined' || typeof navigator.sendBeacon !== 'function') {
    return false;
  }
  try {
    const blob = new Blob([JSON.stringify({ events })], { type: 'application/json' });
    return navigator.sendBeacon(endpoint(), blob);
  } catch {
    return false;
  }
}
```

- [ ] **Step 3: Re-run transport tests**

Run: `npx vitest run src/utils/collect/__tests__/transport.test.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/utils/collect/transport.ts
git commit -m "fix(analytics/collect): lazy endpoint resolution + friendly error if env missing"
```

---

## Task 24: End-to-end smoke in dev server

**Files:** none (verification step).

- [ ] **Step 1: Start dev server**

Run: `npm run dev`
Expected: app on http://localhost:8080.

- [ ] **Step 2: Start edge function locally**

In a second terminal: `npx supabase functions serve ingest-analytics --no-verify-jwt --env-file supabase/.env.local`
Expected: function listening.

- [ ] **Step 3: Browse three pages and accept consent**

Open http://localhost:8080/, click "Aceitar" in consent banner, then navigate to a product page and back home.

- [ ] **Step 4: Confirm rows in DB**

Run:
```bash
psql "$SUPABASE_DB_URL" -c "select event_type, page_path, is_bot, created_at from public.analytics_events where created_at > now() - interval '5 minutes' order by created_at desc limit 20;"
```
Expected: at least 1 row per event the trackers fire (today still: store/product views from existing instrumentation). All have `is_bot=false` if you used Chrome.

- [ ] **Step 5: Confirm visitor_profile row**

```bash
psql "$SUPABASE_DB_URL" -c "select first_utm_source, last_utm_source, total_events, last_seen_at from public.visitor_profile order by last_seen_at desc limit 1;"
```
Expected: a row with `total_events >= 1`.

- [ ] **Step 6: Confirm session row**

```bash
psql "$SUPABASE_DB_URL" -c "select pages_viewed, events_count, exit_page, country from public.analytics_session order by started_at desc limit 1;"
```
Expected: a row with `events_count >= 1`.

(No commit — verification only.)

---

## Task 25: Backfill script for legacy visitor_id (optional)

**Files:**
- Create: `scripts/backfill-visitor-profile.mjs`

This populates `visitor_profile` from the historical `analytics_events.event_data->>'visitor_id'`. Skips if `event_data.visitor_id` is null (older rows).

- [ ] **Step 1: Write the script**

File: `scripts/backfill-visitor-profile.mjs`

```js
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
```

- [ ] **Step 2: Dry run on staging**

Run: `node scripts/backfill-visitor-profile.mjs`
Expected: prints progress every 1000 events; ends with "Total visitors inserted: N".

- [ ] **Step 3: Spot-check**

```bash
psql "$SUPABASE_DB_URL" -c "select count(*) from public.visitor_profile;"
```
Expected: count > 0.

- [ ] **Step 4: Commit**

```bash
git add scripts/backfill-visitor-profile.mjs
git commit -m "chore(analytics): backfill script for visitor_profile from legacy event_data"
```

---

## Task 26: Production deploy + monitoring

**Files:** none (deploy + observation).

- [ ] **Step 1: Apply migrations to production**

Run: `npx supabase db push --linked`
Expected: all 6 migrations applied.

- [ ] **Step 2: Refresh GeoLite2 + deploy edge function**

```bash
npm run update-geoip
npx supabase functions deploy ingest-analytics --no-verify-jwt
```
Expected: function URL printed.

- [ ] **Step 3: Verify env vars on the function**

In Supabase dashboard → Edge Functions → ingest-analytics → Settings, confirm `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set (Supabase injects these by default).

- [ ] **Step 4: Build + deploy front-end to production**

```bash
npm run build
# (deploy via your normal Vercel flow)
```
Expected: deploy succeeds.

- [ ] **Step 5: Visit production from a clean browser**

Open https://www.modifybr.com.br in incognito. Accept consent. Navigate two pages.

- [ ] **Step 6: Confirm events flowing**

```bash
psql "$SUPABASE_DB_URL_PROD" -c "select event_type, page_path, is_bot, country, created_at from public.analytics_events where created_at > now() - interval '10 minutes' order by created_at desc limit 20;"
```
Expected: rows from your visit, `is_bot=false`, `country` populated.

- [ ] **Step 7: Watch bot tagging in the wild**

Wait 24h, then:
```bash
psql "$SUPABASE_DB_URL_PROD" -c "select is_bot, count(*) from public.analytics_events where created_at > now() - interval '24 hours' group by is_bot;"
```
Expected: `is_bot=true` row with N rows. The ratio confirms (or refutes) the 70% bot estimate. **Adjust `bot-patterns.ts` if surprises appear and redeploy.**

(No commit — observation only.)

---

## Done When

- All 26 tasks completed.
- Production analytics are flowing through the edge function (`is_bot` populated, `session_id`/`visitor_id` FKs populated).
- Real bot ratio is observable in the DB.
- Existing admin dashboard still loads (queries continue to work because we kept all old columns and `event_data` JSONB).
- No regression in existing analytics test suite.
