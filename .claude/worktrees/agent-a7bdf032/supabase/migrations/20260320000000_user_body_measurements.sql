-- Add body measurement columns to users table
-- All fields are optional (nullable), stored as numeric values
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS altura_cm numeric,
  ADD COLUMN IF NOT EXISTS peso_kg numeric,
  ADD COLUMN IF NOT EXISTS busto_cm numeric,
  ADD COLUMN IF NOT EXISTS cintura_cm numeric,
  ADD COLUMN IF NOT EXISTS quadril_cm numeric;

-- Add check constraints for reasonable ranges
ALTER TABLE public.users
  ADD CONSTRAINT chk_altura_cm CHECK (altura_cm IS NULL OR (altura_cm >= 50 AND altura_cm <= 300)),
  ADD CONSTRAINT chk_peso_kg CHECK (peso_kg IS NULL OR (peso_kg >= 10 AND peso_kg <= 500)),
  ADD CONSTRAINT chk_busto_cm CHECK (busto_cm IS NULL OR (busto_cm >= 30 AND busto_cm <= 250)),
  ADD CONSTRAINT chk_cintura_cm CHECK (cintura_cm IS NULL OR (cintura_cm >= 30 AND cintura_cm <= 250)),
  ADD CONSTRAINT chk_quadril_cm CHECK (quadril_cm IS NULL OR (quadril_cm >= 30 AND quadril_cm <= 250));

COMMENT ON COLUMN public.users.altura_cm IS 'Altura do usuario em centimetros';
COMMENT ON COLUMN public.users.peso_kg IS 'Peso do usuario em quilogramas';
COMMENT ON COLUMN public.users.busto_cm IS 'Medida do busto em centimetros';
COMMENT ON COLUMN public.users.cintura_cm IS 'Medida da cintura em centimetros';
COMMENT ON COLUMN public.users.quadril_cm IS 'Medida do quadril em centimetros';
