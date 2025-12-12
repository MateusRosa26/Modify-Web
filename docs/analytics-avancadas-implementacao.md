# 📊 Estratégia de Implementação - Analytics Avançadas

## 📋 Visão Geral

Este documento descreve a estratégia para implementar **3 novas métricas** na seção "Analytics Avançadas" da página Analytics PRO.

**Data de Criação:** 2024  
**Status:** ✅ Aprovado - Pronto para Implementação  
**Seção:** Analytics Avançadas (Métricas PRO)

---

## 🎯 Objetivo

Adicionar 3 novas métricas analíticas que fornecem insights estratégicos sobre:
1. Valor total em estoque da loja
2. Pedidos cancelados (quantitativo e percentual)
3. Devoluções (quantitativo e percentual)

---

## 📊 Métricas a Implementar

### 1. Valor em Estoque Total da Loja

#### Descrição
Calcular o valor total do estoque multiplicando a quantidade de cada item pelo seu preço de venda individual.

**Fórmula:** `SUM(quantity × preço_venda)` para todos os produtos ativos do vendedor

#### Dados Necessários
- ✅ `product_inventory.quantity` (quantidade por variação)
- ✅ `products.price` (preço original)
- ✅ `products.sale_price` (preço de venda, se houver desconto)
- ✅ `products.status = 'ACTIVE'` (apenas produtos ativos)
- ✅ `product_inventory.is_active = true` (apenas estoque ativo)
- ✅ `products.seller_id` (filtrar por vendedor)

#### Estratégia de Implementação

**Query SQL:**
```sql
SELECT 
  SUM(pi.quantity * COALESCE(p.sale_price, p.price)) as total_stock_value
FROM product_inventory pi
INNER JOIN products p ON pi.product_id = p.id
WHERE p.seller_id = :seller_id
  AND p.status = 'ACTIVE'
  AND pi.is_active = true
  AND pi.quantity > 0
```

**Lógica:**
1. Buscar todos os produtos ativos do vendedor
2. Para cada produto, buscar todas as variações de estoque (tamanho/cor)
3. Multiplicar `quantity` pelo preço de venda (`sale_price` se existir, senão `price`)
4. Somar todos os valores

**Decisões Aprovadas:**
- ✅ Usar `sale_price` quando disponível, com fallback para `price` (preço atual de venda)
- ✅ Não incluir produtos com `quantity = 0` (apenas estoque > 0)
- ✅ Apenas produtos com `status = 'ACTIVE'`
- ✅ Formato de exibição: Moeda formatada (ex: "R$ 45.230,50")

---

### 2. Pedidos Cancelados

#### Descrição
Informar quantitativo e percentual de pedidos cancelados desde a abertura da loja.

**Fórmula:** 
- Quantitativo: `COUNT(*) WHERE status = 'CANCELLED'`
- Percentual: `(cancelados / total_pedidos) × 100`

#### Dados Necessários
- ✅ `orders.status = 'CANCELLED'`
- ✅ `orders.seller_id` (filtrar por vendedor)
- ✅ `orders.created_at` (filtrar desde abertura da loja)

#### Estratégia de Implementação

**Query SQL:**
```sql
-- Total de pedidos
SELECT COUNT(*) as total_orders
FROM orders
WHERE seller_id = :seller_id
  AND created_at >= :store_start_date
  AND status IN ('PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED')

-- Pedidos cancelados
SELECT COUNT(*) as cancelled_orders
FROM orders
WHERE seller_id = :seller_id
  AND created_at >= :store_start_date
  AND status = 'CANCELLED'
```

**Lógica:**
1. Contar total de pedidos desde abertura da loja (excluindo PENDING_PAYMENT)
2. Contar pedidos com `status = 'CANCELLED'`
3. Calcular percentual: `(cancelados / total) × 100`

**Decisões Aprovadas:**
- ✅ Não incluir pedidos com `status = 'PENDING_PAYMENT'` no total (apenas pedidos confirmados)
- ✅ Apenas `status = 'CANCELLED'` (não considerar `payment_status`)
- ✅ Formato de exibição: Quantitativo e percentual juntos (ex: "15 pedidos (3,2% do total)")

---

### 3. Devoluções

#### Descrição
Informar quantitativo e percentual de devoluções desde a abertura da loja.

**Fórmula:**
- Quantitativo: `COUNT(*) WHERE status = 'REFUNDED' OR payment_status = 'REFUNDED'`
- Percentual: `(devoluções / total_vendas) × 100`

#### Dados Necessários
- ✅ `orders.status = 'REFUNDED'`
- ✅ `orders.payment_status = 'REFUNDED'` ou `'PARTIALLY_REFUNDED'`
- ✅ `orders.seller_id` (filtrar por vendedor)
- ✅ `orders.created_at` (filtrar desde abertura da loja)

#### Estratégia de Implementação

**Query SQL:**
```sql
-- Total de vendas (pedidos entregues/completos)
SELECT COUNT(*) as total_sales
FROM orders
WHERE seller_id = :seller_id
  AND created_at >= :store_start_date
  AND status IN ('DELIVERED', 'COMPLETED')

-- Devoluções
SELECT COUNT(*) as refunded_orders
FROM orders
WHERE seller_id = :seller_id
  AND created_at >= :store_start_date
  AND (status = 'REFUNDED' OR payment_status IN ('REFUNDED', 'PARTIALLY_REFUNDED'))
```

