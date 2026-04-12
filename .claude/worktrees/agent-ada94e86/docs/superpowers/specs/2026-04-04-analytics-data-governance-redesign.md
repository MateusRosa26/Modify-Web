# Analytics Data Governance Redesign

**Date:** 2026-04-04
**Status:** Approved
**Scope:** Full analytics pipeline — collection, aggregation, storage, querying, and data governance

---

## Problem Statement

The current analytics system has critical gaps:

1. **Mixed ID systems**: `analytics_events.seller_id` stores `auth.users.id`, while `orders.seller_id` stores `seller_profiles.id`. Every dashboard hook maps between them manually.
2. **No aggregation pipeline**: `analytics_daily_metrics` stopped updating in Jan 2026 (80+ days stale). The dashboard queries raw events directly (40+ queries per load, all computed client-side).
3. **Raw events are ephemeral**: Only 329 events exist (8 days). Historical visit/funnel data is lost. Orders (56 rows, Jul 2025 — Mar 2026) survive because they're a separate table.
4. **Silent tracking failures**: Anonymous visitors couldn't track most event types (RLS too restrictive). `convertSellerIdForAnalytics` failed for anonymous users (couldn't read `users` table). Product impressions rejected by check constraint.
5. **Frontend does all computation**: 40+ parallel queries, thousands of rows grouped client-side on every dashboard load.

## Decision

**Approach: Pipeline Completo no Postgres**

All aggregation lives inside PostgreSQL via `pg_cron` + SQL functions. The frontend reads pre-computed metrics tables. Zero computation on the client.

**Canonical ID: `seller_profiles.id`**

All analytics tables use `seller_profiles.id` as the seller identifier. No more auth UID in analytics context.

---

## Architecture

### Three-Layer Data Model

```
LAYER 1 — Raw Events (write-optimized, 90-day retention)
  analytics_events
  Purpose: Record every user action with full context
  Retention: 90 days, then deleted after aggregation

LAYER 2 — Daily Metrics (read-optimized, permanent)
  analytics_daily_metrics
  analytics_product_metrics
  Purpose: Pre-computed aggregates, one row per seller/day (or product/day)
  Retention: Forever

LAYER 3 — Insights (read-optimized, rotating)
  analytics_insights
  Purpose: Actionable recommendations generated from metrics
  Retention: Regenerated weekly, expired ones cleaned up
```

### Data Flow

```
COLLECTION (frontend)
  StorePage → trackStoreView(seller_profiles.id)
  ProductPage → trackProductView(seller_profiles.id)
  ProductCard → trackProductImpression(seller_profiles.id)
  CartContext → trackCartAdd(seller_profiles.id)
  CheckoutContext → trackCheckoutStep(seller_profiles.id)
       ↓
  INSERT INTO analytics_events (seller_id = seller_profiles.id)

PROCESSING (pg_cron, runs in database)
  03:00 UTC daily → aggregate_daily_metrics()
    - Reads analytics_events from previous day
    - Reads orders from previous day
    - Upserts analytics_daily_metrics (1 row per seller per day)
    - Upserts analytics_product_metrics (1 row per product per day)

  04:00 UTC Mondays → generate_weekly_insights()
    - Reads analytics_daily_metrics (last 90 days)
    - Computes trends, anomalies, recommendations
    - Upserts analytics_insights
    - Cleans expired insights

  05:00 UTC daily → cleanup_old_events()
    - Deletes analytics_events older than 90 days

READING (dashboard)
  use-dashboard-kpis     → 1 query on daily_metrics
  use-dashboard-chart    → 1 query on daily_metrics
  use-dashboard-funnel   → 1 query on daily_metrics
  use-dashboard-behavior → 1 query on daily_metrics
  use-dashboard-products → 1 query on product_metrics
  use-dashboard-insights → 1 query on analytics_insights
  use-dashboard-customers→ query on orders (RFM needs row-level granularity)

MONITORING
  analytics_job_log → records every cron execution with status and duration
```

---

## Database Schema Changes

### 1. analytics_events — ID Migration

**Before:** `seller_id UUID REFERENCES auth.users(id)`
**After:** `seller_id UUID REFERENCES seller_profiles(id)`

Migration steps:
1. Drop existing FK constraint
2. Update existing rows: `SET seller_id = sp.id FROM seller_profiles sp WHERE sp.user_id = analytics_events.seller_id`
3. Add new FK constraint to `seller_profiles(id)`
4. Update RLS policies

### 2. analytics_daily_metrics — Schema Expansion

Table already exists with 45 rows. We ALTER it to add missing columns (new columns default to 0 for existing rows). The full target schema:

