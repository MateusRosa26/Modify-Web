# 📋 PLANEJAMENTO: Conformidade LGPD/GDPR - Exclusão Completa de Dados

## 🎯 Objetivo
Garantir que quando um usuário deleta sua conta, **TODOS os seus dados pessoais** sejam completamente removidos do sistema, em conformidade com:
- **LGPD Art. 18, II** - Direito à eliminação de dados
- **GDPR Art. 17** - Right to Erasure (Right to be Forgotten)

---

## 🔍 SITUAÇÃO ATUAL

### ✅ Dados que JÁ são deletados (ON DELETE CASCADE):
1. `addresses` - Endereços
2. `body_measurements` - Medidas corporais
3. `carts` - Carrinhos
4. `email_confirmations` - Confirmações de email
5. `orders` - Pedidos (CASCADE via seller_profiles)
6. `product_reviews` - Avaliações
7. `sales` - Vendas
8. `seller_profiles` - Perfil de vendedor
9. `social_profiles` - Perfis sociais
10. `subscription_payments` - Pagamentos
11. `user_subscriptions` - Assinaturas

### ⚠️ Dados que ficam ÓRFÃOS (SET NULL):
1. `access_logs.user_id` → SET NULL (logs permanecem sem vínculo)

### ❌ PROBLEMA: Dados que NÃO são deletados

#### **Categoria 1: Analytics (SEM Foreign Key)**
- ❌ `analytics_events` - **CRÍTICO**: Contém user_id, IP, device fingerprint
- ❌ `analytics_daily_metrics` - Métricas diárias do vendedor
- ❌ `analytics_product_metrics` - Métricas por produto
- ❌ `analytics_insights` - Insights gerados

#### **Categoria 2: Tracking e Consentimento (SEM Foreign Key)**
- ❌ `device_correlations` - Correlações de dispositivos
- ❌ `user_consent` - Registro de consentimentos

#### **Categoria 3: Wishlist (SEM Foreign Key)**
- ❌ `wishlist_items` - Lista de desejos

#### **Categoria 4: Auditoria (SEM Foreign Key)**
- ❌ `audit_logs` - Logs de auditoria

#### **Categoria 5: Imagens (SEM Foreign Key)**
- ❌ `image_uploads` - Metadados de imagens
- ❌ Arquivos físicos no Supabase Storage

#### **Categoria 6: Estoque (SEM Foreign Key)**
- ❌ `inventory_transactions` - Transações de estoque
- ❌ `stock_ledger` - Livro-razão de estoque

#### **Categoria 7: Relacionamentos (NO ACTION)**
- ❌ `chats.user_id` - Conversas do usuário
- ❌ `chats.last_message_by` - Última mensagem
- ❌ `messages.sender_id` - Mensagens enviadas
- ❌ `coupon_usage.user_id` - Uso de cupons
- ❌ `coupons.created_by` - Cupons criados
- ❌ `product_reviews.moderated_by` - Moderação de reviews
- ❌ `seller_store_sections.created_by` - Seções criadas

---

## 🛠️ CORREÇÕES NECESSÁRIAS

### **FASE 1: Adicionar Foreign Keys com CASCADE**

#### 1.1 Analytics Tables

```sql
-- analytics_events
-- PROBLEMA: seller_id aponta para auth.users mas não tem FK
-- IMPACTO: ~9 registros atuais, pode crescer rapidamente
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
-- IMPACTO: 0 registros atuais, mas estrutura precisa correção
ALTER TABLE analytics_insights
ADD CONSTRAINT fk_analytics_insights_seller_id
FOREIGN KEY (seller_id) REFERENCES auth.users(id)
ON DELETE CASCADE;
```

**Estimativa de Impacto:**
- Registros afetados: ~59 registros atuais
- Tempo de execução: < 1 segundo
- Risco: BAIXO (tabelas pequenas)

---

#### 1.2 Tracking e Consentimento

```sql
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
```

**Estimativa de Impacto:**
- Registros afetados: 0 registros atuais
- Tempo de execução: < 1 segundo
- Risco: BAIXO

---

#### 1.3 Wishlist

```sql
-- wishlist_items
-- PROBLEMA: user_id aponta para auth.users mas não tem FK
-- IMPACTO: ~6 registros atuais
ALTER TABLE wishlist_items
ADD CONSTRAINT fk_wishlist_items_user_id
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE CASCADE;
```

