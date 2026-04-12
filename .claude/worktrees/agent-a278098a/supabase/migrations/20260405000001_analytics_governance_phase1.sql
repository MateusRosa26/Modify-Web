-- supabase/migrations/20260405000001_analytics_governance_phase1.sql
-- Analytics Data Governance: ID migration, schema expansion, new tables
-- Spec: docs/superpowers/specs/2026-04-04-analytics-data-governance-redesign-v3.md
-- All steps run in a single implicit transaction
--
-- NOTA: Esta migration NÃO contém backfill (aggregate_daily_metrics, backfill de orders).
-- O backfill é executado MANUALMENTE na Task 6 após todas as migrations serem aplicadas.
-- A function aggregate_daily_metrics() é criada na migration 000002.

-- ============================================================
-- STEP 1: Backup original IDs (for rollback)
-- ============================================================
CREATE TABLE _backup_analytics_events_ids AS
SELECT id, seller_id as original_auth_uid FROM analytics_events;

CREATE TABLE _backup_daily_metrics_ids AS
SELECT id, seller_id as original_auth_uid FROM analytics_daily_metrics;

CREATE TABLE _backup_product_metrics_ids AS
SELECT id, seller_id as original_auth_uid FROM analytics_product_metrics;

-- ============================================================
-- STEP 1b: Drop existing FK constraints that reference users table
-- These block the ID migration because the new seller_profiles.id
-- values don't exist in users table
-- ============================================================
ALTER TABLE analytics_events
  DROP CONSTRAINT IF EXISTS analytics_events_seller_id_fkey;

ALTER TABLE analytics_daily_metrics
  DROP CONSTRAINT IF EXISTS analytics_daily_metrics_seller_id_fkey;

ALTER TABLE analytics_product_metrics
  DROP CONSTRAINT IF EXISTS analytics_product_metrics_seller_id_fkey;

-- ============================================================
-- STEP 2: Migrate seller_id from auth.users.id → seller_profiles.id
-- Uses positive JOIN: only rows where seller_id matches a user_id get updated
-- If seller_id is already a seller_profiles.id, no match → row unchanged
-- ============================================================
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

-- ============================================================
-- STEP 3: Validate — abort if orphan seller_ids found
-- ============================================================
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

-- ============================================================
-- STEP 4: Add FK constraints
-- ============================================================
ALTER TABLE analytics_events
  ADD CONSTRAINT fk_analytics_events_seller
  FOREIGN KEY (seller_id) REFERENCES seller_profiles(id);

ALTER TABLE analytics_daily_metrics
  ADD CONSTRAINT fk_daily_metrics_seller
  FOREIGN KEY (seller_id) REFERENCES seller_profiles(id);

ALTER TABLE analytics_product_metrics
  ADD CONSTRAINT fk_product_metrics_seller
  FOREIGN KEY (seller_id) REFERENCES seller_profiles(id);

-- ============================================================
-- STEP 5: Expand analytics_daily_metrics schema (add missing columns)
-- ============================================================
ALTER TABLE analytics_daily_metrics
  ADD COLUMN IF NOT EXISTS product_impressions INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cart_removes INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS wishlist_adds INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS checkout_starts INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS avg_ticket NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sessions_total INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sessions_new INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sessions_returning INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS device_mobile INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS device_desktop INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS device_tablet INT DEFAULT 0;

-- Remove non-analytics columns if they exist
ALTER TABLE analytics_daily_metrics
  DROP COLUMN IF EXISTS customer_rating,
  DROP COLUMN IF EXISTS pending_balance;

-- ============================================================
-- STEP 6: Expand analytics_product_metrics schema
-- ============================================================
ALTER TABLE analytics_product_metrics
  ADD COLUMN IF NOT EXISTS impressions INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cart_adds INT DEFAULT 0;

-- ============================================================
-- STEP 7: Create analytics_job_log table
-- ============================================================
CREATE TABLE IF NOT EXISTS analytics_job_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name TEXT NOT NULL,
  ran_at TIMESTAMPTZ DEFAULT now(),
  rows_processed INT DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('success', 'error')),
  error_msg TEXT,
  duration_ms INT,
  metadata JSONB DEFAULT '{}'
);

ALTER TABLE analytics_job_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY admin_select_job_log ON analytics_job_log
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );

-- ============================================================
-- STEP 8: Performance indexes
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_seller_profiles_user_id
  ON seller_profiles(user_id);

-- Unique partial index for sale event deduplication (race condition protection)
CREATE UNIQUE INDEX IF NOT EXISTS idx_analytics_sale_order_unique
  ON analytics_events ((event_data->>'order_id'), event_type, (event_data->>'is_order_total'))
  WHERE event_type = 'sale';

-- Index for daily cleanup queries
CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at
  ON analytics_events(created_at);

-- Index for aggregation queries (seller + date range)
CREATE INDEX IF NOT EXISTS idx_analytics_events_seller_date
  ON analytics_events(seller_id, created_at);
