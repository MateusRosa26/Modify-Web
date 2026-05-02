-- 20260503000006_nuvemshop_sync_queue.sql
-- Fila de sincronização Modify ↔ Nuvemshop.
-- Spec: docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md (Modelo de Dados).

CREATE TABLE IF NOT EXISTS nuvemshop_sync_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  job_type text NOT NULL CHECK (job_type IN (
    'push_stock_to_ns',
    'pull_stock_from_ns',
    'reconcile_stock_from_ns',
    'backfill_then_push'
  )),
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','completed','failed')),
  attempts int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 5,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_ns_queue_pending ON nuvemshop_sync_queue(status, next_attempt_at)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_ns_queue_integration ON nuvemshop_sync_queue(integration_id, status);
CREATE INDEX IF NOT EXISTS idx_ns_queue_processing ON nuvemshop_sync_queue(updated_at)
  WHERE status = 'processing';

COMMENT ON TABLE nuvemshop_sync_queue IS
  'Fila de jobs de sincronização. Worker (cron 1min) consome via claim_ns_sync_jobs (FOR UPDATE SKIP LOCKED). Backoff exponencial em retry: 1min/5min/15min/1h/6h.';
