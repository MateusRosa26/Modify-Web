-- Taxa da plataforma por vendedor (direta, sem depender de subscription)
-- Default universal: 15%. VIPs: 10%. Editável pelo admin.
-- Motivação: sistema de subscriptions foi descontinuado, mas get_seller_fee_percent
-- ainda dependia de user_subscriptions + subscription_plans, retornando NULL
-- para 6 de 10 sellers ativos e quebrando o checkout com 500.

-- 1) Coluna canônica de taxa no seller_profile
ALTER TABLE public.seller_profiles
  ADD COLUMN IF NOT EXISTS platform_fee_percent NUMERIC(5,2) NOT NULL DEFAULT 15.00;

-- 2) Check constraint sanity (0-100%)
ALTER TABLE public.seller_profiles
  DROP CONSTRAINT IF EXISTS seller_profiles_platform_fee_percent_range;
ALTER TABLE public.seller_profiles
  ADD CONSTRAINT seller_profiles_platform_fee_percent_range
  CHECK (platform_fee_percent >= 0 AND platform_fee_percent <= 100);

-- 3) Setar VIPs em 10%
UPDATE public.seller_profiles
SET platform_fee_percent = 10.00
WHERE id IN (
  '128091f9-bce7-41ba-9c80-4a88ce72194b',  -- Tarpe
  '2687e57b-61f4-4477-afdd-799d95fa13d9',  -- VIHE
  '4afec243-c58b-4f56-8425-49cd6c2fb579',  -- Vestal
  'c33b4f40-1ae1-4ba6-8e6c-77824293c7bf'   -- Frambô
);

-- 4) Reescrever RPC: agora lê direto de seller_profiles.platform_fee_percent,
--    com fallback 15.00 se o seller sumir (defesa contra bug futuro).
CREATE OR REPLACE FUNCTION public.get_seller_fee_percent(seller_id_param uuid)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  fee NUMERIC;
BEGIN
  SELECT platform_fee_percent INTO fee
  FROM seller_profiles
  WHERE id = seller_id_param;

  RETURN COALESCE(fee, 15.00);
END;
$$;

-- 5) Garantir EXECUTE para service_role (Edge Function usa)
GRANT EXECUTE ON FUNCTION public.get_seller_fee_percent(uuid) TO service_role, authenticated;
