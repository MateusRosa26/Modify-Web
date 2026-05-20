-- nuvemshop_backfill_jobs — status de jobs assíncronos do backfill de SKUs.
-- Permite que a UI faça polling sem bloquear a invocação da edge function.

CREATE TABLE IF NOT EXISTS nuvemshop_backfill_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('queued','running','done','error')),
  updated_count int NOT NULL DEFAULT 0,
  skipped_count int NOT NULL DEFAULT 0,
  error_count int NOT NULL DEFAULT 0,
  errors jsonb NOT NULL DEFAULT '[]',
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_backfill_jobs_integration
  ON nuvemshop_backfill_jobs(integration_id, created_at DESC);

ALTER TABLE nuvemshop_backfill_jobs ENABLE ROW LEVEL SECURITY;

-- Seller só vê jobs da sua integration (integrations vivem em seller_integrations,
-- filtradas implicitamente pela ownership via seller_profiles → auth.uid()).
CREATE POLICY "sellers see own backfill jobs"
  ON nuvemshop_backfill_jobs FOR SELECT
  USING (
    integration_id IN (
      SELECT id FROM seller_integrations
      WHERE seller_id IN (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
    )
  );
