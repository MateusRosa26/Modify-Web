CREATE OR REPLACE FUNCTION public.get_active_campaigns_with_products(
  p_section_limit int DEFAULT 10,
  p_max_campaigns int DEFAULT 2
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result jsonb := '[]'::jsonb;
  v_campaign record;
  v_products jsonb;
BEGIN
  FOR v_campaign IN
    SELECT id, name, slug, subtitle, theme_color, background_color, cta_label
    FROM public.campaigns
    WHERE is_active = true
      AND show_on_home = true
      AND now() BETWEEN starts_at AND ends_at
    ORDER BY priority DESC, starts_at DESC
    LIMIT p_max_campaigns
  LOOP
    -- Resolver produtos via RPC principal, mas com limit override
    -- (chama a RPC mas substitui product_limit no contexto via campanha temp)
    -- Mais simples: chama get_campaign_products e tunca client-side seria 30 por campaign
    -- Aqui pegamos só os primeiros p_section_limit IDs da resolução
    SELECT jsonb_agg(t.product_id ORDER BY t.position)
      INTO v_products
    FROM (
      SELECT product_id, position
      FROM public.get_campaign_products(v_campaign.id)
      ORDER BY position
      LIMIT p_section_limit
    ) t;

    v_result := v_result || jsonb_build_array(jsonb_build_object(
      'campaign', to_jsonb(v_campaign),
      'product_ids', COALESCE(v_products, '[]'::jsonb)
    ));
  END LOOP;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_active_campaigns_with_products(int, int) TO anon, authenticated;
