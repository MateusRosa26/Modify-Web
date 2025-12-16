-- ============================================================================
-- SCRIPTS SQL PARA CONFORMIDADE LGPD/GDPR - EXCLUSÃO COMPLETA DE DADOS
-- ============================================================================
-- Data: 2025-12-02
-- Versão: 1.0
-- Status: PLANEJAMENTO - NÃO EXECUTAR AINDA
-- ============================================================================

-- ============================================================================
-- FASE 1: ADICIONAR FOREIGN KEYS COM CASCADE
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1.1 ANALYTICS TABLES
-- ----------------------------------------------------------------------------

-- analytics_events
-- PROBLEMA: seller_id aponta para auth.users mas não tem FK
-- IMPACTO: ~9 registros atuais
-- DADOS SENSÍVEIS: user_id, IP, device_fingerprint, event_data (nome, email)
ALTER TABLE analytics_events
ADD CONSTRAINT fk_analytics_events_seller_id
FOREIGN KEY (seller_id) REFERENCES auth.users(id)
ON DELETE CASCADE;

-- analytics_daily_metrics
-- PROBLEMA: seller_id aponta para auth.users mas não tem FK
-- IMPACTO: ~36 registros atuais
ALTER TABLE analytics_daily_metrics
ADD CONSTRAINT fk_analytics_daily_metrics_seller_id
FOREIGN KEY (seller_id) REFERENCES auth.users(id)
ON DELETE CASCADE;

-- analytics_product_metrics
-- PROBLEMA: seller_id aponta para auth.users mas não tem FK
-- IMPACTO: ~14 registros atuais
ALTER TABLE analytics_product_metrics
ADD CONSTRAINT fk_analytics_product_metrics_seller_id
FOREIGN KEY (seller_id) REFERENCES auth.users(id)
ON DELETE CASCADE;

-- analytics_insights
-- PROBLEMA: seller_id aponta para auth.users mas não tem FK
-- IMPACTO: 0 registros atuais
ALTER TABLE analytics_insights
ADD CONSTRAINT fk_analytics_insights_seller_id
FOREIGN KEY (seller_id) REFERENCES auth.users(id)
ON DELETE CASCADE;

-- ----------------------------------------------------------------------------
-- 1.2 TRACKING E CONSENTIMENTO
-- ----------------------------------------------------------------------------

-- device_correlations
-- PROBLEMA: user_id aponta para auth.users mas não tem FK
-- IMPACTO: 0 registros atuais
ALTER TABLE device_correlations
ADD CONSTRAINT fk_device_correlations_user_id
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE CASCADE;

-- user_consent
-- PROBLEMA: user_id aponta para auth.users mas não tem FK
-- IMPACTO: 0 registros atuais
-- DADOS SENSÍVEIS: Registro de consentimentos LGPD
ALTER TABLE user_consent
ADD CONSTRAINT fk_user_consent_user_id
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE CASCADE;

-- ----------------------------------------------------------------------------
-- 1.3 WISHLIST
-- ----------------------------------------------------------------------------

-- wishlist_items
-- PROBLEMA: user_id aponta para auth.users mas não tem FK
-- IMPACTO: ~6 registros atuais
ALTER TABLE wishlist_items
ADD CONSTRAINT fk_wishlist_items_user_id
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE CASCADE;

-- ----------------------------------------------------------------------------
-- 1.4 AUDITORIA
-- ----------------------------------------------------------------------------

-- audit_logs
-- PROBLEMA: user_id aponta para auth.users mas não tem FK
-- IMPACTO: ~1 registro atual
-- CONSIDERAÇÃO: Logs de auditoria podem precisar ser mantidos por questões legais
-- SOLUÇÃO: SET NULL ao invés de CASCADE para manter logs para auditoria
ALTER TABLE audit_logs
ADD CONSTRAINT fk_audit_logs_user_id
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE SET NULL;

-- ----------------------------------------------------------------------------
-- 1.5 IMAGENS
-- ----------------------------------------------------------------------------

