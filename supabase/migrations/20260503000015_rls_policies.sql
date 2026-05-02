-- 20260503000015_rls_policies.sql
-- RLS para 6 tabelas novas. Princípio: seller só lê dados da sua integração.
-- INSERT/UPDATE/DELETE: nenhuma policy pra authenticated → service_role bypassa.
-- Worker, webhook e edge functions usam service_role; UI seller usa auth.uid().
-- Spec: docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md (Modelo de Dados).

ALTER TABLE nuvemshop_variant_map ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_sync_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_processed_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_order_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_rate_limit_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_drift_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "seller reads own variant_map" ON nuvemshop_variant_map;
CREATE POLICY "seller reads own variant_map"
ON nuvemshop_variant_map FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM nuvemshop_product_map pm
    JOIN seller_integrations si ON si.id = pm.integration_id
    JOIN seller_profiles sp ON sp.id = si.seller_id
    WHERE pm.id = nuvemshop_variant_map.product_map_id
      AND sp.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "seller reads own sync_queue" ON nuvemshop_sync_queue;
CREATE POLICY "seller reads own sync_queue"
ON nuvemshop_sync_queue FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM seller_integrations si
    JOIN seller_profiles sp ON sp.id = si.seller_id
    WHERE si.id = nuvemshop_sync_queue.integration_id
      AND sp.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "seller reads own processed_events" ON nuvemshop_processed_events;
CREATE POLICY "seller reads own processed_events"
ON nuvemshop_processed_events FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM seller_integrations si
    JOIN seller_profiles sp ON sp.id = si.seller_id
    WHERE si.id = nuvemshop_processed_events.integration_id
      AND sp.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "seller reads own order_snapshots" ON nuvemshop_order_snapshots;
CREATE POLICY "seller reads own order_snapshots"
ON nuvemshop_order_snapshots FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM seller_integrations si
    JOIN seller_profiles sp ON sp.id = si.seller_id
    WHERE si.id = nuvemshop_order_snapshots.integration_id
      AND sp.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "seller reads own rate_limit_state" ON nuvemshop_rate_limit_state;
CREATE POLICY "seller reads own rate_limit_state"
ON nuvemshop_rate_limit_state FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM seller_integrations si
    JOIN seller_profiles sp ON sp.id = si.seller_id
    WHERE si.id = nuvemshop_rate_limit_state.integration_id
      AND sp.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "seller reads own drift_alerts" ON nuvemshop_drift_alerts;
CREATE POLICY "seller reads own drift_alerts"
ON nuvemshop_drift_alerts FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM seller_integrations si
    JOIN seller_profiles sp ON sp.id = si.seller_id
    WHERE si.id = nuvemshop_drift_alerts.integration_id
      AND sp.user_id = auth.uid()
  )
);
