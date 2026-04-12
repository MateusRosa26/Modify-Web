# Analytics Data Governance Redesign — v3 (Final)

**Date:** 2026-04-04
**Status:** Final
**Revision:** v3 — incorpora revisao critica (v2) + revisao do dev senior + correcoes do Mateus
**Scope:** Full analytics pipeline — collection, aggregation, storage, querying, and data governance

---

## Problem Statement

The current analytics system has critical gaps:

1. **Mixed ID systems**: `analytics_events.seller_id` stores `auth.users.id`, while `orders.seller_id` and `products.seller_id` store `seller_profiles.id`. Every dashboard hook must use both IDs via `useSellerId()`. The tracking layer needs `seller-id-converter.ts` to translate between them, adding extra queries and silent failures.
2. **No aggregation pipeline**: `analytics_daily_metrics` stopped updating in Jan 2026 (80+ days stale). The dashboard queries raw events directly (40+ queries per load, all computed client-side).
3. **Raw events are ephemeral**: Only 329 events exist (8 days). Historical visit/funnel data is lost. Orders (56 rows, Jul 2025 — Mar 2026) survive because they're a separate table.
4. **Silent tracking failures**: Anonymous visitors couldn't track most event types (RLS too restrictive, fixed in migration 20260403000002). `convertSellerIdForAnalytics` fails for anonymous users (can't read `seller_profiles`). StorePage has fallback bug (`store.user_id || store.id`) mixing ID types.
5. **No automatic sale event creation**: There is no trigger creating analytics events from confirmed orders. If `trackSale()` isn't called in the frontend, the sale is invisible to analytics. This is a data integrity gap.
6. **Frontend does all computation**: 40+ parallel queries, thousands of rows grouped client-side on every dashboard load.

---

## Decision

**Approach: Pipeline Completo no Postgres + Edge Function para Insights**

- Daily aggregation and cleanup live inside PostgreSQL via `pg_cron` + SQL functions.
- Weekly insight generation lives in a Supabase Edge Function (TypeScript), triggered by **Vercel Cron** (NOT pg_net — see rationale in Insight Generation section).
- The frontend reads pre-computed metrics tables. Zero computation on the client.

**Canonical ID: `seller_profiles.id`**

All analytics tables use `seller_profiles.id` as the seller identifier. No more auth UID in analytics context.

**Rationale for building the full pipeline now:** The data volume is small today (329 events, 56 orders), which makes this the safest time to restructure. Migrating IDs, building aggregation, and setting up cleanup on a small dataset carries minimal risk. Doing this later with months/years of accumulated data would be significantly harder and riskier.

---

## Architecture

### Three-Layer Data Model

```
LAYER 1 — Raw Events (write-optimized, 90-day retention)
  analytics_events
  Purpose: Record every user action with full context
  Retention: 90 days, then deleted after aggregation is confirmed

LAYER 2 — Daily Metrics (read-optimized, permanent)
  analytics_daily_metrics
  analytics_product_metrics
  Purpose: Pre-computed aggregates, one row per seller/day (or product/day)
  Retention: Forever

LAYER 3 — Insights (read-optimized, rotating)
  analytics_insights
  Purpose: Actionable recommendations generated from metrics
  Retention: Regenerated weekly, expired ones cleaned up after 14 days
```

### Data Flow

```
COLLECTION (frontend + trigger)
  StorePage → trackStoreView(seller_profiles.id)
  ProductPage → trackProductView(seller_profiles.id)
  ProductCard → trackProductImpression(seller_profiles.id)
  CartContext → trackCartAdd(seller_profiles.id)
  CheckoutContext → trackCheckoutStep(seller_profiles.id)
  Order confirmed → trigger auto-creates sale event (seller_profiles.id)
       |
       v
  INSERT INTO analytics_events (seller_id = seller_profiles.id)

PROCESSING (pg_cron for SQL, Vercel Cron for Edge Function)
  03:00 UTC daily → aggregate_daily_metrics() [pg_cron, SQL function]
    - Reads analytics_events from previous 2 days (catches late inserts)
    - Reads orders from previous 2 days
    - Upserts analytics_daily_metrics (1 row per seller per day)
    - Upserts analytics_product_metrics (1 row per product per day)
    - UPSERT is idempotent — reprocessing D-2 corrects any late inserts

  04:00 UTC Mondays → Vercel Cron calls Edge Function [HTTP]
    - No pg_net dependency — Vercel handles scheduling, retry (3x), logging
    - Edge Function reads analytics_daily_metrics (last 90 days)
    - Computes trends, anomalies, recommendations (TypeScript logic)
    - Upserts analytics_insights
    - Cleans expired insights (> 14 days)

  05:00 UTC daily → cleanup_old_events() [pg_cron, SQL function]
    - Deletes analytics_events older than 90 days
    - Only runs AFTER confirming aggregation succeeded (checks analytics_job_log)
    - If no successful aggregation in last 36h → SKIP cleanup, log warning

READING (dashboard)
  use-dashboard-kpis     → 1-2 queries on daily_metrics
  use-dashboard-chart    → 1 query on daily_metrics
  use-dashboard-funnel   → 1 query on daily_metrics
  use-dashboard-behavior → 1 query on daily_metrics
  use-dashboard-products → 1 query on product_metrics
  use-dashboard-insights → 1 query on analytics_insights
  use-dashboard-customers→ query on orders (RFM needs row-level granularity)

MONITORING
  analytics_job_log → records every cron/edge execution with status and duration
  cron.job_run_details → pg_cron native execution history
```