-- image_uploads
-- PROBLEMA: user_id existe mas não tem FK
-- IMPACTO: ~1 registro atual
-- ATENÇÃO: Precisa deletar arquivos físicos do Storage também!
ALTER TABLE image_uploads
ADD CONSTRAINT fk_image_uploads_user_id
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE CASCADE;

-- ----------------------------------------------------------------------------
-- 1.6 ESTOQUE (DADOS FISCAIS)
-- ----------------------------------------------------------------------------

-- inventory_transactions
-- PROBLEMA: user_id aponta para auth.users mas não tem FK
-- IMPACTO: 0 registros atuais
-- CONSIDERAÇÃO: Transações de estoque podem ser necessárias para auditoria fiscal
-- SOLUÇÃO: SET NULL para manter histórico fiscal
ALTER TABLE inventory_transactions
ADD CONSTRAINT fk_inventory_transactions_user_id
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE SET NULL;

-- stock_ledger
-- PROBLEMA: user_id aponta para auth.users mas não tem FK
-- IMPACTO: ~206 registros atuais
-- CONSIDERAÇÃO: Livro-razão pode ser necessário para auditoria fiscal
-- SOLUÇÃO: SET NULL para manter histórico fiscal
ALTER TABLE stock_ledger
ADD CONSTRAINT fk_stock_ledger_user_id
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE SET NULL;

-- ============================================================================
-- FASE 2: ALTERAR NO ACTION PARA CASCADE OU SET NULL
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 2.1 CHATS E MENSAGENS
-- ----------------------------------------------------------------------------

-- chats.user_id (customer)
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: 0 registros atuais
-- DECISÃO: CASCADE - deletar conversas do usuário
ALTER TABLE chats
DROP CONSTRAINT IF EXISTS chats_customer_id_fkey;

ALTER TABLE chats
ADD CONSTRAINT chats_customer_id_fkey
FOREIGN KEY (user_id) REFERENCES users(id)
ON DELETE CASCADE;

-- chats.last_message_by
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: 0 registros atuais
-- DECISÃO: SET NULL - manter chat mas sem referência ao usuário
ALTER TABLE chats
DROP CONSTRAINT IF EXISTS chats_last_message_by_fkey;

ALTER TABLE chats
ADD CONSTRAINT chats_last_message_by_fkey
FOREIGN KEY (last_message_by) REFERENCES users(id)
ON DELETE SET NULL;

-- messages.sender_id
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: 0 registros atuais
-- DECISÃO: CASCADE - deletar mensagens do usuário
ALTER TABLE messages
DROP CONSTRAINT IF EXISTS messages_sender_id_fkey;

ALTER TABLE messages
ADD CONSTRAINT messages_sender_id_fkey
FOREIGN KEY (sender_id) REFERENCES users(id)
ON DELETE CASCADE;

-- ----------------------------------------------------------------------------
-- 2.2 CUPONS
-- ----------------------------------------------------------------------------

-- coupon_usage.user_id
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: 0 registros atuais
-- DECISÃO: SET NULL - manter histórico de uso mas sem identificação
ALTER TABLE coupon_usage
DROP CONSTRAINT IF EXISTS coupon_usage_user_id_fkey;

ALTER TABLE coupon_usage
ADD CONSTRAINT coupon_usage_user_id_fkey
FOREIGN KEY (user_id) REFERENCES users(id)
ON DELETE SET NULL;

-- coupons.created_by
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: ~3 registros atuais
-- DECISÃO: SET NULL - manter cupom mas sem criador
ALTER TABLE coupons
DROP CONSTRAINT IF EXISTS coupons_created_by_fkey;

ALTER TABLE coupons
ADD CONSTRAINT coupons_created_by_fkey
FOREIGN KEY (created_by) REFERENCES users(id)
ON DELETE SET NULL;

-- ----------------------------------------------------------------------------
-- 2.3 REVIEWS E SEÇÕES
-- ----------------------------------------------------------------------------