**Estimativa de Impacto:**
- Registros afetados: ~6 registros atuais
- Tempo de execução: < 1 segundo
- Risco: BAIXO

---

#### 1.4 Auditoria

```sql
-- audit_logs
-- PROBLEMA: user_id aponta para auth.users mas não tem FK
-- IMPACTO: ~1 registro atual
-- CONSIDERAÇÃO: Logs de auditoria podem precisar ser mantidos por questões legais
-- SOLUÇÃO: Anonimizar ao invés de deletar (ver FASE 4)
ALTER TABLE audit_logs
ADD CONSTRAINT fk_audit_logs_user_id
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE SET NULL; -- SET NULL ao invés de CASCADE
```

**Estimativa de Impacto:**
- Registros afetados: ~1 registro atual
- Tempo de execução: < 1 segundo
- Risco: BAIXO
- **NOTA**: Usar SET NULL para manter logs para auditoria legal

---

#### 1.5 Imagens

```sql
-- image_uploads
-- PROBLEMA: user_id existe mas não tem FK
-- IMPACTO: ~1 registro atual
-- ATENÇÃO: Precisa deletar arquivos físicos do Storage também!
ALTER TABLE image_uploads
ADD CONSTRAINT fk_image_uploads_user_id
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE CASCADE;
```

**Estimativa de Impacto:**
- Registros afetados: ~1 registro atual
- Tempo de execução: < 1 segundo
- Risco: MÉDIO (precisa limpar Storage também)

---

#### 1.6 Estoque

```sql
-- inventory_transactions
-- PROBLEMA: user_id aponta para auth.users mas não tem FK
-- IMPACTO: 0 registros atuais
-- CONSIDERAÇÃO: Transações de estoque podem ser necessárias para auditoria fiscal
ALTER TABLE inventory_transactions
ADD CONSTRAINT fk_inventory_transactions_user_id
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE SET NULL; -- SET NULL para manter histórico fiscal

-- stock_ledger
-- PROBLEMA: user_id aponta para auth.users mas não tem FK
-- IMPACTO: ~206 registros atuais
-- CONSIDERAÇÃO: Livro-razão pode ser necessário para auditoria fiscal
ALTER TABLE stock_ledger
ADD CONSTRAINT fk_stock_ledger_user_id
FOREIGN KEY (user_id) REFERENCES auth.users(id)
ON DELETE SET NULL; -- SET NULL para manter histórico fiscal
```

**Estimativa de Impacto:**
- Registros afetados: ~206 registros atuais
- Tempo de execução: < 1 segundo
- Risco: MÉDIO (dados fiscais)
- **NOTA**: Usar SET NULL para manter registros fiscais

---

### **FASE 2: Alterar NO ACTION para CASCADE**

#### 2.1 Chats e Mensagens

```sql
-- chats.user_id (customer)
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: 0 registros atuais
-- DECISÃO: CASCADE - deletar conversas do usuário
ALTER TABLE chats
DROP CONSTRAINT IF EXISTS chats_customer_id_fkey,
ADD CONSTRAINT chats_customer_id_fkey
FOREIGN KEY (user_id) REFERENCES users(id)
ON DELETE CASCADE;

-- chats.last_message_by
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: 0 registros atuais
-- DECISÃO: SET NULL - manter chat mas sem referência ao usuário
ALTER TABLE chats
DROP CONSTRAINT IF EXISTS chats_last_message_by_fkey,
ADD CONSTRAINT chats_last_message_by_fkey
FOREIGN KEY (last_message_by) REFERENCES users(id)
ON DELETE SET NULL;

-- messages.sender_id
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: 0 registros atuais
-- DECISÃO: CASCADE - deletar mensagens do usuário
ALTER TABLE messages
DROP CONSTRAINT IF EXISTS messages_sender_id_fkey,
ADD CONSTRAINT messages_sender_id_fkey
FOREIGN KEY (sender_id) REFERENCES users(id)
ON DELETE CASCADE;
```

**Estimativa de Impacto:**
- Registros afetados: 0 registros atuais
- Tempo de execução: < 1 segundo
- Risco: BAIXO

---

#### 2.2 Cupons

