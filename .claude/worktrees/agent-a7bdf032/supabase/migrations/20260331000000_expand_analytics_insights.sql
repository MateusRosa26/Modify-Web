-- Expandir analytics_insights para o novo sistema de insights do dashboard
-- Colunas category, action_url, expires_at ja existem na tabela
-- Campo de resolucao usa is_read (boolean) que ja existe

ALTER TABLE analytics_insights
  ADD COLUMN IF NOT EXISTS trigger_text TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Indice para buscar insights ativos de um seller
CREATE INDEX IF NOT EXISTS idx_analytics_insights_seller_active
  ON analytics_insights (seller_id, is_read, expires_at);
