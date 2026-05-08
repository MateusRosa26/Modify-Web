export type EventType =
  | 'page_view' | 'page_exit' | 'scroll_milestone' | 'cta_click'
  | 'product_view' | 'store_view' | 'cart_add' | 'cart_remove'
  | 'wishlist_add' | 'wishlist_remove' | 'checkout_start' | 'checkout_step'
  | 'order_review' | 'sale' | 'search' | 'filter_applied'
  | 'payment_method_selected' | 'product_impression' | 'coupon_applied'
  | 'coupon_removed' | 'referral_visit';

export interface IncomingEvent {
  event_type: EventType;
  session_id: string;       // uuid
  visitor_id: string;       // uuid
  user_id?: string | null;  // uuid when logged
  page_url?: string;
  page_path?: string;
  page_title?: string;
  referrer?: string;
  duration_ms?: number;
  scroll_depth?: number;
  cta_id?: string;
  product_id?: string;
  seller_id?: string;
  occurred_at: string;      // ISO8601
  // first-touch + last-touch UTM (client always sends both; server decides what to do)
  utm_source?: string; utm_medium?: string; utm_campaign?: string;
  utm_term?: string;   utm_content?: string;
  gclid?: string; fbclid?: string;
  // anything else (legacy fields) goes here and is stored under event_data
  event_data?: Record<string, unknown>;
  channel_group?: string;
}

export interface IncomingBatch {
  events: IncomingEvent[];
}

export interface IngestContext {
  ip_truncated: string;     // "189.45.12.0"
  ip_hash: string;          // hmac result, base64
  geo: { country?: string; region?: string; city?: string };
  ua: { browser?: string; os?: string; device_type: 'mobile' | 'desktop' | 'tablet' };
  is_bot: boolean;
  bot_reason?: string;
}