**Lógica:**
1. Contar total de vendas entregues (pedidos DELIVERED ou COMPLETED)
2. Contar pedidos com `status = 'REFUNDED'` OU `payment_status = 'REFUNDED'/'PARTIALLY_REFUNDED'`
3. Calcular percentual: `(devoluções / total_vendas) × 100`

**Decisões Aprovadas:**
- ✅ Considerar `status = 'REFUNDED'` OU `payment_status = 'REFUNDED'/'PARTIALLY_REFUNDED'`
- ✅ Contar `PARTIALLY_REFUNDED` como devolução
- ✅ Base de cálculo: apenas vendas entregues (DELIVERED/COMPLETED)
- ✅ Formato de exibição: Quantitativo e percentual juntos (ex: "8 devoluções (1,5% das vendas)")

---

## 🏗️ Estrutura de Implementação

### 1. Backend (Hook)

**Arquivo:** `src/hooks/analytics/use-seller-analytics-pro.ts`

**Adicionar à interface `SellerAnalyticsPro`:**
```typescript
// Analytics avançadas (novas)
total_stock_value: number;           // Valor total em estoque
cancelled_orders_count: number;      // Quantidade de pedidos cancelados
cancelled_orders_percentage: number;  // Percentual de pedidos cancelados
refunded_orders_count: number;       // Quantidade de devoluções
refunded_orders_percentage: number;  // Percentual de devoluções
```

**Adicionar cálculos no hook:**
- Após calcular `loyal_customers_revenue` (linha ~900)
- Antes de retornar o resultado final

### 2. Frontend (UI)

**Arquivo:** `src/pages/seller/analytics/SellerAnalyticsPro.tsx`

**Adicionar 3 novos cards na seção "Analytics Avançadas":**
- Após o card "Receita de Clientes Fiéis" (linha ~655)
- Manter mesmo padrão visual dos cards existentes

**Estrutura dos cards:**
```tsx
<div className="advanced-metric-card">
  <div className="metric-icon"><FiIcon /></div>
  <div className="advanced-metric-card-content">
    <div className="advanced-metric-card-info">
      <h3>Título</h3>
      <p>Descrição</p>
    </div>
    <div className="advanced-metric-card-values">
      <div className="metric-value-large">
        {/* Valor principal */}
      </div>
      <div className="metric-change">
        {/* Informação adicional */}
      </div>
    </div>
  </div>
</div>
```

### 3. Ícones Sugeridos

- **Valor em Estoque:** `FiPackage` ou `FiDollarSign`
- **Pedidos Cancelados:** `FiXCircle` ou `FiAlertCircle`
- **Devoluções:** `FiRotateCcw` ou `FiRefreshCw`

---

## 📝 Checklist de Implementação

### Fase 1: Preparação
- [x] Responder perguntas pendentes
- [x] Aprovar estratégia
- [x] Definir formato de exibição final

### Fase 2: Backend
- [ ] Adicionar campos à interface `SellerAnalyticsPro`
- [ ] Implementar cálculo de valor em estoque
- [ ] Implementar cálculo de pedidos cancelados
- [ ] Implementar cálculo de devoluções
- [ ] Testar queries no Supabase
- [ ] Validar cálculos com dados reais

### Fase 3: Frontend
- [ ] Adicionar 3 novos cards na UI
- [ ] Adicionar ícones apropriados
- [ ] Formatar valores (moeda, percentual)
- [ ] Adicionar estados de loading/error
- [ ] Testar responsividade
- [ ] Validar com dados reais

### Fase 4: Testes
- [ ] Testar com loja sem dados
- [ ] Testar com loja com dados
- [ ] Validar cálculos manualmente
- [ ] Testar performance (queries)
- [ ] Validar em diferentes períodos

---

## ✅ Decisões Aprovadas

### 1. Valor em Estoque
- ✅ Usar `sale_price` (com desconto) com fallback para `price` (original)
- ✅ Não incluir produtos com `quantity = 0`
- ✅ Apenas produtos `ACTIVE`
- ✅ Formato: Moeda formatada (R$)

### 2. Pedidos Cancelados
- ✅ Não incluir `PENDING_PAYMENT` no total
- ✅ Apenas `status = 'CANCELLED'` (não considerar `payment_status`)
- ✅ Formato: Quantitativo e percentual (ex: "15 pedidos (3,2% do total)")

### 3. Devoluções
- ✅ Contar `PARTIALLY_REFUNDED` como devolução
- ✅ Base: apenas vendas entregues (DELIVERED/COMPLETED)
- ✅ Considerar `status = 'REFUNDED'` OU `payment_status = 'REFUNDED'/'PARTIALLY_REFUNDED'`
- ✅ Formato: Quantitativo e percentual (ex: "8 devoluções (1,5% das vendas)")

### 4. Tempo de Postagem
- ❌ Removido do escopo atual (será implementado posteriormente)

---

## 🚀 Próximos Passos

1. ✅ **Estratégia aprovada**
2. ✅ **Decisões definidas**
3. 🚀 **Iniciar implementação (Fase 2)**

---

## 📌 Notas Técnicas

- Todas as métricas devem ser calculadas desde a abertura da loja (`store_created_at`)
- Usar mesmo padrão de cache do hook existente (30s staleTime)
- Manter consistência visual com cards existentes
- Considerar performance: queries podem ser pesadas com muitos produtos/pedidos

---

**Status:** ✅ Aprovado - Pronto para Implementação
