-- =====================================================
-- Database trigger: call referral-commission when order is PAID
-- Fires when payment_status changes to 'PAID' and referral_code exists.
-- Uses pg_net for non-blocking HTTP call to the edge function.
-- =====================================================

CREATE EXTENSION IF NOT EXISTS pg_net;

CREATE OR REPLACE FUNCTION trigger_referral_commission()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  _url TEXT;
  _service_key TEXT;
BEGIN
  -- Only fire when payment_status transitions TO 'PAID' and referral_code is set
  IF NEW.payment_status = 'PAID'
     AND (OLD.payment_status IS DISTINCT FROM 'PAID')
     AND NEW.referral_code IS NOT NULL
  THEN
    _url := current_setting('supabase.url', true)
            || '/functions/v1/referral-commission';
    _service_key := current_setting('supabase.service_role_key', true);

    -- Non-blocking HTTP POST via pg_net
    PERFORM net.http_post(
      url := _url,
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || _service_key,
        'Content-Type', 'application/json'
      ),
      body := jsonb_build_object(
        'orderId', NEW.id::text,
        'orderNumber', COALESCE(NEW.order_number, '')
      )
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_referral_commission_on_paid ON orders;

CREATE TRIGGER trg_referral_commission_on_paid
  AFTER UPDATE ON orders
  FOR EACH ROW
  EXECUTE FUNCTION trigger_referral_commission();
