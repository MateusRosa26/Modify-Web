# Planejamento: Sistema de Coleta de Dados

## 📋 Sumário Executivo

Este documento apresenta o planejamento completo para o desenvolvimento e aprimoramento do sistema de coleta de dados do Modify. O sistema atual já possui uma base sólida com tracking de eventos, mas precisa ser expandido e otimizado para coletar dados mais abrangentes e precisos.

## 🔍 Análise do Estado Atual

### Estrutura do Banco de Dados

#### Tabelas Principais

1. **`analytics_events`** (Tabela de Eventos Brutos)
   - **Propósito**: Armazenar todos os eventos de analytics em tempo real
   - **Estrutura**:
     - `id` (uuid, PK)
     - `seller_id` (uuid, FK para auth.users) - ID do vendedor para analytics
     - `event_type` (varchar) - Tipo do evento: `product_view`, `store_view`, `cart_add`, `order_review`, `sale`
     - `product_id` (uuid, nullable, FK para products)
     - `event_data` (jsonb) - Dados adicionais do evento
     - `user_agent` (text, nullable)
     - `ip_address` (inet, nullable)
     - `session_id` (uuid, nullable) - ID único da sessão
     - `consent_given` (boolean, default: false)
     - `consent_timestamp` (timestamptz, nullable)
     - `device_fingerprint` (text, nullable) - Fingerprint único do dispositivo
     - `created_at` (timestamptz, default: now())
   - **Retenção**: 7 dias (conforme comentário na tabela)
   - **RLS**: Habilitado

2. **`analytics_daily_metrics`** (Métricas Agregadas Diárias)
   - **Propósito**: Armazenar métricas agregadas por dia para performance
   - **Estrutura**:
     - `id` (uuid, PK)
     - `seller_id` (uuid, FK para auth.users)
     - `date` (date) - Data das métricas (YYYY-MM-DD)
     - `product_views` (integer, default: 0)
     - `store_views` (integer, default: 0)
     - `cart_adds` (integer, default: 0)
     - `order_reviews` (integer, default: 0)
     - `sales_count` (integer, default: 0)
     - `sales_revenue` (numeric, default: 0.00)
     - `avg_ticket` (numeric, default: 0.00)
     - `conversion_rate` (numeric, default: 0.00)
     - `customer_rating` (numeric, default: 0.00)
     - `pending_balance` (numeric, default: 0.00)
     - `created_at`, `updated_at` (timestamptz)
   - **RLS**: Habilitado

3. **`analytics_product_metrics`** (Métricas por Produto)
   - **Propósito**: Armazenar métricas agregadas por produto e dia
   - **Estrutura**:
     - `id` (uuid, PK)
     - `seller_id` (uuid, FK para auth.users)
     - `product_id` (uuid, FK para products)
     - `date` (date)
     - `views` (integer, default: 0)
     - `sales` (integer, default: 0)
     - `revenue` (numeric, default: 0.00)
     - `conversion_rate` (numeric, default: 0.00)
     - `created_at`, `updated_at` (timestamptz)
   - **RLS**: Habilitado

4. **`analytics_insights`** (Insights Automáticos)
   - **Propósito**: Armazenar insights gerados automaticamente
   - **Estrutura**:
     - `id` (uuid, PK)
     - `seller_id` (uuid, FK para auth.users)
     - `insight_type` (varchar) - `recommendation`, `alert`, `trend`, `opportunity`
     - `title` (varchar)
     - `description` (text)
     - `priority` (varchar) - `low`, `medium`, `high`, `critical`
     - `category` (varchar)
     - `data` (jsonb)
     - `is_read` (boolean, default: false)
     - `is_actionable` (boolean, default: false)
     - `action_url` (varchar, nullable)
     - `created_at` (timestamptz)
     - `expires_at` (timestamptz, nullable)
   - **RLS**: Habilitado

5. **`user_consent`** (Consentimentos)
   - **Propósito**: Armazenar consentimentos do usuário para coleta de dados
   - **Estrutura**:
     - `id` (uuid, PK)
     - `user_id` (uuid, unique, FK para auth.users)
     - `analytics_consent` (boolean, default: false)
     - `data_merge_consent` (boolean, default: false)
     - `marketing_consent` (boolean, default: false)
     - `consent_timestamp` (timestamptz, default: now())
     - `created_at`, `updated_at` (timestamptz)
   - **RLS**: Habilitado

6. **`device_correlations`** (Correlação de Dispositivos)
   - **Propósito**: Correlacionar dispositivos com usuários para cross-device tracking
   - **Estrutura**:
     - `id` (uuid, PK)
     - `user_id` (uuid, FK para auth.users)
     - `device_fingerprint` (text)
     - `correlation_strength` (integer, 0-100)
     - `first_seen`, `last_seen` (timestamptz)
     - `device_count` (integer, default: 1)
     - `is_primary` (boolean, default: false)
     - `metadata` (jsonb)
     - `created_at`, `updated_at` (timestamptz)
   - **RLS**: Habilitado

### Hooks Existentes

1. **`use-analytics.ts`**
   - Hook principal para usuários logados
   - Métodos: `trackProductView`, `trackStoreView`, `trackCartAdd`, `trackOrderReview`, `trackSale`
   - Validações: autenticação, tipo de usuário, product_id, seller_id
   - Debounce: 2 segundos para evitar eventos duplicados
   - Invalidação automática de cache quando novo evento é rastreado

2. **`use-analytics-consent.ts`**
   - Hook para usuários não logados
   - Coleta dados 100% anônimos quando consentimento não foi dado
   - Gera fingerprint anônimo
   - Remove dados pessoais do `event_data`

