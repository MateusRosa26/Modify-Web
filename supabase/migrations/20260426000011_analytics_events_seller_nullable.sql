-- Make analytics_events.seller_id nullable.
--
-- Rationale: Phase 1 introduces site-level event types (page_view, page_exit,
-- scroll_milestone, cta_click, referral_visit) that are not attributable to a
-- specific seller. The existing NOT NULL constraint blocked the ingest-analytics
-- edge function from inserting these events.
--
-- Legacy event types (product_view, cart_add, sale, etc.) continue to set
-- seller_id explicitly through the existing client code, so this change does
-- not affect analytics_daily_metrics aggregation behavior for them.
-- analytics_daily_metrics groups by seller_id; site-level events with null
-- seller_id naturally form their own group (or are filtered out at query time).

alter table public.analytics_events
  alter column seller_id drop not null;
