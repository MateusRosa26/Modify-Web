# Correção da Coleta de Dados - product_view

**Data:** 2026-01-19  
**Status:** ✅ Corrigido

---

## 🔍 Problema Identificado

### 1. **Cron Job Deletando Eventos Após 7 Dias**

Há um cron job ativo que deleta eventos de analytics após 7 dias:

```sql
-- Cron Job ID: 15
-- Schedule: 0 3 * * * (diariamente às 3h)
-- Command: DELETE FROM public.analytics_events WHERE created_at < NOW() - INTERVAL '7 days';
```

**Status:** ⚠️ **PRECISA SER DESABILITADO MANUALMENTE** (sem permissão via MCP)

### 2. **Bug na Coleta de product_view**

O código estava fazendo uma conversão dupla incorreta:

1. `ProductDetailsPage` converte `seller_profile.id` → `user_id` ✅
2. `trackProductView` recebe `user_id` mas tentava buscar `seller_profile` usando `user_id` como se fosse `seller_profile.id` ❌

**Resultado:** Eventos não eram criados porque a busca falhava silenciosamente.

---

## ✅ Correções Aplicadas

### 1. **Correção do Bug em `trackProductView`**

**Arquivo:** `src/hooks/analytics/use-analytics.ts`

**Antes:**
```typescript
const trackProductView = async (productId: string, sellerId: string, ...) => {
  // sellerId já é user_id, mas estava tentando buscar seller_profile
  const { data: sellerProfile } = await supabase
    .from('seller_profiles')
    .select('user_id')
    .eq('id', sellerId) // ❌ ERRADO: sellerId já é user_id!
    ...
}
```

**Depois:**
```typescript
const trackProductView = async (productId: string, sellerId: string, ...) => {
  // sellerId já é user_id (convertido em ProductDetailsPage)
  // Não precisa buscar seller_profile novamente
  return trackEvent.mutate({
    event_type: 'product_view',
    product_id: productId,
    seller_id: sellerId, // ✅ Já é user_id
    ...
  });
}
```

### 2. **Melhorias em Logs**

**Arquivo:** `src/pages/product/ProductDetailsPage.tsx`

Adicionados logs detalhados para debug:
- ✅ Log quando tenta trackear
- ✅ Log com dados do evento
- ✅ Log de sucesso/erro
- ✅ Warnings quando dados não estão disponíveis

---

## 🔧 Como Desabilitar o Cron Job Manualmente

Como não temos permissão para modificar o cron job via MCP, você precisa executar manualmente no Supabase:

### Opção 1: Via SQL Editor no Supabase Dashboard

1. Acesse o Supabase Dashboard
2. Vá em **SQL Editor**
3. Execute:

```sql
-- Desabilitar cron job que deleta eventos de analytics
UPDATE cron.job
SET active = false
WHERE jobid = 15
  AND command LIKE '%DELETE FROM public.analytics_events%';

-- Verificar se foi desabilitado
SELECT 
  jobid,
  schedule,
  command,
  active
FROM cron.job
WHERE jobid = 15;
```

### Opção 2: Via Migration (Recomendado)

A migration já foi criada em `docs/migrations/006_disable_analytics_cleanup_cron.sql`.

Execute manualmente no Supabase SQL Editor.

---

## 🧪 Como Testar a Correção

### 1. **Testar Coleta de product_view**

1. Acesse uma página de produto no site
2. Abra o Console do navegador (F12)
3. Procure por logs:
   - `📊 [ProductDetailsPage] Tentando trackear product_view`
   - `✅ [ProductDetailsPage] product_view trackeado com sucesso`
   - `👁️ [useAnalytics] Tracking product view`

4. Verifique no banco de dados:

```sql
-- Verificar eventos product_view recentes
SELECT 
  id,
  event_type,
  product_id,
  seller_id,
  created_at,
  event_data->>'product_name' as product_name
FROM analytics_events
WHERE event_type = 'product_view'
ORDER BY created_at DESC
LIMIT 10;
```

### 2. **Verificar se Cron Job Foi Desabilitado**

```sql
SELECT 
  jobid,
  schedule,
  active,
  command
FROM cron.job
WHERE jobid = 15;
```

O campo `active` deve ser `false`.

---

## 📊 Resultados Esperados

Após as correções:

1. ✅ Eventos `product_view` devem ser criados corretamente
2. ✅ Eventos não devem ser deletados após 7 dias (após desabilitar cron job)
3. ✅ Logs detalhados para facilitar debug
4. ✅ Dados históricos preservados indefinidamente

---

## ⚠️ Importante

- **Cron Job:** Precisa ser desabilitado manualmente (sem permissão via MCP)
- **Teste:** Teste a coleta acessando uma página de produto
- **Monitoramento:** Monitore os logs do console para verificar se eventos estão sendo criados

---

**Última atualização:** 2026-01-19