-- product_reviews.moderated_by
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: ~1 registro atual
-- DECISÃO: SET NULL - manter review mas sem moderador
ALTER TABLE product_reviews
DROP CONSTRAINT IF EXISTS product_reviews_moderated_by_fkey;

ALTER TABLE product_reviews
ADD CONSTRAINT product_reviews_moderated_by_fkey
FOREIGN KEY (moderated_by) REFERENCES users(id)
ON DELETE SET NULL;

-- seller_store_sections.created_by
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: ~5 registros atuais
-- DECISÃO: SET NULL - manter seção mas sem criador
ALTER TABLE seller_store_sections
DROP CONSTRAINT IF EXISTS seller_store_sections_created_by_fkey;

ALTER TABLE seller_store_sections
ADD CONSTRAINT seller_store_sections_created_by_fkey
FOREIGN KEY (created_by) REFERENCES users(id)
ON DELETE SET NULL;

-- ============================================================================
-- FASE 3: FUNÇÕES AUXILIARES
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 3.1 FUNÇÃO PARA ANONIMIZAR DADOS DE ANALYTICS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION anonymize_analytics_data(target_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Anonimizar event_data em analytics_events
  -- Remove user_id, nome, email do JSONB
  UPDATE analytics_events
  SET event_data = jsonb_set(
    jsonb_set(
      jsonb_set(
        event_data,
        '{user_id}',
        '"[DELETED]"'::jsonb
      ),
      '{customer_info,name}',
      '"[DELETED]"'::jsonb
    ),
    '{customer_info,email}',
    '"[DELETED]"'::jsonb
  )
  WHERE seller_id = target_user_id
    AND event_data ? 'user_id';

  -- Limpar IP address
  UPDATE analytics_events
  SET ip_address = NULL
  WHERE seller_id = target_user_id;

  -- Limpar device fingerprint (opcional - pode manter para analytics agregados)
  -- UPDATE analytics_events
  -- SET device_fingerprint = NULL
  -- WHERE seller_id = target_user_id;

  RAISE NOTICE 'Analytics data anonymized for user %', target_user_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3.2 FUNÇÃO PARA DELETAR USUÁRIO COMPLETAMENTE
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION delete_user_completely(target_user_id UUID)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result jsonb;
  images_count integer;
  analytics_count integer;
BEGIN
  -- Inicializar resultado
  result := jsonb_build_object(
    'success', false,
    'user_id', target_user_id,
    'deleted_at', now()
  );

  -- 1. Contar imagens para deletar do Storage (será feito pela Edge Function)
  SELECT COUNT(*) INTO images_count
  FROM image_uploads
  WHERE user_id = target_user_id;

  -- 2. Contar eventos de analytics
  SELECT COUNT(*) INTO analytics_count
  FROM analytics_events
  WHERE seller_id = target_user_id;

  -- 3. Anonimizar dados que precisam ser mantidos
  PERFORM anonymize_analytics_data(target_user_id);

  -- 4. Adicionar informações ao resultado
  result := jsonb_set(result, '{images_to_delete}', to_jsonb(images_count));
  result := jsonb_set(result, '{analytics_anonymized}', to_jsonb(analytics_count));

  -- 5. Marcar como sucesso
  result := jsonb_set(result, '{success}', 'true'::jsonb);

  -- 6. Registrar em audit_logs
  INSERT INTO audit_logs (
    user_id,
    action,
    resource_type,
    resource_id,
    details,
    created_at
  ) VALUES (
    NULL, -- user_id NULL pois o usuário está sendo deletado
    'USER_DELETION',
    'user',
    target_user_id::text,
    result,
    now()
  );

  RETURN result;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3.3 TRIGGER PARA DELETAR ARQUIVOS DO STORAGE
-- ----------------------------------------------------------------------------

-- Função do trigger
CREATE OR REPLACE FUNCTION notify_storage_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Inserir em uma tabela temporária para processamento pela Edge Function
  INSERT INTO storage_deletion_queue (
    image_id,
    webp_url,
    thumbnail_urls,
    created_at
  ) VALUES (
    OLD.id,
    OLD.webp_url,
    OLD.thumbnail_urls,
    now()
  );

  RETURN OLD;
END;
$$;

-- Criar tabela de fila para exclusão de storage
CREATE TABLE IF NOT EXISTS storage_deletion_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  image_id UUID NOT NULL,
  webp_url VARCHAR NOT NULL,
  thumbnail_urls JSONB,
  processed BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  processed_at TIMESTAMPTZ
);

