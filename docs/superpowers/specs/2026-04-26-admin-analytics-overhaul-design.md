# Admin Analytics Overhaul — Visitor Identity, Attribution & Behavior

**Date:** 2026-04-26
**Status:** Draft (awaiting review)
**Scope:** Visitor identity, IP-hash collection (LGPD-safe), full UTM attribution, page/CTA/scroll behavior tracking, bot tagging, and a new admin analytics UI under `/admin/analytics`.

**Relationship to prior specs:**
- Extends `2026-04-04-analytics-data-governance-redesign-v3.md`. The v3 spec established canonical seller IDs, the three-layer model (raw → daily → insights) and the SQL-based aggregation pipeline. This spec keeps all of that and adds the missing layers above and below: a server-side ingestion gate (edge function) replacing direct inserts, visitor/session identity, full attribution, behavioral events, and the admin-facing UI to consume it.
- Does NOT touch `SellerAnalyticsPro` or any seller-facing dashboard. Out of scope.

---

## Problem Statement

The current analytics layer collects events but cannot answer the questions the team actually has:

1. **Inflated visit counts.** Last 30 days reported 4,466 page views. Empirical estimate: ~70% of those are crawlers (Playwright in CI, GoogleBot, GPTBot, ClaudeBot, etc.). There is no `is_bot` flag and no server-side detection — the client inserts directly into `analytics_events` via supabase-js.
2. **No unique-visitor metric.** The system counts events. It does not separate sessions, daily uniques, or monthly uniques. A user who reloads the page 20 times appears as 20 visits.
3. **Attribution is one-dimensional.** Only `utm_source` is captured. `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, `gclid`, `fbclid` are discarded. There is no first-touch vs last-touch model. The team cannot answer "which campaign brought the customer who converted."
4. **No behavioral signal.** No `page_view`, no `page_exit`, no session duration, no exit page, no scroll depth, no standardized CTA tracking. The team cannot answer "where do users drop off" or "which button works."
5. **No IP-derived signal.** No country, region, city, or IP-based dedup. LGPD-compliant approaches (hashed/truncated IP) were never implemented.
6. **No admin-facing analytics UI.** The current `AdminDashboard` shows aggregated event counts. There is no acquisition page, no behavior page, no session/visitor drill-down, no real-time view.

---

## Decision

Evolve the existing custom analytics stack rather than swap it for a third-party SDK (Plausible/PostHog). The schema, RLS, and `pg_cron` aggregation already work — replacing them costs more than extending them.

### Core architectural decisions

| Decision | Choice | Rationale |
|---|---|---|
| Ingestion path | New edge function `ingest-analytics` (gate). Client batches and POSTs; server hashes IP, geo-lookups, bot-tags, upserts visitor/session, bulk-inserts events. | Direct inserts cannot see the real IP, cannot apply server-side salt, and expose the table to abuse. A gate is the only place to enforce hashing, rate-limit, and bot tagging. |
| IP handling | **B (truncated + hashed).** Strip 4th octet (`189.45.12.42` → `189.45.12.0`), then `HMAC-SHA256(truncated, daily_salt)`. Persist `ip_hash` and `ip_truncated`. **Never persist full IP.** | LGPD-safe: not reversible to PII without the salt; salt rotates daily and is stored in a server-only table. No consent prompt friction. |
| Unique-visitor model | **D (multiple metrics).** Show sessions, unique visitors/day, unique visitors/month — not one canonical number. | Each metric answers a different question. Mirrors GA/Plausible. Users compare against external tools. |
| Attribution | **D (first + last touch).** Persist `first_*` once and `last_*` per new session in `visitor_profile`. Capture `source/medium/campaign/term/content/gclid/fbclid` per event. | Covers acquisition ("who brought them") and conversion ("who closed") in one model without multi-touch complexity. |
| Behavioral depth | **B (medium).** `page_view`, `page_exit` (with `duration_ms`), `scroll_milestone` (25/50/75/100), `cta_click` (manual `data-cta-id`). | Covers ~80% of marketing/UX questions without inflating row count or shipping a heatmap subsystem. |
| Bot handling | **C (tag, do not block).** Insert all events. Set `is_bot=true` + `bot_reason`. Dashboards filter `is_bot=false` by default; toggle reveals bot traffic. | No data lost. Visibility into the bot problem itself. Resolves the 4,466 inflation immediately. |
| Geolocation | MaxMind GeoLite2 self-hosted (`.mmdb` shipped with edge function). | No external rate limits, no per-request cost, no extra latency. Updated monthly via build script. |
| `event_data` JSONB | Keep forever. | Retro-compat with legacy events; cheap fallback for non-standardized fields. |
| Partitioning of `analytics_session` | Not now. Add when monthly volume exceeds 10M rows. | Premature optimization at current volume. |
| Cost stance | Accept Supabase function-invocation cost growth. | If analytics drives revenue, the cost is the price of the signal. Volume today is well within free tiers anyway. |

---

## Architecture

Three layers, mapped onto the existing v3 model:

```
[CLIENT]                    [GATE]                      [STORAGE]                       [READ]
src/utils/collect/  ──►  edge function          ──►  visitor_profile          ──►  admin UI
  event-queue              ingest-analytics            analytics_session             /admin/analytics
  page-tracker              · IP truncate+hash         analytics_events (FK'd)       hooks/admin/analytics
  scroll-tracker            · MaxMind geo lookup       analytics_daily_metrics       Recharts dashboards
  cta-tracker               · UA parse                 (extended, v3)
  utm (extended)            · bot regex tag            mv_analytics_realtime_24h
  transport                 · upsert visitor           analytics_salt_rotation
                            · upsert session
                            · bulk insert events
                            · rate limit
```

The v3 nightly `aggregate_daily_metrics()` continues to produce `analytics_daily_metrics`. We extend it with new derived columns (uniques, bounce, exit pages, traffic sources, country breakdown).

### Why edge function instead of direct insert

- The client cannot see its own IP reliably (CDN replaces it). Only the server has `x-forwarded-for`.
- The salt must be server-only or the hash is reversible.
- Bot UA detection list and rate limiting belong on the gate, not in shippable client code.
- Single point to enrich (geo, browser, OS) without code duplication.

### Latency note

All client-side analytics calls are non-blocking (queued in memory, flushed via `setInterval`/`navigator.sendBeacon`). User-perceived latency: zero. Edge function cost is paid in the background.

---

## Data Model

All RLS: insert restricted to service role (edge function only); select restricted to `is_admin()`.

### `visitor_profile` (new)

```sql
create table visitor_profile (
  visitor_id uuid primary key,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  total_sessions int not null default 1,
  total_events int not null default 0,

  -- first-touch (write-once)
  first_utm_source text, first_utm_medium text, first_utm_campaign text,
  first_utm_term text, first_utm_content text,
  first_referrer text, first_landing_page text,
  first_gclid text, first_fbclid text,

  -- last-touch (updated on each session with non-null UTM/referrer)
  last_utm_source text, last_utm_medium text, last_utm_campaign text,
  last_utm_term text, last_utm_content text,
  last_referrer text, last_landing_page text,
  last_gclid text, last_fbclid text,

  -- latest tech context
  last_device_type text, last_browser text, last_os text,
  last_country text, last_region text, last_city text,

  user_id uuid references auth.users(id) on delete set null,
  is_bot boolean default false,

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_visitor_user on visitor_profile(user_id) where user_id is not null;
create index idx_visitor_last_seen on visitor_profile(last_seen_at desc);
create index idx_visitor_bot on visitor_profile(is_bot) where is_bot = false;
```

### `analytics_session` (new)

```sql
create table analytics_session (
  session_id uuid primary key,
  visitor_id uuid not null references visitor_profile(visitor_id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,

  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds int,

  ip_hash text,
  ip_truncated text,
  country text, region text, city text,
  device_type text, browser text, os text,

  landing_page text,
  exit_page text,
  pages_viewed int default 1,
  events_count int default 0,
  is_bounce boolean,

  utm_source text, utm_medium text, utm_campaign text,
  utm_term text, utm_content text,
  gclid text, fbclid text,
  referrer text,

  is_bot boolean default false,
  bot_reason text,

  created_at timestamptz default now()
);

create index idx_session_visitor on analytics_session(visitor_id);
create index idx_session_started on analytics_session(started_at desc);
create index idx_session_bot on analytics_session(is_bot) where is_bot = false;
create index idx_session_utm on analytics_session(utm_source, utm_campaign) where is_bot = false;
```

`is_bounce`: `pages_viewed = 1 AND duration_seconds < 10`.

### `analytics_salt_rotation` (new)

```sql
create table analytics_salt_rotation (
  date date primary key,
  salt text not null,
  created_at timestamptz default now()
);
```

`pg_cron` job at 00:05 UTC daily inserts a new row with `encode(gen_random_bytes(32), 'base64')`. Edge function caches the day's salt for 1h in memory and inserts on demand if missing (race-safe).

### `analytics_events` (extend)

```sql
alter table analytics_events
  add column session_id uuid references analytics_session(session_id) on delete cascade,
  add column visitor_id uuid references visitor_profile(visitor_id) on delete cascade,
  add column page_url text,
  add column page_path text,
  add column page_title text,
  add column referrer text,
  add column duration_ms int,
  add column scroll_depth int,
  add column cta_id text,
  add column is_bot boolean default false;

create index idx_events_session on analytics_events(session_id);
create index idx_events_visitor on analytics_events(visitor_id);
create index idx_events_path on analytics_events(page_path) where is_bot = false;
create index idx_events_type_created on analytics_events(event_type, created_at desc) where is_bot = false;
```

`event_data` JSONB stays for retro-compat. New events populate the typed columns; legacy events leave them null.

### `analytics_daily_metrics` (extend)

```sql
alter table analytics_daily_metrics
  add column unique_visitors_daily int default 0,
  add column unique_visitors_returning int default 0,
  add column avg_session_duration_seconds int default 0,
  add column bounce_rate numeric(5,2) default 0,
  add column top_exit_pages jsonb default '[]'::jsonb,
  add column traffic_sources jsonb default '[]'::jsonb,
  add column top_landing_pages jsonb default '[]'::jsonb,
  add column country_breakdown jsonb default '{}'::jsonb,
  add column bot_sessions int default 0,
  add column bot_events int default 0;
```

`aggregate_daily_metrics()` is extended to populate these columns. Backfill: re-run for last 90 days at deploy time (zeros where source data is missing pre-go-live).

### `mv_analytics_realtime_24h` (new materialized view)

Hourly buckets for the last 24h. Refreshed every 5 minutes by `pg_cron`. Powers the realtime page without scanning raw events on each load.

### Standardized event types

New types emitted by the client:
- `page_view` — fires on each react-router navigation.
- `page_exit` — fires on `visibilitychange`/`pagehide` for the leaving page, includes `duration_ms`.
- `scroll_milestone` — fires once per page when 25/50/75/100% threshold first crossed.
- `cta_click` — fires when an element with `data-cta-id` is clicked.

Derived (server-side from page_view stream):
- `analytics_session.landing_page`, `exit_page`, `pages_viewed`, `is_bounce`.

Legacy types (`product_view`, `cart_add`, `cart_remove`, `wishlist_add`, `checkout_start`, `order_review`, `sale`, `search`, `store_view`) keep working unchanged; the client wraps them into the same queue and they get the same enrichment.

---

## Edge Function: `ingest-analytics`

Path: `supabase/functions/ingest-analytics/index.ts`. Public endpoint (no auth required — anonymous analytics must work). Service-role internally for writes.

### Request

```
POST /ingest-analytics
Content-Type: application/json
Body: { events: Event[] }   // max 50 events, max 100KB
```

### Pipeline (in order)

1. Validate body (count, size, schema).
2. Extract IP from `x-forwarded-for` (take first), truncate 4th octet.
3. Look up salt for `current_date` from `analytics_salt_rotation` (cached 1h). Insert one if missing.
4. `ip_hash = base64(HMAC-SHA256(ip_truncated, salt))`.
5. Geo lookup: open `geolite2.mmdb` via `mmdb-lib`, resolve `country/region/city` from full IP. **Discard full IP after lookup.**
6. Bot detection: regex against UA (`bot|crawler|spider|playwright|puppeteer|headless|GPTBot|ClaudeBot|PerplexityBot|GoogleBot|bingbot|YandexBot|facebookexternalhit|...`). Set `is_bot` and `bot_reason`. Maintain regex list in a separate file (`bot-patterns.ts`) for easy updates.
7. Parse UA via `ua-parser-js`: `browser`, `os`, `device_type`.
8. Upsert `visitor_profile`:
   - On insert: populate `first_*` from event UTMs/referrer.
   - On update: bump `last_seen_at`, `last_*`, increment counters. **Never overwrite `first_*`.**
9. Upsert `analytics_session`:
   - On insert: `landing_page` from first event's `page_url`, populate session UTMs.
   - On update: `ended_at = max(ended_at, now)`, `events_count++`, `pages_viewed++` for `page_view`, `exit_page = page_url`, recompute `duration_seconds` and `is_bounce`.
10. Bulk insert `analytics_events` with FK populated.
11. Respond `{ ok: true, accepted: N, skipped: [{index, reason}] }`. Per-event errors do not fail the batch.

### Rate limit

Per `ip_hash`: 100 batches per 5 minutes via `analytics_rate_limit` table (auto-cleanup). Returns 429 above threshold.

### CORS

Allow `https://www.modifybr.com.br`, `https://modifybr.com.br`, `http://localhost:8080`.

### Tests

- **Edge function** (Deno test runner via `deno test`, run by `supabase functions test` locally and in CI): IP truncation produces `x.y.z.0`; hash is deterministic given salt and differs across days; bot regex matches Playwright UA and lets Chrome through; visitor upsert preserves `first_*` on second visit with new UTM; session upsert increments `pages_viewed` on `page_view` but not on `cta_click`; per-event errors do not fail the batch.
- **Client-side collectors** (Vitest, existing project setup): queue flush triggers (timer, count, `visibilitychange`, `pagehide`); UTM parser captures all known keys + gclid/fbclid; page-tracker dispatches on router change; scroll-tracker fires once per path; cta-tracker captures `data-cta-id` ancestor.

---

## Client Refactor

Location: `src/utils/collect/`.

### New files

- `event-queue.ts` (refactor existing) — in-memory FIFO, max 50. Flush triggers:
  - Timer 5s.
  - Buffer reaches 10 events.
  - `visibilitychange` → `navigator.sendBeacon(url, new Blob([json], {type:'application/json'}))`.
  - `pagehide` → same (iOS Safari fallback).
- `transport.ts` — `fetch` wrapper for timer/buffer flushes (3x exponential backoff). `sendBeacon` for unload (no retry).
- `page-tracker.ts` — subscribes to react-router location changes. Emits `page_view` on enter, `page_exit` on leave (with `duration_ms`).
- `scroll-tracker.ts` — `IntersectionObserver` against sentinels at 25/50/75/100% of `document.body`. Emits `scroll_milestone` once per page.
- `cta-tracker.ts` — single delegated listener on `document`. Captures clicks where target or ancestor has `data-cta-id`. Emits `cta_click` with `cta_id` and `page_path`.

### Extended files

- `utm.ts` — capture all UTMs + `gclid` + `fbclid`. Persist in `sessionStorage`. Existing single-`utm_source` callers continue to work.
- `useAnalyticsUnified` — replace direct supabase-js insert with `eventQueue.push(event)`.
- `useReferralTracking` — emit `referral_visit` through the new pipeline (in addition to existing referral_tracking insert).

### CTAs to mark with `data-cta-id` (Phase 2)

Initial set (~15):
`product-add-to-cart`, `wishlist-add`, `checkout-start`, `checkout-confirm`, `login-submit`, `signup-submit`, `seller-contact`, `coupon-apply`, `share-product`, `header-cart-open`, `header-search-submit`, `seller-follow`, `product-quick-view`, `category-filter-apply`, `home-hero-cta`.

### Consent banner

No functional change. Pre-consent: queue still runs (anonymous, IP hashed server-side, no `user_id` link). Post-accept: `user_id` is attached when user logs in. Post-reject: queue is cleared and disabled; nothing is sent to the edge function.

---

## Admin UI

Location: `src/pages/admin/analytics/`. Lazy-loaded chunk `admin-analytics`. Nav entry added to `AdminDashboard`. Access gated by `is_admin()`.

### Routes

```
/admin/analytics                  AnalyticsOverview
/admin/analytics/acquisition      AcquisitionPage
/admin/analytics/behavior         BehaviorPage
/admin/analytics/sessions         SessionsExplorer
/admin/analytics/visitors         VisitorsExplorer
/admin/analytics/realtime         RealtimePage
```

### Global filters component

`src/components/admin/analytics/AnalyticsFilters.tsx`. State persisted in URL search params (shareable links).

- Period: Today | Yesterday | 7d | 30d | 90d | Custom (date range, pt-BR).
- Compare with previous period (toggle, drives Δ% in all numbers).
- Device: All | Mobile | Desktop | Tablet.
- Country: multi-select.
- Source: multi-select.
- Include bots: toggle (default OFF).
- Logged in / Anonymous: toggle.

Filters drive `WHERE` in React Query. Cache key includes filters.

### Page: `AnalyticsOverview`

Answers "how did the site perform this period, in one screen."

Sections:
1. **KPI cards** (6 across): Sessions, Unique visitors (daily/monthly), Avg session duration, Bounce rate, Pages per session, Conversion rate. Each shows Δ% vs comparison period.
2. **Time-series chart**: sessions + uniques per day. Toggle metric.
3. **Acquisition donut**: top 5 sources + "other". Click → `/acquisition`.
4. **Top 5 viewed pages** (table). Click row → `/behavior` filtered to that path.
5. **Top 5 exit pages** (table with `path | exits | exit_rate%`). Red text when exit_rate > 70%.
6. **Bot banner**: "X% of sessions were identified as bots and filtered." Resolves the 4,466 visibility problem directly.

### Page: `AcquisitionPage`

Answers "where does traffic come from and which campaign converts."

1. **Hierarchical sources table**: groups by `utm_source` → expand to `utm_medium` → expand to `utm_campaign`. Columns: Sessions | Uniques | Bounce | Avg duration | Conversions | Revenue | CVR%. Sortable.
2. **Attribution toggle**: First-touch ↔ Last-touch (re-aggregates the table).
3. **Day-of-week × hour heatmap** of session volume.
4. **Top landing pages by source** (cross table).
5. **gclid / fbclid section**: surfaces paid traffic that arrived without proper UTM tagging.

### Page: `BehaviorPage`

Answers "what do users do, where do they get stuck, where do they leave."

1. **Top viewed pages**: `path | views | unique_views | avg_time_on_page | scroll_depth_avg | exit_rate%`.
2. **Top exit pages**: red when `exit_rate > 70%`.
3. **Configurable funnel** (horizontal decreasing bars). Default: `page_view(home) → product_view → cart_add → checkout_start → sale`. "Edit funnel" lets admin pick the event sequence.
4. **CTA performance**: `cta_id | impressions (page_views of host page) | clicks | CTR%`. Sort by CTR.
5. **Scroll depth distribution** per top page (bars 25/50/75/100).
6. **Time-on-page**: top/bottom 10 pages.

### Page: `SessionsExplorer`

Paginated table, 50/page. Columns: `started_at | duration | visitor_id (short) | landing → exit | pages | events | source | device | country | conversion`.

Click → side drawer with **session timeline** (vertical, event order, time deltas). Link to the session's visitor.

### Page: `VisitorsExplorer`

Table: `visitor_id | first_seen | last_seen | total_sessions | total_events | first_source | last_source | country | user_id (if linked)`.

Detail view: vertical timeline of sessions (each expandable as in SessionsExplorer), full attribution panel, conversions list (orders linked via user_id), debug link to Supabase row.

### Page: `RealtimePage`

- Big number: active sessions in last 5 minutes.
- 24h sparkline (refresh every 30s, source `mv_analytics_realtime_24h`).
- Live list of last 20 page_views (path | source | device | country).
- Top 5 active sources right now.
- Alert badges: bounce > 80% in last 30min, or 0 sessions in last 1h during business hours.

Polling via React Query `refetchInterval: 30000`. No WebSocket.

### Reusable components

`src/components/admin/analytics/`:
- `KpiCard`, `TimelineChart`, `DataTable`, `FunnelChart`, `SourceDonut`, `SessionTimeline`, `AnalyticsFilters`, `BotBadge`.

### Hooks

`src/hooks/admin/analytics/`:
- `useAnalyticsKpis`, `useAnalyticsTimeseries`, `useAcquisitionBreakdown`, `usePageBehavior`, `useFunnel`, `useSessionList`, `useSessionDetail`, `useVisitorList`, `useVisitorDetail`, `useRealtime`.

Cache: 60s default, 300s for fixed historical, stale-while-revalidate.

### Code splitting

Add to `vite.config.ts` `manualChunks`:
```ts
'admin-analytics': [
  /pages\/admin\/analytics/,
  /components\/admin\/analytics/,
  /hooks\/admin\/analytics/,
]
```
Target: chunk under 200KB gzip.

---

## Phasing

5 phases. Each is independently shippable.

### Phase 1 — Collection foundation (5–7 days)

**Goal:** replace direct insert with edge function; stop bot inflation; capture full UTMs.

- Migrations: `visitor_profile`, `analytics_session`, `analytics_salt_rotation`, `alter analytics_events`.
- Edge function `ingest-analytics` (hash, geo, bot, upsert, bulk insert).
- `pg_cron` salt rotation.
- Client refactor: `event-queue`, `transport`, `utm` extended.
- `useAnalyticsUnified` switched to new queue.
- Tests: client units in Vitest (queue triggers, UTM parse); edge function in Deno test runner (full pipeline).
- Optional backfill script: populate `visitor_profile` from historical `analytics_events.event_data.visitor_id`.

**Done when:** existing admin still shows data, but rows now have `is_bot` populated and `session_id`/`visitor_id` FKs.

### Phase 2 — Behavior tracking (3–4 days)

**Goal:** start collecting `page_view`, `page_exit`, `scroll_milestone`, `cta_click`.

- `page-tracker`, `scroll-tracker`, `cta-tracker`.
- Mark 15 CTAs with `data-cta-id` (small PRs per area).
- Edge function: on `page_view`/`page_exit`, update `analytics_session.exit_page`, `pages_viewed`, `duration_seconds`, `is_bounce`.
- Vitest: tracker dispatch behavior (page-tracker on router change, scroll-tracker once per path, cta-tracker on `data-cta-id` ancestor click).

**Done when:** browsing the site produces 3 `page_view` rows + 2 `page_exit` rows + scroll milestones + CTA clicks for marked buttons.

### Phase 3 — Aggregation & derived metrics (2–3 days)

**Goal:** make UI queries fast.

- Extend `aggregate_daily_metrics()` with new columns (uniques, bounce, exits, sources, landing pages, geo, bots).
- `mv_analytics_realtime_24h` + 5min refresh.
- RLS for new tables/MV: select only `is_admin()`.
- SQL helpers: `get_funnel(steps, start, end)`, `get_acquisition_tree(attribution, start, end, filters)`.
- Backfill last 90 days (zeros where source missing).

**Done when:** SQL in Studio returns `unique_visitors_daily` for yesterday.

### Phase 4 — Admin UI core (6–8 days)

**Goal:** ship Overview, Acquisition, Behavior, Realtime.

1. Route + shell + nav.
2. Reusable components (`KpiCard`, `DataTable`, `TimelineChart`, `SourceDonut`, `FunnelChart`, `BotBadge`).
3. `AnalyticsFilters` with URL sync.
4. Hooks for the 4 pages.
5. `AnalyticsOverview` → `AcquisitionPage` → `BehaviorPage` → `RealtimePage`.
6. Code splitting `admin-analytics`.
7. Lighthouse spot-check.

**Done when:** as admin, all 4 pages load, filters work, period-comparison Δ% renders, numbers match SQL.

### Phase 5 — Drill-down (3–4 days)

**Goal:** session and visitor exploration.

- `useSessionList`, `useSessionDetail`, `useVisitorList`, `useVisitorDetail`.
- `SessionsExplorer` (table + drawer timeline).
- `VisitorsExplorer` (table + detail page).
- `SessionTimeline` reusable.
- Cross-links session ↔ visitor ↔ orders.

**Done when:** click on a session opens the event timeline; click on a visitor lists every session.

### Dependencies

- Phase 1 → 2 (sequential; Phase 2 needs the queue).
- Phase 2 → 3 (sequential; aggregation needs new event columns populated).
- Phase 3 → 4 (sequential; UI needs queries ready).
- Phase 4 → 5 (sequential; reuses components).

**Total:** 19–26 working days. Realistic with reviews/bugs: ~5–6 weeks.

---

## Out of Scope

Declared explicitly so reviewers know what is NOT included:

- Session replay (Hotjar-style).
- Click heatmaps.
- A/B testing.
- Push notifications for alerts (visual badges only).
- CSV/PDF export from dashboards.
- Seller-vs-marketplace comparison view.
- Seller dashboard changes (`SellerAnalyticsPro` untouched).
- Form abandonment per step (option C of behavioral depth, deferred).
- Decommissioning `event_data` JSONB.
- Partitioning `analytics_session`.

---

## Risks

| Risk | Probability | Mitigation |
|---|---|---|
| Edge function timeout on large batch | Low | 50-event cap, 10s timeout, client retry |
| Salt rotation fails at midnight | Low | Edge function inserts inline if missing |
| New bots not detected by regex | Medium | Patterns in dedicated file; weekly manual review for first 2 months |
| MaxMind GeoLite2 outdated | Low | Monthly update via `npm run update-geoip` build script |
| 90-day backfill loads DB | Medium | Run off-peak, batch one day at a time |
| LGPD deletion request | Low | `on delete cascade` from `visitor_profile` removes all events/sessions |
| Edge function cost growth | Low | Accepted (revenue-justified); monitor invocations weekly |
| `sendBeacon` ignores Authorization header | Confirmed | Body is `Blob` with `application/json`; endpoint is unauthenticated by design |

---

## Open Questions

None blocking. Items deferred to writing-plans:

- Exact regex list for bot detection (initial set in spec; full list in implementation).
- Exact set of 15 CTAs (initial set in spec; final list in implementation PRs per area).
- Whether to extend the consent banner copy to mention IP hashing (legal review separate from this spec).
