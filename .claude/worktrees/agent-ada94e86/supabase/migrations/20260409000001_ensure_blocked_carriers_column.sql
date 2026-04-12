-- Garante que a coluna blocked_carriers existe em seller_profiles.
-- A coluna foi adicionada manualmente antes, mas sem migration formal,
-- o que impede o PostgREST de incluí-la no schema cache.
-- Esta migration força o reload do schema cache em todas as instâncias.

ALTER TABLE public.seller_profiles
  ADD COLUMN IF NOT EXISTS blocked_carriers text[] DEFAULT '{}'::text[];

COMMENT ON COLUMN public.seller_profiles.blocked_carriers IS
  'Nomes de transportadoras bloqueadas pelo vendedor (lowercase). Ex: {"correios","jadlog"}. Vazio = aceita todas.';

-- Força reload do schema cache do PostgREST
NOTIFY pgrst, 'reload schema';
