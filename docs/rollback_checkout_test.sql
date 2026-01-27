-- ============================================================================
-- SCRIPT DE ROLLBACK - TESTES DE CHECKOUT
-- ============================================================================
-- 
-- Este script deve ser executado APENAS se for necessário reverter
-- alterações feitas no banco de dados durante testes do checkout.
--
-- ATENÇÃO: Este script DELETA dados. Use com cuidado!
-- Execute apenas em ambiente de desenvolvimento/teste.
--
-- ============================================================================

-- ============================================================================
-- 1. IDENTIFICAR PEDIDOS DE TESTE PARA ROLLBACK
-- ============================================================================
-- Execute esta query primeiro para ver quais pedidos serão deletados:
-- 
-- SELECT 
--   o.id,
--   o.order_number,
--   o.status,
--   o.payment_status,
--   o.total_amount,
--   o.created_at,
--   u.email as user_email
-- FROM orders o
-- JOIN users u ON u.id = o.user_id
-- WHERE o.status = 'PENDING_PAYMENT'
--   AND o.payment_status = 'PENDING'
--   AND o.payment_method = 'MERCADO_PAGO'
--   AND o.created_at >= NOW() - INTERVAL '24 hours'  -- Últimas 24 horas
-- ORDER BY o.created_at DESC;
--
-- ============================================================================

-- ============================================================================
-- 2. ROLLBACK COMPLETO (DELETA TUDO RELACIONADO)
-- ============================================================================
-- Execute estas queries na ordem abaixo para fazer rollback completo:

BEGIN;

-- 2.1. Deletar coupon_usage de pedidos pendentes de pagamento
DELETE FROM coupon_usage
WHERE order_id IN (
  SELECT id FROM orders
  WHERE status = 'PENDING_PAYMENT'
    AND payment_status = 'PENDING'
    AND payment_method = 'MERCADO_PAGO'
    AND created_at >= NOW() - INTERVAL '24 hours'
);

-- 2.2. Deletar order_shipments de pedidos pendentes
DELETE FROM order_shipments
WHERE order_id IN (
  SELECT id FROM orders
  WHERE status = 'PENDING_PAYMENT'
    AND payment_status = 'PENDING'
    AND payment_method = 'MERCADO_PAGO'
    AND created_at >= NOW() - INTERVAL '24 hours'
);

-- 2.3. Deletar order_items de pedidos pendentes
DELETE FROM order_items
WHERE order_id IN (
  SELECT id FROM orders
  WHERE status = 'PENDING_PAYMENT'
    AND payment_status = 'PENDING'
    AND payment_method = 'MERCADO_PAGO'
    AND created_at >= NOW() - INTERVAL '24 hours'
);

-- 2.4. Deletar orders pendentes (por último, devido a foreign keys)
DELETE FROM orders
WHERE status = 'PENDING_PAYMENT'
  AND payment_status = 'PENDING'
  AND payment_method = 'MERCADO_PAGO'
  AND created_at >= NOW() - INTERVAL '24 hours';

COMMIT;

-- ============================================================================
-- 3. ROLLBACK ESPECÍFICO POR ORDER_ID
-- ============================================================================
-- Se você souber o ID específico do pedido que quer reverter:
-- 
-- BEGIN;
-- 
-- DELETE FROM coupon_usage WHERE order_id = 'SEU_ORDER_ID_AQUI';
-- DELETE FROM order_shipments WHERE order_id = 'SEU_ORDER_ID_AQUI';
-- DELETE FROM order_items WHERE order_id = 'SEU_ORDER_ID_AQUI';
-- DELETE FROM orders WHERE id = 'SEU_ORDER_ID_AQUI';
-- 
-- COMMIT;
--
-- ============================================================================

-- ============================================================================
-- 4. ROLLBACK POR USUÁRIO (TESTES DE UM USUÁRIO ESPECÍFICO)
-- ============================================================================
-- Se quiser reverter apenas pedidos de um usuário específico:
-- 
-- BEGIN;
-- 
-- DELETE FROM coupon_usage
-- WHERE order_id IN (
--   SELECT id FROM orders
--   WHERE user_id = 'USER_ID_AQUI'
--     AND status = 'PENDING_PAYMENT'
--     AND payment_status = 'PENDING'
--     AND created_at >= NOW() - INTERVAL '24 hours'
-- );
-- 
-- DELETE FROM order_shipments
-- WHERE order_id IN (
--   SELECT id FROM orders
--   WHERE user_id = 'USER_ID_AQUI'
--     AND status = 'PENDING_PAYMENT'
--     AND payment_status = 'PENDING'
--     AND created_at >= NOW() - INTERVAL '24 hours'
-- );
-- 
-- DELETE FROM order_items
-- WHERE order_id IN (
--   SELECT id FROM orders
--   WHERE user_id = 'USER_ID_AQUI'
--     AND status = 'PENDING_PAYMENT'
--     AND payment_status = 'PENDING'
--     AND created_at >= NOW() - INTERVAL '24 hours'
-- );
-- 
-- DELETE FROM orders
-- WHERE user_id = 'USER_ID_AQUI'
--   AND status = 'PENDING_PAYMENT'
--   AND payment_status = 'PENDING'
--   AND created_at >= NOW() - INTERVAL '24 hours';
-- 
-- COMMIT;
--
-- ============================================================================

-- ============================================================================
-- 5. VERIFICAÇÃO PÓS-ROLLBACK
-- ============================================================================
-- Execute esta query para verificar se o rollback foi bem-sucedido:
-- 
-- SELECT 
--   COUNT(*) as total_pending_orders
-- FROM orders
-- WHERE status = 'PENDING_PAYMENT'
--   AND payment_status = 'PENDING'
--   AND payment_method = 'MERCADO_PAGO'
--   AND created_at >= NOW() - INTERVAL '24 hours';
-- 
-- Se retornar 0, o rollback foi bem-sucedido.
--
-- ============================================================================

-- ============================================================================
-- NOTAS IMPORTANTES:
-- ============================================================================
-- 1. Este script usa transações (BEGIN/COMMIT) para garantir atomicidade
-- 2. O intervalo de 24 horas pode ser ajustado conforme necessário
-- 3. Sempre execute a query de verificação (seção 1) antes do rollback
-- 4. Em produção, NUNCA execute este script sem revisão cuidadosa
-- 5. Considere fazer backup antes de executar em ambiente de desenvolvimento
--
-- ============================================================================
