-- Add fit preference column to users table
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS fit_preference text DEFAULT 'regular';

-- Add check constraint for valid values
ALTER TABLE public.users
  ADD CONSTRAINT chk_fit_preference CHECK (
    fit_preference IS NULL OR fit_preference IN ('justo', 'regular', 'folgado')
  );

COMMENT ON COLUMN public.users.fit_preference IS 'Preferencia de caimento: justo, regular ou folgado';
