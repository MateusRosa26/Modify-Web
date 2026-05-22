-- Multi-media reviews: substitui review_image por array JSONB de até 3 itens
ALTER TABLE public.product_reviews
  ADD COLUMN review_media jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.product_reviews
  ADD CONSTRAINT product_reviews_review_media_max_3
    CHECK (jsonb_array_length(review_media) <= 3);

COMMENT ON COLUMN public.product_reviews.review_media IS
  'Array de até 3 ReviewMediaItem. Formato: [{type:image|video, url, poster_url?}]';
