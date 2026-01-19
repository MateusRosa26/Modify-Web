# Implementação: Analytics Product Metrics como Fonte Principal

**Data:** 2026-01-19  
**Status:** ✅ Implementado

## 📋 Resumo

Implementação de `analytics_product_metrics` como fonte principal para dados de analytics de produtos, resolvendo problemas de:
- Dados inflados (duplicação entre raw events e aggregated data)
- Perda de dados históricos (cron deletando eventos brutos após 7 dias)
- Inconsistências entre "Meus Produtos" e "Analytics Pro"

## 🎯 Objetivos

1. **Usar dados agregados como fonte principal** - Evitar inflação de dados
2. **Preservar histórico** - Dados agregados não são deletados (2 anos de retenção)
3. **Consistência entre páginas** - "Meus Produtos" e "Analytics Pro" usam mesma fonte
4. **Atualização automática** - Trigger popula `analytics_product_metrics` automaticamente

## 🔧 Alterações Implementadas

### 1. Trigger para Popular `analytics_product_metrics` Automaticamente

**Arquivo:** `docs/migrations/008_create_product_metrics_trigger.sql`

**O que faz:**
- Cria função `update_product_metrics_on_event()` que é executada após cada inserção em `analytics_events`
- Atualiza `analytics_product_metrics` automaticamente quando eventos `product_view` ou `sale` são criados
- Calcula métricas agregadas por produto por dia (views, sales, revenue, conversion_rate)
- Usa `ON CONFLICT` para atualizar registros existentes (evita duplicação)

**Eventos processados:**
- `product_view` → incrementa `views`
- `sale` → incrementa `sales` e `revenue`

**Status:** ✅ Aplicado com sucesso

### 2. População de Dados Históricos

**Query executada:** Popula `analytics_product_metrics` com todos os eventos históricos existentes em `analytics_events`

**Resultado:**
- 18 registros criados
- 7 produtos únicos
- Período: 2025-09-23 a 2026-01-19

**Status:** ✅ Concluído

### 3. Modificação do Analytics Pro

**Arquivo:** `src/hooks/analytics/use-seller-analytics-pro.ts`

**Mudanças:**
- **ANTES:** Buscava de `analytics_daily_metrics` (sem `product_id`) e depois fallback para `analytics_events` (raw)
- **DEPOIS:** Busca diretamente de `analytics_product_metrics` (fonte principal)
- **Fallback:** Apenas se não houver dados em `analytics_product_metrics` (para períodos muito recentes ou dados antigos)

**Benefícios:**
- Dados não inflados (agregados)
- Histórico preservado (não deletado)
- Performance melhor (menos queries, dados pré-agregados)

### 4. Modificação do "Meus Produtos"

**Arquivo:** `src/hooks/product/useSellerProducts.ts`

**Mudanças:**
- **ANTES:** Usava `product.views_count` (total histórico, não período)
- **DEPOIS:** Busca views do período (últimos 30 dias) de `analytics_product_metrics`
- **Fallback:** Se não houver dados agregados, busca de `analytics_events` (raw)

**Benefícios:**
- Mostra views do período (últimos 30 dias), não total histórico
- Consistente com "Analytics Pro"
- Dados não inflados

## 📊 Arquitetura de Dados

### Fluxo de Dados

```
Evento Criado (analytics_events)
    ↓
Trigger (update_product_metrics_on_event)
    ↓
analytics_product_metrics (atualizado automaticamente)
    ↓
Frontend (Analytics Pro, Meus Produtos)
```

### Tabelas Envolvidas

1. **`analytics_events`** (Raw Events)
   - Retenção: 7 dias (cron job - pode ser desabilitado)
   - Uso: Fallback apenas quando `analytics_product_metrics` não tem dados

2. **`analytics_product_metrics`** (Agregado por Produto/Dia) ⭐ **FONTE PRINCIPAL**
   - Retenção: 2 anos
   - População: Automática via trigger
   - Uso: Fonte principal para todas as queries de analytics de produtos