---

## Database Schema Changes

### 1. analytics_events — ID Migration

**Current state:** `seller_id UUID` — no FK constraint exists (table was created outside migrations). Currently stores `auth.users.id`.

**After:** `seller_id UUID REFERENCES seller_profiles(id)` — stores `seller_profiles.id`.

Migration steps (all within a single transaction):
1. Backup: `CREATE TABLE _backup_analytics_events_ids AS SELECT id, seller_id as original_auth_uid FROM analytics_events`
2. Update existing rows via positive JOIN (safe — only matches auth UIDs):
   `UPDATE analytics_events ae SET seller_id = sp.id FROM seller_profiles sp WHERE sp.user_id = ae.seller_id`
3. Validate no orphans: `SELECT count(*) FROM analytics_events ae LEFT JOIN seller_profiles sp ON sp.id = ae.seller_id WHERE sp.id IS NULL` — must be 0, otherwise RAISE EXCEPTION
4. Add new FK constraint: `ALTER TABLE analytics_events ADD CONSTRAINT fk_analytics_events_seller FOREIGN KEY (seller_id) REFERENCES seller_profiles(id)`
5. Update RLS policies to match new ID semantics

### 2. analytics_daily_metrics — Schema Expansion + ID Migration

Table exists with 45 rows (Sep 2025 — Jan 2026). We ALTER to add missing columns and migrate seller_id.

Migration steps (same transaction as analytics_events):
1. Backup: `CREATE TABLE _backup_daily_metrics_ids AS SELECT id, seller_id as original_auth_uid FROM analytics_daily_metrics`
2. Update seller_id via positive JOIN: `UPDATE analytics_daily_metrics adm SET seller_id = sp.id FROM seller_profiles sp WHERE sp.user_id = adm.seller_id`
3. Validate no orphans (same pattern as analytics_events)
4. Add FK constraint to seller_profiles(id)
5. Add missing columns with DEFAULT 0
6. Remove non-analytics columns (`customer_rating`, `pending_balance`) if they exist — these are operational data, not analytics

Target schema after migration:

```sql
-- analytics_daily_metrics
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES seller_profiles(id),
  date DATE NOT NULL,

  -- Funnel metrics
  product_impressions INT DEFAULT 0,
  store_views INT DEFAULT 0,
  product_views INT DEFAULT 0,
  cart_adds INT DEFAULT 0,
  cart_removes INT DEFAULT 0,
  wishlist_adds INT DEFAULT 0,
  checkout_starts INT DEFAULT 0,
  order_reviews INT DEFAULT 0,
  sales_count INT DEFAULT 0,
  sales_revenue NUMERIC DEFAULT 0,

  -- Derived metrics
  avg_ticket NUMERIC DEFAULT 0,
  conversion_rate NUMERIC DEFAULT 0,

  -- Behavior metrics
  sessions_total INT DEFAULT 0,
  sessions_new INT DEFAULT 0,
  sessions_returning INT DEFAULT 0,
  device_mobile INT DEFAULT 0,
  device_desktop INT DEFAULT 0,
  device_tablet INT DEFAULT 0,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),

  UNIQUE(seller_id, date)
```

### 3. analytics_product_metrics — Add Columns + ID Migration

Table exists with 172 rows. Same ID migration + add missing columns.

Migration steps (same transaction):
1. Backup: `CREATE TABLE _backup_product_metrics_ids AS SELECT id, seller_id as original_auth_uid FROM analytics_product_metrics`
2. Update seller_id via positive JOIN: `UPDATE analytics_product_metrics apm SET seller_id = sp.id FROM seller_profiles sp WHERE sp.user_id = apm.seller_id`
3. Validate no orphans
4. Add FK constraint to seller_profiles(id)
5. Add missing columns: `impressions INT DEFAULT 0`, `cart_adds INT DEFAULT 0`

Target schema:

```sql
-- analytics_product_metrics
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES seller_profiles(id),
  product_id UUID NOT NULL REFERENCES products(id),
  date DATE NOT NULL,
  impressions INT DEFAULT 0,
  views INT DEFAULT 0,
  cart_adds INT DEFAULT 0,
  sales INT DEFAULT 0,
  revenue NUMERIC DEFAULT 0,
  conversion_rate NUMERIC DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),

  UNIQUE(seller_id, product_id, date)
```

### 4. analytics_insights — Already uses seller_profiles.id

Table already uses `seller_profiles.id` as seller_id. No ID migration needed. Schema stays as-is.

### 5. analytics_job_log — New Table

```sql
CREATE TABLE analytics_job_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name TEXT NOT NULL,
  ran_at TIMESTAMPTZ DEFAULT now(),
  rows_processed INT DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('success', 'error')),
  error_msg TEXT,
  duration_ms INT,
  metadata JSONB DEFAULT '{}'
);
```

RLS: service_role insert, admin-only select.

### 6. Remove Existing Trigger (Phase 2 — NOT Phase 1)

The `trigger_update_product_metrics` trigger (fires on analytics_events INSERT) should be dropped. Product metrics will be computed by the daily cron job instead.

**IMPORTANT:** This trigger must be removed in Phase 2 (simultaneous with new dashboard hooks), NOT in Phase 1. The old `use-dashboard-products` hook reads `analytics_product_metrics` directly — if the trigger is removed before the new hooks are deployed, product views stop updating and the dashboard shows stale data.

