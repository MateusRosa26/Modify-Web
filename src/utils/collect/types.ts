// Shared event shape between client (queue/transport) and edge function.
// Keep in sync with supabase/functions/ingest-analytics/types.ts.

export type CollectedEventType =
  | 'page_view' | 'page_exit' | 'scroll_milestone' | 'cta_click'
  | 'product_view' | 'store_view' | 'cart_add' | 'cart_remove'
  | 'wishlist_add' | 'wishlist_remove' | 'checkout_start' | 'checkout_step'
  | 'order_review' | 'sale' | 'search' | 'filter_applied'
  | 'payment_method_selected' | 'product_impression' | 'coupon_applied'
  | 'coupon_removed' | 'referral_visit';

export interface CollectedEvent {
  event_type: CollectedEventType;
  session_id: string;
  visitor_id: string;
  user_id?: string | null;
  page_url?: string;
  page_path?: string;
  page_title?: string;
  referrer?: string;
  duration_ms?: number;
  scroll_depth?: number;
  cta_id?: string;
  product_id?: string;
  seller_id?: string;
  occurred_at: string;
  utm_source?: string; utm_medium?: string; utm_campaign?: string;
  utm_term?: string; utm_content?: string;
  gclid?: string; fbclid?: string;
  event_data?: Record<string, unknown>;
  channel_group?: string;
}
