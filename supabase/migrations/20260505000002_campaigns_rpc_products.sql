CREATE OR REPLACE FUNCTION public.get_campaign_products(
  p_campaign_id   uuid,
  p_extra_filters jsonb DEFAULT '{}'::jsonb,
  p_preview       boolean DEFAULT false
) RETURNS TABLE (
  product_id uuid,
  pos        int,
  source     text
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_campaign        public.campaigns%ROWTYPE;
  v_visible         boolean := false;
  v_eff_categories  text[];
  v_eff_gender      text;
  v_eff_min_price   numeric;
  v_eff_max_price   numeric;
  v_eff_store_ids   uuid[];
  v_slots           int;
  v_pinned_count    int;
  v_order_by_clause text;
  v_sort_keys       text[];
BEGIN
  -- 1. Carregar campanha + checar visibilidade
  SELECT * INTO v_campaign FROM public.campaigns WHERE id = p_campaign_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign not found' USING ERRCODE = '42P01';
  END IF;

  IF p_preview AND public.is_admin() THEN
    v_visible := true;
  ELSIF v_campaign.is_active AND now() BETWEEN v_campaign.starts_at AND v_campaign.ends_at THEN
    v_visible := true;
  END IF;

  IF NOT v_visible THEN
    RAISE EXCEPTION 'Campaign not visible' USING ERRCODE = '42501';
  END IF;

  -- 2. Calcular filtros efetivos (interseção dura entre campanha e UI)
  v_eff_categories := v_campaign.filter_categories;
  IF p_extra_filters ? 'category' AND v_eff_categories IS NOT NULL THEN
    -- UI envia uma categoria; só aceita se está no universo da campanha
    IF (p_extra_filters->>'category') = ANY(v_eff_categories) THEN
      v_eff_categories := ARRAY[p_extra_filters->>'category'];
    END IF;
  ELSIF p_extra_filters ? 'category' THEN
    v_eff_categories := ARRAY[p_extra_filters->>'category'];
  END IF;

  v_eff_gender := COALESCE(v_campaign.filter_gender, p_extra_filters->>'gender');
  IF v_campaign.filter_gender IS NOT NULL THEN v_eff_gender := v_campaign.filter_gender; END IF;

  v_eff_min_price := GREATEST(
    COALESCE(v_campaign.filter_min_price, 0),
    COALESCE((p_extra_filters->>'min_price')::numeric, 0)
  );
  v_eff_max_price := LEAST(
    COALESCE(v_campaign.filter_max_price, 999999999),
    COALESCE((p_extra_filters->>'max_price')::numeric, 999999999)
  );
  IF v_eff_max_price = 999999999 THEN v_eff_max_price := NULL; END IF;
  IF v_eff_min_price = 0 THEN v_eff_min_price := NULL; END IF;

  -- store_ids: interseção entre campaign_stores e UI
  IF EXISTS (SELECT 1 FROM public.campaign_stores WHERE campaign_id = p_campaign_id) THEN
    SELECT array_agg(store_id) INTO v_eff_store_ids
    FROM public.campaign_stores
    WHERE campaign_id = p_campaign_id;

    IF p_extra_filters ? 'store_ids' THEN
      DECLARE
        v_ui_stores uuid[];
        v_intersect uuid[];
      BEGIN
        v_ui_stores := ARRAY(SELECT jsonb_array_elements_text(p_extra_filters->'store_ids')::uuid);
        v_intersect := ARRAY(SELECT unnest(v_eff_store_ids) INTERSECT SELECT unnest(v_ui_stores));
        IF cardinality(v_intersect) > 0 THEN
          v_eff_store_ids := v_intersect;
        END IF;
      END;
    END IF;
  END IF;

  -- 3. Pinados válidos (passando pelos filtros)
  -- DROP IF EXISTS pra evitar erro 'relation already exists' quando RPC
  -- é chamada múltiplas vezes na mesma transação (ex: dentro de
  -- preview_campaign_products que invoca esta função após inserir campaign temp)
  DROP TABLE IF EXISTS tmp_pinned;
  CREATE TEMP TABLE tmp_pinned ON COMMIT DROP AS
  SELECT cp.product_id, cp.sort_order
  FROM public.campaign_products cp
  JOIN public.products p ON p.id = cp.product_id
  JOIN public.seller_profiles sp ON sp.id = p.seller_id
  WHERE cp.campaign_id = p_campaign_id
    AND p.status = 'ACTIVE'
    AND p.is_in_stock = true
    AND sp.is_active = true
    AND (v_eff_categories IS NULL OR p.category_id::text = ANY(v_eff_categories))
    AND (v_eff_gender IS NULL OR p.gender = v_eff_gender)
    AND (v_eff_min_price IS NULL OR p.price >= v_eff_min_price)
    AND (v_eff_max_price IS NULL OR p.price <= v_eff_max_price)
    AND (v_eff_store_ids IS NULL OR p.seller_id = ANY(v_eff_store_ids))
  ORDER BY cp.sort_order
  LIMIT v_campaign.product_limit;

  SELECT count(*) INTO v_pinned_count FROM tmp_pinned;
  v_slots := v_campaign.product_limit - v_pinned_count;

  -- 4. Construir ORDER BY a partir de auto_sort (CHECK constraint blinda valores)
  v_sort_keys := v_campaign.auto_sort;
  v_order_by_clause := '';
  FOR i IN 1..cardinality(v_sort_keys) LOOP
    IF i > 1 THEN v_order_by_clause := v_order_by_clause || ', '; END IF;
    v_order_by_clause := v_order_by_clause || CASE v_sort_keys[i]
      WHEN 'rating'       THEN 'p.average_rating DESC NULLS LAST'
      WHEN 'best_sellers' THEN 'p.sales_count DESC NULLS LAST'
      WHEN 'recent'       THEN 'p.created_at DESC'
      WHEN 'random'       THEN 'RANDOM()'
    END;
  END LOOP;

  -- 5. Bifurcação: sem marcas (pool global) vs com marcas (per-store quota)
  IF v_slots > 0 THEN
    IF v_eff_store_ids IS NULL THEN
      -- 6a: pool global, sem alocação per-store
      RETURN QUERY EXECUTE format($q$
        WITH pinned AS (SELECT product_id, sort_order FROM tmp_pinned),
        auto AS (
          SELECT p.id AS product_id, ROW_NUMBER() OVER (ORDER BY %s) AS rn
          FROM public.products p
          JOIN public.seller_profiles sp ON sp.id = p.seller_id
          WHERE p.status = 'ACTIVE'
            AND p.is_in_stock = true
            AND sp.is_active = true
            AND ($1 IS NULL OR p.category_id::text = ANY($1))
            AND ($2 IS NULL OR p.gender = $2)
            AND ($3 IS NULL OR p.price >= $3)
            AND ($4 IS NULL OR p.price <= $4)
            AND p.id NOT IN (SELECT product_id FROM pinned)
          ORDER BY %s
          LIMIT $5
        )
        SELECT product_id,
               (ROW_NUMBER() OVER ())::int AS pos,
               'pinned'::text AS source
        FROM pinned
        UNION ALL
        SELECT product_id,
               ($6 + rn)::int AS pos,
               'global'::text AS source
        FROM auto
      $q$, v_order_by_clause, v_order_by_clause)
      USING v_eff_categories, v_eff_gender, v_eff_min_price, v_eff_max_price, v_slots, v_pinned_count;
    ELSE
      -- 6b: per-store quota
      DECLARE
        v_total_stores int := cardinality(v_eff_store_ids);
        v_quota int := CEIL(v_slots::numeric / v_total_stores);
        v_featured_ordered uuid[];
        v_regular_shuffled uuid[];
        v_position_offset int := v_pinned_count;
        v_store uuid;
      BEGIN
        -- Featured stores em sort_order ascendente, NULLs no fim
        SELECT array_agg(store_id ORDER BY sort_order NULLS LAST)
          INTO v_featured_ordered
        FROM public.campaign_stores
        WHERE campaign_id = p_campaign_id AND is_featured = true
          AND store_id = ANY(v_eff_store_ids);

        -- Regular stores em ordem aleatória
        SELECT array_agg(store_id ORDER BY RANDOM())
          INTO v_regular_shuffled
        FROM public.campaign_stores
        WHERE campaign_id = p_campaign_id AND is_featured = false
          AND store_id = ANY(v_eff_store_ids);

        -- Retornar pinados primeiro
        RETURN QUERY
          SELECT tp.product_id,
                 (ROW_NUMBER() OVER (ORDER BY tp.sort_order))::int AS pos,
                 'pinned'::text AS source
          FROM tmp_pinned tp;

        -- Pra cada featured store, retornar até v_quota produtos
        FOREACH v_store IN ARRAY COALESCE(v_featured_ordered, ARRAY[]::uuid[]) LOOP
          RETURN QUERY EXECUTE format($q$
            SELECT p.id AS product_id,
                   (%s + ROW_NUMBER() OVER (ORDER BY %s))::int AS pos,
                   'featured'::text AS source
            FROM public.products p
            JOIN public.seller_profiles sp ON sp.id = p.seller_id
            WHERE p.status = 'ACTIVE'
              AND p.is_in_stock = true
              AND sp.is_active = true
              AND p.seller_id = $1
              AND ($2 IS NULL OR p.category_id::text = ANY($2))
              AND ($3 IS NULL OR p.gender = $3)
              AND ($4 IS NULL OR p.price >= $4)
              AND ($5 IS NULL OR p.price <= $5)
              AND p.id NOT IN (SELECT product_id FROM tmp_pinned)
            ORDER BY %s
            LIMIT $6
          $q$, v_position_offset, v_order_by_clause, v_order_by_clause)
          USING v_store, v_eff_categories, v_eff_gender, v_eff_min_price, v_eff_max_price, v_quota;
          v_position_offset := v_position_offset + v_quota;
        END LOOP;

        -- Pra cada regular store, retornar até v_quota produtos
        FOREACH v_store IN ARRAY COALESCE(v_regular_shuffled, ARRAY[]::uuid[]) LOOP
          RETURN QUERY EXECUTE format($q$
            SELECT p.id AS product_id,
                   (%s + ROW_NUMBER() OVER (ORDER BY %s))::int AS pos,
                   'regular'::text AS source
            FROM public.products p
            JOIN public.seller_profiles sp ON sp.id = p.seller_id
            WHERE p.status = 'ACTIVE'
              AND p.is_in_stock = true
              AND sp.is_active = true
              AND p.seller_id = $1
              AND ($2 IS NULL OR p.category_id::text = ANY($2))
              AND ($3 IS NULL OR p.gender = $3)
              AND ($4 IS NULL OR p.price >= $4)
              AND ($5 IS NULL OR p.price <= $5)
              AND p.id NOT IN (SELECT product_id FROM tmp_pinned)
            ORDER BY %s
            LIMIT $6
          $q$, v_position_offset, v_order_by_clause, v_order_by_clause)
          USING v_store, v_eff_categories, v_eff_gender, v_eff_min_price, v_eff_max_price, v_quota;
          v_position_offset := v_position_offset + v_quota;
        END LOOP;
      END;
    END IF;
  ELSE
    -- Sem slots: só retorna pinados
    RETURN QUERY
      SELECT tp.product_id,
             (ROW_NUMBER() OVER (ORDER BY tp.sort_order))::int AS pos,
             'pinned'::text AS source
      FROM tmp_pinned tp;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_campaign_products(uuid, jsonb, boolean) TO anon, authenticated;
