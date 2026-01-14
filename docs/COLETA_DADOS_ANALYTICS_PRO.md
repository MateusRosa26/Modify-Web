# Coleta de Dados para Analytics Pro

> **FOCO EXCLUSIVO**: Este documento lista APENAS os dados necessários para o **Seller Analytics Pro** funcionar corretamente. Qualquer evento ou dado que não seja consumido pelo Analytics Pro será implementado DEPOIS.

---

## 📊 Eventos Necessários para Analytics Pro

O Analytics Pro consome **5 eventos principais** para calcular todas as métricas:

### 1. `store_view` ✅ IMPLEMENTADO
**Onde é usado no Analytics Pro:**
- Funil de vendas (base inicial)
- Métricas básicas (`store_views`)
- Comparativo de períodos

**Dados necessários:**
- `seller_id` (user_id do vendedor) ✅
- `event_data.store_name` (opcional, para debug)
- `event_data.store_id` (opcional, para debug)

**Status:** ✅ Implementado em `src/pages/store/StorePage.tsx`

---

### 2. `product_view` ✅ IMPLEMENTADO
**Onde é usado no Analytics Pro:**
- Funil de vendas (segunda etapa)
- Top Products (visualizações por produto)
- Category Performance (visualizações por categoria)
- Peak Hours (visualizações por horário)
- Taxa de conversão por produto

**Dados necessários:**
- `product_id` ✅
- `seller_id` (user_id do vendedor) ✅
- `event_data.category_id` (para category_performance) ✅
- `event_data.subcategory_id` (opcional)

**Status:** ✅ Implementado em `src/pages/product/ProductDetailsPage.tsx`

---

### 3. `cart_add` ✅ IMPLEMENTADO (mas precisa verificar `user_id`)
**Onde é usado no Analytics Pro:**
- Funil de vendas (terceira etapa)
- Cart Abandonment (carrinhos únicos por `user_id` + data)
- Category Performance (adiciona ao carrinho por categoria)
- Peak Hours (adiciona ao carrinho por horário)

**Dados necessários:**
- `product_id` ✅
- `seller_id` (user_id do vendedor) ✅
- `event_data.user_id` ✅ **CONFIRMADO VIA MCP** (13 eventos com user_id nos últimos 7 dias)
- `event_data.quantity` (opcional)
- `event_data.price` (opcional)

**Status:** ✅ Implementado em `src/contexts/CartContext.tsx` (linha 94-119)
**Verificação MCP:** ✅ Todos os 13 eventos `cart_add` dos últimos 7 dias têm `user_id` no `event_data`

---

### 4. `order_review` ✅ IMPLEMENTADO (mas precisa verificar `user_id`)
**Onde é usado no Analytics Pro:**
- Funil de vendas (quarta etapa)
- Métricas básicas (`order_reviews`)

**Dados necessários:**
- `seller_id` (user_id do vendedor) ✅
- `event_data.order_data` (dados do pedido) ✅
- `event_data.user_id` ❓ **PRECISA VERIFICAR** (Analytics Pro não usa diretamente, mas pode ser útil)

**Status:** ✅ Implementado em `src/components/checkout/CheckoutReviewStep.tsx` (linha 32-95)
**Observação:** O Analytics Pro não busca `user_id` diretamente de `order_review`, mas pode ser útil para análises futuras.

---

### 5. `sale` ❌ **NÃO IMPLEMENTADO** (CRÍTICO)
**Onde é usado no Analytics Pro:**
- Funil de vendas (quinta etapa - finalização)
- Sales Count e Sales Revenue (métricas básicas)
- Top Products (vendas e receita por produto)
- Category Performance (receita por categoria)
- Repeat Customers (identificar clientes recorrentes)
- Loyal Customers Revenue (receita de clientes fiéis)
- Peak Hours (vendas por horário)
- Churn Rate (clientes que não voltaram)

**Dados necessários:**
- `product_id` ✅ (disponível em `order_items.product_id`)
- `seller_id` (user_id do vendedor) ✅ (disponível em `orders.seller_id` → precisa converter para `user_id` via `seller_profiles`)
- `event_data.user_id` ✅ (disponível em `orders.user_id`)
- `event_data.total` ✅ (disponível em `order_items.total_price`)
- `event_data.order_id` ✅ (disponível em `order_items.order_id`)
- `event_data.quantity` ✅ (disponível em `order_items.quantity`)