```sql
-- coupon_usage.user_id
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: 0 registros atuais
-- DECISÃO: SET NULL - manter histórico de uso mas sem identificação
ALTER TABLE coupon_usage
DROP CONSTRAINT IF EXISTS coupon_usage_user_id_fkey,
ADD CONSTRAINT coupon_usage_user_id_fkey
FOREIGN KEY (user_id) REFERENCES users(id)
ON DELETE SET NULL;

-- coupons.created_by
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: ~3 registros atuais
-- DECISÃO: SET NULL - manter cupom mas sem criador
ALTER TABLE coupons
DROP CONSTRAINT IF EXISTS coupons_created_by_fkey,
ADD CONSTRAINT coupons_created_by_fkey
FOREIGN KEY (created_by) REFERENCES users(id)
ON DELETE SET NULL;
```

**Estimativa de Impacto:**
- Registros afetados: ~3 registros atuais
- Tempo de execução: < 1 segundo
- Risco: BAIXO

---

#### 2.3 Reviews e Seções

```sql
-- product_reviews.moderated_by
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: ~1 registro atual
-- DECISÃO: SET NULL - manter review mas sem moderador
ALTER TABLE product_reviews
DROP CONSTRAINT IF EXISTS product_reviews_moderated_by_fkey,
ADD CONSTRAINT product_reviews_moderated_by_fkey
FOREIGN KEY (moderated_by) REFERENCES users(id)
ON DELETE SET NULL;

-- seller_store_sections.created_by
-- PROBLEMA: ON DELETE NO ACTION
-- IMPACTO: ~5 registros atuais
-- DECISÃO: SET NULL - manter seção mas sem criador
ALTER TABLE seller_store_sections
DROP CONSTRAINT IF EXISTS seller_store_sections_created_by_fkey,
ADD CONSTRAINT seller_store_sections_created_by_fkey
FOREIGN KEY (created_by) REFERENCES users(id)
ON DELETE SET NULL;
```

**Estimativa de Impacto:**
- Registros afetados: ~6 registros atuais
- Tempo de execução: < 1 segundo
- Risco: BAIXO

---

### **FASE 3: Criar Edge Function de Exclusão**

#### 3.1 Estrutura da Edge Function

**Arquivo**: `supabase/functions/delete-user-account/index.ts`

**Responsabilidades**:
1. Deletar arquivos físicos do Supabase Storage
2. Anonimizar dados que precisam ser mantidos (logs, auditoria)
3. Deletar dados de analytics manualmente (antes do CASCADE)
4. Deletar usuário (CASCADE cuida do resto)
5. Registrar exclusão para auditoria

**Pseudocódigo**:
```typescript
async function deleteUserAccount(userId: string) {
  // 1. Buscar e deletar imagens do Storage
  const images = await getImagesByUserId(userId);
  for (const image of images) {
    await deleteFromStorage(image.webp_url);
    await deleteFromStorage(image.thumbnail_urls);
  }
  
  // 2. Anonimizar dados que precisam ser mantidos
  await anonymizeAuditLogs(userId);
  await anonymizeAccessLogs(userId);
  
  // 3. Deletar analytics manualmente (sem FK)
  await deleteAnalyticsEvents(userId);
  await deleteAnalyticsMetrics(userId);
  
  // 4. Deletar usuário (CASCADE cuida do resto)
  await supabase.auth.admin.deleteUser(userId);
  
  // 5. Registrar exclusão
  await logUserDeletion(userId);
}
```

**Estimativa de Desenvolvimento**:
- Tempo: 4-6 horas
- Complexidade: MÉDIA
- Testes necessários: SIM (crítico)

---

#### 3.2 Função de Anonimização

**Dados a Anonimizar**:
- `audit_logs`: Manter log mas remover user_id
- `access_logs`: Já usa SET NULL
- `analytics_events.event_data`: Remover user_id, nome, email do JSONB

**Pseudocódigo**:
```typescript
async function anonymizeData(userId: string) {
  // Anonimizar event_data em analytics_events
  await supabase
    .from('analytics_events')
    .update({
      event_data: sql`
        jsonb_set(
          jsonb_set(
            event_data,
            '{user_id}',
            '"[DELETED]"'
          ),
          '{customer_info}',
          '{"name": "[DELETED]", "email": "[DELETED]"}'
        )
      `
    })
    .eq('seller_id', userId);
}
```

---

### **FASE 4: Interface de Exclusão de Conta**

#### 4.1 Componente React

