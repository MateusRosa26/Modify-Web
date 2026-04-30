-- ============================================================
-- Fix: trigger create_seller_profile estava criando seller_profiles
-- para TODO usuário novo (incluindo CLIENT/ADMIN), bloqueando-os
-- de comprar (front-end checa apenas a existência da linha em
-- seller_profiles para considerar o usuário "vendedor").
--
-- Correção:
--   1) Trigger só cria seller_profile quando user_type = 'SELLER'
--   2) Backfill: remove seller_profiles órfãos de usuários CLIENT
--      sem nenhuma dependência (verificado: 0 products/orders/
--      coupons/cart_items/carts/analytics/addresses/payment_creds)
-- ============================================================

CREATE OR REPLACE FUNCTION create_seller_profile()
  RETURNS TRIGGER AS $$
  BEGIN
    IF NEW.user_type = 'SELLER' THEN
      INSERT INTO seller_profiles (user_id, slug, created_at, updated_at)
      VALUES (
        NEW.id,
        'loja-' || LEFT(REPLACE(NEW.id::text, '-', ''), 16),
        NOW(),
        NOW()
      );
    END IF;
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;

-- Backfill: deletar seller_profiles órfãos de usuários CLIENT
DELETE FROM seller_profiles
WHERE user_id IN (
  SELECT id FROM public.users WHERE user_type = 'CLIENT'
);