3. **`analytics_daily_metrics`** (Agregado por Vendedor/Dia)
   - Retenção: 2 anos
   - Uso: Analytics gerais do vendedor (não específicos de produto)

4. **`products.views_count`** (Total Histórico)
   - Atualização: Trigger `trigger_update_product_views_count`
   - Uso: Total histórico de views (não período específico)

## 🔄 Estratégia de Fallback

### Quando usar fallback?

1. **Período muito recente** (últimas horas)
   - Trigger pode não ter processado ainda
   - Buscar de `analytics_events` (raw)

2. **Dados históricos antigos** (antes do trigger ser criado)
   - Se `analytics_product_metrics` não tem dados
   - Buscar de `analytics_events` (raw) ou `orders` (para vendas)

### Ordem de Prioridade

1. **`analytics_product_metrics`** (fonte principal)
2. **`analytics_events`** (fallback para views)
3. **`orders`** (fallback para vendas)

## ✅ Benefícios da Implementação

1. **Dados Não Inflados**
   - Uma única fonte de verdade (agregada)
   - Evita contar eventos múltiplas vezes

2. **Histórico Preservado**
   - Dados agregados não são deletados (2 anos)
   - Permite análises históricas consistentes

3. **Consistência**
   - "Meus Produtos" e "Analytics Pro" usam mesma fonte
   - Mesmos dados, mesma lógica

4. **Performance**
   - Dados pré-agregados (menos processamento)
   - Menos queries necessárias

5. **Manutenibilidade**
   - Lógica centralizada (trigger)
   - Fácil de debugar e monitorar

## 🚨 Considerações Importantes

### Cron Job de Limpeza

**Status:** Ainda ativo (deleta `analytics_events` após 7 dias)

**Impacto:**
- Fallback para `analytics_events` pode não funcionar para dados antigos (> 7 dias)
- `analytics_product_metrics` não é afetado (retenção de 2 anos)

**Recomendação:**
- Desabilitar cron job se quiser preservar eventos brutos indefinidamente
- Ou manter ativo se espaço de armazenamento for preocupação

### Atualização em Tempo Real

**Trigger:**
- Executa imediatamente após inserção em `analytics_events`
- `analytics_product_metrics` é atualizado em tempo real

**Latência:**
- Praticamente zero (trigger síncrono)
- Dados disponíveis imediatamente após evento ser criado

## 📝 Próximos Passos (Opcional)

1. **Monitorar Performance do Trigger**
   - Verificar se não está causando lentidão
   - Considerar processamento assíncrono se necessário

2. **Desabilitar Cron Job**
   - Se quiser preservar eventos brutos indefinidamente
   - Migration já criada: `006_disable_analytics_cleanup_cron.sql`

3. **Adicionar Mais Métricas**
   - `cart_adds` por produto
   - `wishlist_adds` por produto
   - Outras métricas relevantes

## 🔍 Verificação

### Como Verificar se Está Funcionando

1. **Criar evento de `product_view`**
   ```sql
   INSERT INTO analytics_events (event_type, product_id, seller_id, event_data)
   VALUES ('product_view', 'product-id', 'seller-id', '{}');
   ```

2. **Verificar se `analytics_product_metrics` foi atualizado**
   ```sql
   SELECT * FROM analytics_product_metrics
   WHERE product_id = 'product-id'
   ORDER BY date DESC;
   ```

3. **Verificar nas páginas do frontend**
   - "Meus Produtos" deve mostrar views do período
   - "Analytics Pro" deve mostrar dados agregados

## 📚 Arquivos Relacionados

- `docs/migrations/008_create_product_metrics_trigger.sql` - Migration principal
- `docs/migrations/008_rollback_product_metrics_trigger.sql` - Rollback
- `src/hooks/analytics/use-seller-analytics-pro.ts` - Analytics Pro hook
- `src/hooks/product/useSellerProducts.ts` - Meus Produtos hook
- `docs/migrations/007_update_product_views_count_trigger.sql` - Trigger para `products.views_count`
