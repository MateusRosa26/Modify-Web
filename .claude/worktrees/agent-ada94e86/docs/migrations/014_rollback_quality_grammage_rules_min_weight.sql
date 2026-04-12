-- =====================================================
-- ROLLBACK: 014_quality_grammage_rules_min_weight
-- =====================================================
-- Reverte os min_weight/weight_unit para valores anteriores.
-- Ajuste os valores abaixo conforme o estado anterior do seu banco.
-- =====================================================

-- Exemplo (ajuste conforme necessário):
-- UPDATE quality_grammage_rules SET min_weight = ..., weight_unit = '...' WHERE clothing_type = 'camiseta';
-- UPDATE quality_grammage_rules SET min_weight = ..., weight_unit = '...' WHERE clothing_type = 'manga_longa';
-- UPDATE quality_grammage_rules SET min_weight = ..., weight_unit = '...' WHERE clothing_type = 'casaco_moletom';
-- UPDATE quality_grammage_rules SET min_weight = ..., weight_unit = '...' WHERE clothing_type = 'calca_moletom';
-- UPDATE quality_grammage_rules SET min_weight = ..., weight_unit = '...' WHERE clothing_type = 'calca_jeans';

SELECT 1;
