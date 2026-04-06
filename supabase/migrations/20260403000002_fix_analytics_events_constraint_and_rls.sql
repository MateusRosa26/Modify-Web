-- Fix 1: Update check constraint to include product_impression
ALTER TABLE analytics_events DROP CONSTRAINT IF EXISTS analytics_events_event_type_check;
ALTER TABLE analytics_events ADD CONSTRAINT analytics_events_event_type_check CHECK (
  event_type::text = ANY (ARRAY[
    'product_view', 'store_view', 'cart_add', 'order_review', 'sale',
    'cart_remove', 'wishlist_add', 'wishlist_remove',
    'checkout_start', 'checkout_step',
    'coupon_applied', 'coupon_removed',
    'search', 'filter_applied', 'payment_method_selected',
    'product_impression'
  ]::text[])
);

-- Fix 2: Expand anonymous INSERT policy to allow all trackable event types
-- (previously only allowed product_view and store_view, blocking cart_add, etc.)
DROP POLICY IF EXISTS anon_insert_product_store_views ON analytics_events;
CREATE POLICY anon_insert_analytics_events ON analytics_events
  FOR INSERT
  WITH CHECK (
    auth.uid() IS NULL
    AND event_type::text = ANY (ARRAY[
      'product_view', 'store_view', 'product_impression',
      'cart_add', 'cart_remove',
      'wishlist_add', 'wishlist_remove',
      'checkout_start', 'checkout_step',
      'search', 'filter_applied'
    ]::text[])
  );