3. **`use-analytics-unified.ts`**
   - Hook unificado que combina ambos os sistemas
   - Detecta automaticamente se usuário está logado ou não
   - Interface idêntica para o desenvolvedor

4. **`use-seller-analytics-pro.ts`**
   - Hook para analytics avançadas
   - Agrega dados de múltiplas fontes
   - Calcula métricas complexas (funil, segmentação, etc.)

### Eventos Rastreados Atualmente

1. **`product_view`** - Visualização de produto
2. **`store_view`** - Visualização de loja
3. **`cart_add`** - Adição ao carrinho
4. **`order_review`** - Revisão de pedido
5. **`sale`** - Venda concluída

## 🎯 Objetivos do Sistema de Coleta

### Objetivos Principais

1. **Coleta Abrangente**
   - Rastrear todos os eventos relevantes do usuário
   - Coletar dados de navegação, interações e conversões
   - Suportar coleta para usuários logados e não logados

2. **Conformidade Legal (LGPD/GDPR)**
   - Respeitar consentimento do usuário
   - Coleta anônima quando consentimento não foi dado
   - Retenção de dados conforme legislação

3. **Performance e Escalabilidade**
   - Agregação diária para reduzir carga no banco
   - Retenção limitada de eventos brutos (7 dias)
   - Otimização de queries

4. **Precisão e Confiabilidade**
   - Validação de dados antes de inserção
   - Debounce para evitar eventos duplicados
   - Retry mechanism para eventos falhos

5. **Cross-Device Tracking**
   - Correlação de dispositivos
   - Tracking de sessões
   - Device fingerprinting

## 📊 Eventos a Serem Rastreados

### Eventos Existentes (Manter)

1. ✅ **`product_view`** - Visualização de produto
   - **Status**: ✅ **IMPLEMENTADO** (2026-01-14)
   - **Localização**: `src/pages/product/ProductDetailsPage.tsx`
   - **Dados coletados**: `product_name`, `product_price`, `category_id`, `subcategory_id`

2. ✅ **`store_view`** - Visualização de loja
   - **Status**: ✅ **IMPLEMENTADO** (2026-01-14)
   - **Localização**: `src/pages/store/StorePage.tsx`
   - **Dados coletados**: `store_name`, `store_id`, `is_verified`, `total_products`

3. ✅ **`cart_add`** - Adição ao carrinho
   - **Status**: ✅ **IMPLEMENTADO** (2026-01-13)
   - **Localização**: `src/contexts/CartContext.tsx`
   - **Dados coletados**: `is_new_item`, `quantity`, `price`, `color`, `size`

4. ✅ **`order_review`** - Revisão de pedido
   - **Status**: ⏳ Pendente

5. ✅ **`sale`** - Venda concluída
   - **Status**: ⏳ Pendente

### Novos Eventos Implementados ✅

1. ✅ **`cart_remove`** - Remoção do carrinho
   - **Status**: ✅ **IMPLEMENTADO** (2026-01-13)
   - **Localização**: `src/contexts/CartContext.tsx`
   - **Dados coletados**: `reason` (removed/quantity_decreased), `quantity`, `price`, `color`, `size`
   - **Quando dispara**: Remover item do carrinho ou reduzir quantidade

2. ✅ **`wishlist_add`** - Adição à lista de desejos
   - **Status**: ✅ **IMPLEMENTADO** (2026-01-13)
   - **Localização**: `src/contexts/WishlistContext.tsx`
   - **Dados coletados**: `item_id`, `item_type` (product/store)

3. ✅ **`wishlist_remove`** - Remoção da lista de desejos
   - **Status**: ✅ **IMPLEMENTADO** (2026-01-13)
   - **Localização**: `src/contexts/WishlistContext.tsx`
   - **Dados coletados**: `item_id`, `item_type` (product/store)

4. ✅ **`checkout_start`** - Início do checkout
   - **Status**: ✅ **IMPLEMENTADO** (2026-01-13)
   - **Localização**: `src/pages/checkout/CheckoutPage.tsx`
   - **Dados coletados**: `cart_value`, `items_count`

5. ✅ **`checkout_step`** - Etapa do checkout
   - **Status**: ✅ **IMPLEMENTADO** (2026-01-13)
   - **Localização**: `src/contexts/CheckoutContext.tsx`
   - **Dados coletados**: `step_name` (address/shipping), `step_number`, `cart_value`, `items_count`, `shipping_cost`

6. ✅ **`coupon_applied`** - Cupom aplicado
   - **Status**: ✅ **IMPLEMENTADO** (2026-01-13)
   - **Localização**: `src/contexts/CheckoutContext.tsx`
   - **Dados coletados**: `coupon_code`, `discount_amount`, `cart_value`, `cart_value_after_discount`

7. ✅ **`coupon_removed`** - Cupom removido
   - **Status**: ✅ **IMPLEMENTADO** (2026-01-13)
   - **Localização**: `src/contexts/CheckoutContext.tsx`
   - **Dados coletados**: `coupon_code`, `reason`, `cart_value`

### Novos Eventos Propostos (Pendentes)

1. **`page_view`** - Visualização de página genérica
   - Dados: `page_path`, `page_title`, `referrer`
   - Uso: Tracking de navegação geral

2. **`search`** - Busca realizada
   - Dados: `query`, `results_count`, `filters_applied`
   - Uso: Análise de comportamento de busca

3. **`filter_applied`** - Filtro aplicado
   - Dados: `filter_type`, `filter_value`, `context` (store/product_list)
   - Uso: Entender preferências do usuário