```sql
-- Execute in Phase 2 migration, NOT Phase 1
DROP TRIGGER IF EXISTS trigger_update_product_metrics ON analytics_events;
DROP FUNCTION IF EXISTS update_product_metrics_on_event();
```

### 7. New Trigger — Auto-create sale events from confirmed orders

Currently there is NO automatic creation of sale analytics events when an order is confirmed. Sales tracking depends entirely on the frontend calling `trackSale()`, which is fragile.

**Design considerations:**
- **Bulk INSERT instead of N+1 loop:** The trigger uses `INSERT ... SELECT` (1 statement for all items + 1 for the aggregate) instead of a FOR LOOP with N individual INSERTs. This keeps the trigger's impact on the order UPDATE transaction minimal, even for orders with many items.
- **Race condition protection:** A unique partial index on `(event_data->>'order_id', event_type)` prevents duplicate sale events from concurrent status changes (e.g., webhook duplicates). The trigger uses `ON CONFLICT DO NOTHING` instead of a non-atomic `IF EXISTS` guard.

```sql
-- Unique partial index for race condition protection
CREATE UNIQUE INDEX idx_analytics_sale_order_unique
ON analytics_events ((event_data->>'order_id'), event_type, (event_data->>'is_order_total'))
WHERE event_type = 'sale';

CREATE OR REPLACE FUNCTION create_sale_analytics_event()
RETURNS TRIGGER AS $$
BEGIN
  -- Only fire when order transitions to a success status
  IF NEW.status NOT IN ('PAYMENT_CONFIRMED', 'PAID') THEN
    RETURN NEW;
  END IF;

  -- Bulk insert: one event per order_item (single statement, not N+1 loop)
  INSERT INTO analytics_events (seller_id, event_type, product_id, event_data)
  SELECT
    NEW.seller_id,  -- already seller_profiles.id in orders table
    'sale',
    oi.product_id,
    jsonb_build_object(
      'order_id', NEW.id,
      'quantity', oi.quantity,
      'unit_price', oi.unit_price,
      'total', oi.total_price,
      'is_order_total', false
    )
  FROM order_items oi
  WHERE oi.order_id = NEW.id
  ON CONFLICT DO NOTHING;  -- Unique index prevents duplicates from concurrent triggers

  -- One aggregate event for the full order
  INSERT INTO analytics_events (seller_id, event_type, product_id, event_data)
  VALUES (
    NEW.seller_id,
    'sale',
    NULL,
    jsonb_build_object(
      'order_id', NEW.id,
      'total', NEW.total_amount,
      'payment_method', NEW.payment_method,
      'is_order_total', true
    )
  )
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Restrict function ownership and access
ALTER FUNCTION create_sale_analytics_event() OWNER TO postgres;
REVOKE ALL ON FUNCTION create_sale_analytics_event() FROM PUBLIC;

CREATE TRIGGER trg_order_sale_analytics
  AFTER UPDATE ON orders
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION create_sale_analytics_event();
```

**Performance:** 2 SQL statements total regardless of order size (1 bulk INSERT ... SELECT + 1 INSERT). No loops, no N+1.

This guarantees every confirmed order creates analytics events with the correct `seller_profiles.id`, regardless of whether the frontend tracks it.

---

## pg_cron Functions

### aggregate_daily_metrics()

Runs daily at 03:00 UTC. **Processes the previous 2 days** (D-2 and D-1) to catch late inserts from timezone differences or network latency. The UPSERT guarantees idempotency — reprocessing D-2 corrects any events inserted after the previous run.

```
Input: analytics_events WHERE created_at::date IN (CURRENT_DATE - 2, CURRENT_DATE - 1)
       orders WHERE created_at::date IN (CURRENT_DATE - 2, CURRENT_DATE - 1)

Logic:
  1. For each seller_id in the 2-day window's events:
     - Count each event_type (store_view, product_view, cart_add, etc.)
     - Extract device_type from event_data for device counts
     - Count unique session_ids for session metrics
       (FILTER WHERE event_data->>'session_id' IS NOT NULL — excludes non-consenting anon users)
     - Detect is_first_visit from event_data for new/returning split
  2. For each seller_id in the 2-day window's orders (SUCCESS_STATUSES):
     - Count orders for sales_count
     - Sum total_amount for sales_revenue
     - Calculate avg_ticket = revenue / count
  3. Calculate conversion_rate = sales_count / NULLIF(store_views, 0) * 100
  4. UPSERT into analytics_daily_metrics (ON CONFLICT seller_id, date DO UPDATE)

  5. For each (seller_id, product_id) in the 2-day window's events:
     - Count impressions, views, cart_adds per product
  6. For each (seller_id, product_id) in the 2-day window's orders (via order_items):
     - Count sales, sum revenue per product
  7. Calculate conversion_rate per product
  8. UPSERT into analytics_product_metrics

  9. Log result to analytics_job_log

Idempotent: running twice produces the same result (UPSERT with full recalculation).

Backfill support:
  SELECT aggregate_daily_metrics('2026-03-27'::date, '2026-04-03'::date);
```

### cleanup_old_events()

Runs daily at 05:00 UTC.

```
Logic:
  1. Check analytics_job_log: is there a successful aggregation in the last 36 hours?
     - Query: SELECT 1 FROM analytics_job_log
              WHERE job_name = 'aggregate_daily_metrics'
              AND status = 'success'
              AND ran_at > now() - interval '36 hours'
     - If NOT FOUND (includes empty table on first day) → SKIP cleanup,
       log to analytics_job_log with status='error',
       error_msg='Skipped: no recent successful aggregation found'
  2. DELETE FROM analytics_events WHERE created_at < now() - interval '90 days'
  3. Log deleted count to analytics_job_log
```

