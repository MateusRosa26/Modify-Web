-- 20260503000007_nuvemshop_processed_events.sql
-- Idempotência de webhooks NS — UNIQUE em (integration, event_type, resource_id, occurred_at)
-- bloqueia processamento duplicado se NS reentregar.

CREATE TABLE IF NOT EXISTS nuvemshop_processed_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  resource_id bigint NOT NULL,
  occurred_at timestamptz,
  processed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_integration_event_resource UNIQUE (integration_id, event_type, resource_id, occurred_at)
);
CREATE INDEX IF NOT EXISTS idx_ns_processed_events_integration ON nuvemshop_processed_events(integration_id, processed_at DESC);
