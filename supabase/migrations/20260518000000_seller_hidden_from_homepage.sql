-- Adiciona flag para ocultar lojas específicas da homepage sem desativá-las.
-- A loja permanece ativa (is_active=true) e acessível por slug/categorias/busca,
-- mas não aparece em banners, vitrine de lojas em destaque, nem nas seções de
-- produtos da home (trending/new/promotions/featured).

ALTER TABLE public.seller_profiles
  ADD COLUMN IF NOT EXISTS hidden_from_homepage BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.seller_profiles.hidden_from_homepage IS
  'Quando true, a loja é omitida das seções da homepage (banners, cards de loja em destaque e listagens de produtos). A loja continua ativa e acessível por URL direta, categorias e busca.';

-- Índice parcial: como a maioria das lojas terá hidden_from_homepage=false,
-- só indexamos as ocultas (set pequeno) para acelerar o filtro NOT IN.
CREATE INDEX IF NOT EXISTS idx_seller_profiles_hidden_from_homepage
  ON public.seller_profiles (id)
  WHERE hidden_from_homepage = true;
