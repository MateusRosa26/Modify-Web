-- Produto sob demanda: permite vendedor indicar que produto é feito sob encomenda
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_on_demand BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS production_days INTEGER;

-- production_days só faz sentido quando is_on_demand = true e deve ser >= 1
ALTER TABLE products ADD CONSTRAINT chk_production_days
  CHECK (
    (is_on_demand = false OR is_on_demand IS NULL)
    OR (is_on_demand = true AND production_days IS NOT NULL AND production_days >= 1)
  );
