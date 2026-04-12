-- Migration 008: Criar Trigger para Popular analytics_product_metrics
-- Data: 2026-01-19
-- Descrição: Popula automaticamente analytics_product_metrics quando eventos são criados
--            Isso permite usar dados agregados como fonte principal, evitando dados inflados

-- Função para atualizar analytics_product_metrics quando evento é criado
CREATE OR REPLACE FUNCTION update_product_metrics_on_event()
RETURNS TRIGGER AS $$
DECLARE
  event_date DATE;
  current_views INTEGER;
  current_sales INTEGER;
  current_revenue NUMERIC;
  new_views INTEGER;
  new_sales INTEGER;
  new_revenue NUMERIC;
  conversion_rate_calc NUMERIC;
BEGIN
  -- Só processar se for evento relacionado a produto
  IF NEW.product_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Obter data do evento
  event_date := DATE(NEW.created_at);

  -- Buscar métricas atuais do produto para o dia
  SELECT 
    COALESCE(views, 0),
    COALESCE(sales, 0),
    COALESCE(revenue, 0)
  INTO current_views, current_sales, current_revenue
  FROM analytics_product_metrics
  WHERE seller_id = NEW.seller_id
    AND product_id = NEW.product_id
    AND date = event_date;

  -- Calcular novos valores baseado no tipo de evento
  new_views := current_views;
  new_sales := current_sales;
  new_revenue := current_revenue;

  IF NEW.event_type = 'product_view' THEN
    new_views := current_views + 1;
  ELSIF NEW.event_type = 'sale' THEN
    new_sales := current_sales + 1;
    new_revenue := current_revenue + COALESCE((NEW.event_data->>'total')::numeric, 0);
  END IF;

  -- Calcular taxa de conversão
  IF new_views > 0 THEN
    conversion_rate_calc := ROUND(
      LEAST(
        (new_sales::numeric / new_views::numeric) * 100,
        100
      ),
      2
    );
  ELSE
    conversion_rate_calc := 0;
  END IF;

  -- Inserir ou atualizar métricas do produto
  INSERT INTO analytics_product_metrics (
    seller_id,
    product_id,
    date,
    views,
    sales,
    revenue,
    conversion_rate,
    created_at,
    updated_at
  ) VALUES (
    NEW.seller_id,
    NEW.product_id,
    event_date,
    new_views,
    new_sales,
    new_revenue,
    conversion_rate_calc,
    NOW(),
    NOW()
  )
  ON CONFLICT (seller_id, product_id, date) 
  DO UPDATE SET
    views = EXCLUDED.views,
    sales = EXCLUDED.sales,
    revenue = EXCLUDED.revenue,
    conversion_rate = EXCLUDED.conversion_rate,
    updated_at = NOW();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Criar trigger que executa a função após inserir evento
DROP TRIGGER IF EXISTS trigger_update_product_metrics ON analytics_events;
CREATE TRIGGER trigger_update_product_metrics
  AFTER INSERT ON analytics_events
  FOR EACH ROW
  WHEN (NEW.product_id IS NOT NULL AND NEW.event_type IN ('product_view', 'sale'))
  EXECUTE FUNCTION update_product_metrics_on_event();

-- Verificar se o trigger foi criado
DO $$
DECLARE
  trigger_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO trigger_count
  FROM information_schema.triggers
  WHERE trigger_name = 'trigger_update_product_metrics'
    AND event_object_table = 'analytics_events';
  
  IF trigger_count > 0 THEN
    RAISE NOTICE '✅ Trigger criado com sucesso';
  ELSE
    RAISE WARNING '⚠️ Trigger não foi criado';
  END IF;
END $$;
