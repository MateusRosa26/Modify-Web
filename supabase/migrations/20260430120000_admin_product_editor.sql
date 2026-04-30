-- =====================================================
-- Admin Product Editor — colunas de audit + policies admin
-- =====================================================

-- 1. Audit columns genéricas (preenchidas em todo save de produto)
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS last_edited_by uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_edited_at timestamptz;

COMMENT ON COLUMN products.last_edited_by IS
  'Último usuário (seller ou admin) que editou o produto. Preenchido em todo UPDATE pelo client.';
COMMENT ON COLUMN products.last_edited_at IS
  'Timestamp da última edição (qualquer usuário). Preenchido em todo UPDATE pelo client.';

-- Sem backfill: produtos existentes ficam com NULL nessas colunas até o próximo save.

-- 2. RLS: admin pode gerenciar imagens de qualquer produto
CREATE POLICY "Admin can insert product images"
  ON product_images FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );

CREATE POLICY "Admin can update product images"
  ON product_images FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );

CREATE POLICY "Admin can delete product images"
  ON product_images FOR DELETE
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );

-- 3. RLS: admin pode gerenciar inventory de qualquer produto
CREATE POLICY "Admin can manage all product inventory"
  ON product_inventory FOR ALL
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );

-- 4. RLS: admin pode gerenciar exclusivity de qualquer produto
CREATE POLICY "Admin can manage all product exclusivity"
  ON product_exclusivity FOR ALL
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );
