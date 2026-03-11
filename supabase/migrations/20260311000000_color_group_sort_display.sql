-- Migration: add color_group, sort_order, display_name to standard_colors
-- and sort_order, display_name to seller_custom_colors

-- 1. Add columns (additive, no breaking change)
ALTER TABLE standard_colors
  ADD COLUMN IF NOT EXISTS color_group VARCHAR(50),
  ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS display_name VARCHAR(100);

ALTER TABLE seller_custom_colors
  ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS display_name VARCHAR(100);

-- 2. Fix incorrect hex codes
UPDATE standard_colors SET hex_code = '#009B3A' WHERE name ILIKE '%bandeira%' OR name ILIKE 'verde-bandeira';
UPDATE standard_colors SET hex_code = '#FAF9F6' WHERE name ILIKE 'off-white' OR name ILIKE 'off white';
UPDATE standard_colors SET hex_code = '#3D3D3D' WHERE name ILIKE '%grafite%escuro%' OR name ILIKE 'cinza-grafite-escuro';

-- 3. Assign color_group and sort_order per color
-- Group: preto
UPDATE standard_colors SET color_group = 'preto', sort_order = 1, display_name = 'Preto'
  WHERE name ILIKE 'preto';

-- Group: branco
UPDATE standard_colors SET color_group = 'branco', sort_order = 1, display_name = 'Branco'
  WHERE name ILIKE 'branco';
UPDATE standard_colors SET color_group = 'branco', sort_order = 2, display_name = 'Off-white'
  WHERE name ILIKE 'off-white' OR name ILIKE 'off white';

-- Group: cinza
UPDATE standard_colors SET color_group = 'cinza', sort_order = 1, display_name = 'Cinza'
  WHERE name ILIKE 'cinza' AND name NOT ILIKE '%grafite%' AND name NOT ILIKE '%escuro%';
UPDATE standard_colors SET color_group = 'cinza', sort_order = 2, display_name = 'Cinza Grafite'
  WHERE name ILIKE '%grafite%' AND name NOT ILIKE '%escuro%';
UPDATE standard_colors SET color_group = 'cinza', sort_order = 3, display_name = 'Cinza Escuro'
  WHERE name ILIKE '%grafite%escuro%' OR name ILIKE 'cinza-grafite-escuro';

-- Group: bege-nude
UPDATE standard_colors SET color_group = 'bege-nude', sort_order = 1, display_name = 'Bege'
  WHERE name ILIKE 'bege';

-- Group: marrom-terrosos
UPDATE standard_colors SET color_group = 'marrom-terrosos', sort_order = 1, display_name = 'Caramelo'
  WHERE name ILIKE 'caramelo';
UPDATE standard_colors SET color_group = 'marrom-terrosos', sort_order = 2, display_name = 'Marrom'
  WHERE name ILIKE 'marrom';
UPDATE standard_colors SET color_group = 'marrom-terrosos', sort_order = 3, display_name = 'Terracota'
  WHERE name ILIKE 'terracota';

-- Group: azul-marinho
UPDATE standard_colors SET color_group = 'azul-marinho', sort_order = 1, display_name = 'Azul Marinho'
  WHERE name ILIKE '%marinho%' OR name ILIKE 'azul-marinho';

-- Group: azul
UPDATE standard_colors SET color_group = 'azul', sort_order = 1, display_name = 'Azul Bebê'
  WHERE name ILIKE '%bebe%' OR name ILIKE '%bebê%' OR name ILIKE 'azul-claro-bebe';
UPDATE standard_colors SET color_group = 'azul', sort_order = 2, display_name = 'Azul'
  WHERE name ILIKE 'azul' AND name NOT ILIKE '%marinho%' AND name NOT ILIKE '%bebe%'
    AND name NOT ILIKE '%bebê%' AND name NOT ILIKE '%royal%'
    AND name NOT ILIKE '%turquesa%';
UPDATE standard_colors SET color_group = 'azul', sort_order = 3, display_name = 'Azul Royal'
  WHERE name ILIKE '%royal%';
UPDATE standard_colors SET color_group = 'azul', sort_order = 4, display_name = 'Azul Turquesa'
  WHERE name ILIKE '%turquesa%' AND name ILIKE '%azul%';
UPDATE standard_colors SET color_group = 'azul', sort_order = 5, display_name = 'Turquesa'
  WHERE name ILIKE 'turquesa' AND name NOT ILIKE '%azul%';

