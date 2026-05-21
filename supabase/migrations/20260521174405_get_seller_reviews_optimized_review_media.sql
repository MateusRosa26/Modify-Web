DROP FUNCTION IF EXISTS public.get_seller_reviews_optimized(uuid, integer);

CREATE OR REPLACE FUNCTION public.get_seller_reviews_optimized(seller_id_param uuid, limit_param integer DEFAULT 10)
 RETURNS TABLE(id uuid, rating integer, content text, is_verified_purchase boolean, first_name text, last_name text, product_image text, created_at timestamp with time zone, review_media jsonb)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT
    pr.id,
    pr.rating,
    pr.content,
    pr.is_verified_purchase,
    u.first_name,
    u.last_name,
    COALESCE(
      (SELECT pi.image
       FROM product_images pi
       WHERE pi.product_id = p.id
       AND pi.is_primary = true
       LIMIT 1),
      (SELECT pi.image
       FROM product_images pi
       WHERE pi.product_id = p.id
       LIMIT 1),
      ''
    ) as product_image,
    pr.created_at,
    pr.review_media
  FROM product_reviews pr
  JOIN products p ON pr.product_id = p.id
  JOIN users u ON pr.user_id = u.id
  WHERE pr.is_approved = true
    AND p.seller_id = seller_id_param
  ORDER BY pr.created_at DESC
  LIMIT limit_param;
$function$
