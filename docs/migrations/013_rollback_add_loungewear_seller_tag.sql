-- =====================================================
-- ROLLBACK: 013_add_loungewear_seller_tag
-- =====================================================
-- Remove a tag Loungewear e suas associações a perfis de vendedor.
-- =====================================================

DELETE FROM seller_profile_tags WHERE tag_value = 'loungewear';
DELETE FROM seller_tags WHERE value = 'loungewear';