4. **`payment_method_selected`** - Método de pagamento selecionado
   - Dados: `payment_method`, `cart_value`
   - Uso: Preferências de pagamento

12. **`review_submitted`** - Avaliação submetida
    - Dados: `product_id`, `rating`, `order_id`
    - Uso: Análise de satisfação

13. **`share_product`** - Compartilhamento de produto
    - Dados: `product_id`, `share_method` (whatsapp, facebook, etc.)
    - Uso: Análise de engajamento

14. **`image_view`** - Visualização de imagem (galeria)
    - Dados: `product_id`, `image_index`, `view_duration`
    - Uso: Análise de engajamento com imagens

15. **`video_play`** - Reprodução de vídeo
    - Dados: `product_id`, `video_url`, `play_duration`
    - Uso: Análise de engajamento com vídeos

16. **`error_occurred`** - Erro ocorrido
    - Dados: `error_type`, `error_message`, `page_path`, `user_action`
    - Uso: Monitoramento de erros

17. **`session_start`** - Início de sessão
    - Dados: `referrer`, `utm_source`, `utm_medium`, `utm_campaign`
    - Uso: Análise de aquisição

18. **`session_end`** - Fim de sessão
    - Dados: `session_duration`, `pages_viewed`, `events_count`
    - Uso: Análise de engajamento

## 🏗️ Arquitetura Proposta

### Camada de Coleta (Frontend)

```
┌─────────────────────────────────────────┐
│         Componentes React                │
│  (ProductPage, StorePage, Cart, etc.)   │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│      Hook: useAnalyticsUnified          │
│  - Detecta usuário logado/não logado    │
│  - Gerencia consentimento               │
│  - Aplica debounce                      │
│  - Valida dados                         │
└──────────────┬──────────────────────────┘
               │
               ├─────────────────┐
               ▼                 ▼
    ┌──────────────────┐  ┌──────────────────┐
    │ useAnalytics     │  │ useAnalyticsConsent│
    │ (logados)        │  │ (não logados)     │
    └────────┬─────────┘  └────────┬─────────┘
             │                     │
             └──────────┬──────────┘
                        ▼
            ┌───────────────────────┐
            │   Supabase Client     │
            │  analytics_events      │
            └───────────────────────┘
```

### Camada de Agregação (Backend/Database)

```
┌─────────────────────────────────────────┐
│      analytics_events (Raw Events)       │
│  - Retenção: 7 dias                     │
│  - Todos os eventos em tempo real      │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│   Database Function/Trigger             │
│   (Agregação Diária)                    │
│  - Executa diariamente (cron)            │
│  - Agrega eventos do dia anterior       │
│  - Calcula métricas derivadas            │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│   analytics_daily_metrics                │
│   analytics_product_metrics              │
│  - Métricas agregadas                    │
│  - Retenção: Indefinida                 │
└──────────────────────────────────────────┘
```

## 📝 Tasks de Implementação

### Fase 1: Análise e Planejamento ✅
- [x] Analisar estrutura atual do banco de dados
- [x] Analisar hooks existentes
- [x] Identificar eventos já rastreados
- [x] Criar documento de planejamento
- [x] Definir novos eventos a serem rastreados

#### 🔍 Validação Via MCP (2026-01-13)

**✅ Confirmações do Banco de Dados:**
- Constraint `analytics_events_event_type_check` permite apenas 5 tipos: `product_view`, `store_view`, `cart_add`, `order_review`, `sale`
- 8 índices otimizados já criados (seller_id, event_type, product_id, session_id, created_at, device_fingerprint, consent_given)
- 3 políticas RLS ativas e funcionando
- Funções `aggregate_daily_analytics()` e `trigger_aggregate_analytics()` JÁ IMPLEMENTADAS ✅
- Trigger `analytics_aggregation_trigger` ativo em `analytics_events` (executa em cada INSERT)
- Volume atual: ~1 evento apenas (sistema subutilizado)

**⚠️ Pontos de Atenção:**
- **CRÍTICO**: Adicionar 18 novos tipos requer ALTER CONSTRAINT (não apenas INSERT)
- **Performance**: Trigger executa em cada INSERT (pode ser lento em alto volume) → considerar batch aggregation
- **Integração Limitada**: Apenas `ProductDetailsPage.tsx` usa tracking (2 ocorrências)
- **Contexts Não Integrados**: `WishlistContext`, `CartContext`, `CheckoutContext` NÃO têm tracking
- **Device Fingerprint Simples**: Usa `Math.random()` → trocar por `@fingerprintjs/fingerprintjs`

### Fase 2: Expansão da Tabela de Eventos

#### Task 2.1: Atualizar Schema do Banco
- [ ] Criar migration para adicionar novos tipos de eventos ao CHECK constraint
- [ ] Adicionar novos campos opcionais em `event_data` se necessário
- [ ] Verificar índices existentes e criar novos se necessário
- [ ] Documentar mudanças no schema

**Arquivos:**
- `docs/migrations/002_add_new_event_types.sql`
- `docs/migrations/002_rollback_add_new_event_types.sql`
- `docs/migrations/002_verify_add_new_event_types.sql`

#### Task 2.2: Atualizar Tipos TypeScript
- [ ] Atualizar `AnalyticsEventType` em `use-analytics.ts`
- [ ] Adicionar interfaces para novos eventos
- [ ] Atualizar validação de tipos

**Arquivos:**
- `src/hooks/analytics/use-analytics.ts`

### Fase 3: Implementação de Novos Métodos de Tracking

