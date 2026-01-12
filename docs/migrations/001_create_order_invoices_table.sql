-- =====================================================
-- MIGRATION: 001_create_order_invoices_table
-- =====================================================
-- Descrição: Cria tabela order_invoices para armazenar NF-Es
-- Data: 2025-01-XX
-- Rollback: Ver arquivo 001_rollback_order_invoices_table.sql
-- =====================================================

-- =====================================================
-- PARTE 1: CRIAR TABELA
-- =====================================================

CREATE TABLE IF NOT EXISTS order_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  file_path TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  file_type VARCHAR(50) NOT NULL DEFAULT 'application/pdf',
  uploaded_by UUID NOT NULL REFERENCES users(id),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_to_customer BOOLEAN DEFAULT FALSE,
  sent_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================
-- PARTE 2: CRIAR ÍNDICES
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_order_invoices_order_id ON order_invoices(order_id);
CREATE INDEX IF NOT EXISTS idx_order_invoices_seller_id ON order_invoices(seller_id);
CREATE INDEX IF NOT EXISTS idx_order_invoices_uploaded_at ON order_invoices(uploaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_invoices_is_active ON order_invoices(is_active) WHERE is_active = TRUE;

-- =====================================================
-- PARTE 3: CRIAR FUNÇÃO E TRIGGER PARA updated_at
-- =====================================================

CREATE OR REPLACE FUNCTION update_order_invoices_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_order_invoices_updated_at
  BEFORE UPDATE ON order_invoices
  FOR EACH ROW
  EXECUTE FUNCTION update_order_invoices_updated_at();

-- =====================================================
-- PARTE 4: HABILITAR RLS
-- =====================================================

ALTER TABLE order_invoices ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- PARTE 5: CRIAR POLÍTICAS RLS
-- =====================================================

-- Política: Vendedores podem ver suas próprias NF-Es
CREATE POLICY "Sellers can view their own invoices"
  ON order_invoices FOR SELECT
  USING (
    seller_id IN (
      SELECT id FROM seller_profiles WHERE user_id = auth.uid()
    )
  );

-- Política: Vendedores podem inserir NF-Es em seus pedidos
CREATE POLICY "Sellers can insert invoices for their orders"
  ON order_invoices FOR INSERT
  WITH CHECK (
    seller_id IN (
      SELECT id FROM seller_profiles WHERE user_id = auth.uid()
    )
  );

-- Política: Vendedores podem atualizar suas próprias NF-Es
CREATE POLICY "Sellers can update their own invoices"
  ON order_invoices FOR UPDATE
  USING (
    seller_id IN (
      SELECT id FROM seller_profiles WHERE user_id = auth.uid()
    )
  );

-- Política: Clientes podem ver NF-Es de seus pedidos
CREATE POLICY "Customers can view invoices for their orders"
  ON order_invoices FOR SELECT
  USING (
    order_id IN (
      SELECT id FROM orders WHERE user_id = auth.uid()
    )
  );

-- =====================================================
-- PARTE 6: ADICIONAR COMENTÁRIOS
-- =====================================================

COMMENT ON TABLE order_invoices IS 'Armazena Notas Fiscais Eletrônicas (NF-E) anexadas aos pedidos pelos vendedores';
COMMENT ON COLUMN order_invoices.order_id IS 'ID do pedido ao qual a NF-E pertence';
COMMENT ON COLUMN order_invoices.seller_id IS 'ID do vendedor que anexou a NF-E';
COMMENT ON COLUMN order_invoices.file_path IS 'Caminho do arquivo no Supabase Storage (bucket: order-invoices)';
COMMENT ON COLUMN order_invoices.file_url IS 'URL pública do arquivo para download/visualização';
COMMENT ON COLUMN order_invoices.sent_to_customer IS 'Indica se a NF-E foi enviada ao cliente (Fase 2)';
COMMENT ON COLUMN order_invoices.is_active IS 'Soft delete: FALSE quando a NF-E é removida';

