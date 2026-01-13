-- Verificação Migration 004: Testar os 10 novos event types
-- Data: 2026-01-13
-- Versão: 004_verify

-- 1. Verificar o constraint atual
SELECT 
  '1️⃣ CONSTRAINT ATUALIZADO' as verificacao,
  conname,
  pg_get_constraintdef(oid) as definicao
FROM pg_constraint 
WHERE conname = 'analytics_events_event_type_check';

-- 2. Testar inserção de cada novo tipo (1 de cada)
-- Obs: Vamos usar um seller_id de teste válido

-- Limpar testes anteriores
DELETE FROM public.analytics_events WHERE device_fingerprint = 'test_004_verify';

-- Inserir 1 evento de cada novo tipo
INSERT INTO public.analytics_events (
  id, seller_id, event_type, event_data, created_at, session_id, consent_given, device_fingerprint
) VALUES
  -- Sprint 1 - Críticos
  (gen_random_uuid(), '0e1aee9e-e291-4c50-b822-82bdd4613f9a', 'cart_remove', '{"test": true, "type": "cart_remove"}'::jsonb, NOW(), gen_random_uuid(), TRUE, 'test_004_verify'),
  (gen_random_uuid(), '0e1aee9e-e291-4c50-b822-82bdd4613f9a', 'wishlist_add', '{"test": true, "type": "wishlist_add"}'::jsonb, NOW(), gen_random_uuid(), TRUE, 'test_004_verify'),
  (gen_random_uuid(), '0e1aee9e-e291-4c50-b822-82bdd4613f9a', 'wishlist_remove', '{"test": true, "type": "wishlist_remove"}'::jsonb, NOW(), gen_random_uuid(), TRUE, 'test_004_verify'),
  (gen_random_uuid(), '0e1aee9e-e291-4c50-b822-82bdd4613f9a', 'checkout_start', '{"test": true, "type": "checkout_start"}'::jsonb, NOW(), gen_random_uuid(), TRUE, 'test_004_verify'),
  (gen_random_uuid(), '0e1aee9e-e291-4c50-b822-82bdd4613f9a', 'checkout_step', '{"test": true, "type": "checkout_step"}'::jsonb, NOW(), gen_random_uuid(), TRUE, 'test_004_verify'),
  (gen_random_uuid(), '0e1aee9e-e291-4c50-b822-82bdd4613f9a', 'coupon_applied', '{"test": true, "type": "coupon_applied"}'::jsonb, NOW(), gen_random_uuid(), TRUE, 'test_004_verify'),
  (gen_random_uuid(), '0e1aee9e-e291-4c50-b822-82bdd4613f9a', 'coupon_removed', '{"test": true, "type": "coupon_removed"}'::jsonb, NOW(), gen_random_uuid(), TRUE, 'test_004_verify'),
  -- Sprint 2 - Importantes
  (gen_random_uuid(), '0e1aee9e-e291-4c50-b822-82bdd4613f9a', 'search', '{"test": true, "type": "search"}'::jsonb, NOW(), gen_random_uuid(), TRUE, 'test_004_verify'),
  (gen_random_uuid(), '0e1aee9e-e291-4c50-b822-82bdd4613f9a', 'filter_applied', '{"test": true, "type": "filter_applied"}'::jsonb, NOW(), gen_random_uuid(), TRUE, 'test_004_verify'),
  (gen_random_uuid(), '0e1aee9e-e291-4c50-b822-82bdd4613f9a', 'payment_method_selected', '{"test": true, "type": "payment_method_selected"}'::jsonb, NOW(), gen_random_uuid(), TRUE, 'test_004_verify');

-- 3. Verificar que todos foram inseridos
SELECT 
  '2️⃣ TESTES DE INSERÇÃO' as verificacao,
  event_type,
  COUNT(*) as total,
  '✅ Sucesso' as status
FROM public.analytics_events
WHERE device_fingerprint = 'test_004_verify'
GROUP BY event_type
ORDER BY event_type;

-- 4. Contar total de tipos testados
SELECT 
  '3️⃣ RESUMO FINAL' as verificacao,
  COUNT(DISTINCT event_type) as tipos_testados,
  '10 esperados' as esperado,
  CASE 
    WHEN COUNT(DISTINCT event_type) = 10 THEN '✅ TODOS OS 10 TIPOS FUNCIONANDO'
    ELSE '❌ ALGUM TIPO FALHOU'
  END as resultado
FROM public.analytics_events
WHERE device_fingerprint = 'test_004_verify';

-- 5. Limpar dados de teste
DELETE FROM public.analytics_events WHERE device_fingerprint = 'test_004_verify';

SELECT '4️⃣ LIMPEZA CONCLUÍDA - Migration 004 verificada com sucesso!' as resultado;

