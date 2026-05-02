-- 20260503000001_inventory_functions_snapshot.sql
-- Versionar funções de inventário que vivem no DB remoto.
-- NÃO MUDA COMPORTAMENTO. Só captura o estado atual em código.
-- Spec: docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md (P1).

-- =========================================
-- audit_inventory_changes
-- =========================================
CREATE OR REPLACE FUNCTION public.audit_inventory_changes()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    transaction_type VARCHAR(50);
    quantity_change INTEGER;
    previous_qty INTEGER;
    new_qty INTEGER;
BEGIN
    -- Determinar tipo de transação e mudança de quantidade
    IF TG_OP = 'INSERT' THEN
        -- INSERT = adicionar estoque = restock (quantity_change deve ser positivo)
        transaction_type := 'restock';
        quantity_change := NEW.quantity;
        previous_qty := 0;
        new_qty := NEW.quantity;
    ELSIF TG_OP = 'UPDATE' THEN
        -- UPDATE = ajuste de estoque = adjustment (qualquer valor)
        transaction_type := 'adjustment';
        quantity_change := NEW.quantity - OLD.quantity;
        previous_qty := OLD.quantity;
        new_qty := NEW.quantity;
    ELSIF TG_OP = 'DELETE' THEN
        -- DELETE = remover estoque = sale (quantity_change deve ser negativo)
        transaction_type := 'sale';
        quantity_change := -OLD.quantity;
        previous_qty := OLD.quantity;
        new_qty := 0;
    END IF;
    
    -- Registrar transação apenas se houve mudança na quantidade
    IF quantity_change != 0 THEN
        PERFORM log_inventory_transaction(
            COALESCE(NEW.product_id, OLD.product_id),
            COALESCE(NEW.id, OLD.id),
            transaction_type,
            quantity_change,
            'Automated audit from ' || TG_OP || ' operation',
            NULL,
            previous_qty,
            new_qty
        );
    END IF;
    
    -- Retornar resultado apropriado
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$function$;


