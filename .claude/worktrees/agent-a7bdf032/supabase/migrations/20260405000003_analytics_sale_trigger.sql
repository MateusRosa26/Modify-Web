-- supabase/migrations/20260405000003_analytics_sale_trigger.sql
-- Auto-create sale analytics events when order status changes to confirmed

CREATE OR REPLACE FUNCTION create_sale_analytics_event()
RETURNS TRIGGER AS $$
BEGIN
  -- Only fire when order transitions to a success status
  IF NEW.status NOT IN ('PAYMENT_CONFIRMED', 'PAID') THEN
    RETURN NEW;
  END IF;

  -- Bulk insert: one event per order_item (single statement)
  INSERT INTO analytics_events (seller_id, event_type, product_id, event_data)
  SELECT
    NEW.seller_id,
    'sale',
    oi.product_id,
    jsonb_build_object(
      'order_id', NEW.id,
      'quantity', oi.quantity,
      'unit_price', oi.unit_price,
      'total', oi.total_price,
      'is_order_total', false
    )
  FROM order_items oi
  WHERE oi.order_id = NEW.id
  ON CONFLICT DO NOTHING;

  -- One aggregate event for the full order
  INSERT INTO analytics_events (seller_id, event_type, product_id, event_data)
  VALUES (
    NEW.seller_id,
    'sale',
    NULL,
    jsonb_build_object(
      'order_id', NEW.id,
      'total', NEW.total_amount,
      'payment_method', NEW.payment_method,
      'is_order_total', true
    )
  )
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

ALTER FUNCTION create_sale_analytics_event() OWNER TO postgres;
REVOKE ALL ON FUNCTION create_sale_analytics_event() FROM PUBLIC;

CREATE TRIGGER trg_order_sale_analytics
  AFTER UPDATE ON orders
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION create_sale_analytics_event();
