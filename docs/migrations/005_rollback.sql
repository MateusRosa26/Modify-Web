-- Rollback da Migration 005: Remover função e trigger de criação de eventos sale
-- Data: 2025-01-27
-- Uso: Execute este script se precisar reverter a migration 005

-- ============================================
-- REMOVER TRIGGER
-- ============================================
DROP TRIGGER IF EXISTS orders_create_sale_events_trigger ON orders;

-- ============================================
-- REMOVER FUNÇÕES
-- ============================================
DROP FUNCTION IF EXISTS trigger_create_sale_events();
DROP FUNCTION IF EXISTS create_sale_events_from_order(UUID);

-- ============================================
-- OPCIONAL: Remover eventos sale criados pela migration
-- ============================================
-- Descomente as linhas abaixo se quiser remover TODOS os eventos sale criados:
-- DELETE FROM analytics_events 
-- WHERE event_type = 'sale' 
--   AND event_data->>'order_id' IS NOT NULL
--   AND created_at >= '2025-01-27'::timestamp;  -- Ajuste a data conforme necessário