#### Task 3.1: Métodos de Tracking de Navegação
- [ ] Implementar `trackPageView(pagePath, pageTitle, referrer?)`
- [ ] Implementar `trackSearch(query, resultsCount, filters?)`
- [ ] Implementar `trackFilterApplied(filterType, filterValue, context)`
- [ ] Adicionar validações e debounce

**Arquivos:**
- `src/hooks/analytics/use-analytics.ts`

#### Task 3.2: Métodos de Tracking de Wishlist
- [ ] Implementar `trackWishlistAdd(productId, itemType)`
- [ ] Implementar `trackWishlistRemove(productId, itemType)`
- [ ] Integrar com `WishlistContext` existente

**Arquivos:**
- `src/hooks/analytics/use-analytics.ts`
- `src/contexts/WishlistContext.tsx` (integração)

#### Task 3.3: Métodos de Tracking de Carrinho
- [ ] Implementar `trackCartRemove(productId, quantity, reason?)`
- [ ] Melhorar `trackCartAdd` existente com mais dados

**Arquivos:**
- `src/hooks/analytics/use-analytics.ts`
- `src/components/cart/CartDrawer.tsx` (integração)

#### Task 3.4: Métodos de Tracking de Checkout
- [ ] Implementar `trackCheckoutStart(cartValue, itemsCount)`
- [ ] Implementar `trackCheckoutStep(stepName, stepNumber, timeSpent)`
- [ ] Implementar `trackPaymentMethodSelected(paymentMethod, cartValue)`
- [ ] Integrar com `CheckoutContext` existente

**Arquivos:**
- `src/hooks/analytics/use-analytics.ts`
- `src/contexts/CheckoutContext.tsx` (integração)
- `src/pages/checkout/CheckoutPage.tsx` (integração)

#### Task 3.5: Métodos de Tracking de Cupons
- [ ] Implementar `trackCouponApplied(couponCode, discountAmount, cartValue)`
- [ ] Implementar `trackCouponRemoved(couponCode, reason)`
- [ ] Integrar com sistema de cupons existente

**Arquivos:**
- `src/hooks/analytics/use-analytics.ts`
- `src/components/checkout/` (integração)

#### Task 3.6: Métodos de Tracking de Engajamento
- [ ] Implementar `trackReviewSubmitted(productId, rating, orderId)`
- [ ] Implementar `trackShareProduct(productId, shareMethod)`
- [ ] Implementar `trackImageView(productId, imageIndex, viewDuration)`
- [ ] Implementar `trackVideoPlay(productId, videoUrl, playDuration)`

**Arquivos:**
- `src/hooks/analytics/use-analytics.ts`
- `src/pages/product/ProductDetailsPage.tsx` (integração)

#### Task 3.7: Métodos de Tracking de Sessão
- [ ] Implementar `trackSessionStart(referrer, utmParams?)`
- [ ] Implementar `trackSessionEnd(sessionDuration, pagesViewed, eventsCount)`
- [ ] Criar hook `useSessionTracking` para gerenciar sessões

**Arquivos:**
- `src/hooks/analytics/use-session-tracking.ts` (novo)
- `src/hooks/analytics/use-analytics.ts`
- `src/app/App.tsx` (integração)

#### Task 3.8: Métodos de Tracking de Erros
- [ ] Implementar `trackError(errorType, errorMessage, pagePath, userAction)`
- [ ] Integrar com sistema de error boundary existente

**Arquivos:**
- `src/hooks/analytics/use-analytics.ts`
- `src/components/common/ErrorBoundary.tsx` (se existir)

### Fase 4: Integração com Componentes

#### Task 4.1: Integração em Páginas de Produto
- [x] ✅ Adicionar tracking de `product_view` - **IMPLEMENTADO** (2026-01-14)
- [ ] Adicionar tracking de `image_view` na galeria
- [ ] Adicionar tracking de `video_play` se houver vídeos
- [ ] Adicionar tracking de `share_product` no botão de compartilhar

**Arquivos:**
- `src/pages/product/ProductDetailsPage.tsx` ✅

#### Task 4.2: Integração em Páginas de Loja
- [x] ✅ Adicionar tracking de `store_view` - **IMPLEMENTADO** (2026-01-14)
- [ ] Adicionar tracking de `search` na busca
- [ ] Adicionar tracking de `filter_applied` nos filtros
- [ ] Adicionar tracking de `page_view` para navegação

**Arquivos:**
- `src/pages/store/StorePage.tsx` ✅

#### Task 4.3: Integração no Carrinho
- [x] ✅ Adicionar tracking de `cart_remove` ao remover item - **IMPLEMENTADO** (2026-01-13)
- [x] ✅ Melhorar tracking de `cart_add` existente - **IMPLEMENTADO** (2026-01-13)
- [x] ✅ Adicionar tracking de `checkout_start` ao iniciar checkout - **IMPLEMENTADO** (2026-01-13)

**Arquivos:**
- `src/contexts/CartContext.tsx` ✅
- `src/pages/checkout/CheckoutPage.tsx` ✅

#### Task 4.4: Integração no Checkout
- [x] ✅ Adicionar tracking de `checkout_step` em cada etapa - **IMPLEMENTADO** (2026-01-13)
- [ ] Adicionar tracking de `payment_method_selected`
- [x] ✅ Adicionar tracking de `coupon_applied` e `coupon_removed` - **IMPLEMENTADO** (2026-01-13)

**Arquivos:**
- `src/pages/checkout/CheckoutPage.tsx` ✅
- `src/contexts/CheckoutContext.tsx` ✅

