-- 20260503000016b_claim_ns_sync_jobs_rpc.sql
-- RPCs de suporte ao nuvemshop-sync-worker:
--
-- 1. claim_ns_sync_jobs(p_limit) — atomicamente pega N jobs pending,
--    marca como processing e incrementa attempts. FOR UPDATE SKIP LOCKED
--    permite múltiplos workers (ou múltiplas instâncias do mesmo cron)
--    sem race condition.
--
-- 2. get_ns_integration_credentials(p_integration_id, p_key) — retorna
--    (platform_store_id, access_token_decrypted) para o worker consumir.
--    O get_seller_integration existente é por (seller_id, platform, key);
--    o worker tem só integration_id (do job.integration_id), por isso
--    precisamos desta sobrecarga.

CREATE OR REPLACE FUNCTION claim_ns_sync_jobs(p_limit int)
RETURNS SETOF nuvemshop_sync_queue
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH next_jobs AS (
    SELECT id FROM nuvemshop_sync_queue
    WHERE status = 'pending' AND next_attempt_at <= now()
    ORDER BY next_attempt_at
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE nuvemshop_sync_queue q
  SET status = 'processing', updated_at = now(), attempts = attempts + 1
  FROM next_jobs nj
  WHERE q.id = nj.id
  RETURNING q.*;
END;
$$;

COMMENT ON FUNCTION claim_ns_sync_jobs IS
  'Atomicamente pega N jobs pending da fila, marca como processing e incrementa attempts. FOR UPDATE SKIP LOCKED permite worker concorrente sem race.';

CREATE OR REPLACE FUNCTION get_ns_integration_credentials(
  p_integration_id uuid,
  p_key text
)
RETURNS TABLE (
  platform_store_id text,
  access_token text,
  is_active boolean,
  sync_enabled boolean
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    si.platform_store_id,
    pgp_sym_decrypt(si.access_token_encrypted::bytea, p_key) AS access_token,
    si.is_active,
    si.sync_enabled
  FROM seller_integrations si
  WHERE si.id = p_integration_id
    AND si.platform = 'nuvemshop';
$$;

COMMENT ON FUNCTION get_ns_integration_credentials IS
  'Retorna credenciais NS por integration_id (worker tem isso, não seller_id). Sobrecarga de get_seller_integration para o caso do nuvemshop-sync-worker.';
