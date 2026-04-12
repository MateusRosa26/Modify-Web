-- Migration: Adicionar 10 novos event types ao constraint
-- Data: 2026-01-13
-- Versão: 004
-- Descrição: Expansão conservadora do sistema de analytics
-- Validação: 100% confirmado via MCP (ver docs/_VALIDACAO_FINAL_MCP.md)

-- Remover constraint antigo e adicionar novo com 15 tipos totais
ALTER TABLE public.analytics_events
DROP CONSTRAINT analytics_events_event_type_check,
ADD CONSTRAINT analytics_events_event_type_check
CHECK (event_type::text = ANY (ARRAY[
  -- ✅ EXISTENTES (5 tipos - já implementados)
  'product_view'::text,       -- Visualização de produto
  'store_view'::text,          -- Visualização de loja
  'cart_add'::text,            -- Adição ao carrinho
  'order_review'::text,        -- Revisão de pedido
  'sale'::text,                -- Venda concluída
  
  -- ✅ SPRINT 1 - CRÍTICOS (7 tipos - componentes confirmados via MCP)
  'cart_remove'::text,         -- Remoção do carrinho (CartContext)
  'wishlist_add'::text,        -- Adição à wishlist (WishlistContext)
  'wishlist_remove'::text,     -- Remoção da wishlist (WishlistContext)
  'checkout_start'::text,      -- Início do checkout (CheckoutPage)
  'checkout_step'::text,       -- Etapa do checkout (CheckoutContext)
  'coupon_applied'::text,      -- Cupom aplicado (CheckoutCouponSection + tabela coupons)
  'coupon_removed'::text,      -- Cupom removido (CheckoutCouponSection + tabela coupons)
  
  -- ✅ SPRINT 2 - IMPORTANTES (3 tipos - hooks confirmados via MCP)
  'search'::text,              -- Busca realizada (use-product-search.ts)
  'filter_applied'::text,      -- Filtro aplicado (use-products-explore.ts)
  'payment_method_selected'::text  -- Método de pagamento (CheckoutPage + tabela orders)
]));

-- Comentário no constraint para documentação
COMMENT ON CONSTRAINT analytics_events_event_type_check ON public.analytics_events IS 
'Constraint atualizado em 2026-01-13. Total: 15 event types (5 existentes + 10 novos). Validado via MCP.';

-- Retornar confirmação
SELECT 
  '✅ Migration 004 aplicada com sucesso!' as status,
  15 as total_event_types,
  '5 existentes + 10 novos' as detalhes;