```sql
-- Target schema (ALTER TABLE to add missing columns, not DROP+CREATE)
-- analytics_daily_metrics (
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
);
```

The existing 45 rows (Sep 2025 — Jan 2026) will be preserved. New columns that don't exist in old rows default to 0.

### 3. analytics_product_metrics — Schema Confirmation

Table already exists with 172 rows. We ALTER to add missing columns (impressions, cart_adds). Target schema:

```sql
-- Target schema (ALTER TABLE for missing columns)
-- analytics_product_metrics (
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
);
```

### 4. analytics_job_log — New Table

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

### 5. Remove Existing Trigger

The `update_product_metrics_on_event` trigger (if exists) should be dropped. Product metrics are now computed by the daily cron job, not on each INSERT.

---

## pg_cron Functions

### aggregate_daily_metrics()

Runs daily at 03:00 UTC. Processes the previous day.

```
Input: analytics_events WHERE date = yesterday
       orders WHERE created_at::date = yesterday

Logic:
  1. For each seller_id in yesterday's events:
     - Count each event_type (store_view, product_view, cart_add, etc.)
     - Extract device_type from event_data for device counts
     - Count unique session_ids for session metrics
     - Detect is_first_visit for new/returning split
  2. For each seller_id in yesterday's orders:
     - Count orders with SUCCESS_STATUSES
     - Sum total_amount for revenue
     - Calculate avg_ticket
  3. Calculate conversion_rate = sales_count / store_views * 100
  4. UPSERT into analytics_daily_metrics (ON CONFLICT seller_id, date DO UPDATE)

  5. For each (seller_id, product_id) in yesterday's events:
     - Count impressions, views, cart_adds per product
  6. For each (seller_id, product_id) in yesterday's orders (via order_items):
     - Count sales, sum revenue per product
  7. Calculate conversion_rate per product
  8. UPSERT into analytics_product_metrics

  9. Log result to analytics_job_log
```

Idempotent: running twice produces the same result.

Can be called with a custom date range for backfill:
`SELECT aggregate_daily_metrics('2026-03-27'::date, '2026-04-03'::date);`

### generate_weekly_insights()

Runs Mondays at 04:00 UTC.

```
Input: analytics_daily_metrics (last 90 days)
       analytics_product_metrics (last 90 days)

Logic:
  1. For each seller with sufficient data (>= 7 days of metrics):
     - Compare current 30d vs previous 30d
     - Detect trends: revenue, conversion, traffic
     - Identify at-risk patterns: declining views, rising cart abandonment
     - Identify opportunities: growing products, untapped segments
  2. Generate insight records with:
     - insight_type, title, description (pt-BR)
     - priority (high/medium/low)
     - category (funnel/revenue/product/customer)
     - action suggestion
     - expiration (7 days)
  3. Delete expired insights (expires_at < now())
  4. Insert new insights
  5. Log to analytics_job_log
```

Insight types (from existing `src/utils/insights/`):
- revenue_trend, conversion_trend, traffic_trend
- top_product, declining_product
- high_cart_abandonment
- at_risk_customers_growing
- low_avg_ticket, high_avg_ticket
- catalog_freshness

### cleanup_old_events()

Runs daily at 05:00 UTC.

```
Logic:
  1. DELETE FROM analytics_events WHERE created_at < now() - interval '90 days'
  2. Log deleted count to analytics_job_log
```

Safe because aggregate_daily_metrics() runs 2 hours earlier.

---

## Frontend Changes

### Tracking (Write Path)

| File | Change |
|------|--------|
| `use-analytics.ts` | Remove CLIENT/SELLER distinction for seller_id. Accept seller_profiles.id directly from caller. Remove the `convertSellerIdForAnalytics` call and the fallback to `user.id`. |
| `AnalyticsConsentContext.tsx` | Same: receive seller_profiles.id from component, pass through to INSERT. |
| `seller-id-converter.ts` | Delete entirely. No longer needed. |
| `use-product-impression.ts` | Pass `sellerProfileId` directly. Remove `convertSellerIdForAnalytics` import and call. |
| `StorePage.tsx` | Pass `store.id` (already seller_profiles.id) instead of `store.user_id \|\| store.id`. |
| `ProductDetailsPage.tsx` | Pass `product.seller_id` directly (already seller_profiles.id). Remove conversion logic. |

### Dashboard (Read Path)

**Hooks rewritten to read from metrics tables:**

