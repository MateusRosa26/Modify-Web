-- ============================================================
-- Fix: trigger create_seller_profile deve incluir TODOS os
-- campos NOT NULL sem default (created_at, updated_at, slug)
-- Causa: migration 20260329 adicionou slug NOT NULL mas o
-- trigger original só inseria user_id → erro no cadastro
-- ============================================================

CREATE OR REPLACE FUNCTION create_seller_profile()
  RETURNS TRIGGER AS $$
  BEGIN
    INSERT INTO seller_profiles (user_id, slug, created_at, updated_at)
    VALUES (
      NEW.id,
      'loja-' || LEFT(REPLACE(NEW.id::text, '-', ''), 16),
      NOW(),
      NOW()
    );
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;
