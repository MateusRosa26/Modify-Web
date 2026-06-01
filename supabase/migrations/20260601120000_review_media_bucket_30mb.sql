-- Increase review-media bucket size limit from 16MB to 32MB to accommodate
-- 30MB videos (with 2MB headroom over the client-side MAX_VIDEO_SIZE).
UPDATE storage.buckets
SET file_size_limit = 33554432
WHERE id = 'review-media';