Safety: Only deletes data that has been successfully aggregated. The 2-hour gap after aggregation (03:00 → 05:00) plus the explicit success check prevents data loss. On day 1 (empty job_log), cleanup safely skips.

### Insight Generation — Edge Function via Vercel Cron (NOT pg_net)

Runs Mondays at 04:00 UTC, triggered by **Vercel Cron**, NOT pg_cron/pg_net.

**Why Edge Function instead of SQL:**
- The insight system has 584 lines of TypeScript with 7 specialized generators
- Complex business logic: trend comparison (30d vs 30d), benchmark evaluation, RFM analysis, seasonal patterns, priority ranking, deduplication
- TypeScript is the right language for conditional business logic — not SQL
- Existing code in `src/utils/insights/` can be adapted for the Edge Function
- Much easier to test, debug, and evolve than equivalent SQL

**Why Vercel Cron instead of pg_net:**
- `pg_net` has a 2-second default timeout — insight generation for multiple sellers will exceed this
- `pg_net` has no native retry — if the HTTP call fails, it fails silently with no log
- `pg_net` stores the `service_role_key` in `cron.job` table (security concern)
- `pg_net` is not set up in this project (no migrations or config found)
- Vercel Cron provides: 3 automatic retries, native logging in Vercel dashboard, `service_role_key` stored as env var (never in the database)

**How it works:**

```
Vercel Cron (04:00 UTC Monday, defined in vercel.json):
  → calls /api/cron/generate-insights (Next.js/Vercel API route)
  → API route validates CRON_SECRET header
  → API route calls Supabase Edge Function (or runs logic directly)
  → Uses SUPABASE_SERVICE_ROLE_KEY from env vars

Edge Function / API route logic:
  1. Query seller_profiles with sufficient data (>= 7 days of metrics)
  2. For each seller:
     a. Read analytics_daily_metrics (last 90 days)
     b. Read analytics_product_metrics (last 90 days)
     c. Read orders (for RFM data)
     d. Build analytics snapshot from pre-aggregated data (few queries, fast)
     e. Run insight generators (adapted from existing src/utils/insights/)
     f. Upsert into analytics_insights
  3. Delete expired insights (expires_at < now())
  4. Log to analytics_job_log
```

**Vercel Cron config:**

```jsonc
// vercel.json (add to existing config)
{
  "crons": [{
    "path": "/api/cron/generate-insights",
    "schedule": "0 4 * * 1"
  }]
}
```

**API route skeleton:**

```typescript
// api/cron/generate-insights.ts (or pages/api/cron/generate-insights.ts)
export default async function handler(req, res) {
  // Vercel Cron sends this header for authentication
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).end();
  }

  const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY  // env var, never in DB
  );

  // ... insight generation logic (adapted from src/utils/insights/)
  // ... log to analytics_job_log

  return res.status(200).json({ success: true, sellersProcessed: count });
}
```

**Key advantage:** If the Edge Function fails, Vercel retries 3 times. If all retries fail, it's visible in the Vercel dashboard logs — not silently lost like pg_net failures. The `service_role_key` never touches the database.

---

## Frontend Changes

### Tracking (Write Path)

| File | Change |
|------|--------|
| `use-analytics.ts` | Remove CLIENT/SELLER distinction for seller_id. Accept `seller_profiles.id` directly from caller. Remove `convertSellerIdForAnalytics` calls and fallback to `user.id`. Simplify: every tracking call receives seller_profiles.id, period. |
| `AnalyticsConsentContext.tsx` | Same: receive seller_profiles.id from component, pass through to INSERT. No conversion needed. |
| `seller-id-converter.ts` | **Delete entirely.** No longer needed. |
| `use-product-impression.ts` | Remove `convertSellerIdForAnalytics` import and call. Accept and pass `sellerProfileId` directly. |
| `StorePage.tsx` | **Fix bug:** Replace `store.user_id \|\| store.id` with just `store.id` (already seller_profiles.id). |
| `ProductDetailsPage.tsx` | Pass `product.seller_id` directly (already seller_profiles.id). Remove conversion logic. |
| `CartContext.tsx` | Remove `getSellerIdFromProduct` helper that queries seller_profiles for user_id. Instead get seller_profiles.id directly from product.seller_id (already available in cart items). |
| `CheckoutContext.tsx` | Same simplification as CartContext. |
| `CheckoutReviewStep.tsx` | Same simplification. |

**Net effect:** Every tracking call site becomes simpler. No more 2-step lookups (product → seller_profile → user_id). Just pass `seller_profiles.id` which is already available from the data being rendered.

### Dashboard (Read Path)

**Hooks rewritten to read from metrics tables:**

| Hook | Before | After |
|------|--------|-------|
| `use-dashboard-kpis` | 11 queries on raw events + orders, client aggregation | 2 queries: current + previous period SUM from daily_metrics |
| `use-dashboard-chart` | 2-4 queries, client-side day/week grouping | 1 query: SELECT date, columns FROM daily_metrics |
| `use-dashboard-funnel` | 6 count queries on raw events | 1 query: SUM of funnel columns from daily_metrics |
| `use-dashboard-behavior` | 1 query returning 400+ rows, iterate client-side | 1 query: SUM of behavior columns from daily_metrics |
| `use-dashboard-products` | 5+ queries + per-product loop | 1 query: product_metrics grouped by product_id |
| `use-dashboard-insights` | 15 queries + full insight generation on frontend | 1 query: SELECT from analytics_insights WHERE is_read = false |

