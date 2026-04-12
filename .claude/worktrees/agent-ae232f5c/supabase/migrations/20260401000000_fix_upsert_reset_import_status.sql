-- Fix: upsert_seller_integration must reset import_status on reconnect
-- Without this, a stale 'in_progress' status from a previous session blocks all future imports

CREATE OR REPLACE FUNCTION upsert_seller_integration(
  p_seller_id uuid,
  p_platform text,
  p_store_id text,
  p_store_name text,
  p_token text,
  p_key text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO seller_integrations (seller_id, platform, platform_store_id, platform_store_name, access_token_encrypted, is_active, import_status, updated_at)
  VALUES (p_seller_id, p_platform, p_store_id, p_store_name, pgp_sym_encrypt(p_token, p_key), true, 'idle', now())
  ON CONFLICT (seller_id, platform) DO UPDATE SET
    platform_store_id = EXCLUDED.platform_store_id,
    platform_store_name = EXCLUDED.platform_store_name,
    access_token_encrypted = EXCLUDED.access_token_encrypted,
    is_active = true,
    import_status = 'idle',
    updated_at = now();
END;
$$;
