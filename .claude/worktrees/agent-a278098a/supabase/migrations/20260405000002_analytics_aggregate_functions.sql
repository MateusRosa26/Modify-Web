-- supabase/migrations/20260405000002_analytics_aggregate_functions.sql
-- Analytics aggregation functions for pg_cron

-- ============================================================
-- aggregate_daily_metrics(start_date, end_date)
-- Default: processes previous 2 days. Accepts custom range for backfill.
-- Idempotent: UPSERT with full recalculation.
-- ============================================================
CREATE OR REPLACE FUNCTION aggregate_daily_metrics(
  p_start_date DATE DEFAULT CURRENT_DATE - 2,
  p_end_date DATE DEFAULT CURRENT_DATE - 1
)
RETURNS void AS $$
DECLARE
  v_start_ts TIMESTAMPTZ;
  v_end_ts TIMESTAMPTZ;
  v_rows_daily INT := 0;
  v_rows_product INT := 0;
  v_start_time TIMESTAMPTZ := clock_timestamp();
BEGIN
  v_start_ts := p_start_date::timestamptz;
  v_end_ts := (p_end_date + 1)::timestamptz; -- exclusive upper bound

  -- ---- DAILY METRICS ----
  WITH event_counts AS (
    SELECT
      seller_id,
      created_at::date as date,
      COUNT(*) FILTER (WHERE event_type = 'product_impression') as product_impressions,
      COUNT(*) FILTER (WHERE event_type = 'store_view') as store_views,
      COUNT(*) FILTER (WHERE event_type = 'product_view') as product_views,
      COUNT(*) FILTER (WHERE event_type = 'cart_add') as cart_adds,
      COUNT(*) FILTER (WHERE event_type = 'cart_remove') as cart_removes,
      COUNT(*) FILTER (WHERE event_type = 'wishlist_add') as wishlist_adds,
      COUNT(*) FILTER (WHERE event_type = 'checkout_start') as checkout_starts,
      COUNT(*) FILTER (WHERE event_type = 'order_review') as order_reviews,
      COUNT(DISTINCT event_data->>'session_id')
        FILTER (WHERE event_data->>'session_id' IS NOT NULL) as sessions_total,
      COUNT(DISTINCT event_data->>'session_id')
        FILTER (WHERE event_data->>'session_id' IS NOT NULL
                AND (event_data->>'is_first_visit')::boolean = true) as sessions_new,
      COUNT(*) FILTER (WHERE event_data->>'device_type' = 'mobile') as device_mobile,
      COUNT(*) FILTER (WHERE event_data->>'device_type' = 'desktop') as device_desktop,
      COUNT(*) FILTER (WHERE event_data->>'device_type' = 'tablet') as device_tablet
    FROM analytics_events
    WHERE created_at >= v_start_ts AND created_at < v_end_ts
    GROUP BY seller_id, created_at::date
  ),
  order_counts AS (
    SELECT
      seller_id,
      created_at::date as date,
      COUNT(*) as sales_count,
      COALESCE(SUM(total_amount), 0) as sales_revenue,
      COALESCE(AVG(total_amount), 0) as avg_ticket
    FROM orders
    WHERE created_at >= v_start_ts AND created_at < v_end_ts
      AND status IN ('PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED')
    GROUP BY seller_id, created_at::date
  ),
  combined AS (
    SELECT
      COALESCE(e.seller_id, o.seller_id) as seller_id,
      COALESCE(e.date, o.date) as date,
      COALESCE(e.product_impressions, 0) as product_impressions,
      COALESCE(e.store_views, 0) as store_views,
      COALESCE(e.product_views, 0) as product_views,
      COALESCE(e.cart_adds, 0) as cart_adds,
      COALESCE(e.cart_removes, 0) as cart_removes,
      COALESCE(e.wishlist_adds, 0) as wishlist_adds,
      COALESCE(e.checkout_starts, 0) as checkout_starts,
      COALESCE(e.order_reviews, 0) as order_reviews,
      COALESCE(o.sales_count, 0) as sales_count,
      COALESCE(o.sales_revenue, 0) as sales_revenue,
      COALESCE(o.avg_ticket, 0) as avg_ticket,
      CASE WHEN COALESCE(e.store_views, 0) > 0
        THEN ROUND(COALESCE(o.sales_count, 0)::numeric / e.store_views * 100, 2)
        ELSE 0
      END as conversion_rate,
      COALESCE(e.sessions_total, 0) as sessions_total,
      COALESCE(e.sessions_new, 0) as sessions_new,
      COALESCE(e.sessions_total, 0) - COALESCE(e.sessions_new, 0) as sessions_returning,
      COALESCE(e.device_mobile, 0) as device_mobile,
      COALESCE(e.device_desktop, 0) as device_desktop,
      COALESCE(e.device_tablet, 0) as device_tablet
    FROM event_counts e
    FULL OUTER JOIN order_counts o ON e.seller_id = o.seller_id AND e.date = o.date
  )
  INSERT INTO analytics_daily_metrics (
    seller_id, date,
    product_impressions, store_views, product_views, cart_adds, cart_removes,
    wishlist_adds, checkout_starts, order_reviews,
    sales_count, sales_revenue, avg_ticket, conversion_rate,
    sessions_total, sessions_new, sessions_returning,
    device_mobile, device_desktop, device_tablet,
    updated_at
  )
  SELECT
    seller_id, date,
    product_impressions, store_views, product_views, cart_adds, cart_removes,
    wishlist_adds, checkout_starts, order_reviews,
    sales_count, sales_revenue, avg_ticket, conversion_rate,
    sessions_total, sessions_new, sessions_returning,
    device_mobile, device_desktop, device_tablet,
    now()
  FROM combined
  ON CONFLICT (seller_id, date) DO UPDATE SET
    product_impressions = EXCLUDED.product_impressions,
    store_views = EXCLUDED.store_views,
    product_views = EXCLUDED.product_views,
    cart_adds = EXCLUDED.cart_adds,
    cart_removes = EXCLUDED.cart_removes,
    wishlist_adds = EXCLUDED.wishlist_adds,
    checkout_starts = EXCLUDED.checkout_starts,
    order_reviews = EXCLUDED.order_reviews,
    sales_count = EXCLUDED.sales_count,
    sales_revenue = EXCLUDED.sales_revenue,
    avg_ticket = EXCLUDED.avg_ticket,
    conversion_rate = EXCLUDED.conversion_rate,
    sessions_total = EXCLUDED.sessions_total,
    sessions_new = EXCLUDED.sessions_new,
    sessions_returning = EXCLUDED.sessions_returning,
    device_mobile = EXCLUDED.device_mobile,
    device_desktop = EXCLUDED.device_desktop,
    device_tablet = EXCLUDED.device_tablet,
    updated_at = now();

  GET DIAGNOSTICS v_rows_daily = ROW_COUNT;

  -- ---- PRODUCT METRICS ----
  WITH product_events AS (
    SELECT
      ae.seller_id,
      ae.product_id,
      ae.created_at::date as date,
      COUNT(*) FILTER (WHERE ae.event_type = 'product_impression') as impressions,
      COUNT(*) FILTER (WHERE ae.event_type = 'product_view') as views,
      COUNT(*) FILTER (WHERE ae.event_type = 'cart_add') as cart_adds
    FROM analytics_events ae
    WHERE ae.created_at >= v_start_ts AND ae.created_at < v_end_ts
      AND ae.product_id IS NOT NULL
      AND ae.event_type IN ('product_impression', 'product_view', 'cart_add')
    GROUP BY ae.seller_id, ae.product_id, ae.created_at::date
  ),
  product_sales AS (
    SELECT
      o.seller_id,
      oi.product_id,
      o.created_at::date as date,
      COUNT(*) as sales,
      COALESCE(SUM(oi.total_price), 0) as revenue
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    WHERE o.created_at >= v_start_ts AND o.created_at < v_end_ts
      AND o.status IN ('PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED')
    GROUP BY o.seller_id, oi.product_id, o.created_at::date
  ),
  product_combined AS (
    SELECT
      COALESCE(pe.seller_id, ps.seller_id) as seller_id,
      COALESCE(pe.product_id, ps.product_id) as product_id,
      COALESCE(pe.date, ps.date) as date,
      COALESCE(pe.impressions, 0) as impressions,
      COALESCE(pe.views, 0) as views,
      COALESCE(pe.cart_adds, 0) as cart_adds,
      COALESCE(ps.sales, 0) as sales,
      COALESCE(ps.revenue, 0) as revenue,
      CASE WHEN COALESCE(pe.views, 0) > 0
        THEN ROUND(COALESCE(ps.sales, 0)::numeric / pe.views * 100, 2)
        ELSE 0
      END as conversion_rate
    FROM product_events pe
    FULL OUTER JOIN product_sales ps
      ON pe.seller_id = ps.seller_id AND pe.product_id = ps.product_id AND pe.date = ps.date
  )
  INSERT INTO analytics_product_metrics (
    seller_id, product_id, date,
    impressions, views, cart_adds, sales, revenue, conversion_rate,
    updated_at
  )
  SELECT
    seller_id, product_id, date,
    impressions, views, cart_adds, sales, revenue, conversion_rate,
    now()
  FROM product_combined
  ON CONFLICT (seller_id, product_id, date) DO UPDATE SET
    impressions = EXCLUDED.impressions,
    views = EXCLUDED.views,
    cart_adds = EXCLUDED.cart_adds,
    sales = EXCLUDED.sales,
    revenue = EXCLUDED.revenue,
    conversion_rate = EXCLUDED.conversion_rate,
    updated_at = now();

  GET DIAGNOSTICS v_rows_product = ROW_COUNT;

  -- ---- LOG ----
  INSERT INTO analytics_job_log (job_name, rows_processed, status, duration_ms, metadata)
  VALUES (
    'aggregate_daily_metrics',
    v_rows_daily + v_rows_product,
    'success',
    EXTRACT(MILLISECONDS FROM clock_timestamp() - v_start_time)::int,
    jsonb_build_object(
      'daily_rows', v_rows_daily,
      'product_rows', v_rows_product,
      'date_range', jsonb_build_array(p_start_date, p_end_date)
    )
  );