**Status:** ❌ **NÃO IMPLEMENTADO**
- **Abordagem:** Coletar `sale` events baseado nos pedidos confirmados na tabela `orders`
- **Fonte de dados:** `orders` + `order_items` (fonte única de verdade)
- **Quando criar:** Quando pedido muda para `PAYMENT_CONFIRMED` e `payment_status = 'PAID'`
- **Implementação:** Trigger PostgreSQL ou função chamada no webhook do Mercado Pago

**Impacto:** 
- ❌ Funil de vendas incompleto (não mostra finalização)
- ❌ Top Products sem receita
- ❌ Category Performance sem receita
- ❌ Repeat Customers não funciona
- ❌ Loyal Customers Revenue não funciona
- ❌ Churn Rate não funciona

**Pedidos confirmados sem eventos sale:** 10+ pedidos encontrados (verificação MCP)

---

## 🔍 Análise Detalhada do Analytics Pro

### Funil de Vendas (5 etapas)
```typescript
sales_funnel: {
  store_views: number,        // Etapa 1: Visitas na loja
  product_views: number,      // Etapa 2: Visualizações de produtos
  cart_adds: number,          // Etapa 3: Adições ao carrinho (carrinhos únicos)
  order_reviews: number,      // Etapa 4: Revisões de pedido
  sales_completed: number     // Etapa 5: Vendas finalizadas ❌ FALTA
}
```

**Status:** 4/5 etapas implementadas. Falta apenas `sale`.

---

### Cart Abandonment
**Fonte de dados:**
- `cart_add` events com `event_data.user_id` ✅
- `sale` events com `event_data.user_id` ❌

**Cálculo:**
```typescript
// Contar carrinhos únicos (user_id + data)
uniqueCarts = Set<`${user_id}_${date}`>

// Contar vendas únicas
totalSales = orders.count() // ou sale events

// Abandono = carrinhos únicos - vendas
abandonedCarts = uniqueCarts - totalSales
```

**Status:** ✅ `cart_add` tem `user_id`. ❌ `sale` não existe.

---

### Top Products
**Fonte de dados:**
- `product_view` events com `product_id` ✅
- `sale` events com `product_id` e `event_data.total` ❌

**Cálculo:**
```typescript
// Por produto:
views = product_view.count(where product_id = X)
sales = sale.count(where product_id = X)
revenue = sum(sale.event_data.total where product_id = X)
conversion_rate = (sales / views) * 100
```

**Status:** ✅ `product_view` tem `product_id`. ❌ `sale` não existe.

---

### Category Performance
**Fonte de dados:**
- `product_view` events com `product_id` e `event_data.category_id` ✅
- `cart_add` events com `product_id` ✅
- `sale` events com `product_id` e `event_data.total` ❌

**Cálculo:**
```typescript
// Por categoria:
views = product_view.count(where category_id = X)
cart_adds = cart_add.count(where product_id in category_products)
revenue = sum(sale.event_data.total where product_id in category_products)
sales_count = sale.count(where product_id in category_products)
avg_ticket = revenue / sales_count
```

**Status:** ✅ `product_view` e `cart_add` têm dados. ❌ `sale` não existe.

---

### Repeat Customers
**Fonte de dados:**
- `sale` events com `event_data.user_id` ❌
- `orders` table (fallback, mas Analytics Pro prefere `sale` events)

**Cálculo:**
```typescript
// Contar vendas por cliente
customerCounts = {}
sale.events.forEach(sale => {
  userId = sale.event_data?.user_id
  customerCounts[userId] = (customerCounts[userId] || 0) + 1
})

// Clientes recorrentes = clientes com count > 1
repeatCustomers = Object.values(customerCounts).filter(count => count > 1).length
repeat_customers = (repeatCustomers / totalCustomers) * 100
```

**Status:** ❌ `sale` não existe. Analytics Pro usa `orders` como fallback, mas prefere `sale` events.

---

### Loyal Customers Revenue
**Fonte de dados:**
- `sale` events com `event_data.user_id` e `event_data.total` ❌
- `orders` table (fallback)

**Cálculo:**
```typescript
// Receita de clientes com mais de 1 compra
loyalCustomers = customerCounts.filter(count => count > 1)
loyalRevenue = loyalCustomers.reduce((sum, customerId) => {
  customerSales = sale.events.filter(s => s.event_data?.user_id === customerId)
  return sum + customerSales.reduce((s, sale) => s + sale.event_data?.total, 0)
}, 0)
```

**Status:** ❌ `sale` não existe.

---

### Peak Hours
**Fonte de dados:**
- `product_view` events com `created_at` ✅
- `sale` events com `created_at` ❌

