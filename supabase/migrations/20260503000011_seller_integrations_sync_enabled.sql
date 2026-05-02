-- 20260503000011_seller_integrations_sync_enabled.sql
-- Feature flag por seller para rollout gradual do stock sync 2-way.

ALTER TABLE seller_integrations
  ADD COLUMN IF NOT EXISTS sync_enabled boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN seller_integrations.sync_enabled IS
  'Feature flag para rollout gradual do stock sync 2-way. Default false → comportamento legacy (trigger trg_enqueue_ns_push é no-op). Habilitado por seller via painel admin/seller.';
