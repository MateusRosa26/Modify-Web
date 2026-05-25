-- Expand notification type CHECK to include admin types
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'new_order', 'payment_confirmed', 'order_shipped', 'order_delivered',
    'order_cancelled', 'ticket_reply', 'ticket_resolved',
    'shipping_reminder', 'review_reminder', 'product_removed',
    'admin_product_edit', 'admin_message'
  ));

-- Allow admin users to insert notifications directly
CREATE POLICY admin_insert_notifications ON notifications
  FOR INSERT
  WITH CHECK (public.is_admin());

-- Allow admin to read all admin-type notifications (for history in admin panel)
CREATE POLICY admin_read_admin_notifications ON notifications
  FOR SELECT
  USING (
    public.is_admin()
    AND type IN ('admin_product_edit', 'admin_message')
  );
