-- =====================================================
-- MIGRATION: 014_rename_mostarda_to_amarelo_standard_colors
-- =====================================================
-- Descrição: Altera o nome da cor "Mostarda" para "Amarelo" na tabela
--            standard_colors (cores padrão do catálogo).
-- Rollback: Ver arquivo 014_rollback_rename_mostarda_to_amarelo_standard_colors.sql
-- =====================================================

UPDATE standard_colors
SET name = 'Amarelo'
WHERE LOWER(TRIM(name)) = 'mostarda';

-- Atualizar display_name se a coluna existir (evita erro em schemas antigos)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'standard_colors'
      AND column_name = 'display_name'
  ) THEN
    UPDATE standard_colors
    SET display_name = 'Amarelo'
    WHERE LOWER(TRIM(COALESCE(display_name, ''))) = 'mostarda';
  END IF;
END $$;