**Arquivo**: `src/pages/DeleteAccount.tsx`

**Funcionalidades**:
- ✅ Confirmação dupla (checkbox + senha)
- ✅ Aviso sobre irreversibilidade
- ✅ Lista de dados que serão deletados
- ✅ Opção de download de dados antes de deletar (LGPD Art. 18, II)
- ✅ Período de carência (7 dias) antes da exclusão definitiva

**Estimativa de Desenvolvimento**:
- Tempo: 6-8 horas
- Complexidade: MÉDIA
- Design: Necessário

---

#### 4.2 Fluxo de Exclusão

```
1. Usuário solicita exclusão
   ↓
2. Sistema marca conta como "pendente exclusão"
   ↓
3. Email de confirmação enviado
   ↓
4. Período de carência de 7 dias
   ↓
5. Após 7 dias: Edge Function executa exclusão
   ↓
6. Email de confirmação de exclusão enviada
```

---

### **FASE 5: Triggers e Automações**

#### 5.1 Trigger para Limpeza de Storage

```sql
-- Trigger para deletar arquivos do Storage quando image_uploads é deletado
CREATE OR REPLACE FUNCTION delete_storage_on_image_delete()
RETURNS TRIGGER AS $$
BEGIN
  -- Chamar Edge Function para deletar do Storage
  PERFORM net.http_post(
    url := current_setting('app.settings.edge_function_url') || '/delete-storage-files',
    body := jsonb_build_object(
      'webp_url', OLD.webp_url,
      'thumbnail_urls', OLD.thumbnail_urls
    )
  );
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_delete_storage_on_image_delete
BEFORE DELETE ON image_uploads
FOR EACH ROW
EXECUTE FUNCTION delete_storage_on_image_delete();
```

**Estimativa de Desenvolvimento**:
- Tempo: 2-3 horas
- Complexidade: MÉDIA
- Risco: MÉDIO (precisa testar bem)

---

#### 5.2 Cron Job para Exclusões Pendentes

```sql
-- Função para processar exclusões pendentes após 7 dias
CREATE OR REPLACE FUNCTION process_pending_deletions()
RETURNS void AS $$
BEGIN
  -- Buscar usuários com exclusão pendente há mais de 7 dias
  -- Chamar Edge Function para cada um
  -- Registrar em audit_logs
END;
$$ LANGUAGE plpgsql;

-- Agendar execução diária
SELECT cron.schedule(
  'process-pending-deletions',
  '0 2 * * *', -- 2h da manhã todos os dias
  'SELECT process_pending_deletions();'
);
```

---

## 📊 RESUMO DE IMPACTO

### Registros Afetados por Fase:

| Fase | Tabelas | Registros Atuais | Risco |
|------|---------|------------------|-------|
| 1.1 Analytics | 4 tabelas | ~59 | BAIXO |
| 1.2 Tracking | 2 tabelas | 0 | BAIXO |
| 1.3 Wishlist | 1 tabela | ~6 | BAIXO |
| 1.4 Auditoria | 1 tabela | ~1 | BAIXO |
| 1.5 Imagens | 1 tabela | ~1 | MÉDIO |
| 1.6 Estoque | 2 tabelas | ~206 | MÉDIO |
| 2.1 Chats | 2 tabelas | 0 | BAIXO |
| 2.2 Cupons | 2 tabelas | ~3 | BAIXO |
| 2.3 Reviews | 2 tabelas | ~6 | BAIXO |
| **TOTAL** | **17 tabelas** | **~282 registros** | **MÉDIO** |

---

## ⏱️ ESTIMATIVA DE TEMPO

### Desenvolvimento:
- **FASE 1**: 2-3 horas (SQL scripts + testes)
- **FASE 2**: 1-2 horas (SQL scripts + testes)
- **FASE 3**: 4-6 horas (Edge Function)
- **FASE 4**: 6-8 horas (Interface React)
- **FASE 5**: 2-3 horas (Triggers + Cron)

**TOTAL**: 15-22 horas de desenvolvimento

### Testes:
- Testes unitários: 4-6 horas
- Testes de integração: 4-6 horas
- Testes em staging: 2-3 horas

**TOTAL GERAL**: 25-37 horas

---

## 🚨 RISCOS IDENTIFICADOS

