/** Notification types matching the CHECK constraint in the DB */
export type NotificationType =
  | 'new_order'
  | 'payment_confirmed'
  | 'order_shipped'
  | 'order_delivered'
  | 'order_cancelled'
  | 'ticket_reply'
  | 'ticket_resolved'
  | 'shipping_reminder'
  | 'review_reminder'
  | 'product_removed'
  | 'admin_product_edit'
  | 'admin_message';

export interface NotificationMetadata {
  order_id?: string;
  order_number?: string;
  ticket_id?: string;
  ticket_number?: string;
  product_id?: string;
  product_name?: string;
  brand_name?: string;
  admin_note?: string;
  [key: string]: string | undefined;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  action_url: string | null;
  metadata: NotificationMetadata;
  read: boolean;
  archived_at: string | null;
  expires_at: string;
  created_at: string;
}