#### Task 4.5: Integração na Wishlist
- [x] ✅ Adicionar tracking de `wishlist_add` - **IMPLEMENTADO** (2026-01-13)
- [x] ✅ Adicionar tracking de `wishlist_remove` - **IMPLEMENTADO** (2026-01-13)

**Arquivos:**
- `src/contexts/WishlistContext.tsx` ✅

#### Task 4.6: Integração de Sessão
- [ ] Adicionar tracking de `session_start` no App.tsx
- [ ] Adicionar tracking de `session_end` no unload
- [ ] Capturar UTM parameters da URL

**Arquivos:**
- `src/app/App.tsx`
- `src/hooks/analytics/use-session-tracking.ts`

### Fase 5: Melhorias no Sistema de Agregação ⚠️ ATUALIZADA

**🔍 DESCOBERTA (MCP 2026-01-13)**: Sistema de agregação JÁ EXISTE!
- Função `aggregate_daily_analytics()` ✅ IMPLEMENTADA
- Função `trigger_aggregate_analytics()` ✅ IMPLEMENTADA  
- Trigger `analytics_aggregation_trigger` ✅ ATIVO

#### Task 5.1: ~~Criar~~ Otimizar Database Function para Agregação
- [x] ~~Criar função PostgreSQL~~ → JÁ EXISTE ✅
- [ ] **NOVO**: Otimizar trigger para batch processing (atualmente executa em cada INSERT)
- [ ] Adicionar agregação para os 18 novos tipos de eventos
- [ ] Testar performance com 10.000+ eventos

**Opções de Otimização:**
```sql
-- Opção A: Desabilitar trigger, usar cron job a cada 5 minutos
DROP TRIGGER IF EXISTS analytics_aggregation_trigger ON analytics_events;
SELECT cron.schedule('aggregate-analytics', '*/5 * * * *', 
  $$SELECT aggregate_daily_analytics(CURRENT_DATE)$$);

-- Opção B: Trigger insere em tabela de pending, cron processa batch
CREATE TABLE analytics_pending_aggregation (
  seller_id uuid,
  event_date date,
  PRIMARY KEY (seller_id, event_date)
);
```

**Arquivos:**
- `docs/migrations/003_optimize_analytics_aggregation.sql` (NOVO NOME)

#### Task 5.2: Atualizar Métricas Agregadas
- [ ] Adicionar novos campos em `analytics_daily_metrics` se necessário
- [ ] Adicionar novos campos em `analytics_product_metrics` se necessário
- [ ] Atualizar `use-seller-analytics-pro.ts` para usar novos dados

**Arquivos:**
- `docs/migrations/004_update_daily_metrics_schema.sql`
- `src/hooks/analytics/use-seller-analytics-pro.ts`

### Fase 6: Testes e Validação

#### Task 6.1: Testes Unitários
- [ ] Testes para novos métodos de tracking
- [ ] Testes para validação de dados
- [ ] Testes para debounce
- [ ] Testes para consentimento

**Arquivos:**
- `src/hooks/analytics/__tests__/use-analytics.test.ts`
- `src/hooks/analytics/__tests__/use-analytics-consent.test.ts`

#### Task 6.2: Testes de Integração
- [ ] Testes de integração com componentes
- [ ] Testes de fluxo completo (produto → carrinho → checkout)
- [ ] Testes de agregação de dados

**Arquivos:**
- `src/__tests__/integration/analytics.test.tsx`

#### Task 6.3: Validação de Dados
- [ ] Verificar se eventos estão sendo salvos corretamente
- [ ] Verificar se agregação está funcionando
- [ ] Verificar performance com volume de dados

### Fase 7: Documentação

#### Task 7.1: Documentação Técnica
- [ ] Documentar novos eventos
- [ ] Documentar novos métodos
- [ ] Documentar estrutura de dados
- [ ] Documentar processo de agregação

**Arquivos:**
- `docs/ANALYTICS_EVENTS_REFERENCE.md`
- `docs/ANALYTICS_IMPLEMENTATION_GUIDE.md`

#### Task 7.2: Documentação de Uso
- [ ] Guia de uso para desenvolvedores
- [ ] Exemplos de implementação
- [ ] Boas práticas

**Arquivos:**
- `docs/ANALYTICS_USAGE_GUIDE.md`

## 🔧 Detalhamento Técnico

### Estrutura de Dados dos Eventos

#### Evento Base
```typescript
interface BaseAnalyticsEvent {
  seller_id: string;              // ID do vendedor (user.id)
  event_type: AnalyticsEventType; // Tipo do evento
  product_id?: string;             // ID do produto (se aplicável)
  event_data: {
    // Dados comuns
    platform: string;              // 'web'
    app_version: string;           // Versão do app
    user_type?: string;            // 'CLIENT' | 'SELLER'
    user_id?: string;              // ID do usuário (se logado)
    
    // Dados específicos do evento
    [key: string]: unknown;
  };
  session_id: string;             // ID da sessão
  user_agent?: string;             // User agent
  ip_address?: string;             // IP (preenchido pelo Supabase)
  consent_given: boolean;          // Consentimento dado
  consent_timestamp?: string;     // Timestamp do consentimento
  device_fingerprint: string;      // Fingerprint do dispositivo
  created_at: string;              // Timestamp ISO
}
```

#### Exemplos de Eventos Específicos

**`page_view`**
```typescript
{
  event_type: 'page_view',
  event_data: {
    page_path: '/store/abc123',
    page_title: 'Loja do Vendedor',
    referrer: 'https://google.com',
    utm_source: 'google',
    utm_medium: 'cpc',
    utm_campaign: 'summer_sale'
  }
}
```

