-- order_items.sku — snapshot do SKU da variante no momento do checkout.
-- Pedidos legados ficam NULL (sem backfill).

ALTER TABLE order_items ADD COLUMN IF NOT EXISTS sku TEXT;

COMMENT ON COLUMN order_items.sku IS
  'Snapshot do SKU da variante no momento do checkout. NULL em pedidos
   legados (sem backfill). Origem: cartItem.sku → product_inventory.sku
   no momento da reserva de estoque.';