**Hooks unchanged:**

| Hook | Reason |
|------|--------|
| `use-dashboard-customers` | RFM segmentation needs individual order rows. Cannot pre-aggregate without losing per-customer granularity. |
| `use-dashboard-operations` | Reads products, inventory, order statuses. Operational data, not analytics. |
| `use-dashboard-coupons` | Reads coupon_campaigns. Separate domain. |

**`useSellerId` simplified:**

Returns only `sellerProfileId` (from seller_profiles query). The `sellerId` (auth uid) field is removed from the hook's return. All consumers use `sellerProfileId` exclusively.

### Files to Delete

| File | Reason |
|------|--------|
| `src/utils/analytics/seller-id-converter.ts` | No longer needed — no ID conversion anywhere |
| `src/utils/insights/generate-insights.ts` | Logic moves to Edge Function |
| `src/utils/insights/funnel-rates.ts` | Logic moves to Edge Function |
| `src/utils/insights/generate-funnel-insights.ts` | Logic moves to Edge Function |
| `src/utils/insights/generate-catalog-insights.ts` | Logic moves to Edge Function |
| `src/utils/insights/generate-compound-insights.ts` | Logic moves to Edge Function |
| `src/utils/insights/generate-temporal-insights.ts` | Logic moves to Edge Function |
| `src/utils/insights/generate-product-insights.ts` | Logic moves to Edge Function |
| `src/utils/insights/generate-rating-insights.ts` | Logic moves to Edge Function |
| `src/utils/insights/generate-segmentation-insights.ts` | Logic moves to Edge Function |
| `src/utils/insights/prioritize.ts` | Logic moves to Edge Function |
| `src/utils/insights/previous-period.ts` | Logic moves to Edge Function |
| `src/utils/insights/catalog-data.ts` | Logic moves to Edge Function |
| `src/utils/insights/cycle.ts` | Logic moves to Edge Function |
| `src/utils/insights/localStorage.ts` | No longer needed — insights come from DB, not generated client-side |
| `src/utils/insights/benchmarks.ts` | Duplicated in constants.ts — Edge Function uses its own copy |

**Note:** The insight generation code is NOT discarded — it's adapted and moved into the Edge Function. The business logic stays the same, just runs server-side.

---

## RLS Policies

### analytics_events

```sql
-- Sellers read own events
CREATE POLICY seller_select ON analytics_events FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

-- Authenticated users insert events (buyers tracking on seller stores)
CREATE POLICY authenticated_insert ON analytics_events FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Anonymous insert (restricted event types for non-logged-in visitors)
CREATE POLICY anon_insert ON analytics_events FOR INSERT
  WITH CHECK (
    auth.uid() IS NULL
    AND event_type IN (
      'product_view', 'store_view', 'product_impression',
      'cart_add', 'cart_remove', 'wishlist_add', 'wishlist_remove',
      'checkout_start', 'checkout_step', 'search', 'filter_applied'
    )
  );

-- Admin reads all
CREATE POLICY admin_select ON analytics_events FOR SELECT
  USING (is_admin());
```

### analytics_daily_metrics / analytics_product_metrics

```sql
-- Sellers read own metrics
CREATE POLICY seller_select ON [table] FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

-- No INSERT/UPDATE policy for authenticated/anon roles
-- Only pg_cron (runs as postgres superuser) writes to these tables
```

### analytics_insights

```sql
-- Sellers read own insights
CREATE POLICY seller_select ON analytics_insights FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

-- Sellers mark insights as read
CREATE POLICY seller_update ON analytics_insights FOR UPDATE
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

-- Sellers dismiss insights
CREATE POLICY seller_delete ON analytics_insights FOR DELETE
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

-- Edge Function writes via service_role (bypasses RLS)
```

### analytics_job_log

```sql
-- Admin-only read
CREATE POLICY admin_select ON analytics_job_log FOR SELECT
  USING (is_admin());

-- pg_cron and Edge Functions write via superuser/service_role (bypass RLS)
```

---

## LGPD Compliance

| Requirement | How we comply |
|-------------|---------------|
| **Data minimization** | Raw events (with session_id, device) expire in 90 days. Aggregated metrics contain no personal data. |
| **Consent** | `consent_given` and `consent_timestamp` fields on raw events. Respected during collection. Anonymous tracking limited to non-identifying event types. |
| **Right to erasure** | Raw events can be deleted per user. Aggregated metrics don't identify individuals. |
| **Data portability** | Raw events within retention period can be exported per user. |
| **Purpose limitation** | Events used only for seller analytics. No cross-seller profiling. |

---

## Backfill Strategy

Executed BEFORE deploying new frontend hooks. All steps run in a **single Supabase migration** (implicit transaction). Must be tested on a **Supabase branch** before production.

### Pre-migration: Snapshot

```sql
-- Run BEFORE migration to compare after
SELECT 'analytics_events' as tbl, count(*) as rows, count(DISTINCT seller_id) as sellers FROM analytics_events
UNION ALL SELECT 'daily_metrics', count(*), count(DISTINCT seller_id) FROM analytics_daily_metrics
UNION ALL SELECT 'product_metrics', count(*), count(DISTINCT seller_id) FROM analytics_product_metrics;
-- Save this output for comparison
```