EXCEPTION WHEN OTHERS THEN
  INSERT INTO analytics_job_log (job_name, status, error_msg, duration_ms)
  VALUES (
    'aggregate_daily_metrics',
    'error',
    SQLERRM,
    EXTRACT(MILLISECONDS FROM clock_timestamp() - v_start_time)::int
  );
  RAISE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================
-- cleanup_old_events()
-- Deletes raw events older than 90 days, ONLY if recent aggregation succeeded.
-- ============================================================
CREATE OR REPLACE FUNCTION cleanup_old_events()
RETURNS void AS $$
DECLARE
  v_deleted INT;
  v_start_time TIMESTAMPTZ := clock_timestamp();
BEGIN
  -- Safety check: only delete if aggregation ran successfully in last 36h
  IF NOT EXISTS (
    SELECT 1 FROM analytics_job_log
    WHERE job_name = 'aggregate_daily_metrics'
      AND status = 'success'
      AND ran_at > now() - interval '36 hours'
  ) THEN
    INSERT INTO analytics_job_log (job_name, status, error_msg)
    VALUES ('cleanup_old_events', 'error', 'Skipped: no recent successful aggregation found');
    RETURN;
  END IF;

  DELETE FROM analytics_events
  WHERE created_at < now() - interval '90 days';

  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  INSERT INTO analytics_job_log (job_name, rows_processed, status, duration_ms)
  VALUES (
    'cleanup_old_events',
    v_deleted,
    'success',
    EXTRACT(MILLISECONDS FROM clock_timestamp() - v_start_time)::int
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