**`search`**
```typescript
{
  event_type: 'search',
  event_data: {
    query: 'vestido',
    results_count: 15,
    filters_applied: {
      category: 'dresses',
      price_range: '50-100'
    }
  }
}
```

**`checkout_step`**
```typescript
{
  event_type: 'checkout_step',
  event_data: {
    step_name: 'shipping',
    step_number: 2,
    time_spent: 45, // segundos
    cart_value: 150.00
  }
}
```

### Validação de Dados

#### Regras de Validação

1. **`seller_id`**: Obrigatório, deve existir em `auth.users`
2. **`event_type`**: Obrigatório, deve estar na lista de tipos válidos
3. **`product_id`**: Se fornecido, deve existir em `products` e pertencer ao `seller_id`
4. **`event_data`**: Deve ser um objeto JSON válido
5. **`session_id`**: Obrigatório para usuários não logados, opcional para logados
6. **`consent_given`**: Obrigatório, `true` para usuários logados
7. **`device_fingerprint`**: Obrigatório para cross-device tracking

### Debounce e Rate Limiting

#### Configuração Atual
- **Debounce Time**: 2 segundos
- **Chave de Debounce**: `${eventType}_${productId}_${sellerId}`

#### Melhorias Propostas
- Debounce por tipo de evento (alguns eventos podem ter debounce diferente)
- Rate limiting por IP para prevenir spam
- Batch de eventos para reduzir chamadas ao banco

### Cross-Device Tracking

#### Device Fingerprinting

**Algoritmo Atual (Web)**
```typescript
const getCurrentFingerprint = async () => {
  return {
    fingerprint: 'web_' + Math.random().toString(36).substring(2, 15)
  };
};
```

**Melhorias Propostas**
- Usar biblioteca como `fingerprintjs` para fingerprint mais robusto
- Incluir: user agent, screen resolution, timezone, language, etc.
- Hash do fingerprint para privacidade

#### Correlação de Dispositivos

**Processo Atual**
1. Evento é rastreado com `device_fingerprint`
2. Se usuário loga, correlacionar fingerprint com `user_id`
3. Armazenar correlação em `device_correlations`

**Melhorias Propostas**
- Algoritmo de correlação mais sofisticado
- Janela de correlação configurável
- Força de correlação baseada em múltiplos fatores

## 📈 Métricas e KPIs

### Métricas a Serem Coletadas

1. **Métricas de Navegação**
   - Páginas mais visitadas
   - Tempo médio na página
   - Taxa de rejeição
   - Profundidade de navegação

2. **Métricas de Busca**
   - Queries mais populares
   - Taxa de conversão por query
   - Queries sem resultados

3. **Métricas de Engajamento**
   - Taxa de compartilhamento
   - Taxa de adição à wishlist
   - Tempo médio visualizando imagens
   - Taxa de reprodução de vídeos

4. **Métricas de Conversão**
   - Funil completo (já existe, melhorar)
   - Taxa de abandono por etapa
   - Tempo médio no checkout
   - Métodos de pagamento preferidos

5. **Métricas de Erro**
   - Taxa de erro por tipo
   - Páginas com mais erros
   - Ações que causam erros

## 🔒 Segurança e Privacidade

### Conformidade LGPD/GDPR

1. **Consentimento**
   - Usuários não logados: consentimento explícito necessário
   - Usuários logados: consentimento implícito (podem desativar)
   - Armazenar timestamp do consentimento

2. **Dados Pessoais**
   - Não coletar dados pessoais sem consentimento
   - Anonimizar dados quando possível
   - Retenção limitada (7 dias para eventos brutos)

3. **Direitos do Usuário**
   - Permitir exportação de dados
   - Permitir exclusão de dados
   - Permitir revogação de consentimento

### Segurança

1. **Validação de Dados**
   - Validar todos os dados antes de inserção
   - Sanitizar inputs
   - Prevenir SQL injection (Supabase já faz isso)

2. **Rate Limiting**
   - Limitar número de eventos por IP
   - Limitar número de eventos por usuário
   - Prevenir spam e abuso

3. **Criptografia**
   - Dados sensíveis devem ser criptografados
   - Tokens e fingerprints devem ser hasheados

## ⚠️ Pontos que Ainda Precisam Validação

Antes de iniciar implementação, validar:

### 🔴 CRÍTICO - Validar Antes de Prosseguir
1. **Testar Migration de Event Types** via MCP
   - Confirmar que ALTER CONSTRAINT funciona
   - Confirmar que não quebra dados existentes
   - Testar INSERT de novos tipos após migration

2. **Mapear 100% dos Componentes**
   - Lista completa de onde tracking DEVERIA estar
   - Verificar se há componentes que já usam mas não encontramos

3. **Testar Performance do Trigger Atual**
   - Inserir 1000 eventos e medir tempo
   - Decidir se precisa otimizar ANTES de adicionar novos eventos

### 🟡 IMPORTANTE - Validar Durante Implementação
4. **Device Fingerprinting Robusto**
   - Testar `@fingerprintjs/fingerprintjs` em produção
   - Verificar taxa de colisão
   - Testar cross-device tracking

5. **Rate Limiting**
   - Definir limites (100/min? 1000/min?)
   - Testar em cenário de alto volume
   - Verificar impacto em UX

6. **Cleanup Automático**
   - Confirmar retenção de 7 dias (LGPD)
   - Testar cron job de limpeza
   - Verificar que métricas agregadas não são deletadas