### Step 1: Backup original IDs

```sql
CREATE TABLE _backup_analytics_events_ids AS SELECT id, seller_id as original_auth_uid FROM analytics_events;
CREATE TABLE _backup_daily_metrics_ids AS SELECT id, seller_id as original_auth_uid FROM analytics_daily_metrics;
CREATE TABLE _backup_product_metrics_ids AS SELECT id, seller_id as original_auth_uid FROM analytics_product_metrics;
```

### Step 2: Migrate IDs via positive JOIN

```sql
-- Uses positive JOIN: sp.user_id = ae.seller_id
-- If seller_id is already a seller_profiles.id, the JOIN finds no match → row is unchanged
-- Safe and simple — no need for NOT IN exclusion heuristic

UPDATE analytics_events ae
SET seller_id = sp.id
FROM seller_profiles sp
WHERE sp.user_id = ae.seller_id;

UPDATE analytics_daily_metrics adm
SET seller_id = sp.id
FROM seller_profiles sp
WHERE sp.user_id = adm.seller_id;

UPDATE analytics_product_metrics apm
SET seller_id = sp.id
FROM seller_profiles sp
WHERE sp.user_id = apm.seller_id;

-- analytics_insights: already uses seller_profiles.id, skip
```

### Step 3: Validate — no orphans

```sql
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM analytics_events ae
    LEFT JOIN seller_profiles sp ON sp.id = ae.seller_id
    WHERE sp.id IS NULL
  ) THEN
    RAISE EXCEPTION 'MIGRATION ABORTED: orphan seller_ids in analytics_events';
  END IF;

  IF EXISTS (
    SELECT 1 FROM analytics_daily_metrics adm
    LEFT JOIN seller_profiles sp ON sp.id = adm.seller_id
    WHERE sp.id IS NULL
  ) THEN
    RAISE EXCEPTION 'MIGRATION ABORTED: orphan seller_ids in analytics_daily_metrics';
  END IF;

  IF EXISTS (
    SELECT 1 FROM analytics_product_metrics apm
    LEFT JOIN seller_profiles sp ON sp.id = apm.seller_id
    WHERE sp.id IS NULL
  ) THEN
    RAISE EXCEPTION 'MIGRATION ABORTED: orphan seller_ids in analytics_product_metrics';
  END IF;
END $$;
-- If any RAISE fires, the entire migration transaction rolls back (including backups and updates)
```

### Step 4: Add FK constraints

```sql
ALTER TABLE analytics_events
  ADD CONSTRAINT fk_analytics_events_seller
  FOREIGN KEY (seller_id) REFERENCES seller_profiles(id);

ALTER TABLE analytics_daily_metrics
  ADD CONSTRAINT fk_daily_metrics_seller
  FOREIGN KEY (seller_id) REFERENCES seller_profiles(id);

ALTER TABLE analytics_product_metrics
  ADD CONSTRAINT fk_product_metrics_seller
  FOREIGN KEY (seller_id) REFERENCES seller_profiles(id);
```

### Step 5: Aggregate existing events into metrics

```sql
SELECT aggregate_daily_metrics('2026-03-27'::date, CURRENT_DATE);
-- Populates daily_metrics for the 8 days of raw events
```

### Step 6: Backfill sales-only metrics from orders (Jan-Mar 2026 gap)

```sql
-- For the period where raw events don't exist but orders do
-- Insert daily_metrics rows with only sales data (visit metrics = 0)
INSERT INTO analytics_daily_metrics (seller_id, date, sales_count, sales_revenue, avg_ticket)
SELECT
  o.seller_id,
  o.created_at::date,
  COUNT(*),
  SUM(o.total_amount),
  AVG(o.total_amount)
FROM orders o
WHERE o.status IN ('PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED')
  AND o.created_at::date < '2026-03-27'  -- before raw events exist
  AND o.created_at::date NOT IN (SELECT date FROM analytics_daily_metrics WHERE seller_id = o.seller_id)
GROUP BY o.seller_id, o.created_at::date
ON CONFLICT (seller_id, date) DO UPDATE SET
  sales_count = EXCLUDED.sales_count,
  sales_revenue = EXCLUDED.sales_revenue,
  avg_ticket = EXCLUDED.avg_ticket;
```

### Step 7: Post-migration verification

```sql
-- Comprehensive check: all seller_ids valid, counts match, FKs active
SELECT 'analytics_events' as tbl, count(*) as total,
  count(*) FILTER (WHERE seller_id IN (SELECT id FROM seller_profiles)) as valid_ids,
  count(*) FILTER (WHERE seller_id NOT IN (SELECT id FROM seller_profiles)) as orphans
FROM analytics_events
UNION ALL
SELECT 'daily_metrics', count(*),
  count(*) FILTER (WHERE seller_id IN (SELECT id FROM seller_profiles)),
  count(*) FILTER (WHERE seller_id NOT IN (SELECT id FROM seller_profiles))
FROM analytics_daily_metrics
UNION ALL
SELECT 'product_metrics', count(*),
  count(*) FILTER (WHERE seller_id IN (SELECT id FROM seller_profiles)),
  count(*) FILTER (WHERE seller_id NOT IN (SELECT id FROM seller_profiles))
FROM analytics_product_metrics;
-- All orphans must be 0

-- FK constraints active
SELECT conname, conrelid::regclass FROM pg_constraint
WHERE conname LIKE 'fk_%_seller' AND contype = 'f';
-- Expected: 3 rows

-- Metrics populated
SELECT count(*) FROM analytics_daily_metrics;
-- Expected: > 45 (original + newly aggregated + backfilled from orders)
```

