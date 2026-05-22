ALTER TABLE public.product_reviews DROP CONSTRAINT IF EXISTS product_reviews_review_media_max_3;
ALTER TABLE public.product_reviews DROP COLUMN IF EXISTS review_media;