-- Criar trigger
DROP TRIGGER IF EXISTS trigger_notify_storage_deletion ON image_uploads;

CREATE TRIGGER trigger_notify_storage_deletion
BEFORE DELETE ON image_uploads
FOR EACH ROW
EXECUTE FUNCTION notify_storage_deletion();

-- ============================================================================
-- FASE 4: TABELA DE EXCLUSÕES PENDENTES
-- ============================================================================

-- Tabela para gerenciar exclusões com período de carência
CREATE TABLE IF NOT EXISTS user_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  requested_at TIMESTAMPTZ DEFAULT now(),
  scheduled_deletion_at TIMESTAMPTZ NOT NULL,
  reason TEXT,
  confirmation_token VARCHAR(255) UNIQUE,
  status VARCHAR(50) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED')),
  cancelled_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_user_deletion_requests_user_id 
ON user_deletion_requests(user_id);

CREATE INDEX IF NOT EXISTS idx_user_deletion_requests_status 
ON user_deletion_requests(status);

CREATE INDEX IF NOT EXISTS idx_user_deletion_requests_scheduled 
ON user_deletion_requests(scheduled_deletion_at) 
WHERE status = 'CONFIRMED';

-- ============================================================================
-- FASE 5: FUNÇÃO PARA PROCESSAR EXCLUSÕES PENDENTES
-- ============================================================================

