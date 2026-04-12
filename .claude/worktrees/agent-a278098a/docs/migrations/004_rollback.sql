-- Rollback Migration 004: Remover os 10 novos event types
-- Data: 2026-01-13
-- Versão: 004_rollback
-- Uso: Apenas se necessário reverter a migration 004

-- Restaurar constraint com apenas os 5 tipos originais
ALTER TABLE public.analytics_events
DROP CONSTRAINT analytics_events_event_type_check,
ADD CONSTRAINT analytics_events_event_type_check
CHECK (event_type::text = ANY (ARRAY[
  'product_view'::text,
  'store_view'::text,
  'cart_add'::text,
  'order_review'::text,
  'sale'::text
]));

-- Retornar confirmação
SELECT 
  '⚠️ Rollback 004 aplicado - voltou aos 5 tipos originais' as status,
  5 as total_event_types;

