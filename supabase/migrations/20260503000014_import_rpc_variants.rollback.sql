-- Rollback: re-aplica a versão prévia de import_nuvemshop_product capturada
-- via pg_get_functiondef em 2026-05-02 (Pre-flight Step 0.4, antes desta
-- migration ser aplicada). Esta versão NÃO popula nuvemshop_variant_map.
--
-- ATENÇÃO: este rollback NÃO remove rows já criadas em nuvemshop_variant_map
-- por imports rodados após a migration 14 — apenas restaura a função.
-- Para limpar dados, considerar: DELETE FROM nuvemshop_variant_map
-- WHERE created_at > '<timestamp_da_migration_14>';

CREATE OR REPLACE FUNCTION public.import_nuvemshop_product(
  p_seller_id uuid,
  p_integration_id uuid,
  p_nuvemshop_product_id bigint,
  p_name text,
  p_description text,
  p_price numeric,
  p_sale_price numeric,
  p_gender text,
  p_category_id uuid,
  p_subcategory_id uuid,
  p_weight numeric,
  p_package_length numeric,
  p_package_width numeric,
  p_package_height numeric,
  p_sku text,
  p_slug text,
  p_status text,
  p_color_data jsonb,
  p_size_data jsonb,
  p_color_variants jsonb,
  p_images jsonb,
  p_inventory jsonb,
  p_size_chart_id uuid DEFAULT NULL::uuid,
  p_subcategory_size_chart_id uuid DEFAULT NULL::uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
  v_product_id uuid;
  v_total_stock int;
  v_img jsonb;
  v_inv jsonb;
BEGIN
  -- Calculate total stock
  SELECT COALESCE(SUM((item->>'quantity')::int), 0)
  INTO v_total_stock
  FROM jsonb_array_elements(p_inventory) AS item;

  -- 1. Insert product
  INSERT INTO products (
    name, description, price, sale_price,
    seller_id, gender, category_id, subcategory_id,
    weight, package_length, package_width, package_height,
    sku, slug, status, total_stock, is_in_stock,
    color_data, size_data, color_variants, color_images,
    size_chart_id, subcategory_size_chart_id,
    track_inventory, is_on_demand, production_days,
    published_at, created_at, updated_at
  ) VALUES (
    p_name, p_description, p_price, p_sale_price,
    p_seller_id, p_gender, p_category_id, p_subcategory_id,
    p_weight, p_package_length, p_package_width, p_package_height,
    p_sku, p_slug, p_status::enum_products_status, v_total_stock, (v_total_stock > 0),
    p_color_data, p_size_data, p_color_variants, NULL,
    p_size_chart_id, p_subcategory_size_chart_id,
    true, false, NULL,
    CASE WHEN p_status = 'ACTIVE' THEN now() ELSE NULL END,
    now(), now()
  )
  RETURNING id INTO v_product_id;

  -- 2. Insert images
  FOR v_img IN SELECT * FROM jsonb_array_elements(p_images) LOOP
    INSERT INTO product_images (product_id, image, alt_text, is_primary, "order", created_at, updated_at)
    VALUES (
      v_product_id,
      v_img->>'image',
      v_img->>'alt_text',
      COALESCE((v_img->>'is_primary')::boolean, false),
      COALESCE((v_img->>'order')::int, 0),
      now(), now()
    );
  END LOOP;

  -- 3. Insert inventory
  FOR v_inv IN SELECT * FROM jsonb_array_elements(p_inventory) LOOP
    INSERT INTO product_inventory (
      product_id, size_name, color_name,
      standard_color_id, seller_custom_color_id,
      quantity, reserved_quantity, is_active,
      size_table_id, subcategory_size_table_id,
      created_at, updated_at
    ) VALUES (
      v_product_id,
      v_inv->>'size_name',
      v_inv->>'color_name',
      CASE WHEN v_inv->>'standard_color_id' IS NOT NULL
        THEN (v_inv->>'standard_color_id')::uuid ELSE NULL END,
      NULL,
      COALESCE((v_inv->>'quantity')::int, 0),
      0,
      true,
      p_size_chart_id,
      p_subcategory_size_chart_id,
      now(), now()
    );
  END LOOP;

  -- 4. Insert NS product map
  INSERT INTO nuvemshop_product_map (seller_id, integration_id, nuvemshop_product_id, modify_product_id)
  VALUES (p_seller_id, p_integration_id, p_nuvemshop_product_id, v_product_id);

  RETURN v_product_id;
END;
$function$;
