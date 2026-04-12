-- =====================================================
-- ROLLBACK: 001_create_order_invoices_table
-- =====================================================
-- Descrição: Remove tabela order_invoices e todas as dependências
-- ATENÇÃO: Este script irá DELETAR TODOS OS DADOS da tabela order_invoices!
-- Execute apenas se realmente precisar reverter a migração.
-- =====================================================

-- =====================================================
-- PARTE 1: REMOVER TRIGGER
-- =====================================================

DROP TRIGGER IF EXISTS trigger_update_order_invoices_updated_at ON order_invoices;

-- =====================================================
-- PARTE 2: REMOVER FUNÇÃO
-- =====================================================

DROP FUNCTION IF EXISTS update_order_invoices_updated_at();

-- =====================================================
-- PARTE 3: REMOVER POLÍTICAS RLS
-- =====================================================

DROP POLICY IF EXISTS "Sellers can view their own invoices" ON order_invoices;
DROP POLICY IF EXISTS "Sellers can insert invoices for their orders" ON order_invoices;
DROP POLICY IF EXISTS "Sellers can update their own invoices" ON order_invoices;
DROP POLICY IF EXISTS "Customers can view invoices for their orders" ON order_invoices;

-- =====================================================
-- PARTE 4: REMOVER ÍNDICES
-- =====================================================

DROP INDEX IF EXISTS idx_order_invoices_order_id;
DROP INDEX IF EXISTS idx_order_invoices_seller_id;
DROP INDEX IF EXISTS idx_order_invoices_uploaded_at;
DROP INDEX IF EXISTS idx_order_invoices_is_active;

-- =====================================================
-- PARTE 5: REMOVER TABELA (CASCADE remove tudo)
-- =====================================================

DROP TABLE IF EXISTS order_invoices CASCADE;

-- =====================================================
-- VERIFICAÇÃO FINAL
-- =====================================================

-- Execute esta query para verificar se a tabela foi removida:
-- SELECT EXISTS (
--   SELECT FROM information_schema.tables 
--   WHERE table_schema = 'public' 
--   AND table_name = 'order_invoices'
-- ) as table_exists;
-- 
-- Resultado esperado: table_exists = false