CREATE OR REPLACE FUNCTION process_pending_deletions()
RETURNS TABLE(
  processed_count integer,
  failed_count integer,
  details jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  deletion_request RECORD;
  processed integer := 0;
  failed integer := 0;
  all_details jsonb := '[]'::jsonb;
  deletion_result jsonb;
BEGIN
  -- Buscar exclusões confirmadas que já passaram do prazo
  FOR deletion_request IN
    SELECT *
    FROM user_deletion_requests
    WHERE status = 'CONFIRMED'
      AND scheduled_deletion_at <= now()
    ORDER BY scheduled_deletion_at ASC
    LIMIT 100 -- Processar em lotes
  LOOP
    BEGIN
      -- Executar exclusão
      SELECT delete_user_completely(deletion_request.user_id)
      INTO deletion_result;

      -- Marcar como completado
      UPDATE user_deletion_requests
      SET 
        status = 'COMPLETED',
        completed_at = now(),
        metadata = jsonb_set(metadata, '{deletion_result}', deletion_result)
      WHERE id = deletion_request.id;

      -- Incrementar contador
      processed := processed + 1;

      -- Adicionar aos detalhes
      all_details := all_details || jsonb_build_object(
        'user_id', deletion_request.user_id,
        'success', true,
        'result', deletion_result
      );

    EXCEPTION WHEN OTHERS THEN
      -- Registrar falha
      UPDATE user_deletion_requests
      SET 
        metadata = jsonb_set(
          metadata, 
          '{error}', 
          to_jsonb(SQLERRM)
        )
      WHERE id = deletion_request.id;

      failed := failed + 1;

      -- Adicionar aos detalhes
      all_details := all_details || jsonb_build_object(
        'user_id', deletion_request.user_id,
        'success', false,
        'error', SQLERRM
      );
    END;
  END LOOP;

  RETURN QUERY SELECT processed, failed, all_details;
END;
$$;

-- ============================================================================
-- FASE 6: VERIFICAÇÕES DE INTEGRIDADE
-- ============================================================================

-- Função para verificar se todas as FKs estão corretas
CREATE OR REPLACE FUNCTION verify_deletion_integrity()
RETURNS TABLE(
  table_name text,
  column_name text,
  has_fk boolean,
  delete_rule text,
  status text
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    tc.table_name::text,
    kcu.column_name::text,
    true as has_fk,
    rc.delete_rule::text,
    CASE 
      WHEN rc.delete_rule IN ('CASCADE', 'SET NULL') THEN '✅ OK'
      WHEN rc.delete_rule = 'NO ACTION' THEN '⚠️ NEEDS REVIEW'
      ELSE '❌ PROBLEM'
    END as status
  FROM information_schema.table_constraints AS tc
  JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
  JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
  JOIN information_schema.referential_constraints AS rc
    ON rc.constraint_name = tc.constraint_name
  WHERE tc.constraint_type = 'FOREIGN KEY'
    AND (ccu.table_name = 'users' OR ccu.table_schema = 'auth')
    AND tc.table_schema = 'public'
  ORDER BY tc.table_name, kcu.column_name;
END;
$$;

-- ============================================================================
-- FASE 7: SCRIPTS DE ROLLBACK
-- ============================================================================

-- ATENÇÃO: Estes scripts são para REVERTER as mudanças caso necessário
-- NÃO EXECUTAR junto com os scripts acima!

/*
-- Remover FK de analytics_events
ALTER TABLE analytics_events
DROP CONSTRAINT IF EXISTS fk_analytics_events_seller_id;

-- Remover FK de analytics_daily_metrics
ALTER TABLE analytics_daily_metrics
DROP CONSTRAINT IF EXISTS fk_analytics_daily_metrics_seller_id;

-- Remover FK de analytics_product_metrics
ALTER TABLE analytics_product_metrics
DROP CONSTRAINT IF EXISTS fk_analytics_product_metrics_seller_id;

-- Remover FK de analytics_insights
ALTER TABLE analytics_insights
DROP CONSTRAINT IF EXISTS fk_analytics_insights_seller_id;

-- Remover FK de device_correlations
ALTER TABLE device_correlations
DROP CONSTRAINT IF EXISTS fk_device_correlations_user_id;

-- Remover FK de user_consent
ALTER TABLE user_consent
DROP CONSTRAINT IF EXISTS fk_user_consent_user_id;

-- Remover FK de wishlist_items
ALTER TABLE wishlist_items
DROP CONSTRAINT IF EXISTS fk_wishlist_items_user_id;

-- Remover FK de audit_logs
ALTER TABLE audit_logs
DROP CONSTRAINT IF EXISTS fk_audit_logs_user_id;

-- Remover FK de image_uploads
ALTER TABLE image_uploads
DROP CONSTRAINT IF EXISTS fk_image_uploads_user_id;

-- Remover FK de inventory_transactions
ALTER TABLE inventory_transactions
DROP CONSTRAINT IF EXISTS fk_inventory_transactions_user_id;

-- Remover FK de stock_ledger
ALTER TABLE stock_ledger
DROP CONSTRAINT IF EXISTS fk_stock_ledger_user_id;

-- Remover trigger
DROP TRIGGER IF EXISTS trigger_notify_storage_deletion ON image_uploads;

-- Remover funções
DROP FUNCTION IF EXISTS anonymize_analytics_data(UUID);
DROP FUNCTION IF EXISTS delete_user_completely(UUID);
DROP FUNCTION IF EXISTS notify_storage_deletion();
DROP FUNCTION IF EXISTS process_pending_deletions();
DROP FUNCTION IF EXISTS verify_deletion_integrity();

-- Remover tabelas auxiliares
DROP TABLE IF EXISTS storage_deletion_queue;
DROP TABLE IF EXISTS user_deletion_requests;
*/

-- ============================================================================
-- FIM DOS SCRIPTS
-- ============================================================================

-- Para executar a verificação de integridade:
-- SELECT * FROM verify_deletion_integrity();

-- Para processar exclusões pendentes:
-- SELECT * FROM process_pending_deletions();









