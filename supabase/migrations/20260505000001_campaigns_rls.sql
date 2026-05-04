-- =====================================================
-- RLS — campaigns
-- =====================================================
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "campaigns_select_public_active" ON public.campaigns
  FOR SELECT TO anon, authenticated
  USING (is_active = true AND now() BETWEEN starts_at AND ends_at);

CREATE POLICY "campaigns_admin_all" ON public.campaigns
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- =====================================================
-- RLS — campaign_stores
-- =====================================================
ALTER TABLE public.campaign_stores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "campaign_stores_select_public" ON public.campaign_stores
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_stores.campaign_id
        AND c.is_active = true
        AND now() BETWEEN c.starts_at AND c.ends_at
    )
  );

CREATE POLICY "campaign_stores_admin_all" ON public.campaign_stores
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- =====================================================
-- RLS — campaign_products
-- =====================================================
ALTER TABLE public.campaign_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "campaign_products_select_public" ON public.campaign_products
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.campaigns c
      WHERE c.id = campaign_products.campaign_id
        AND c.is_active = true
        AND now() BETWEEN c.starts_at AND c.ends_at
    )
  );

CREATE POLICY "campaign_products_admin_all" ON public.campaign_products
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