-- Group: verde
UPDATE standard_colors SET color_group = 'verde', sort_order = 1, display_name = 'Verde Menta'
  WHERE name ILIKE '%menta%';
UPDATE standard_colors SET color_group = 'verde', sort_order = 2, display_name = 'Sage'
  WHERE name ILIKE 'sage';
UPDATE standard_colors SET color_group = 'verde', sort_order = 3, display_name = 'Verde'
  WHERE name ILIKE 'verde' AND name NOT ILIKE '%menta%' AND name NOT ILIKE '%bandeira%'
    AND name NOT ILIKE '%limao%' AND name NOT ILIKE '%limão%';
UPDATE standard_colors SET color_group = 'verde', sort_order = 4, display_name = 'Verde Bandeira'
  WHERE name ILIKE '%bandeira%';
UPDATE standard_colors SET color_group = 'verde', sort_order = 5, display_name = 'Verde Limão'
  WHERE name ILIKE '%limao%' OR name ILIKE '%limão%' OR name ILIKE 'verde-limao-neon';

-- Group: amarelo-laranja
UPDATE standard_colors SET color_group = 'amarelo-laranja', sort_order = 1, display_name = 'Amarelo'
  WHERE name ILIKE 'amarelo' OR name ILIKE 'mostarda';
UPDATE standard_colors SET color_group = 'amarelo-laranja', sort_order = 2, display_name = 'Laranja'
  WHERE name ILIKE 'laranja';

-- Group: vermelho
UPDATE standard_colors SET color_group = 'vermelho', sort_order = 1, display_name = 'Coral'
  WHERE name ILIKE 'coral';
UPDATE standard_colors SET color_group = 'vermelho', sort_order = 2, display_name = 'Vermelho'
  WHERE name ILIKE 'vermelho';

-- Group: vinho-roxo
UPDATE standard_colors SET color_group = 'vinho-roxo', sort_order = 1, display_name = 'Vinho'
  WHERE name ILIKE 'vinho';
UPDATE standard_colors SET color_group = 'vinho-roxo', sort_order = 2, display_name = 'Roxo'
  WHERE name ILIKE 'roxo' OR name ILIKE '%ameixa%';

-- Group: rosa
UPDATE standard_colors SET color_group = 'rosa', sort_order = 1, display_name = 'Rosa Claro'
  WHERE name ILIKE 'rosa' AND (name ILIKE '%claro%' OR name = 'rosa');
UPDATE standard_colors SET color_group = 'rosa', sort_order = 2, display_name = 'Rosa Antigo'
  WHERE name ILIKE '%antigo%';
UPDATE standard_colors SET color_group = 'rosa', sort_order = 3, display_name = 'Lavanda'
  WHERE name ILIKE 'lavanda';
UPDATE standard_colors SET color_group = 'rosa', sort_order = 4, display_name = 'Rosa Choque'
  WHERE name ILIKE '%choque%' OR name ILIKE '%fucsia%' OR name ILIKE '%fúcsia%';

-- Group: metalicos
-- (These will be inserted as new colors below)

-- 4. Add 5 missing colors
INSERT INTO standard_colors (name, hex_code, is_active, is_system_default, color_group, sort_order, display_name)
VALUES
  ('nude',    '#E8C9A0', true, true, 'bege-nude',       2, 'Nude'),
  ('dourado', '#C5A028', true, true, 'metalicos',       1, 'Dourado'),
  ('prata',   '#A8A9AD', true, true, 'metalicos',       2, 'Prata'),
  ('caqui',   '#C3B091', true, true, 'marrom-terrosos', 4, 'Cáqui'),
  ('bordo',   '#7D1128', true, true, 'vinho-roxo',      3, 'Bordô')
ON CONFLICT (name) DO NOTHING;

-- 5. Set display_name for any remaining rows without it (fallback to capitalized name)
UPDATE standard_colors
SET display_name = initcap(replace(replace(name, '-', ' '), '_', ' '))
WHERE display_name IS NULL;

-- 6. Populate display_name for seller_custom_colors (same pattern)
UPDATE seller_custom_colors
SET display_name = name
WHERE display_name IS NULL;

-- 7. Create indexes for query performance
CREATE INDEX IF NOT EXISTS idx_standard_colors_group_order
  ON standard_colors(color_group, sort_order);
