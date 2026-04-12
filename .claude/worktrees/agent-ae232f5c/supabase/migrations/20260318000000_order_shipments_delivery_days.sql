-- Migration: adiciona coluna delivery_days em order_shipments
-- Salva o prazo estimado (em dias úteis) da opção de frete selecionada no checkout.
-- Pedidos existentes ficam com NULL (comportamento de fallback já tratado no front).

ALTER TABLE order_shipments
  ADD COLUMN IF NOT EXISTS delivery_days INTEGER;

COMMENT ON COLUMN order_shipments.delivery_days
  IS 'Prazo estimado de entrega em dias úteis, conforme retornado pelo Melhor Envio no momento da cotação.';
