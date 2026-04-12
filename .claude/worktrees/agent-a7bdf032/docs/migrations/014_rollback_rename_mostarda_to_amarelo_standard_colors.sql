-- =====================================================
-- ROLLBACK: 014_rename_mostarda_to_amarelo_standard_colors
-- =====================================================
-- Reverte o nome da cor "Amarelo" de volta para "Mostarda" em standard_colors.
-- Só use se precisar desfazer a migration 014.
-- =====================================================

-- Reverte apenas registros que têm nome 'Amarelo' (o que era Mostarda).
-- Cuidado: se já existir outra cor "Amarelo" na tabela, ambas ficarão "Mostarda" ao reverter.
-- Para reverter com segurança, use o id do registro: UPDATE standard_colors SET name = 'Mostarda', display_name = 'Mostarda' WHERE id = 'uuid';
UPDATE standard_colors
SET name = 'Mostarda'
WHERE LOWER(TRIM(name)) = 'amarelo';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'standard_colors'
      AND column_name = 'display_name'
  ) THEN
    UPDATE standard_colors
    SET display_name = 'Mostarda'
    WHERE LOWER(TRIM(COALESCE(display_name, ''))) = 'amarelo';
  END IF;
END $$;
