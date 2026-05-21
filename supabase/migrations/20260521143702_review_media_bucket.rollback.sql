DROP POLICY IF EXISTS "review_media_owner_delete" ON storage.objects;
DROP POLICY IF EXISTS "review_media_owner_write" ON storage.objects;
DROP POLICY IF EXISTS "review_media_public_read" ON storage.objects;
DELETE FROM storage.buckets WHERE id='review-media';