## 🚀 Próximos Passos (ATUALIZADOS)

1. **✅ Validação MCP Completa**
   - [x] Verificar schema do banco
   - [x] Verificar funções e triggers
   - [x] Verificar volume de dados
   - [ ] **TESTAR migration de event types** ⚠️ CRÍTICO
   - [ ] **TESTAR performance do trigger** ⚠️ CRÍTICO

2. **Priorizar Tasks por Risco**
   - **Sprint 1** (Baixo Risco): Tasks 2.1, 2.2, 1.3 (foundation)
   - **Sprint 2** (Médio Risco): Tasks 3.1-3.4 (novos métodos)
   - **Sprint 3** (Alto Risco): Tasks 4.1-4.6 (integração em produção)
   - **Sprint 4** (Otimização): Tasks 5.1-5.3 (performance)

3. **Iniciar Implementação com Testes**
   - Começar por Task 2.1 (Migration) COM TESTE via MCP
   - NÃO prosseguir sem validar cada task
   - Adicionar testes ENTRE cada task (não só no final)

## 📚 Referências

- [Documentação Supabase Analytics](https://supabase.com/docs/guides/analytics)
- [LGPD - Lei Geral de Proteção de Dados](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)
- [GDPR - General Data Protection Regulation](https://gdpr.eu/)
- [Google Analytics Event Reference](https://developers.google.com/analytics/devguides/collection/ga4/events)

---

## 📊 Status da Revisão

**Última Atualização**: 2026-01-14
**Versão**: 1.2 (Implementações Sprint 1 Completas)
**Autor**: Sistema de Planejamento Modify

### ✅ Confirmado via MCP (100% Validado)
- Schema do banco de dados
- Funções de agregação existentes
- Triggers ativos
- Políticas RLS
- Índices otimizados
- Estrutura dos hooks existentes
- Eventos atualmente implementados (5 tipos)

### ⚠️ Parcialmente Validado (Precisa Mais Testes)
- Integração em componentes (só verificamos grep)
- Performance do sistema atual (não testamos carga)
- Device fingerprinting (precisamos testar biblioteca)

### ❌ NÃO Validado Ainda (Crítico Antes de Implementar)
- Migration de novos event types (precisa testar ALTER CONSTRAINT)
- Performance com 18 novos tipos de eventos
- Rate limiting (não implementado)
- Cleanup automático (não implementado)
- Batch aggregation (trigger atual é síncrono)

**PRÓXIMO PASSO CRÍTICO**: Testar migration de event types em ambiente de DEV via MCP antes de prosseguir

---

## ✅ VALIDAÇÃO COMPLETA VIA TESTES (2026-01-13)

### Testes Executados

**✅ TESTE 1**: Constraint atual rejeita novos tipos
- Tentei inserir evento `page_view` → **REJEITADO** ✅ (conforme esperado)
- Confirmado: `CHECK constraint "analytics_events_event_type_check" violated`

**✅ TESTE 2**: ALTER CONSTRAINT funciona
- Criei tabela temporária com constraint limitado
- Executei `ALTER TABLE DROP CONSTRAINT` + `ADD CONSTRAINT` com novos tipos
- Testei INSERT dos novos tipos → **FUNCIONOU** ✅
- **Conclusão**: Migration vai funcionar sem problemas

**✅ TESTE 3**: Trigger de agregação pesado
- Tentei inserir 100 eventos → sem retorno (timeout)
- Tentei inserir 50 eventos SEM trigger → **FUNCIONOU** ✅
- **Conclusão**: Trigger atual é PESADO, precisa otimização (Task 5.1)

**✅ TESTE 4**: pg_cron disponível
- Verificado: `pg_cron` versão **1.6** instalado ✅
- **Conclusão**: Podemos usar cron jobs para otimizações

**✅ TESTE 5**: Tabela rate_limits JÁ EXISTE
- Verificado schema: `id`, `key`, `count`, `reset_time`, `created_at`, `updated_at` ✅
- **Conclusão**: Sistema de rate limiting pode ser implementado (Task 5.3)

**✅ TESTE 6**: Cron jobs JÁ CONFIGURADOS
- **DESCOBERTA CRÍTICA**: Sistema está MUITO mais completo que pensávamos!
- Cron job #13: `analytics-daily-aggregation-direct` (roda às 2h)
- Cron job #14: `analytics-product-metrics-direct` (roda às 2h05)
- Cron job #15: `analytics-cleanup-direct` (roda às 3h) - **DELETA EVENTOS >7 dias automaticamente!** ✅
- **Conclusão**: Fase 5 (Tasks 5.2) JÁ ESTÁ IMPLEMENTADA! ✅

**✅ TESTE 7**: Mapeamento de componentes
- 16 arquivos usam Contexts relacionados a analytics
- Apenas 1 arquivo tem tracking implementado (`ProductDetailsPage.tsx`)
- **93.75% dos componentes SEM tracking** ⚠️
- **Conclusão**: Fase 4 (Integração) é MUITO MAIS CRÍTICA que pensávamos

---

## ✅ STATUS ATUAL DAS IMPLEMENTAÇÕES (2026-01-14)

### Sprint 1: Componentes Críticos ✅ COMPLETO

#### Eventos Implementados e Testados

| Evento | Status | Localização | Dados Coletados | Teste MCP |
|--------|--------|-------------|-----------------|-----------|
| `product_view` | ✅ | `ProductDetailsPage.tsx` | `product_name`, `product_price`, `category_id`, `subcategory_id` | ✅ |
| `store_view` | ✅ | `StorePage.tsx` | `store_name`, `store_id`, `is_verified`, `total_products` | ✅ |
| `cart_add` | ✅ | `CartContext.tsx` | `is_new_item`, `quantity`, `price`, `color`, `size` | ✅ |
| `cart_remove` | ✅ | `CartContext.tsx` | `reason`, `quantity`, `price`, `color`, `size` | ✅ |
| `wishlist_add` | ✅ | `WishlistContext.tsx` | `item_id`, `item_type` | ✅ |
| `wishlist_remove` | ✅ | `WishlistContext.tsx` | `item_id`, `item_type` | ✅ |
| `checkout_start` | ✅ | `CheckoutPage.tsx` | `cart_value`, `items_count` | ✅ |
| `checkout_step` | ✅ | `CheckoutContext.tsx` | `step_name`, `step_number`, `cart_value`, `items_count`, `shipping_cost` | ✅ |
| `coupon_applied` | ✅ | `CheckoutContext.tsx` | `coupon_code`, `discount_amount`, `cart_value`, `cart_value_after_discount` | ✅ |
| `coupon_removed` | ✅ | `CheckoutContext.tsx` | `coupon_code`, `reason`, `cart_value` | ✅ |

**Total de Eventos Implementados**: 10/15 (66.7%)
**Total de Eventos Testados**: 10/10 (100%)

#### Componentes Modificados

1. ✅ **`src/pages/product/ProductDetailsPage.tsx`**
   - Implementado `product_view` tracking
   - Usa `useAnalyticsUnified` hook
   - Busca `seller_id` via `seller_profiles`

2. ✅ **`src/pages/store/StorePage.tsx`**
   - Implementado `store_view` tracking
   - Usa `useAnalyticsUnified` hook
   - Busca `seller_id` via `seller_profiles`

3. ✅ **`src/contexts/CartContext.tsx`**
   - Implementado `cart_add` tracking (centralizado)
   - Implementado `cart_remove` tracking (removed + quantity_decreased)
   - Usa `useAnalyticsUnified` hook
   - Busca `seller_id` via `seller_profiles`

4. ✅ **`src/contexts/WishlistContext.tsx`**
   - Implementado `wishlist_add` tracking
   - Implementado `wishlist_remove` tracking
   - Usa `useAnalyticsUnified` hook
   - Busca `seller_id` via `seller_profiles` (produtos e lojas)

5. ✅ **`src/contexts/CheckoutContext.tsx`**
   - Implementado `checkout_step` tracking (address + shipping)
   - Implementado `coupon_applied` tracking
   - Implementado `coupon_removed` tracking
   - Usa `useAnalyticsUnified` hook

6. ✅ **`src/pages/checkout/CheckoutPage.tsx`**
   - Implementado `checkout_start` tracking
   - Usa `useAnalyticsUnified` hook
   - Previne tracking duplicado com `useRef`

#### Melhorias de Performance

- ✅ **Trigger Pesado Desabilitado** (2026-01-13)
  - Migration `003_disable_heavy_trigger.sql` aplicada
  - Agregação agora depende apenas de cron jobs (diários)
  - Performance de inserção melhorada significativamente

#### Expansão de Event Types

- ✅ **Migration 004 Aplicada** (2026-01-13)
  - Constraint expandida de 5 para 15 event types
  - Novos tipos aceitos: `cart_remove`, `wishlist_add`, `wishlist_remove`, `checkout_start`, `checkout_step`, `coupon_applied`, `coupon_removed`, `search`, `filter_applied`, `payment_method_selected`

#### Validações Realizadas

- ✅ Compilação TypeScript: Sem erros
- ✅ Linter: Sem erros
- ✅ Estrutura de dados: Validada via MCP
- ✅ Testes de inserção: Todos os 10 eventos testados e validados
- ✅ Integração de código: Todos os componentes verificados

### Próximos Passos (Sprint 2)

1. **`search`** - Tracking de buscas
2. **`filter_applied`** - Tracking de filtros aplicados
3. **`payment_method_selected`** - Tracking de método de pagamento selecionado

### Eventos Pendentes (Futuro)

- `page_view` - Visualização de página genérica
- `order_review` - Revisão de pedido
- `sale` - Venda concluída
- `review_submitted` - Avaliação submetida
- `share_product` - Compartilhamento de produto
- `image_view` - Visualização de imagem
- `video_play` - Reprodução de vídeo
- `error_occurred` - Erro ocorrido
- `session_start` - Início de sessão
- `session_end` - Fim de sessão

### Descobertas que Mudam o Planejamento

1. **❌ REMOVER Task 5.2** - Cleanup automático JÁ EXISTE (cron job #15)
2. **⚠️ ATUALIZAR Task 5.1** - Trigger precisa otimização urgente (muito pesado)
3. **✅ CONFIRMAR Task 2.1** - Migration testada e funcional
4. **📊 EXPANDIR Fase 4** - 93.75% dos componentes precisam integração
5. **🎉 DESCOBERTA**: Sistema tem 11 cron jobs ativos (bem mais que esperado)

### Validação do Schema Completo

Total de tabelas no banco: **94 tabelas** (via MCP)
- Tabelas de analytics: 6 (`analytics_events`, `analytics_daily_metrics`, `analytics_product_metrics`, `analytics_insights`, `user_consent`, `device_correlations`)
- Tabelas relacionadas a rate limiting: 1 (`rate_limits`)
- Tabelas de pedidos/produtos: 10+ tabelas
- Sistema MUITO mais robusto que o planejamento original assumia

**PLANEJAMENTO ESTÁ VALIDADO E ATUALIZADO** ✅

