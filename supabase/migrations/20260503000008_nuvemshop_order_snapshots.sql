-- 20260503000008_nuvemshop_order_snapshots.sql
-- Cache de items por order NS, usado para diff de refund parcial em processReconcile.

CREATE TABLE IF NOT EXISTS nuvemshop_order_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  nuvemshop_order_id bigint NOT NULL,
  payment_status text,
  items_snapshot jsonb,
  last_synced_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_integration_order UNIQUE (integration_id, nuvemshop_order_id)
);
CREATE INDEX IF NOT EXISTS idx_ns_order_snapshots_integration ON nuvemshop_order_snapshots(integration_id);
