-- Rollback: recria a sobrecarga BUGADA. Note: ela permanece bugada
-- (referencia sold_quantity que não existe). Só usar em emergência se
-- algum código deployed que não conhecemos chamar essa assinatura.
CREATE OR REPLACE FUNCTION public.process_inventory_sale(
  p_product_id uuid,
  p_variant_id uuid,
  p_quantity integer
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  UPDATE public.product_inventory
  SET available_quantity = available_quantity - p_quantity,
      sold_quantity = sold_quantity + p_quantity,
      updated_at = NOW()
  WHERE product_id = p_product_id AND variant_id = p_variant_id;
  RETURN FOUND;
END;
$$;