### ALTO RISCO:
1. **Exclusão acidental de dados**: Implementar período de carência
2. **Perda de dados fiscais**: Usar SET NULL em tabelas fiscais
3. **Falha na exclusão de Storage**: Implementar retry mechanism

### MÉDIO RISCO:
1. **Performance em produção**: Testar com volume maior de dados
2. **Rollback complexo**: Documentar processo de recuperação
3. **Dependências circulares**: Verificar ordem de exclusão

### BAIXO RISCO:
1. **Incompatibilidade de tipos**: Validar tipos de dados nas FKs
2. **Timeout em Edge Function**: Implementar processamento em lote

---

## ✅ CHECKLIST DE IMPLEMENTAÇÃO

### Pré-Implementação:
- [ ] Backup completo do banco de dados
- [ ] Ambiente de staging configurado
- [ ] Documentação de rollback preparada
- [ ] Aprovação legal/compliance obtida

### Fase 1 - SQL Scripts:
- [ ] Scripts de ALTER TABLE preparados
- [ ] Scripts testados em staging
- [ ] Rollback scripts preparados
- [ ] Validação de integridade referencial

### Fase 2 - Edge Function:
- [ ] Função de exclusão implementada
- [ ] Função de anonimização implementada
- [ ] Testes unitários passando
- [ ] Testes de integração passando

### Fase 3 - Interface:
- [ ] Componente de exclusão criado
- [ ] Fluxo de confirmação implementado
- [ ] Período de carência configurado
- [ ] Emails de notificação configurados

### Fase 4 - Triggers:
- [ ] Trigger de Storage implementado
- [ ] Cron job configurado
- [ ] Monitoramento configurado
- [ ] Logs de auditoria implementados

### Pós-Implementação:
- [ ] Testes em produção (com dados de teste)
- [ ] Documentação atualizada
- [ ] Política de privacidade atualizada
- [ ] Termos de uso atualizados
- [ ] Treinamento da equipe

---

## 📝 DECISÕES PENDENTES

### 1. Período de Carência
- **Opção A**: 7 dias (recomendado LGPD)
- **Opção B**: 30 dias (mais seguro)
- **Opção C**: Imediato (não recomendado)

**RECOMENDAÇÃO**: 7 dias

### 2. Dados de Auditoria Fiscal
- **Opção A**: SET NULL (manter registros)
- **Opção B**: CASCADE (deletar tudo)
- **Opção C**: Anonimizar (GDPR compliant)

**RECOMENDAÇÃO**: SET NULL + Anonimização

### 3. Chats e Mensagens
- **Opção A**: CASCADE (deletar tudo)
- **Opção B**: Anonimizar (manter histórico)
- **Opção C**: SET NULL (manter sem vínculo)

**RECOMENDAÇÃO**: CASCADE (privacidade total)

### 4. Analytics Históricos
- **Opção A**: CASCADE (deletar tudo)
- **Opção B**: Anonimizar (manter métricas)
- **Opção C**: Agregação (manter apenas totais)

**RECOMENDAÇÃO**: CASCADE (LGPD compliance)

---

## 🎯 PRÓXIMOS PASSOS

1. **Revisar este planejamento** com equipe técnica
2. **Validar decisões pendentes** com jurídico/compliance
3. **Criar ambiente de staging** para testes
4. **Implementar FASE 1** (Foreign Keys)
5. **Testar em staging** com dados reais anonimizados
6. **Implementar FASE 2** (Alterar constraints)
7. **Implementar FASE 3** (Edge Function)
8. **Implementar FASE 4** (Interface)
9. **Implementar FASE 5** (Triggers)
10. **Deploy em produção** (horário de baixo tráfego)

---

## 📚 REFERÊNCIAS LEGAIS

- **LGPD Art. 18, II**: Direito à eliminação de dados
- **LGPD Art. 16**: Direito à eliminação de dados tratados com consentimento
- **GDPR Art. 17**: Right to Erasure (Right to be Forgotten)
- **GDPR Art. 5(1)(e)**: Storage limitation principle

---

## 📞 CONTATOS

- **Responsável Técnico**: [A definir]
- **Responsável Legal**: [A definir]
- **DPO (Data Protection Officer)**: [A definir]

---

**Documento criado em**: 2025-12-02
**Última atualização**: 2025-12-02
**Versão**: 1.0
**Status**: AGUARDANDO APROVAÇÃO