**Cálculo:**
```typescript
// Agrupar por hora do dia (0-23)
hourlyData = {}
product_view.events.forEach(event => {
  hour = new Date(event.created_at).getHours()
  hourlyData[hour].views += 1
})
sale.events.forEach(event => {
  hour = new Date(event.created_at).getHours()
  hourlyData[hour].sales += 1
})
```

**Status:** ✅ `product_view` tem `created_at`. ❌ `sale` não existe.

---

## ✅ Status de Implementação

| Evento | Status | Onde Implementado | Dados Faltando |
|--------|--------|-------------------|----------------|
| `store_view` | ✅ | `StorePage.tsx` | Nenhum |
| `product_view` | ✅ | `ProductDetailsPage.tsx` | Nenhum |
| `cart_add` | ✅ | `CartContext.tsx` | Nenhum (user_id confirmado via MCP) |
| `order_review` | ✅ | `CheckoutReviewStep.tsx` | Nenhum (user_id não é usado pelo Analytics Pro) |
| `sale` | ❌ **CRÍTICO** | Não implementado | `product_id`, `event_data.user_id`, `event_data.quantity` |

---

## 🚨 O Que Falta Implementar

### 1. Evento `sale` (CRÍTICO) - **SOLUÇÃO BASEADA EM PEDIDOS**

**Abordagem:** Coletar `sale` events automaticamente baseado nos pedidos confirmados na tabela `orders`, ao invés de coletar diretamente do checkout.

**Vantagens:**
- ✅ Fonte única de verdade (tabela `orders`)
- ✅ Não depende do fluxo de checkout
- ✅ Garante que todos os pedidos confirmados geram eventos
- ✅ Pode processar pedidos antigos retroativamente
- ✅ Mais confiável (não perde eventos se checkout falhar)

**Implementação:**

**Opção 1: Trigger PostgreSQL (RECOMENDADO)**
- Criar função que gera eventos `sale` quando pedido muda para `PAYMENT_CONFIRMED` e `payment_status = 'PAID'`
- Criar trigger `AFTER UPDATE` na tabela `orders`
- Para cada `order_item`, criar 1 evento `sale`

**Opção 2: Função chamada no webhook**
- Quando webhook do Mercado Pago confirma pagamento, chamar função que cria eventos `sale`
- Mais controle, mas depende do webhook funcionar

**Opção 3: Job/Cron retroativo**
- Criar job que processa pedidos confirmados que ainda não têm eventos `sale`
- Útil para processar pedidos antigos

**Dados disponíveis em `orders` + `order_items`:**
```sql
-- Dados do pedido
orders.user_id          -- Cliente que comprou
orders.seller_id        -- seller_profile.id (precisa converter para user_id)
orders.id               -- order_id
orders.created_at       -- Data/hora da venda

-- Dados de cada item
order_items.product_id  -- Produto vendido
order_items.quantity    -- Quantidade vendida
order_items.total_price -- Valor total do item (não do pedido)
order_items.unit_price  -- Preço unitário
```

**Estrutura do evento `sale`:**
```typescript
{
  event_type: 'sale',
  product_id: order_items.product_id,           // ✅ Disponível
  seller_id: seller_profiles.user_id,           // ✅ Precisa JOIN
  event_data: {
    user_id: orders.user_id,                    // ✅ Disponível
    order_id: orders.id,                        // ✅ Disponível
    total: order_items.total_price,             // ✅ Disponível (valor do item)
    quantity: order_items.quantity,            // ✅ Disponível
    unit_price: order_items.unit_price,        // Opcional
    payment_method: orders.payment_method,      // Opcional
    created_at: orders.created_at               // Opcional (já tem no analytics_events)
  }
}
```

**IMPORTANTE:** 
- Se um pedido tem múltiplos produtos, criar:
  1. **1 evento `sale` por `order_item`** (produtos individuais)
  2. **1 evento `sale` adicional para o pedido completo** (total do carrinho)
- Eventos de produtos individuais:
  - `product_id` = ID do produto
  - `total` = `total_price` do item
  - `quantity` = quantidade do item
  - `is_order_total` = `false`
- Evento do pedido completo:
  - `product_id` = `NULL` (não é um produto específico)
  - `total` = `total_amount` do pedido
  - `items_count` = quantidade total de itens
  - `is_order_total` = `true`
- `seller_id` deve ser o `user_id` do vendedor (não `seller_profile.id`)

