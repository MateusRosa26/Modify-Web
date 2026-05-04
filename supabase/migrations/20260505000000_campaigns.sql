-- =====================================================
-- Campanhas Sazonais — schema, helpers, trigger
-- =====================================================

-- Helper: is_admin()
-- NOTA: já definida em 20260406300000_fix_rls_infinite_recursion.sql com
-- corpo funcionalmente idêntico (SECURITY DEFINER STABLE, mesma query,
-- já com GRANT EXECUTE TO authenticated, service_role).
-- Reusamos a função existente — sem CREATE OR REPLACE pra evitar qualquer
-- chance de regressão em policies/usuários atuais que dependem dela.

-- Trigger genérico pra updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- =====================================================
-- Tabela campaigns
-- =====================================================
CREATE TABLE public.campaigns (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  slug            text NOT NULL UNIQUE,
  subtitle        text,
  description     text,
  hero_image_url  text,
  starts_at       timestamptz NOT NULL,
  ends_at         timestamptz NOT NULL,
  priority        int NOT NULL DEFAULT 0,
  is_active       boolean NOT NULL DEFAULT false,
  show_on_home    boolean NOT NULL DEFAULT true,
  product_limit   int NOT NULL DEFAULT 30 CHECK (product_limit > 0),
  filter_categories text[],
  filter_gender    text,
  filter_min_price numeric,
  filter_max_price numeric,
  auto_sort        text[] NOT NULL DEFAULT ARRAY['rating','best_sellers','recent'],
  theme_color      text,
  background_color text,
  cta_label        text NOT NULL DEFAULT 'Ver tudo',
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT campaigns_window CHECK (ends_at > starts_at),
  CONSTRAINT campaigns_auto_sort_values CHECK (auto_sort <@ ARRAY['rating','best_sellers','recent','random']::text[]),
  CONSTRAINT campaigns_auto_sort_not_empty CHECK (cardinality(auto_sort) > 0)
);

CREATE INDEX idx_campaigns_active_window
  ON public.campaigns(is_active, show_on_home, starts_at, ends_at, priority DESC)
  WHERE is_active = true;

CREATE INDEX idx_campaigns_slug ON public.campaigns(slug);

CREATE TRIGGER trg_campaigns_updated_at
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =====================================================
-- Tabela campaign_stores
-- =====================================================
CREATE TABLE public.campaign_stores (
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  store_id    uuid NOT NULL REFERENCES public.seller_profiles(id) ON DELETE CASCADE,
  is_featured boolean NOT NULL DEFAULT false,
  sort_order  int,
  PRIMARY KEY (campaign_id, store_id)
);

CREATE INDEX idx_campaign_stores_featured
  ON public.campaign_stores(campaign_id, is_featured, sort_order);

-- =====================================================
-- Tabela campaign_products
-- =====================================================
CREATE TABLE public.campaign_products (
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  product_id  uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sort_order  int NOT NULL DEFAULT 0,
  PRIMARY KEY (campaign_id, product_id)
);

CREATE INDEX idx_campaign_products_order
  ON public.campaign_products(campaign_id, sort_order);