### Rollback (if needed)

```sql
-- Restore original IDs from backup tables
UPDATE analytics_events ae SET seller_id = b.original_auth_uid
FROM _backup_analytics_events_ids b WHERE b.id = ae.id;

UPDATE analytics_daily_metrics adm SET seller_id = b.original_auth_uid
FROM _backup_daily_metrics_ids b WHERE b.id = adm.id;

UPDATE analytics_product_metrics apm SET seller_id = b.original_auth_uid
FROM _backup_product_metrics_ids b WHERE b.id = apm.id;

-- Remove FK constraints
ALTER TABLE analytics_events DROP CONSTRAINT IF EXISTS fk_analytics_events_seller;
ALTER TABLE analytics_daily_metrics DROP CONSTRAINT IF EXISTS fk_daily_metrics_seller;
ALTER TABLE analytics_product_metrics DROP CONSTRAINT IF EXISTS fk_product_metrics_seller;

-- Cleanup backup tables (after confirming rollback is complete)
-- DROP TABLE _backup_analytics_events_ids;
-- DROP TABLE _backup_daily_metrics_ids;
-- DROP TABLE _backup_product_metrics_ids;
```

**Result:** Dashboard shows data from Sep 2025 to today. Sep 2025 — Jan 2026: existing daily_metrics (preserved). Jan — Mar 2026: sales/revenue only from orders (no visit data). Mar 2026 — today: full metrics from raw events.

---

## Deploy Sequence

Critical: the order of operations prevents data gaps or dashboard breakage.

**IMPORTANT: Phase 1 (DB migration) and Phase 2+3 (frontend) MUST deploy together.**
After the ID migration, `analytics_events.seller_id` contains `seller_profiles.id`. The old frontend queries by `auth.uid()` → returns 0 results. There is no way to keep the old frontend working after the ID migration. This is by design — the migration window is < 5 minutes (546 rows total), and the Vercel deploy is near-instant.

```
PREPARATION (before any deploy):
  0. Confirmar que o backup diário do Supabase completou (verificar no dashboard)
  1. Run pre-migration snapshot (SELECT counts for comparison)

Phase 1: DATABASE
  2. Create analytics_job_log table
  3. Create aggregate_daily_metrics() function
  4. Create cleanup_old_events() function
  5. Create unique partial index for sale deduplication (idx_analytics_sale_order_unique)
  6. Create index on seller_profiles(user_id) if not exists
  7. Run ID migration (backfill steps 1-4: backup → migrate → validate → FK)
  8. Run aggregation backfill (steps 5-6: aggregate events + backfill orders)
  9. Run post-migration verification (step 7)
  10. Create trg_order_sale_analytics trigger
  11. Schedule pg_cron jobs (AFTER backfill is verified)
  → trigger_update_product_metrics is KEPT for now (still needed by old hooks)

Phase 2: FRONTEND — TRACKING + DASHBOARD (deploy SIMULTANEOUSLY with Phase 1)
  12. Update all tracking call sites to pass seller_profiles.id directly
  13. Delete seller-id-converter.ts
  14. Fix StorePage bug
  15. Simplify CartContext, CheckoutContext, CheckoutReviewStep
  16. Rewrite dashboard hooks to read from metrics tables
  17. Simplify useSellerId (remove auth UID field)
  18. Delete frontend insight generation files (moved to Edge Function)
  19. Remove trigger_update_product_metrics (safe now — new hooks don't depend on it)
  → Frontend and database are now in sync

Phase 3: EDGE FUNCTION + VERCEL CRON
  20. Deploy Edge Function / API route for insight generation
  21. Add Vercel Cron config to vercel.json
  22. Test manually: invoke the endpoint, verify insights are generated
  → Insight pipeline is live

Phase 4: CLEANUP + VERIFICATION
  23. Update RLS policies to final state
  24. Remove any remaining references to auth UID in analytics context
  25. Run full verification (all tables, all hooks, all tracking paths)
  26. Drop backup tables after 7 days of stable operation:
      DROP TABLE _backup_analytics_events_ids;
      DROP TABLE _backup_daily_metrics_ids;
      DROP TABLE _backup_product_metrics_ids;
```

### Rollback Plan (per phase)

```
Phase 1 + 2 Rollback (must be done together):
  1. Revert frontend deploy (git revert, Vercel instant rollback)
  2. Restore original IDs from backup tables (see Backfill > Rollback section)
  3. Drop new FK constraints
  4. Drop trg_order_sale_analytics trigger
  5. Unschedule pg_cron jobs: SELECT cron.unschedule('aggregate-daily-metrics');
                              SELECT cron.unschedule('cleanup-old-events');
  6. Re-create trigger_update_product_metrics if it was already removed
  → System returns to pre-migration state

Phase 3 Rollback:
  Remove Vercel Cron from vercel.json + remove API route
  Insights stop generating but dashboard still works (shows existing insights)

Phase 4 Rollback:
  Not needed — cleanup steps are non-destructive
```

**Note:** Phase 1 and Phase 2 do NOT have independent rollbacks. If the database migration succeeds but the frontend deploy fails, you must rollback BOTH. This is acceptable because:
- The migration is 546 rows (< 1 second)
- The Vercel deploy is near-instant
- Backup tables allow full reversal

