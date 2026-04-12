-- supabase/migrations/20260405000005_analytics_rls_final.sql
-- Update RLS policies for new seller_profiles.id scheme

-- ---- analytics_events ----
-- Drop old policies (names may vary — use IF EXISTS)
DROP POLICY IF EXISTS seller_select ON analytics_events;
DROP POLICY IF EXISTS authenticated_insert ON analytics_events;
DROP POLICY IF EXISTS anon_insert ON analytics_events;
DROP POLICY IF EXISTS admin_select ON analytics_events;
DROP POLICY IF EXISTS "Allow anonymous insert for specific event types" ON analytics_events;
DROP POLICY IF EXISTS "Allow authenticated users to insert analytics" ON analytics_events;
DROP POLICY IF EXISTS "Allow sellers to view own analytics" ON analytics_events;

-- New policies
CREATE POLICY seller_select_events ON analytics_events FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

CREATE POLICY authenticated_insert_events ON analytics_events FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY anon_insert_events ON analytics_events FOR INSERT
  WITH CHECK (
    auth.uid() IS NULL
    AND event_type IN (
      'product_view', 'store_view', 'product_impression',
      'cart_add', 'cart_remove', 'wishlist_add', 'wishlist_remove',
      'checkout_start', 'checkout_step', 'search', 'filter_applied'
    )
  );

CREATE POLICY admin_select_events ON analytics_events FOR SELECT
  USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN'));

-- ---- analytics_daily_metrics ----
ALTER TABLE analytics_daily_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS seller_select ON analytics_daily_metrics;
CREATE POLICY seller_select_daily ON analytics_daily_metrics FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

-- ---- analytics_product_metrics ----
ALTER TABLE analytics_product_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS seller_select ON analytics_product_metrics;
CREATE POLICY seller_select_products ON analytics_product_metrics FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

-- ---- analytics_insights (already has policies, ensure they match) ----
DROP POLICY IF EXISTS seller_select ON analytics_insights;
DROP POLICY IF EXISTS seller_update ON analytics_insights;
DROP POLICY IF EXISTS seller_delete ON analytics_insights;
DROP POLICY IF EXISTS "Sellers can view own insights" ON analytics_insights;
DROP POLICY IF EXISTS "Sellers can update own insights" ON analytics_insights;

CREATE POLICY seller_select_insights ON analytics_insights FOR SELECT
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

CREATE POLICY seller_update_insights ON analytics_insights FOR UPDATE
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

CREATE POLICY seller_delete_insights ON analytics_insights FOR DELETE
  USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));
