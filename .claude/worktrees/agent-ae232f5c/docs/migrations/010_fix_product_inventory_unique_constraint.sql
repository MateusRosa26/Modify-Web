-- =====================================================
-- MIGRATION: 010_fix_product_inventory_unique_constraint
-- =====================================================
-- Descrição: Corrige a constraint única de product_inventory para incluir size_name
--            Permite múltiplos tamanhos (M, G, XG) da mesma cor para o mesmo produto
-- Data: 2025-01-XX
-- Rollback: Ver arquivo 010_rollback_fix_product_inventory_unique_constraint.sql
-- =====================================================

-- =====================================================
-- PARTE 1: REMOVER CONSTRAINTS ANTIGAS (se existirem)
-- =====================================================

-- Remover constraint antiga que não inclui size_name
DO $$ 
BEGIN
  -- Tentar remover constraint antiga baseada em size_table_id
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'product_inventory_product_id_size_table_id_standard_color_i_key'
  ) THEN
    ALTER TABLE product_inventory 
    DROP CONSTRAINT product_inventory_product_id_size_table_id_standard_color_i_key;
    RAISE NOTICE 'Constraint antiga removida: product_inventory_product_id_size_table_id_standard_color_i_key';
  END IF;

  -- Tentar remover outras variações possíveis da constraint
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname LIKE 'product_inventory_product_id_size_table_id%standard_color%'
    AND conname != 'product_inventory_product_id_size_table_id_standard_color_i_key'
  ) THEN
    -- Encontrar e remover outras variações
    FOR constraint_name IN 
      SELECT conname FROM pg_constraint 
      WHERE conname LIKE 'product_inventory_product_id_size_table_id%standard_color%'
      AND conname != 'product_inventory_product_id_size_table_id_standard_color_i_key'
    LOOP
      EXECUTE format('ALTER TABLE product_inventory DROP CONSTRAINT IF EXISTS %I', constraint_name);
      RAISE NOTICE 'Constraint removida: %', constraint_name;
    END LOOP;
  END IF;

  -- Remover constraint baseada em subcategory_size_table_id (se existir)
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname LIKE 'product_inventory_product_id_subcategory_size_table_id%standard_color%'
  ) THEN
    FOR constraint_name IN 
      SELECT conname FROM pg_constraint 
      WHERE conname LIKE 'product_inventory_product_id_subcategory_size_table_id%standard_color%'
    LOOP
      EXECUTE format('ALTER TABLE product_inventory DROP CONSTRAINT IF EXISTS %I', constraint_name);
      RAISE NOTICE 'Constraint removida: %', constraint_name;
    END LOOP;
  END IF;
END $$;

-- =====================================================
-- PARTE 2: CRIAR NOVAS CONSTRAINTS QUE INCLUEM size_name
-- =====================================================

-- Constraint para combinação com size_table_id e standard_color_id
-- Permite múltiplos tamanhos (M, G, XG) da mesma cor
CREATE UNIQUE INDEX IF NOT EXISTS 
  product_inventory_product_id_size_table_id_standard_color_id_size_name_key
ON product_inventory (product_id, size_table_id, standard_color_id, size_name)
WHERE size_table_id IS NOT NULL 
  AND standard_color_id IS NOT NULL 
  AND size_name IS NOT NULL;

-- Constraint para combinação com size_table_id e seller_custom_color_id
CREATE UNIQUE INDEX IF NOT EXISTS 
  product_inventory_product_id_size_table_id_seller_custom_color_id_size_name_key
ON product_inventory (product_id, size_table_id, seller_custom_color_id, size_name)
WHERE size_table_id IS NOT NULL 
  AND seller_custom_color_id IS NOT NULL 
  AND size_name IS NOT NULL;

-- Constraint para combinação com subcategory_size_table_id e standard_color_id
CREATE UNIQUE INDEX IF NOT EXISTS 
  product_inventory_product_id_subcategory_size_table_id_standard_color_id_size_name_key
ON product_inventory (product_id, subcategory_size_table_id, standard_color_id, size_name)
WHERE subcategory_size_table_id IS NOT NULL 
  AND standard_color_id IS NOT NULL 
  AND size_name IS NOT NULL;

-- Constraint para combinação com subcategory_size_table_id e seller_custom_color_id
CREATE UNIQUE INDEX IF NOT EXISTS 
  product_inventory_product_id_subcategory_size_table_id_seller_custom_color_id_size_name_key
ON product_inventory (product_id, subcategory_size_table_id, seller_custom_color_id, size_name)
WHERE subcategory_size_table_id IS NOT NULL 
  AND seller_custom_color_id IS NOT NULL 
  AND size_name IS NOT NULL;

-- =====================================================
-- PARTE 3: VERIFICAÇÃO
-- =====================================================

-- Verificar se as constraints foram criadas corretamente
DO $$
DECLARE
  constraint_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO constraint_count
  FROM pg_indexes
  WHERE tablename = 'product_inventory'
    AND indexname LIKE '%size_name%';
  
  IF constraint_count >= 4 THEN
    RAISE NOTICE '✅ Constraints criadas com sucesso! Total: %', constraint_count;
  ELSE
    RAISE WARNING '⚠️ Apenas % constraints foram criadas. Esperado: 4', constraint_count;
  END IF;
END $$;

-- =====================================================
-- FIM DA MIGRATION
-- =====================================================