**Exemplo de pedido com 2 produtos:**
```sql
-- Pedido: order_id = 'abc-123', total_amount = 130.00
-- - Item 1: product_id = 'prod-a', quantity = 2, total_price = 100.00
-- - Item 2: product_id = 'prod-b', quantity = 1, total_price = 30.00

-- Criar 3 eventos sale:
-- 1. Evento do produto A
INSERT INTO analytics_events (event_type, product_id, seller_id, event_data) VALUES
('sale', 'prod-a', 'seller-user-id', '{
  "user_id": "cliente-user-id", 
  "order_id": "abc-123", 
  "total": 100.00, 
  "quantity": 2,
  "is_order_total": false
}');

-- 2. Evento do produto B
INSERT INTO analytics_events (event_type, product_id, seller_id, event_data) VALUES
('sale', 'prod-b', 'seller-user-id', '{
  "user_id": "cliente-user-id", 
  "order_id": "abc-123", 
  "total": 30.00, 
  "quantity": 1,
  "is_order_total": false
}');

-- 3. Evento do pedido completo (total do carrinho)
INSERT INTO analytics_events (event_type, product_id, seller_id, event_data) VALUES
('sale', NULL, 'seller-user-id', '{
  "user_id": "cliente-user-id", 
  "order_id": "abc-123", 
  "total": 130.00,
  "subtotal": 130.00,
  "shipping_cost": 0,
  "discount_amount": 0,
  "items_count": 2,
  "is_order_total": true
}');
```

**Por que coletar ambos?**
- **Eventos por produto**: Necessários para `top_products`, `category_performance`, análises por produto
- **Evento do pedido completo**: Necessário para métricas gerais, funil de vendas, análises de ticket médio, etc.

---

## 📋 Checklist de Implementação

### Fase 1: Implementar `sale` event baseado em pedidos
- [ ] Criar função PostgreSQL `create_sale_events_from_order()` (migration `005_create_sale_events_from_orders.sql`)
- [ ] Criar trigger `orders_create_sale_events_trigger` na tabela `orders`
- [ ] Testar trigger com pedido de teste
- [ ] Processar pedidos retroativos (executar função manualmente para pedidos antigos)
- [ ] Verificar via MCP se eventos estão sendo criados corretamente
- [ ] Validar estrutura dos eventos (product_id, seller_id, event_data)

### Fase 2: Validação
- [ ] Verificar se `sale` events aparecem no Analytics Pro
- [ ] Verificar se funil de vendas está completo
- [ ] Verificar se Top Products mostra receita
- [ ] Verificar se Category Performance mostra receita
- [ ] Verificar se Repeat Customers funciona
- [ ] Verificar se Loyal Customers Revenue funciona
- [ ] Testar com pedido novo (verificar se trigger dispara)
- [ ] Testar com pedido que já tem eventos (verificar se não duplica)

---

## 🔗 Referências

- **Analytics Pro Hook:** `src/hooks/analytics/use-seller-analytics-pro.ts`
- **Tracking Hook:** `src/hooks/analytics/use-analytics.ts`
- **Unified Hook:** `src/hooks/analytics/use-analytics-unified.ts`

---

## 📝 Notas

1. **Eventos "extras" implementados mas não usados pelo Analytics Pro:**
   - `cart_remove` - Não é usado pelo Analytics Pro
   - `wishlist_add` - Não é usado pelo Analytics Pro
   - `wishlist_remove` - Não é usado pelo Analytics Pro
   - `checkout_start` - Não é usado pelo Analytics Pro
   - `checkout_step` - Não é usado pelo Analytics Pro
   - `coupon_applied` - Não é usado pelo Analytics Pro
   - `coupon_removed` - Não é usado pelo Analytics Pro

   **Decisão:** Manter esses eventos implementados, mas **NÃO priorizar** novos eventos que não sejam usados pelo Analytics Pro até que `sale` esteja 100% funcional.

2. **Fonte de dados preferida pelo Analytics Pro:**
   - Para vendas: Prefere `sale` events, mas usa `orders` table como fallback
   - Para visualizações: Usa apenas `analytics_events`
   - Para carrinhos: Usa apenas `analytics_events` com `user_id`

3. **Agregação:**
   - Os dados são agregados diariamente via cron job (`pg_cron`)
   - Tabela `analytics_daily_metrics` armazena métricas agregadas
   - Analytics Pro usa tanto `analytics_events` quanto `analytics_daily_metrics`

---

**Última atualização:** 2025-01-27
**Status geral:** 4/5 eventos implementados. Falta apenas `sale` (CRÍTICO).

