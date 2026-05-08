# Analytics Redesign — Follow-ups

Issues raised during the final code review of `feat/analytics-redesign`
(commit `87972f99`) that are intentionally **not** addressed in that branch.
They're either edge cases at current volume or cosmetic. Track here for a
future PR.

## Original review

Source: subagent-driven final review on 2026-05-07. Two blockers found and
fixed in-branch (`87972f99` removed the dual-write flag; admin RLS on
`public.users` confirmed via `admin_select_users_for_sales` policy). The
items below are the "Important" + "Nice-to-have" tier.

## Important — fix when relevant

### 1. `useSessionList` outcome filter + pagination return inconsistent counts
**File:** `src/hooks/admin/analytics/useSessionList.ts`
**Why:** The outcome filter is applied client-side after the DB returned a
paginated slice. So page 1 with `outcome=compra` may render <50 rows, page 2
might be partially empty, and `total` reflects the unfiltered count. UI
shows "1–50 of 1247" but only renders matches.
**Fix when:** Owner reports surprised counts in the UI. Options:
- (a) Move outcome derivation into SQL via an RPC.
- (b) Disable pagination when an outcome filter is active.
- (c) Add a UI label "filtrando após paginar".

### 2. `useAnalyticsTimeseries` device filter applied client-side
**File:** `src/hooks/admin/analytics/useAnalyticsTimeseries.ts`
**Why:** Comment in the file admits this; it's intentional so the supabase
mock chain in tests stays uniform. At ~150 rows it's free; at 100k+ it's
wasted bandwidth.
**Fix when:** `analytics_session` exceeds ~50k rows in a typical query
window. Move `.eq('device_type', filters.device)` into the supabase chain
and update the test mock to match.

### 3. `useConversionKpi` uses `.lt` while `useAnalyticsKpis` uses `.lte`
**Files:**
- `src/hooks/admin/analytics/useConversionKpi.ts`
- `src/hooks/admin/analytics/useAnalyticsKpis.ts`
**Why:** Conversion rate denominator (sessions) and numerator (sales) read
slightly different windows on custom date ranges. For the standard
`today/7d/30d/90d` periods, the boundary alignment makes them equivalent.
For arbitrary `customEnd`, the numerator may miss the last second.
**Fix when:** Custom-date analytics is exercised heavily. Standardize on
`.lt` for both (since `endISO` is exclusive in the period helpers).

### 4. `useAnalyticsUnified.consent` always returns `true` for logged-in users
**File:** `src/hooks/analytics/use-analytics-unified.ts:72`
**Why:** Latent footgun. Today no consumer reads `.consent` from the unified
hook; only `trackEvent` is used. If someone in the future reads `.consent`
to decide e.g. whether to fire MetaPixel, they'd ignore an active rejection.
The actual queue gate (in `AnalyticsConsentContext.requestConsent('reject')`
→ `disableQueue()`) still works correctly — only the advertised value is
wrong.
**Fix when:** Any new caller reads `.consent`. Either propagate the real
value from `consentAnalytics.consent` or document the field as
"undefined for logged-in users; check the queue gate".

### 5. Backfill migration runs three big `UPDATE`s without batching
**File:** `supabase/migrations/20260506000002_backfill_channel_group.sql`
**Why:** At ~150 rows it's a sub-second statement. At >1M rows the locks
during the run could drop ingest writes briefly. Spec accepted this trade-off
for the current scale.
**Fix when:** `analytics_session` exceeds ~500k rows before this branch
ships, OR if the migration ever needs to be re-applied on a much larger
table. Convert to batched PL/pgSQL loop with `LIMIT 50000`.

### 6. Header comments in `use-analytics-unified.ts` describe old architecture
**File:** `src/hooks/analytics/use-analytics-unified.ts:1-13`
**Why:** Cosmetic — the docstring still says "Detecção automática de
usuário logado/não logado" and references the old dual-routing architecture
that no longer exists. Update next time the file is touched.

### 7. `seller_profiles.profile_image_webp` only avatar source
**File:** `supabase/migrations/20260506000004_view_visitor_with_user.sql`
**Why:** Clients (`user_type = 'CLIENT'`) have no avatar source in the
schema, so the view's `user_avatar` is always null for them. `VisitorIdentity`
already falls back to initials, which is fine.
**Fix when:** A real avatar field is introduced for clients (e.g.,
`users.avatar_url` or a new `client_profiles` table).

## Nice-to-have — defer indefinitely unless triggered

### 8. Migration 20260506000004/5 has no down step
**Why:** Reversal requires `DROP VIEW v_visitor_with_user;` and reverting
the RPC bodies. The previous RPC definitions are recoverable from
`pg_get_functiondef` on the prior commit. Document in deploy runbook.

### 9. `useVisitorList` ILIKE search becomes slow without trigram index
**Why:** Acceptable today (visitor count low). Add
`CREATE INDEX ... USING gin (user_email gin_trgm_ops)` when search becomes
sluggish.

### 10. `set/getCurrentUserId` is module-level mutable state
**File:** `src/utils/collect/user-context.ts`
**Why:** Fine for SSR-less Vite SPA. Breaks if SSR/RSC is introduced. Add a
defensive comment if the project ever moves toward Next/Remix.

## What was fixed in-branch

| Issue | Status | Commit |
|---|---|---|
| Dual-write flag double-counted events | ✅ removed flag entirely | `87972f99` |
| RLS on `public.users` | ✅ confirmed `admin_select_users_for_sales` exists | (no change needed) |
| `useVisitorDetail` SELECT missing utm_term/content/gclid/fbclid | ✅ added | `7ec3c522` |
| Phase 4 build errors (formatter typing, type-only import, unused arg) | ✅ fixed | `85b41e86` |
