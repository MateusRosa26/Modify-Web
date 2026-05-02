-- 20260503000004_drop_dead_process_inventory_sale.sql
-- Remove a sobrecarga BUGADA de process_inventory_sale que referencia
-- coluna inexistente sold_quantity. A versão atual (7 args) permanece.
-- Spec: docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md (P4).
--
-- Pré-validado em 2026-05-02:
-- - 2 call sites (src/hooks/inventory/use-inventory-management.ts:225,
--   src/hooks/inventory/use-product-inventory.ts:197) usam a versão de 7 args
--   (product_id, size_id, color_id, quantity, order_id, user_id) — NÃO esta.
-- - Nenhum call site nas edge functions chama esta sobrecarga.

DROP FUNCTION IF EXISTS process_inventory_sale(uuid, uuid, integer);