-- =========================================
-- check_and_disable_inventory
-- =========================================
CREATE OR REPLACE FUNCTION public.check_and_disable_inventory(product_id uuid, size_id uuid DEFAULT NULL::uuid, color_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  specific_stock INTEGER;
  size_stock INTEGER;
  color_stock INTEGER;
  product_stock INTEGER;
BEGIN
  -- 1. Verificar estoque específico (cor/tamanho)
  IF size_id IS NOT NULL AND color_id IS NOT NULL THEN
    SELECT COALESCE(SUM(available_quantity), 0)
    INTO specific_stock
    FROM product_inventory
    WHERE product_id = check_and_disable_inventory.product_id
      AND (size_table_id = size_id OR subcategory_size_table_id = size_id)
      AND (standard_color_id = color_id OR seller_custom_color_id = color_id)
      AND is_active = true;

    IF specific_stock <= 0 THEN
      -- Desabilitar combinação específica
      UPDATE product_inventory
      SET is_active = false, updated_at = NOW()
      WHERE product_id = check_and_disable_inventory.product_id
        AND (size_table_id = size_id OR subcategory_size_table_id = size_id)
        AND (standard_color_id = color_id OR seller_custom_color_id = color_id);
    END IF;
  END IF;

  -- 2. Verificar se tamanho esgotou
  IF size_id IS NOT NULL THEN
    SELECT COALESCE(SUM(available_quantity), 0)
    INTO size_stock
    FROM product_inventory
    WHERE product_id = check_and_disable_inventory.product_id
      AND (size_table_id = size_id OR subcategory_size_table_id = size_id)
      AND is_active = true;
    
    IF size_stock <= 0 THEN
      -- Desabilitar todas as combinações do tamanho
      UPDATE product_inventory
      SET is_active = false, updated_at = NOW()
      WHERE product_id = check_and_disable_inventory.product_id
        AND (size_table_id = size_id OR subcategory_size_table_id = size_id);
    END IF;
  END IF;

  -- 3. Verificar se cor esgotou
  IF color_id IS NOT NULL THEN
    SELECT COALESCE(SUM(available_quantity), 0)
    INTO color_stock
    FROM product_inventory
    WHERE product_id = check_and_disable_inventory.product_id
      AND (standard_color_id = color_id OR seller_custom_color_id = color_id)
      AND is_active = true;
    
    IF color_stock <= 0 THEN
      -- Desabilitar todas as combinações da cor
      UPDATE product_inventory
      SET is_active = false, updated_at = NOW()
      WHERE product_id = check_and_disable_inventory.product_id
        AND (standard_color_id = color_id OR seller_custom_color_id = color_id);
    END IF;
  END IF;

  -- 4. Verificar se produto esgotou
  SELECT COALESCE(SUM(available_quantity), 0)
  INTO product_stock
  FROM product_inventory
  WHERE product_id = check_and_disable_inventory.product_id
    AND is_active = true;
  
  IF product_stock <= 0 THEN
    -- Desabilitar produto completo
    UPDATE products
    SET is_in_stock = false, updated_at = NOW()
    WHERE id = check_and_disable_inventory.product_id;
  END IF;

EXCEPTION
  WHEN OTHERS THEN
    -- Log do erro mas não falha a operação
    RAISE WARNING 'Erro ao verificar e desabilitar estoque: %', SQLERRM;
END;
$function$;


-- =========================================
-- check_availability
-- =========================================
CREATE OR REPLACE FUNCTION public.check_availability(p_product_id uuid, p_size_id uuid, p_color_id uuid, p_quantity integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  result JSON;
  product_info RECORD;
  inventory_data RECORD;
BEGIN
  -- 1. Buscar informações do produto em uma única query otimizada
  SELECT 
    EXISTS(
      SELECT 1 FROM product_inventory 
      WHERE product_id = p_product_id 
        AND (size_table_id IS NOT NULL OR subcategory_size_table_id IS NOT NULL)
        AND is_active = true
    ) as has_sizes,
    EXISTS(
      SELECT 1 FROM product_inventory 
      WHERE product_id = p_product_id 
        AND (standard_color_id IS NOT NULL OR seller_custom_color_id IS NOT NULL)
        AND is_active = true
    ) as has_colors
  INTO product_info;

  -- 2. Validar seleções baseadas no tipo do produto
  IF product_info.has_sizes AND p_size_id IS NULL THEN
    RETURN json_build_object(
      'isAvailable', false,
      'availableQuantity', 0,
      'reason', 'Produto requer seleção de tamanho',
      'alternatives', '[]'::json
    );
  END IF;

  IF product_info.has_colors AND p_color_id IS NULL THEN
    RETURN json_build_object(
      'isAvailable', false,
      'availableQuantity', 0,
      'reason', 'Produto requer seleção de cor',
      'alternatives', '[]'::json
    );
  END IF;

  -- 3. Buscar estoque específico em uma única query otimizada
  SELECT 
    pi.available_quantity,
    pi.quantity,
    pi.reserved_quantity,
    pi.is_active,
    pi.id as inventory_id
  INTO inventory_data
  FROM product_inventory pi
  WHERE pi.product_id = p_product_id
    AND pi.is_active = true
    AND (p_size_id IS NULL OR pi.size_table_id = p_size_id OR pi.subcategory_size_table_id = p_size_id)
    AND (p_color_id IS NULL OR pi.standard_color_id = p_color_id OR pi.seller_custom_color_id = p_color_id);

  -- 4. Verificar se encontrou estoque
  IF inventory_data IS NULL THEN
    RETURN json_build_object(
      'isAvailable', false,
      'availableQuantity', 0,
      'reason', 'Combinação não encontrada ou desabilitada',
      'alternatives', '[]'::json
    );
  END IF;

  -- 5. Verificar se quantidade solicitada está disponível
  IF inventory_data.available_quantity < p_quantity THEN
    RETURN json_build_object(
      'isAvailable', false,
      'availableQuantity', inventory_data.available_quantity,
      'reason', 'Estoque insuficiente',
      'alternatives', '[]'::json
    );
  END IF;

  -- 6. Retornar disponibilidade confirmada
  RETURN json_build_object(
    'isAvailable', true,
    'availableQuantity', inventory_data.available_quantity,
    'reason', 'Disponível',
    'alternatives', '[]'::json,
    'inventoryId', inventory_data.inventory_id
  );

EXCEPTION
  WHEN OTHERS THEN
    -- Log do erro para debug
    RAISE LOG 'Erro em check_availability: %', SQLERRM;
    RETURN json_build_object(
      'isAvailable', false,
      'availableQuantity', 0,
      'reason', 'Erro interno do servidor: ' || SQLERRM,
      'alternatives', '[]'::json
    );
END;
$function$;


-- =========================================
-- expire_reservations
-- =========================================
CREATE OR REPLACE FUNCTION public.expire_reservations()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  expired_reservation RECORD;
  inventory_data RECORD;
BEGIN
  -- Processar reservas expiradas usando LEFT JOIN
  FOR expired_reservation IN
    SELECT 
      sl.id,
      sl.product_id,
      sl.inventory_id,
      sl.quantity_change,
      sl.new_quantity,
      sl.user_id,
      sl.client_request_id
    FROM stock_ledger sl
    LEFT JOIN stock_ledger sl2 ON (
      sl2.transaction_type = 'expiration' 
      AND sl2.client_request_id = sl.client_request_id
    )
    WHERE sl.transaction_type = 'reservation'
      AND sl.reservation_expires_at < NOW()
      AND sl2.id IS NULL  -- Não tem registro de expiração
  LOOP
    -- Buscar dados atuais do estoque
    SELECT 
      pi.reserved_quantity,
      pi.available_quantity
    INTO inventory_data
    FROM product_inventory pi
    WHERE pi.id = expired_reservation.inventory_id;

    -- CORREÇÃO: Diminuir reserved_quantity (liberar reserva)
    UPDATE product_inventory
    SET 
      reserved_quantity = GREATEST(0, reserved_quantity - ABS(expired_reservation.quantity_change)),
      updated_at = NOW()
    WHERE id = expired_reservation.inventory_id;

    -- Registrar expiração com quantidade positiva (libera estoque)
    INSERT INTO stock_ledger (
      product_id,
      inventory_id,
      transaction_type,
      quantity_change,
      previous_quantity,
      new_quantity,
      user_id,
      client_request_id,
      reason
    ) VALUES (
      expired_reservation.product_id,
      expired_reservation.inventory_id,
      'expiration',
      ABS(expired_reservation.quantity_change),
      expired_reservation.new_quantity,
      COALESCE(inventory_data.available_quantity, 0) + ABS(expired_reservation.quantity_change),
      expired_reservation.user_id,
      expired_reservation.client_request_id,
      'Reserva expirada automaticamente'
    );
  END LOOP;

EXCEPTION
  WHEN OTHERS THEN
    -- Log do erro mas não falha a operação
    RAISE WARNING 'Erro ao expirar reservas: %', SQLERRM;
END;
$function$;


-- =========================================
-- fn_decrement_stock_on_order_item
-- =========================================
CREATE OR REPLACE FUNCTION public.fn_decrement_stock_on_order_item()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  IF NEW.selected_size IS NULL OR NEW.selected_color IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE product_inventory
  SET
    quantity   = GREATEST(0, quantity - NEW.quantity),
    updated_at = NOW()
  WHERE product_id = NEW.product_id
    AND size_name   = NEW.selected_size
    AND color_name  = NEW.selected_color
    AND is_active   = true;

  RETURN NEW;
END;
$function$;


-- =========================================
-- fn_restore_stock_on_order_cancel
-- =========================================
CREATE OR REPLACE FUNCTION public.fn_restore_stock_on_order_cancel()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  IF NEW.status IN ('CANCELLED', 'REFUNDED')
     AND (OLD.status IS NULL OR OLD.status NOT IN ('CANCELLED', 'REFUNDED')) THEN

    UPDATE product_inventory pi
    SET
      quantity   = pi.quantity + oi.quantity,
      updated_at = NOW()
    FROM order_items oi
    WHERE oi.order_id   = NEW.id
      AND pi.product_id = oi.product_id
      AND pi.size_name  = oi.selected_size
      AND pi.color_name = oi.selected_color
      AND pi.is_active  = true;

  END IF;

  RETURN NEW;
END;
$function$;


-- =========================================
-- log_inventory_transaction
-- =========================================
CREATE OR REPLACE FUNCTION public.log_inventory_transaction(p_product_id uuid, p_inventory_id uuid, p_transaction_type character varying, p_quantity_change integer, p_reason text DEFAULT NULL::text, p_reference_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
AS $function$
DECLARE
    transaction_id UUID;
BEGIN
    -- Gerar ID único para a transação
    transaction_id := gen_random_uuid();
    
    -- Inserir na tabela inventory_transactions
    INSERT INTO inventory_transactions (
        id,
        product_id,
        inventory_id,
        transaction_type,
        quantity_change,
        reason,
        reference_id,
        created_at
    ) VALUES (
        transaction_id,
        p_product_id,
        p_inventory_id,
        p_transaction_type,
        p_quantity_change,
        p_reason,
        p_reference_id,
        NOW()
    );
    
    RETURN transaction_id;
END;
$function$;


CREATE OR REPLACE FUNCTION public.log_inventory_transaction(p_product_id uuid, p_inventory_id uuid, p_transaction_type character varying, p_quantity_change integer, p_reason text DEFAULT NULL::text, p_reference_id uuid DEFAULT NULL::uuid, p_previous_quantity integer DEFAULT 0, p_new_quantity integer DEFAULT 0)
 RETURNS uuid
 LANGUAGE plpgsql
AS $function$
DECLARE
    transaction_id UUID;
BEGIN
    -- Gerar ID único para a transação
    transaction_id := gen_random_uuid();
    
    -- Inserir na tabela inventory_transactions
    INSERT INTO inventory_transactions (
        id,
        product_id,
        inventory_id,
        transaction_type,
        quantity_change,
        previous_quantity,
        new_quantity,
        reason,
        order_id,
        created_at
    ) VALUES (
        transaction_id,
        p_product_id,
        p_inventory_id,
        p_transaction_type,
        p_quantity_change,
        p_previous_quantity,
        p_new_quantity,
        p_reason,
        p_reference_id,
        NOW()
    );
    
    RETURN transaction_id;
END;
$function$;


-- =========================================
-- process_inventory_sale
-- =========================================
CREATE OR REPLACE FUNCTION public.process_inventory_sale(p_product_id uuid, p_variant_id uuid, p_quantity integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    -- Processar venda
    UPDATE public.product_inventory
    SET 
        available_quantity = available_quantity - p_quantity,
        sold_quantity = sold_quantity + p_quantity,
        updated_at = NOW()
    WHERE product_id = p_product_id AND variant_id = p_variant_id;
    
    RETURN FOUND;
END;
$function$;


CREATE OR REPLACE FUNCTION public.process_inventory_sale(product_id uuid, size_id uuid, color_id uuid, quantity integer, order_id uuid, user_id uuid, client_request_id uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  result JSON;
  availability JSON;
  inventory_data RECORD;
  previous_quantity INTEGER;
  new_quantity INTEGER;
  existing_transaction RECORD;
BEGIN
  -- Verificar idempotência se client_request_id fornecido
  IF client_request_id IS NOT NULL THEN
    SELECT * INTO existing_transaction
    FROM stock_ledger
    WHERE client_request_id = process_inventory_sale.client_request_id
      AND transaction_type = 'sale';
    
    IF existing_transaction IS NOT NULL THEN
      RETURN json_build_object(
        'success', true,
        'idempotent', true,
        'transactionId', existing_transaction.id,
        'availableQuantity', existing_transaction.new_quantity
      );
    END IF;
  END IF;

  -- Verificar disponibilidade final
  availability := check_availability(product_id, size_id, color_id, quantity);
  
  IF NOT (availability->>'isAvailable')::boolean THEN
    RETURN json_build_object(
      'success', false,
      'error', availability->>'reason',
      'availableQuantity', (availability->>'availableQuantity')::integer
    );
  END IF;

  -- Buscar dados do estoque
  SELECT 
    pi.id as inventory_id,
    pi.available_quantity,
    pi.quantity
  INTO inventory_data
  FROM product_inventory pi
  WHERE pi.product_id = process_inventory_sale.product_id
    AND pi.is_active = true
    AND (size_id IS NULL OR pi.size_table_id = size_id OR pi.subcategory_size_table_id = size_id)
    AND (color_id IS NULL OR pi.standard_color_id = color_id OR pi.seller_custom_color_id = color_id);

  -- Verificar se encontrou estoque
  IF inventory_data IS NULL THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Estoque não encontrado'
    );
  END IF;

  -- Calcular quantidades
  previous_quantity := inventory_data.available_quantity;
  new_quantity := previous_quantity - quantity;

  -- Atualizar estoque
  UPDATE product_inventory 
  SET 
    quantity = quantity - process_inventory_sale.quantity,
    updated_at = NOW()
  WHERE id = inventory_data.inventory_id;

  -- Registrar transação no inventory_transactions (compatibilidade)
  INSERT INTO inventory_transactions (
    product_id,
    inventory_id,
    transaction_type,
    quantity_change,
    previous_quantity,
    new_quantity,
    order_id,
    user_id,
    reason
  ) VALUES (
    process_inventory_sale.product_id,
    inventory_data.inventory_id,
    'sale',
    -process_inventory_sale.quantity,
    previous_quantity,
    new_quantity,
    process_inventory_sale.order_id,
    process_inventory_sale.user_id,
    'Venda processada'
  );

  -- Registrar no stock_ledger (auditoria completa)
  INSERT INTO stock_ledger (
    product_id,
    inventory_id,
    transaction_type,
    quantity_change,
    previous_quantity,
    new_quantity,
    client_request_id,
    order_id,
    user_id,
    reason
  ) VALUES (
    process_inventory_sale.product_id,
    inventory_data.inventory_id,
    'sale',
    -process_inventory_sale.quantity,
    previous_quantity,
    new_quantity,
    process_inventory_sale.client_request_id,
    process_inventory_sale.order_id,
    process_inventory_sale.user_id,
    'Venda processada'
  );

  -- Verificar se precisa desabilitar
  PERFORM check_and_disable_inventory(
    process_inventory_sale.product_id, 
    size_id, 
    color_id
  );

  -- Retornar sucesso
  RETURN json_build_object(
    'success', true,
    'availableQuantity', new_quantity,
    'transactionId', (SELECT id FROM stock_ledger WHERE client_request_id = process_inventory_sale.client_request_id LIMIT 1)
  );

EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Erro interno do servidor'
    );
END;
$function$;


-- =========================================
-- reserve_inventory
-- =========================================
CREATE OR REPLACE FUNCTION public.reserve_inventory(client_request_id uuid, color_id uuid, expires_in_minutes integer, product_id uuid, quantity integer, size_id uuid, user_id uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  result JSON;
  availability JSON;
  inventory_data RECORD;
  previous_quantity INTEGER;
  new_quantity INTEGER;
  existing_reservation RECORD;
  reservation_expires_at TIMESTAMP;
BEGIN
  -- ✅ CORREÇÃO: Verificar idempotência com consulta mais específica
  SELECT * INTO existing_reservation
  FROM stock_ledger sl
  WHERE sl.client_request_id = reserve_inventory.client_request_id
    AND sl.transaction_type = 'reservation'
    AND sl.user_id = reserve_inventory.user_id;
  
  IF existing_reservation IS NOT NULL THEN
    RETURN json_build_object(
      'success', true,
      'idempotent', true,
      'reservationId', existing_reservation.id,
      'expiresAt', existing_reservation.reservation_expires_at
    );
  END IF;

  -- ✅ Verificar disponibilidade
  availability := check_availability(
    reserve_inventory.product_id, 
    reserve_inventory.size_id, 
    reserve_inventory.color_id, 
    reserve_inventory.quantity
  );
  
  IF NOT (availability->>'isAvailable')::boolean THEN
    RETURN json_build_object(
      'success', false,
      'error', availability->>'reason',
      'availableQuantity', (availability->>'availableQuantity')::integer
    );
  END IF;

  -- ✅ Buscar dados do estoque
  SELECT 
    pi.id as inventory_id,
    pi.available_quantity,
    pi.quantity
  INTO inventory_data
  FROM product_inventory pi
  WHERE pi.product_id = reserve_inventory.product_id
    AND pi.is_active = true
    AND (reserve_inventory.size_id IS NULL OR pi.size_table_id = reserve_inventory.size_id OR pi.subcategory_size_table_id = reserve_inventory.size_id)
    AND (reserve_inventory.color_id IS NULL OR pi.standard_color_id = reserve_inventory.color_id OR pi.seller_custom_color_id = reserve_inventory.color_id)
  LIMIT 1;

  -- ✅ Verificar se encontrou estoque
  IF inventory_data IS NULL THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Estoque não encontrado'
    );
  END IF;

  -- ✅ Calcular quantidades
  previous_quantity := inventory_data.available_quantity;
  new_quantity := previous_quantity - reserve_inventory.quantity;
  reservation_expires_at := NOW() + (expires_in_minutes || ' minutes')::INTERVAL;

  -- ✅ Atualizar estoque (reservar)
  UPDATE product_inventory 
  SET 
    reserved_quantity = reserved_quantity + reserve_inventory.quantity,
    updated_at = NOW()
  WHERE id = inventory_data.inventory_id;

  -- ✅ Registrar reserva no stock_ledger com tratamento de duplicata
  BEGIN
    INSERT INTO stock_ledger (
      product_id,
      inventory_id,
      transaction_type,
      quantity_change,
      previous_quantity,
      new_quantity,
      client_request_id,
      reservation_expires_at,
      user_id,
      reason
    ) VALUES (
      reserve_inventory.product_id,
      inventory_data.inventory_id,
      'reservation',
      -reserve_inventory.quantity,
      previous_quantity,
      new_quantity,
      reserve_inventory.client_request_id,
      reservation_expires_at,
      reserve_inventory.user_id,
      'Reserva temporária (carrinho)'
    );
  EXCEPTION
    WHEN unique_violation THEN
      -- Se já existe, buscar o registro existente e retornar idempotente
      SELECT * INTO existing_reservation
      FROM stock_ledger sl
      WHERE sl.client_request_id = reserve_inventory.client_request_id
        AND sl.transaction_type = 'reservation'
        AND sl.user_id = reserve_inventory.user_id;
      
      IF existing_reservation IS NOT NULL THEN
        RETURN json_build_object(
          'success', true,
          'idempotent', true,
          'reservationId', existing_reservation.id,
          'expiresAt', existing_reservation.reservation_expires_at
        );
      END IF;
  END;

  -- ✅ Retornar sucesso
  RETURN json_build_object(
    'success', true,
    'reservationId', (SELECT sl.id FROM stock_ledger sl WHERE sl.client_request_id = reserve_inventory.client_request_id LIMIT 1),
    'expiresAt', reservation_expires_at,
    'availableQuantity', new_quantity
  );

-- ✅ Tratamento de erro geral
EXCEPTION
  WHEN OTHERS THEN
    RAISE LOG 'Error in reserve_inventory: % (SQLSTATE: %)', SQLERRM, SQLSTATE;
    RETURN json_build_object(
      'success', false,
      'error', SQLERRM,
      'sqlstate', SQLSTATE
    );
END;
$function$;


-- =========================================
-- sync_product_stock
-- =========================================
CREATE OR REPLACE FUNCTION public.sync_product_stock()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    product_uuid UUID;
    total_quantity INTEGER;
    total_available INTEGER;
    has_stock BOOLEAN;
    variant_count INTEGER;
BEGIN
    -- Determinar o product_id baseado na operação
    IF TG_OP = 'DELETE' THEN
        product_uuid := OLD.product_id;
    ELSE
        product_uuid := NEW.product_id;
    END IF;

    -- Calcular totais do estoque considerando variantes
    SELECT 
        COALESCE(SUM(quantity), 0),           -- Total de todas as variantes
        COALESCE(SUM(available_quantity), 0),  -- Total disponível de todas as variantes
        COALESCE(SUM(available_quantity), 0) > 0, -- Se tem estoque disponível
        COUNT(DISTINCT CONCAT(
            COALESCE(size_name, ''), 
            '|', 
            COALESCE(color_name, '')
        )) as variants_count
    INTO total_quantity, total_available, has_stock, variant_count
    FROM product_inventory 
    WHERE product_id = product_uuid AND is_active = true;

    -- Atualizar tabela products com informações corretas
    UPDATE products 
    SET 
        stock_quantity = total_quantity,        -- Total de todas as variantes
        total_stock = total_quantity,           -- Total de todas as variantes  
        is_in_stock = has_stock,                -- Se tem estoque disponível
        updated_at = NOW()
    WHERE id = product_uuid;

    -- Log para debug
    RAISE LOG 'Sincronização de estoque - Produto: %, Total: %, Disponível: %, Variantes: %', 
        product_uuid, total_quantity, total_available, variant_count;

    -- Retornar resultado apropriado
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$function$;


