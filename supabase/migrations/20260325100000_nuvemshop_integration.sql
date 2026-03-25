-- ============================================================
-- Nuvemshop Integration: tables, RPC, RLS
-- ============================================================

-- 0. Ensure pgcrypto extension (needed for token encryption)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. seller_integrations — stores OAuth connections with external platforms
CREATE TABLE IF NOT EXISTS seller_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  platform text NOT NULL DEFAULT 'nuvemshop',
  platform_store_id text,
  platform_store_name text,
  access_token_encrypted text,
  is_active boolean NOT NULL DEFAULT true,
  import_status text NOT NULL DEFAULT 'idle',
  last_import_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_seller_platform UNIQUE (seller_id, platform),
  CONSTRAINT chk_import_status CHECK (import_status IN ('idle', 'in_progress', 'completed', 'failed'))
);

-- RLS
ALTER TABLE seller_integrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sellers can view own integrations"
  ON seller_integrations FOR SELECT
  USING (seller_id IN (
    SELECT id FROM seller_profiles WHERE user_id = auth.uid()
  ));

CREATE POLICY "Sellers can insert own integrations"
  ON seller_integrations FOR INSERT
  WITH CHECK (seller_id IN (
    SELECT id FROM seller_profiles WHERE user_id = auth.uid()
  ));

CREATE POLICY "Sellers can update own integrations"
  ON seller_integrations FOR UPDATE
  USING (seller_id IN (
    SELECT id FROM seller_profiles WHERE user_id = auth.uid()
  ));

-- 2. nuvemshop_product_map — maps NS product IDs to Modify product IDs
CREATE TABLE IF NOT EXISTS nuvemshop_product_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  nuvemshop_product_id bigint NOT NULL,
  modify_product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  imported_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_integration_ns_product UNIQUE (integration_id, nuvemshop_product_id)
);

ALTER TABLE nuvemshop_product_map ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sellers can view own product map"
  ON nuvemshop_product_map FOR SELECT
  USING (seller_id IN (
    SELECT id FROM seller_profiles WHERE user_id = auth.uid()
  ));

-- 3. pending_oauth_states — temporary state for OAuth flow (TTL 10 min)
CREATE TABLE IF NOT EXISTS pending_oauth_states (
  state text PRIMARY KEY,
  seller_id uuid NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  platform text NOT NULL DEFAULT 'nuvemshop',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Allow service role only (Edge Functions)
ALTER TABLE pending_oauth_states ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role only"
  ON pending_oauth_states FOR ALL
  USING (false);

-- 4. RPC: get seller integration (decrypts token)
CREATE OR REPLACE FUNCTION get_seller_integration(
  p_seller_id uuid,
  p_platform text,
  p_key text
)
RETURNS TABLE (
  id uuid,
  platform_store_id text,
  platform_store_name text,
  access_token text,
  is_active boolean,
  import_status text,
  last_import_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT
    si.id,
    si.platform_store_id,
    si.platform_store_name,
    pgp_sym_decrypt(si.access_token_encrypted::bytea, p_key) as access_token,
    si.is_active,
    si.import_status,
    si.last_import_at
  FROM seller_integrations si
  WHERE si.seller_id = p_seller_id
    AND si.platform = p_platform
    AND si.is_active = true;
$$;

-- 5. Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_seller_integrations_seller_platform
  ON seller_integrations (seller_id, platform);

CREATE INDEX IF NOT EXISTS idx_nuvemshop_product_map_integration
  ON nuvemshop_product_map (integration_id);

-- 6. RPC: upsert seller integration with encrypted token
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
  INSERT INTO seller_integrations (seller_id, platform, platform_store_id, platform_store_name, access_token_encrypted, is_active, updated_at)
  VALUES (p_seller_id, p_platform, p_store_id, p_store_name, pgp_sym_encrypt(p_token, p_key), true, now())
  ON CONFLICT (seller_id, platform) DO UPDATE SET
    platform_store_id = EXCLUDED.platform_store_id,
    platform_store_name = EXCLUDED.platform_store_name,
    access_token_encrypted = EXCLUDED.access_token_encrypted,
    is_active = true,
    updated_at = now();
END;
$$;
