-- supabase/migrations/20260405000006_drop_old_product_metrics_trigger.sql
-- Remove old trigger that updated product_metrics on each analytics_events INSERT
-- Safe to remove: product_metrics are now computed by aggregate_daily_metrics() pg_cron job

DROP TRIGGER IF EXISTS trigger_update_product_metrics ON analytics_events;
DROP FUNCTION IF EXISTS update_product_metrics_on_event();
