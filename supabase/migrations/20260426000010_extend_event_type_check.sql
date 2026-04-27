-- Extend analytics_events.event_type CHECK constraint to allow the 5 new event
-- types introduced by Phase 1 of the admin analytics overhaul. Without this,
-- the ingest-analytics edge function would have all of its inserts rejected
-- with `analytics_events_event_type_check` violations.
--
-- New types added:
--   page_view         — emitted on each react-router navigation
--   page_exit         — emitted on visibilitychange/pagehide with duration_ms
--   scroll_milestone  — emitted once per page when 25/50/75/100% scroll first crossed
--   cta_click         — emitted when an element with [data-cta-id] is clicked
--   referral_visit    — emitted when a `?ref=CODE` URL is captured

alter table public.analytics_events
  drop constraint if exists analytics_events_event_type_check;

alter table public.analytics_events
  add constraint analytics_events_event_type_check
  check (event_type in (
    -- legacy types (kept exactly as before)
    'product_view', 'store_view', 'cart_add', 'order_review', 'sale',
    'cart_remove', 'wishlist_add', 'wishlist_remove',
    'checkout_start', 'checkout_step',
    'coupon_applied', 'coupon_removed',
    'search', 'filter_applied', 'payment_method_selected',
    'product_impression',
    -- Phase 1 additions
    'page_view', 'page_exit', 'scroll_milestone', 'cta_click', 'referral_visit'
  ));
