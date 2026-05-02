-- 20260503000010_nuvemshop_drift_alerts.sql
-- Alertas do drift-monitor (cron diário). Resolved_at = NULL → alerta ativo.

CREATE TABLE IF NOT EXISTS nuvemshop_drift_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  detected_at timestamptz NOT NULL DEFAULT now(),
  variants_sampled int NOT NULL,
  variants_with_drift int NOT NULL,
  drift_percentage numeric(5,2) NOT NULL,
  details jsonb,
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_ns_drift_alerts_unresolved ON nuvemshop_drift_alerts(integration_id, detected_at DESC)
  WHERE resolved_at IS NULL;
