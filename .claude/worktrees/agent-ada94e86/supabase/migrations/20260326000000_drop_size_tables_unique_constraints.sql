-- Remove unique constraints que impediam vendedores de criar múltiplas tabelas
-- para a mesma categoria/gênero. Cada vendedor deve poder ter quantas tabelas quiser.

ALTER TABLE category_size_tables
  DROP CONSTRAINT IF EXISTS category_size_tables_category_gender_default_key;

ALTER TABLE subcategory_size_tables
  DROP CONSTRAINT IF EXISTS subcategory_size_tables_subcategory_gender_default_key;