| Hook | Before | After |
|------|--------|-------|
| `use-dashboard-kpis` | 11 queries, client-side aggregation | 2 queries: current period + previous period from daily_metrics |
| `use-dashboard-chart` | 2-4 queries, client-side day/week grouping | 1 query: SELECT date, [columns] FROM daily_metrics |
| `use-dashboard-funnel` | 6 count queries | 1 query: SUM of funnel columns from daily_metrics |
| `use-dashboard-behavior` | 1 query returning 400+ rows, iterate client-side | 1 query: SUM of behavior columns from daily_metrics. Peak days: query daily_metrics grouped by day-of-week |
| `use-dashboard-products` | 5 queries + product loop | 1 query: product_metrics grouped by product_id |
| `use-dashboard-insights` | 15 queries + full insight generation | 1 query: SELECT from analytics_insights WHERE is_read = false |

**Hooks unchanged:**

| Hook | Reason |
|------|--------|
| `use-dashboard-customers` | RFM segmentation needs individual order rows (user_id, date, amount). Cannot pre-aggregate without losing per-customer granularity. |
| `use-dashboard-operations` | Reads products, inventory, order statuses. Operational data, not analytics. |
| `use-dashboard-coupons` | Reads coupon_campaigns. Separate domain. |

**`useSellerId` simplified:**

Returns only `sellerProfileId` (from seller_profiles query). The `sellerId` (auth uid) field is removed from the analytics context. The hook keeps its own unique query key to avoid the collision bug.

### Constants & Utilities

| File | Change |
|------|--------|
| `hooks/dashboard/constants.ts` | No changes needed (benchmarks, segments, presets stay). |
| `utils/insights/generate-*.ts` | Move core logic to SQL functions. Frontend files become thin wrappers or are deleted. |
| `utils/analytics/seller-id-converter.ts` | Delete. |

---

## RLS Policies

### analytics_events

```sql
-- Sellers read own events
CREATE POLICY seller_select ON analytics_events FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

-- Authenticated users insert events
CREATE POLICY authenticated_insert ON analytics_events FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Anonymous insert (restricted event types)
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

-- Only service_role writes (cron jobs)
-- No INSERT/UPDATE policy for authenticated/anon roles
```

### analytics_insights

```sql
-- Sellers read, update (mark read), delete own insights
CREATE POLICY seller_select ON analytics_insights FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

CREATE POLICY seller_update ON analytics_insights FOR UPDATE
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

CREATE POLICY seller_delete ON analytics_insights FOR DELETE
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));
```

### analytics_job_log

```sql
-- Admin-only read
CREATE POLICY admin_select ON analytics_job_log FOR SELECT
  USING (is_admin());
```

---

## LGPD Compliance

| Requirement | How we comply |
|-------------|---------------|
| **Data minimization** | Raw events (with session_id, IP, device) expire in 90 days. Aggregated metrics contain no personal data. |
| **Consent** | `consent_given` and `consent_timestamp` fields on raw events. Respected during collection. |
| **Right to erasure** | Raw events can be deleted per user. Aggregated metrics don't identify individuals. |
| **Data portability** | Raw events within retention period can be exported per user. |
| **Purpose limitation** | Events used only for seller analytics. No cross-seller profiling. |

---

## Backfill Strategy

On first deploy:

1. **Migrate existing analytics_events** (329 rows): Update seller_id from auth UID to seller_profiles.id.
2. **Aggregate existing events**: Run `aggregate_daily_metrics('2026-03-27', '2026-04-03')` to populate metrics for the 8 days of existing events.
3. **Preserve existing daily_metrics** (45 rows, Sep 2025 — Jan 2026): Add missing columns with DEFAULT 0. Update seller_id if needed.
4. **Backfill from orders** (Jan — Mar 2026 gap): Run aggregation using orders data only. Sales metrics will be populated; visit metrics will be 0 for this period (no raw events exist).
5. **Preserve existing product_metrics** (172 rows): Update seller_id if needed.

Result: Dashboard shows data from Sep 2025 to today. Jan-Mar 2026 shows sales/revenue only (no visit data for that gap).

---

## Monitoring

### analytics_job_log

Every cron function logs:
- `job_name`: 'aggregate_daily_metrics', 'generate_weekly_insights', 'cleanup_old_events'
- `ran_at`: Execution timestamp
- `rows_processed`: Number of rows written/deleted
- `status`: 'success' or 'error'
- `error_msg`: Error details if failed
- `duration_ms`: Execution time

### Health checks

The dashboard can show a subtle indicator if the last aggregation is stale (> 36 hours). This prevents the "stale for 80 days without anyone noticing" scenario.

---

## Out of Scope

- Real-time analytics (WebSocket/live updates) — not needed at current scale
- Cross-seller benchmarking — future feature, separate spec
- A/B testing framework — separate concern
- Admin analytics dashboard — separate spec
- Export/download of analytics data — future feature
