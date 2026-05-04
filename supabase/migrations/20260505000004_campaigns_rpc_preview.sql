CREATE OR REPLACE FUNCTION public.preview_campaign_products(
  p_config        jsonb,
  p_extra_filters jsonb DEFAULT '{}'::jsonb
) RETURNS TABLE (
  product_id uuid,
  pos        int,
  source     text
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_temp_campaign_id uuid := gen_random_uuid();
  v_store record;
  v_product record;
BEGIN
  -- Guard: só admin
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;

  -- Cria campanha temporária com is_active=true e janela cobrindo agora.
  -- Bloqueio EXCEPTION garante cleanup em caso de erro (constraint violation,
  -- type cast falho, etc.) — sem ele a campanha "__preview__" ficaria órfã.
  BEGIN
    INSERT INTO public.campaigns (
      id, name, slug,
      starts_at, ends_at,
      is_active, show_on_home, product_limit,
      filter_categories, filter_gender, filter_min_price, filter_max_price,
      auto_sort
    ) VALUES (
      v_temp_campaign_id,
      '__preview__' || v_temp_campaign_id::text,
      '__preview__' || v_temp_campaign_id::text,
      now() - interval '1 hour',
      now() + interval '1 hour',
      true, false,
      COALESCE((p_config->>'product_limit')::int, 30),
      CASE WHEN p_config ? 'filter_categories'
           THEN ARRAY(SELECT jsonb_array_elements_text(p_config->'filter_categories'))
           ELSE NULL END,
      p_config->>'filter_gender',
      (p_config->>'filter_min_price')::numeric,
      (p_config->>'filter_max_price')::numeric,
      COALESCE(
        ARRAY(SELECT jsonb_array_elements_text(p_config->'auto_sort')),
        ARRAY['rating','best_sellers','recent']
      )
    );

    -- Inserir stores
    IF p_config ? 'stores' THEN
      FOR v_store IN SELECT * FROM jsonb_array_elements(p_config->'stores') LOOP
        INSERT INTO public.campaign_stores (campaign_id, store_id, is_featured, sort_order)
        VALUES (
          v_temp_campaign_id,
          (v_store.value->>'store_id')::uuid,
          COALESCE((v_store.value->>'is_featured')::boolean, false),
          (v_store.value->>'sort_order')::int
        );
      END LOOP;
    END IF;

    -- Inserir pinados
    IF p_config ? 'pinned_products' THEN
      FOR v_product IN SELECT * FROM jsonb_array_elements(p_config->'pinned_products') LOOP
        INSERT INTO public.campaign_products (campaign_id, product_id, sort_order)
        VALUES (
          v_temp_campaign_id,
          (v_product.value->>'product_id')::uuid,
          COALESCE((v_product.value->>'sort_order')::int, 0)
        );
      END LOOP;
    END IF;

    -- Resolver via RPC principal
    RETURN QUERY
      SELECT t.product_id, t.pos, t.source
      FROM public.get_campaign_products(v_temp_campaign_id, p_extra_filters, true) t;

    -- Limpa a campanha temporária (CASCADE limpa stores/products)
    DELETE FROM public.campaigns WHERE id = v_temp_campaign_id;
  EXCEPTION WHEN OTHERS THEN
    -- Garante cleanup mesmo se algo falhar acima
    DELETE FROM public.campaigns WHERE id = v_temp_campaign_id;
    RAISE;
  END;
END;
$$;

GRANT EXECUTE ON FUNCTION public.preview_campaign_products(jsonb, jsonb) TO authenticated;
