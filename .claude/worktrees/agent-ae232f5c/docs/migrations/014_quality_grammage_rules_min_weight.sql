-- =====================================================
-- MIGRATION: 014_quality_grammage_rules_min_weight
-- =====================================================
-- Descrição: Define os pesos mínimos por clothing_type para pontuação de gramatura.
--            - camiseta, manga_longa: >= 160 GSM
--            - casaco_moletom, calca_moletom: >= 300 GSM
--            - calca_jeans: acima de 12 OZ (a lógica "acima de" é aplicada no front)
-- Rollback: Ver arquivo 014_rollback_quality_grammage_rules_min_weight.sql
-- =====================================================

UPDATE quality_grammage_rules
SET min_weight = 160, weight_unit = 'GSM'
WHERE clothing_type = 'camiseta';

UPDATE quality_grammage_rules
SET min_weight = 160, weight_unit = 'GSM'
WHERE clothing_type = 'manga_longa';

UPDATE quality_grammage_rules
SET min_weight = 300, weight_unit = 'GSM'
WHERE clothing_type = 'casaco_moletom';

UPDATE quality_grammage_rules
SET min_weight = 300, weight_unit = 'GSM'
WHERE clothing_type = 'calca_moletom';

UPDATE quality_grammage_rules
SET min_weight = 12, weight_unit = 'OZ'
WHERE clothing_type = 'calca_jeans';