---

## Monitoring

### analytics_job_log (custom — business metrics)

Every cron function and Edge Function logs:
- `job_name`: 'aggregate_daily_metrics', 'generate_weekly_insights', 'cleanup_old_events'
- `ran_at`: Execution timestamp
- `rows_processed`: Number of rows written/deleted
- `status`: 'success' or 'error'
- `error_msg`: Error details if failed
- `duration_ms`: Execution time

### pg_cron native monitoring (infrastructure)

```sql
SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 20;
```

Use `cron.job_run_details` to check if jobs ran at all. Use `analytics_job_log` for business-level metrics (rows processed, custom errors).

### Vercel Cron monitoring (insight generation)

Insight generation runs via Vercel Cron → visible in Vercel dashboard under Functions > Cron. Vercel provides:
- Execution logs (stdout/stderr)
- Success/failure status per invocation
- Retry history (3 automatic retries on failure)

### Dashboard health indicator

The dashboard shows a subtle indicator if the last successful aggregation is stale (> 36 hours). This prevents the "stale for 80 days without anyone noticing" scenario that happened before.

Implementation: query `analytics_job_log WHERE job_name = 'aggregate_daily_metrics' AND status = 'success' ORDER BY ran_at DESC LIMIT 1`. If `ran_at < now() - interval '36 hours'`, show warning.

---

## Performance Indexes

```sql
-- RLS subquery optimization: every SELECT policy does
-- (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
-- This index ensures it's an instant lookup, not a scan
CREATE INDEX IF NOT EXISTS idx_seller_profiles_user_id ON seller_profiles(user_id);
```

---

## Testing Strategy

### Execução direta em produção (sem staging)

O plano Supabase atual não inclui branching. A migração roda diretamente em produção com as seguintes garantias:

1. **Transação única:** Toda a migração (backup, UPDATE, validação, FK) roda numa única migration SQL do Supabase. Se qualquer step falhar (incluindo os `RAISE EXCEPTION` de validação), tudo faz rollback automaticamente — nenhuma tabela é alterada.
2. **Validação automática:** O bloco `DO $$` com `RAISE EXCEPTION` aborta a transação se encontrar orphans. Não depende de verificação humana.
3. **Backup de IDs:** Tabelas `_backup_*` são criadas DENTRO da mesma transação. Se a transação falhar, os backups também somem (estado limpo). Se a transação passar, os backups existem para rollback manual.
4. **Rollback SQL pronto:** Seção "Backfill > Rollback" tem SQL exato para reverter cada tabela.
5. **Timing:** Executar a migração **logo após o backup diário automático do Supabase** (backups rodam de madrugada UTC). Assim, se algo catastrófico acontecer fora do escopo da migração, o snapshot diário do Point-in-Time Recovery do Supabase existe como último recurso.
6. **Janela de execução:** A migração processa 546 rows — estimativa < 1 segundo. Risco de lock ou timeout é negligível.

### Trigger testing (sem orders de teste)

Testar com um pedido real já confirmado (o trigger tem guard de idempotência, seguro pra re-executar):

```sql
-- 1. Verificar estado atual
SELECT count(*) FROM analytics_events WHERE event_type = 'sale';

-- 2. Pegar um order_id real com status confirmado
SELECT id, status, seller_id FROM orders WHERE status = 'PAYMENT_CONFIRMED' LIMIT 1;

-- 3. Forçar o trigger mudando status temporariamente e voltando
-- (usa um status intermediário pra disparar o WHEN clause)
UPDATE orders SET status = 'PENDING' WHERE id = '<order-id>';
UPDATE orders SET status = 'PAYMENT_CONFIRMED' WHERE id = '<order-id>';

-- 4. Verificar que eventos foram criados
SELECT * FROM analytics_events WHERE event_data->>'order_id' = '<order-id>';
-- Deve mostrar N+1 rows (N items + 1 agregado)

-- 5. Verificar idempotência: rodar de novo
UPDATE orders SET status = 'PENDING' WHERE id = '<order-id>';
UPDATE orders SET status = 'PAYMENT_CONFIRMED' WHERE id = '<order-id>';
-- NÃO deve criar duplicatas (ON CONFLICT DO NOTHING)
SELECT count(*) FROM analytics_events WHERE event_data->>'order_id' = '<order-id>';
-- Mesmo count de antes
```

### Edge Function / Vercel Cron testing

1. Local: `supabase functions serve generate-insights` or run API route locally
2. Staging: `curl -X POST /api/cron/generate-insights -H "Authorization: Bearer $CRON_SECRET"`
3. Verify: `SELECT count(*) FROM analytics_insights WHERE created_at > now() - interval '1 hour'`

### Post-deploy validation

After deploying all phases, verify end-to-end:
1. Open a product page → check analytics_events for product_view with seller_profiles.id
2. Open the dashboard → verify KPIs show non-zero data
3. Check `analytics_job_log` after 03:00 UTC for successful aggregation
4. Check Vercel dashboard for cron execution after Monday 04:00 UTC

---

## Out of Scope

- Real-time analytics (WebSocket/live updates) — not needed at current scale
- Cross-seller benchmarking — future feature, separate spec
- A/B testing framework — separate concern
- Admin analytics dashboard — separate spec
- Export/download of analytics data — future feature
- Custom date range picker — deferred to v2
- Search term analytics — deferred (low traffic)
- PostHog integration — deferred (hybrid approach later)
