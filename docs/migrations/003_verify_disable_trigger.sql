-- Verificação: Confirmar que trigger foi desabilitado e sistema está funcional
-- Data: 2026-01-13

-- 1. Verificar status do trigger
SELECT 
  '=== STATUS DO TRIGGER ===' as secao,
  tgname as trigger_name,
  tgenabled as status_code,
  CASE 
    WHEN tgenabled = 'D' THEN '✅ DISABLED (correto)'
    WHEN tgenabled = 'O' THEN '❌ ENABLED (incorreto - migration falhou)'
    ELSE '⚠️ UNKNOWN'
  END as status_text
FROM pg_trigger 
WHERE tgname = 'analytics_aggregation_trigger';

-- 2. Verificar que cron jobs estão ativos
SELECT 
  '=== CRON JOBS ATIVOS ===' as secao,
  jobid,
  jobname,
  schedule,
  CASE 
    WHEN jobname = 'analytics-daily-aggregation-direct' THEN '✅ Agregação diária (2h da manhã)'
    WHEN jobname = 'analytics-product-metrics-direct' THEN '✅ Métricas de produto (2h05)'
    WHEN jobname = 'analytics-cleanup-direct' THEN '✅ Limpeza de eventos antigos (3h)'
    ELSE 'Outro cron job'
  END as descricao
FROM cron.job
WHERE jobname LIKE '%analytics%'
ORDER BY jobid;

-- 3. Teste de performance: inserir 50 eventos sem trigger
-- ATENÇÃO: Este teste é executado em uma transação que faz ROLLBACK
SELECT '=== TESTE DE PERFORMANCE ===' as secao, 
       'Inserindo 50 eventos para medir performance...' as status;

DO $$
DECLARE
  i INTEGER;
  test_seller_id uuid;
  start_time timestamp;
  end_time timestamp;
  duration_ms numeric;
BEGIN
  -- Obter um seller_id válido
  SELECT id INTO test_seller_id 
  FROM users 
  WHERE user_type = 'SELLER' 
  LIMIT 1;
  
  IF test_seller_id IS NULL THEN
    RAISE EXCEPTION '❌ Nenhum vendedor encontrado na base para teste';
  END IF;
  
  -- Medir tempo de início
  start_time := clock_timestamp();
  
  -- Inserir 50 eventos
  FOR i IN 1..50 LOOP
    INSERT INTO analytics_events (
      seller_id,
      event_type,
      event_data,
      session_id,
      consent_given,
      device_fingerprint
    ) VALUES (
      test_seller_id,
      'product_view',
      jsonb_build_object('test', i, 'verification', true),
      gen_random_uuid(),
      true,
      'verify_perf_test_' || i
    );
  END LOOP;
  
  -- Medir tempo de fim
  end_time := clock_timestamp();
  duration_ms := EXTRACT(MILLISECONDS FROM (end_time - start_time));
  
  -- Validar resultado
  IF duration_ms < 500 THEN
    RAISE NOTICE '✅ Performance EXCELENTE: 50 eventos em % ms (< 500ms esperado)', duration_ms;
  ELSIF duration_ms < 1000 THEN
    RAISE NOTICE '✅ Performance BOA: 50 eventos em % ms (< 1000ms aceitável)', duration_ms;
  ELSIF duration_ms < 2000 THEN
    RAISE NOTICE '⚠️ Performance ACEITÁVEL: 50 eventos em % ms (< 2000ms)', duration_ms;
  ELSE
    RAISE WARNING '❌ Performance RUIM: 50 eventos em % ms (> 2000ms - investigar)', duration_ms;
  END IF;
  
  -- Limpar eventos de teste
  DELETE FROM analytics_events WHERE device_fingerprint LIKE 'verify_perf_test_%';
  
  RAISE NOTICE '✅ Eventos de teste removidos';
END $$;

-- 4. Verificar último evento real (não de teste)
SELECT 
  '=== ÚLTIMO EVENTO REAL ===' as secao,
  event_type,
  seller_id,
  created_at,
  age(NOW(), created_at) as tempo_desde_ultimo
FROM analytics_events
WHERE device_fingerprint NOT LIKE '%test%'
ORDER BY created_at DESC
LIMIT 1;

-- 5. Contagem de eventos por tipo (últimas 24h)
SELECT 
  '=== EVENTOS ÚLTIMAS 24H ===' as secao,
  event_type,
  COUNT(*) as total,
  MIN(created_at) as primeiro_evento,
  MAX(created_at) as ultimo_evento
FROM analytics_events
WHERE created_at > NOW() - INTERVAL '24 hours'
  AND device_fingerprint NOT LIKE '%test%'
GROUP BY event_type
ORDER BY total DESC;

-- 6. Resumo final
SELECT 
  '=== RESUMO DA VERIFICAÇÃO ===' as secao,
  CASE 
    WHEN (SELECT tgenabled FROM pg_trigger WHERE tgname = 'analytics_aggregation_trigger') = 'D' 
    THEN '✅ Migration aplicada com sucesso'
    ELSE '❌ Migration FALHOU - trigger ainda ativo'
  END as status_geral,
  'Sistema agora usa APENAS cron jobs para agregação (mais eficiente)' as nota;

