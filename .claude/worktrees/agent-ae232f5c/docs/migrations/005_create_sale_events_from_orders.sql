-- Migration: Criar eventos 'sale' automaticamente baseado em pedidos confirmados
-- Data: 2025-01-27
-- Descrição: Função e trigger para gerar eventos analytics 'sale' quando pedidos são confirmados

-- ============================================
-- FUNÇÃO: Criar eventos sale para um pedido
-- ============================================
CREATE OR REPLACE FUNCTION create_sale_events_from_order(order_uuid UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  order_record RECORD;
  item_record RECORD;
  seller_user_id UUID;
BEGIN
  -- Buscar dados do pedido
  SELECT 
    o.id,
    o.user_id,
    o.seller_id,
    o.status,
    o.payment_status,
    o.created_at,
    o.payment_method,
    sp.user_id as seller_user_id
  INTO order_record
  FROM orders o
  INNER JOIN seller_profiles sp ON sp.id = o.seller_id
  WHERE o.id = order_uuid
    AND o.status IN ('PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED')
    AND o.payment_status = 'PAID';

  -- Verificar se pedido existe e está confirmado
  IF NOT FOUND THEN
    RAISE NOTICE 'Pedido % não encontrado ou não está confirmado/pago', order_uuid;
    RETURN;
  END IF;

  seller_user_id := order_record.seller_user_id;

  -- Verificar se já existem eventos sale para este pedido (evitar duplicação)
  -- Verifica tanto eventos de produtos quanto evento do pedido completo
  IF EXISTS (
    SELECT 1 
    FROM analytics_events 
    WHERE event_type = 'sale' 
      AND event_data->>'order_id' = order_uuid::text
      LIMIT 1
  ) THEN
    RAISE NOTICE 'Eventos sale já existem para o pedido %', order_uuid;
    RETURN;
  END IF;

  -- Verificar se pedido tem itens (edge case: pedidos sem itens)
  IF NOT EXISTS (
    SELECT 1 
    FROM order_items 
    WHERE order_id = order_uuid
    LIMIT 1
  ) THEN
    RAISE NOTICE 'Pedido % não tem itens, criando apenas evento do pedido completo', order_uuid;
    -- Criar apenas evento do pedido completo (sem eventos de produtos)
    INSERT INTO analytics_events (
      event_type,
      product_id,
      seller_id,
      event_data,
      created_at
    )
    VALUES (
      'sale',
      NULL,
      seller_user_id,
      jsonb_build_object(
        'user_id', order_record.user_id::text,
        'order_id', order_record.id::text,
        'total', (
          SELECT total_amount 
          FROM orders 
          WHERE id = order_uuid
        ),
        'subtotal', (
          SELECT subtotal 
          FROM orders 
          WHERE id = order_uuid
        ),
        'shipping_cost', COALESCE((
          SELECT shipping_cost 
          FROM orders 
          WHERE id = order_uuid
        ), 0),
        'discount_amount', COALESCE((
          SELECT discount_amount 
          FROM orders 
          WHERE id = order_uuid
        ), 0),
        'items_count', 0,
        'payment_method', order_record.payment_method::text,
        'is_order_total', true
      ),
      order_record.created_at
    );
    RETURN;
  END IF;

  -- Criar evento sale para cada item do pedido (produtos individuais)
  FOR item_record IN
    SELECT 
      oi.id,
      oi.product_id,
      oi.quantity,
      oi.unit_price,
      oi.total_price
    FROM order_items oi
    WHERE oi.order_id = order_uuid
  LOOP
    -- Inserir evento sale individual por produto
    INSERT INTO analytics_events (
      event_type,
      product_id,
      seller_id,
      event_data,
      created_at
    ) VALUES (
      'sale',
      item_record.product_id,
      seller_user_id,
      jsonb_build_object(
        'user_id', order_record.user_id::text,
        'order_id', order_record.id::text,
        'total', item_record.total_price,
        'quantity', item_record.quantity,
        'unit_price', item_record.unit_price,
        'payment_method', order_record.payment_method::text,
        'is_order_total', false  -- Indica que é evento de produto individual
      ),
      order_record.created_at  -- Usar data do pedido, não data atual
    );

    RAISE NOTICE 'Evento sale criado (produto): product_id=%, quantity=%, total=%', 
      item_record.product_id, item_record.quantity, item_record.total_price;
  END LOOP;

  -- Criar evento sale agregado do pedido completo (total do carrinho)
  -- Este evento representa a venda total do pedido, não de um produto específico
  -- IMPORTANTE: product_id = NULL é permitido (foreign key permite NULL)
  INSERT INTO analytics_events (
    event_type,
    product_id,  -- NULL porque é o pedido completo, não um produto específico
    seller_id,
    event_data,
    created_at
  )
  VALUES (
    'sale',
    NULL,  -- Sem product_id porque é o pedido completo (permitido pela FK)
    seller_user_id,
    jsonb_build_object(
      'user_id', order_record.user_id::text,
      'order_id', order_record.id::text,
      'total', (
        SELECT total_amount 
        FROM orders 
        WHERE id = order_uuid
      ),
      'subtotal', (
        SELECT subtotal 
        FROM orders 
        WHERE id = order_uuid
      ),
      'shipping_cost', COALESCE((
        SELECT shipping_cost 
        FROM orders 
        WHERE id = order_uuid
      ), 0),
      'discount_amount', COALESCE((
        SELECT discount_amount 
        FROM orders 
        WHERE id = order_uuid
      ), 0),
      'items_count', (
        SELECT COUNT(*) 
        FROM order_items oi2 
        WHERE oi2.order_id = order_uuid
      ),
      'payment_method', order_record.payment_method::text,
      'is_order_total', true  -- Indica que é evento do pedido completo
    ),
    order_record.created_at
  );

  RAISE NOTICE 'Evento sale criado (pedido completo): order_id=%, total=%', 
    order_record.id, (SELECT total_amount FROM orders WHERE id = order_uuid);

END;
$$;

-- ============================================
-- TRIGGER: Disparar criação de eventos quando pedido é confirmado
-- ============================================
CREATE OR REPLACE FUNCTION trigger_create_sale_events()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Disparar apenas quando status muda para PAYMENT_CONFIRMED e payment_status = PAID
  IF (
    NEW.status IN ('PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED')
    AND NEW.payment_status = 'PAID'
    AND (
      OLD.status IS NULL 
      OR OLD.status NOT IN ('PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED')
      OR OLD.payment_status != 'PAID'
    )
  ) THEN
    PERFORM create_sale_events_from_order(NEW.id);
  END IF;

  RETURN NEW;
END;
$$;

-- Criar trigger
DROP TRIGGER IF EXISTS orders_create_sale_events_trigger ON orders;
CREATE TRIGGER orders_create_sale_events_trigger
  AFTER UPDATE ON orders
  FOR EACH ROW
  EXECUTE FUNCTION trigger_create_sale_events();

-- ============================================
-- PROCESSAR PEDIDOS RETROATIVOS (opcional)
-- ============================================
-- Executar manualmente para processar pedidos antigos:
-- SELECT create_sale_events_from_order(id) 
-- FROM orders 
-- WHERE status IN ('PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED')
--   AND payment_status = 'PAID'
--   AND NOT EXISTS (
--     SELECT 1 FROM analytics_events 
--     WHERE event_type = 'sale' 
--       AND event_data->>'order_id' = orders.id::text
--   );

