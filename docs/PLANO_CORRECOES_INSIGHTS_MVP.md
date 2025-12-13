# 📋 Plano de Correções - Sistema de Insights MVP

**Data:** Janeiro 2025  
**Versão:** 1.0  
**Status:** Pendente de Implementação

---

## 📌 Objetivo

Corrigir 5 problemas críticos identificados no sistema de insights para garantir que o MVP funcione corretamente.

---

## 🔴 Problemas Identificados e Soluções

### 1. Lógica de Invalidação do Cache

#### Problema
O cache verifica expiração de 2 semanas, mas não verifica se é anterior à última segunda-feira 7h BRT. Isso pode fazer com que insights antigos sejam exibidos mesmo após o reset semanal.

#### Solução
Adicionar verificação específica: se `data_do_cache < última_segunda_7h_BRT`, invalidar o cache e gerar novos insights.

#### Arquivos a Modificar
- `src/utils/insights/localStorage.ts` - Função `getCachedInsights()`
- `src/utils/insights/cycle.ts` - Exportar `getLastMonday()` para uso externo

#### Implementação

**1.1. Exportar função `getLastMonday()` em `cycle.ts`:**
```typescript
// Exportar função para uso externo
export function getLastMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  // Segunda-feira = 1, Domingo = 0
  const diff = day === 0 ? -6 : 1 - day; // Ajustar para segunda-feira
  d.setDate(d.getDate() + diff);
  d.setHours(7, 0, 0, 0); // 7h BRT
  return d;
}
```

**1.2. Modificar `getCachedInsights()` em `localStorage.ts`:**
```typescript
import { getLastMonday } from './cycle';

export function getCachedInsights(sellerId: string, period: string): Insight[] | null {
  try {
    const cacheKey = `${CACHED_INSIGHTS_KEY}_${sellerId}_${period}`;
    const cached = localStorage.getItem(cacheKey);
    
    if (!cached) return null;
    
    const cacheData = JSON.parse(cached);
    
    // Verificar se é do mesmo seller e período
    if (cacheData.sellerId !== sellerId || cacheData.period !== period) {
      return null;
    }
    
    // Verificar se não expirou (2 semanas)
    const generatedAt = new Date(cacheData.generatedAt);
    const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    
    if (generatedAt < twoWeeksAgo) {
      localStorage.removeItem(cacheKey);
      return null;
    }
    
    // NOVA VERIFICAÇÃO: Se cache é anterior à última segunda 7h BRT, invalidar
    const now = new Date();
    const lastMonday7AM = getLastMonday(now);
    
    // Se cache foi gerado antes da última segunda 7h, invalidar
    if (generatedAt < lastMonday7AM) {
      localStorage.removeItem(cacheKey);
      return null;
    }
    
    return cacheData.insights || null;
  } catch (error) {
    console.warn('Erro ao ler insights do cache:', error);
    return null;
  }
}
```

#### Testes
- [ ] Cache gerado na segunda 6h não deve ser usado na segunda 8h
- [ ] Cache gerado na terça deve ser usado até a próxima segunda 7h
- [ ] Cache gerado na segunda 7h deve ser usado durante toda a semana

---

### 2. Comportamento quando Período Anterior = 0

#### Problema
Se o vendedor não teve nenhuma visita/venda no período anterior, calcular variação temporal causa divisão por zero ou retorna 0, perdendo a oportunidade de mostrar crescimento positivo.

#### Solução
- Se `previous = 0` e `current > 0`: tratar como crescimento infinito e mostrar insight positivo de crescimento.
- Se `previous = 0` e `current = 0`: não gerar insight temporal (sem dados para comparar).

#### Arquivos a Modificar
- `src/utils/insights/generate-temporal-insights.ts`

#### Implementação

**2.1. Modificar cálculo de variações em `generate-temporal-insights.ts`:**

```typescript
// Calcular variações com tratamento para período anterior = 0
const visitChange = previous_period.store_views > 0
  ? ((current_period.store_views - previous_period.store_views) / previous_period.store_views) * 100
  : current_period.store_views > 0
    ? Infinity // Crescimento infinito (primeira vez com dados)
    : 0; // Sem dados em ambos os períodos

const salesChange = previous_period.sales_count > 0
  ? ((current_period.sales_count - previous_period.sales_count) / previous_period.sales_count) * 100
  : current_period.sales_count > 0
    ? Infinity // Crescimento infinito (primeira vez com dados)
    : 0; // Sem dados em ambos os períodos

const productViewsChange = previous_period.product_views > 0
  ? ((current_period.product_views - previous_period.product_views) / previous_period.product_views) * 100
  : current_period.product_views > 0
    ? Infinity // Crescimento infinito (primeira vez com dados)
    : 0; // Sem dados em ambos os períodos
```

**2.2. Ajustar insights de crescimento para tratar `Infinity`:**

```typescript
// Insight: Visitas subiu >100% OU primeira vez com dados (Positivo)
if (visitChange === Infinity || visitChange > 100) {
  insights.push({
    id: 'growth_visits',
    type: 'positive',
    title: visitChange === Infinity ? 'Primeiras Visitas!' : 'Visitas Dobraram!',
    description: visitChange === Infinity
      ? 'Suas primeiras visitas! Aproveite o momento para garantir que seu catálogo está completo, com fotos de qualidade e Sistema de Qualidade preenchido.'
      : 'Suas visitas dobraram! Aproveite o momento para garantir que seu catálogo está completo, com fotos de qualidade e Sistema de Qualidade preenchido.',
    trigger: visitChange === Infinity
      ? 'Primeiras visitas registradas'
      : `Crescimento de ${visitChange.toFixed(1)}% nas visitas`,
    category: 'temporal',
    period_comparison: {
      current: current_period.store_views,
      previous: previous_period.store_views,
      change_percentage: visitChange === Infinity ? 100 : visitChange,
    },
    created_at: now,
    expires_at: expiresAt,
  });
}

// Insight: Vendas subiu >50% OU primeira vez com dados (Positivo)
if (salesChange === Infinity || salesChange > 50) {
  insights.push({
    id: 'growth_sales',
    type: 'positive',
    title: salesChange === Infinity ? 'Primeiras Vendas!' : 'Crescimento Expressivo nas Vendas',
    description: salesChange === Infinity
      ? 'Suas primeiras vendas! Fique atento ao estoque dos produtos mais vendidos e ao tempo de resposta das mensagens dos clientes.'
      : 'Crescimento expressivo nas vendas. Fique atento ao estoque dos produtos mais vendidos e ao tempo de resposta das mensagens dos clientes.',
    trigger: salesChange === Infinity
      ? 'Primeiras vendas registradas'
      : `Crescimento de ${salesChange.toFixed(1)}% nas vendas`,
    category: 'temporal',
    period_comparison: {
      current: current_period.sales_count,
      previous: previous_period.sales_count,
      change_percentage: salesChange === Infinity ? 100 : salesChange,
    },
    created_at: now,
    expires_at: expiresAt,
  });
}
```

**2.3. Ajustar insights de queda para não gerar quando `previous = 0`:**

```typescript
// Insight: Visitas caiu >40% (Crítico) - Só gerar se período anterior tinha dados
if (previous_period.store_views > 0 && visitChange < -40) {
  // ... código existente
}

// Insight: Produtos visualizados caiu >30% com visitas estáveis (Alerta)
// Só gerar se período anterior tinha dados
if (previous_period.product_views > 0 && productViewsChange < -30 && visitsStable) {
  // ... código existente
}

// Insight: Vendas caiu >50% com tráfego estável (Crítico)
// Só gerar se período anterior tinha dados
if (previous_period.sales_count > 0 && salesChange < -50 && visitsStable) {
  // ... código existente
}
```

#### Testes
- [ ] Período anterior = 0, atual > 0 → mostrar insight positivo de crescimento
- [ ] Período anterior = 0, atual = 0 → não gerar insight temporal
- [ ] Período anterior > 0, atual > 0 → calcular variação normalmente
- [ ] Período anterior > 0, atual < anterior → mostrar insight de queda

---

### 3. Especificar Cálculo do "Top 20% Mais Visualizados"

#### Problema
O insight #24 menciona "produtos no top 20% mais visualizados" mas não define claramente:
- Mínimo de visualizações por produto
- Mínimo de produtos no ranking

#### Solução
- Ordenar todos os produtos por número de visualizações no período selecionado
- Filtrar produtos com pelo menos 5 visualizações
- Pegar os 20% com mais visualizações (mínimo de 1 produto)
- Só considerar produtos com estoque baixo (≤ 3 unidades) que estejam no top 20%

#### Arquivos a Modificar
- `src/utils/insights/catalog-data.ts`

#### Implementação

**3.1. Modificar cálculo do top 20% em `catalog-data.ts`:**

```typescript
// 4. Calcular top 20% mais visualizados
// Filtrar produtos com pelo menos 5 visualizações
const productsWithMinViews = analytics.all_products.filter(p => p.views >= 5);

if (productsWithMinViews.length === 0) {
  // Se não há produtos com mínimo de visualizações, não calcular top 20%
  catalogData.lowStockHighViews = [];
} else {
  // Ordenar por visualizações (maior para menor)
  const sortedProducts = [...productsWithMinViews]
    .sort((a, b) => b.views - a.views);
  
  // Calcular quantos produtos estão no top 20%
  // Mínimo de 1 produto, mesmo que seja 100% se houver apenas 1 produto
  const top20PercentCount = Math.max(1, Math.ceil(sortedProducts.length * 0.2));
  
  // Pegar os produtos do top 20%
  const top20PercentProducts = sortedProducts.slice(0, top20PercentCount);
  
  // Valor mínimo de visualizações para estar no top 20%
  const minViewsForTop20 = top20PercentProducts[top20PercentProducts.length - 1]?.views || 0;
  
  // 5. Verificar produtos com estoque baixo + alta visualização
  const inventoryMap = new Map(
    (inventoryResult.data || []).map(item => [
      item.product_id,
      { available: item.available_quantity || 0, total: item.quantity || 0 }
    ])
  );
  
  const lowStockHighViews = sortedProducts
    .filter(p => {
      const inventory = inventoryMap.get(p.product_id);
      const hasLowStock = inventory && inventory.available <= 3;
      // Verificar se está no top 20% (tem visualizações >= mínimo do top 20%)
      const isTop20Percent = p.views >= minViewsForTop20 && minViewsForTop20 > 0;
      return hasLowStock && isTop20Percent;
    })
    .slice(0, 5); // Limitar a 5 produtos para não sobrecarregar
  
  catalogData.lowStockHighViews = lowStockHighViews.map(p => ({
    product_id: p.product_id,
    name: p.name,
    views: p.views,
    stock: inventoryMap.get(p.product_id)?.available || 0,
  }));
}
```

#### Testes
- [ ] Produto com 10 visualizações e estoque ≤ 3 → deve aparecer se estiver no top 20%
- [ ] Produto com 2 visualizações → não deve aparecer (abaixo do mínimo de 5)
- [ ] Se houver apenas 1 produto com ≥ 5 visualizações → deve estar no top 20% (100%)
- [ ] Se houver 10 produtos com ≥ 5 visualizações → top 20% = 2 produtos

---

### 4. Definir Condição Exata para "Todas as Taxas Acima do Benchmark"

#### Problema
O insight "Funil Saudável" diz "todas as taxas acima do benchmark", mas atualmente usa os valores `min` dos benchmarks, o que é muito permissivo.

#### Solução
Usar os valores `max` dos benchmarks (mais rigoroso = mais significativo):
- Taxa visualização > 5% (max)
- Taxa adição ao carrinho > 8% (max)
- Taxa revisão > 30% (max)
- Taxa conclusão > 55% (max)
- Conversão total > 3.5% (max)

#### Arquivos a Modificar
- `src/utils/insights/generate-compound-insights.ts`

#### Implementação

**4.1. Modificar condição do insight "Funil Saudável":**

```typescript
// Insight: Todas as taxas acima do benchmark (Positivo)
const BENCHMARKS = {
  store_to_product: { min: 3, max: 5 },
  product_to_cart: { min: 7, max: 8 },
  cart_to_review: { min: 22, max: 30 },
  review_to_sale: { min: 45, max: 55 },
  total_conversion: { min: 2, max: 3.5 },
};

// Usar valores MAX dos benchmarks (mais rigoroso)
const allAboveBenchmark = 
  rates.store_to_product > BENCHMARKS.store_to_product.max &&
  rates.product_to_cart > BENCHMARKS.product_to_cart.max &&
  rates.cart_to_review > BENCHMARKS.cart_to_review.max &&
  rates.review_to_sale > BENCHMARKS.review_to_sale.max &&
  rates.total_conversion > BENCHMARKS.total_conversion.max;

if (allAboveBenchmark) {
  insights.push({
    id: 'healthy_funnel',
    type: 'positive',
    title: 'Funil Saudável',
    description: 'Seu funil está saudável. Foque em atrair mais visitantes para escalar suas vendas.',
    trigger: `Todas as taxas acima do benchmark máximo`,
    category: 'compound',
    metadata: {
      store_to_product_rate: rates.store_to_product,
      product_to_cart_rate: rates.product_to_cart,
      cart_to_review_rate: rates.cart_to_review,
      review_to_sale_rate: rates.review_to_sale,
      total_conversion_rate: rates.total_conversion,
    },
    created_at: now,
    expires_at: expiresAt,
  });
}
```

#### Testes
- [ ] Taxas: 6%, 9%, 31%, 56%, 4% → deve mostrar insight (todas acima do max)
- [ ] Taxas: 4%, 8%, 30%, 55%, 3.5% → não deve mostrar (exatamente no max, não acima)
- [ ] Taxas: 3%, 7%, 22%, 45%, 2% → não deve mostrar (apenas no min, não no max)

---

### 5. Prioridade de Exibição quando Há Conflito de Insights

#### Problema
Se um vendedor dispara 5 insights críticos ao mesmo tempo, não há critério para escolher quais 3 aparecem. Atualmente só ordena por severidade.

#### Solução
Criar ordem de prioridade dentro de cada severidade:
1. **Compostos** (cruzam múltiplas métricas, são mais diagnósticos)
2. **Catálogo** (ações diretas que o vendedor pode fazer agora)
3. **Temporais** (mostram tendência)
4. **Funil** (etapa por etapa)

Dentro de **Funil**, priorizar pela etapa mais avançada (problema mais perto da venda = mais urgente):
- Revisão → Venda (mais urgente)
- Carrinho → Revisão
- Produtos → Carrinho
- Visitas → Produtos
- Conversão Total (menos urgente)

#### Arquivos a Modificar
- `src/utils/insights/prioritize.ts`

#### Implementação

**5.1. Adicionar ordem de prioridade por categoria:**

```typescript
// Ordem de prioridade por categoria (menor número = maior prioridade)
const categoryPriority: Record<string, number> = {
  compound: 0,    // Mais prioritário (diagnóstico completo)
  catalog: 1,     // Ações diretas
  temporal: 2,    // Tendências
  funnel: 3,      // Etapa por etapa
};

// Ordem de prioridade dentro do funil (etapa mais avançada = mais urgente)
const funnelStagePriority: Record<string, number> = {
  'very_low_review_to_sale': 0,      // Revisão → Venda (mais urgente)
  'low_review_to_sale': 0,
  'drop_review_to_sale': 0,
  'high_review_to_sale': 0,
  'perfect_review_to_sale': 0,
  'low_cart_to_review': 1,            // Carrinho → Revisão
  'medium_cart_to_review': 1,
  'drop_cart_to_review': 1,
  'high_cart_to_review': 1,
  'low_product_to_cart': 2,            // Produtos → Carrinho
  'low_product_to_cart_no_quality': 2,
  'low_product_to_cart_high_ticket': 2,
  'drop_product_to_cart': 2,
  'high_product_to_cart': 2,
  'low_store_to_product': 3,           // Visitas → Produtos
  'drop_store_to_product': 3,
  'high_store_to_product': 3,
  'growth_store_to_product': 3,
  'low_total_conversion': 4,           // Conversão Total (menos urgente)
  'high_total_conversion': 4,
  'growth_total_conversion': 4,
};
```

**5.2. Modificar ordenação em `filterAndPrioritizeInsights()`:**

```typescript
// 4. Ordenar por severidade (crítico > alerta > positivo)
const severityOrder = { critical: 0, alert: 1, positive: 2 };
filtered.sort((a, b) => {
  // Primeiro: por severidade
  const severityDiff = severityOrder[a.type] - severityOrder[b.type];
  if (severityDiff !== 0) return severityDiff;
  
  // Se mesma severidade: por categoria
  const categoryDiff = (categoryPriority[a.category] || 999) - (categoryPriority[b.category] || 999);
  if (categoryDiff !== 0) return categoryDiff;
  
  // Se mesma categoria e é funil: por etapa do funil
  if (a.category === 'funnel' && b.category === 'funnel') {
    const stageDiff = (funnelStagePriority[a.id] || 999) - (funnelStagePriority[b.id] || 999);
    if (stageDiff !== 0) return stageDiff;
  }
  
  // Se tudo igual, manter ordem original
  return 0;
});
```

#### Testes
- [ ] 5 insights críticos: 2 compostos, 1 catálogo, 1 temporal, 1 funil → mostrar 2 compostos + 1 catálogo
- [ ] 3 insights críticos de funil: revisão→venda, carrinho→revisão, produtos→carrinho → mostrar revisão→venda primeiro
- [ ] 4 insights alerta: 1 composto, 1 catálogo, 2 temporais → mostrar composto + catálogo + 1 temporal

---

## 📊 Checklist de Implementação

### Fase 1: Correções Críticas (Alta Prioridade)
- [ ] **1. Lógica de invalidação do cache**
  - [ ] Exportar `getLastMonday()` em `cycle.ts`
  - [ ] Modificar `getCachedInsights()` para verificar última segunda 7h
  - [ ] Testar invalidação correta do cache

- [ ] **5. Prioridade de exibição**
  - [ ] Adicionar `categoryPriority` e `funnelStagePriority`
  - [ ] Modificar ordenação em `filterAndPrioritizeInsights()`
  - [ ] Testar priorização correta

### Fase 2: Melhorias (Média Prioridade)
- [ ] **2. Comportamento quando período anterior = 0**
  - [ ] Modificar cálculo de variações para tratar `Infinity`
  - [ ] Ajustar insights de crescimento
  - [ ] Ajustar insights de queda para não gerar quando `previous = 0`
  - [ ] Testar todos os cenários

- [ ] **3. Cálculo do top 20%**
  - [ ] Filtrar produtos com mínimo de 5 visualizações
  - [ ] Garantir mínimo de 1 produto no ranking
  - [ ] Testar cálculo correto

### Fase 3: Ajustes Finais (Baixa Prioridade)
- [ ] **4. Condição "Funil Saudável"**
  - [ ] Alterar para usar valores `max` dos benchmarks
  - [ ] Testar condição mais rigorosa

---

## 🧪 Plano de Testes

### Testes Unitários
- [ ] Testar `getCachedInsights()` com cache anterior à última segunda
- [ ] Testar cálculo de variação com `previous = 0`
- [ ] Testar cálculo do top 20% com diferentes quantidades de produtos
- [ ] Testar priorização de insights

### Testes de Integração
- [ ] Testar fluxo completo: cache invalida → gera novos insights → prioriza corretamente
- [ ] Testar com vendedor novo (período anterior = 0)
- [ ] Testar com múltiplos insights da mesma severidade

### Testes Manuais
- [ ] Verificar que cache é invalidado corretamente na segunda 7h
- [ ] Verificar que insights são priorizados corretamente na UI
- [ ] Verificar que top 20% calcula corretamente

---

## 📝 Notas de Implementação

### Considerações Importantes

1. **Timezone**: Sempre usar `America/Sao_Paulo` (GMT-3) para cálculos de data/hora
2. **Performance**: As mudanças não devem impactar significativamente a performance
3. **Compatibilidade**: Manter compatibilidade com insights já gerados (não quebrar histórico)
4. **Logs**: Adicionar logs de debug para facilitar troubleshooting

### Ordem de Implementação Recomendada

1. **Primeiro**: Item 1 (Cache) - Mais crítico para funcionamento correto
2. **Segundo**: Item 5 (Priorização) - Melhora UX significativamente
3. **Terceiro**: Item 2 (Período anterior = 0) - Melhora para vendedores novos
4. **Quarto**: Item 3 (Top 20%) - Melhora precisão do insight
5. **Quinto**: Item 4 (Funil Saudável) - Ajuste fino

---

## ✅ Critérios de Aceitação

### Item 1: Cache
- ✅ Cache gerado antes da última segunda 7h é invalidado automaticamente
- ✅ Cache gerado após a última segunda 7h é usado durante a semana
- ✅ Não há insights antigos sendo exibidos após reset semanal

### Item 2: Período Anterior = 0
- ✅ Vendedor novo com primeiras visitas/vendas mostra insight positivo
- ✅ Não há erros de divisão por zero
- ✅ Insights de queda não são gerados quando não há período anterior

### Item 3: Top 20%
- ✅ Apenas produtos com ≥ 5 visualizações são considerados
- ✅ Mínimo de 1 produto no ranking (mesmo que seja 100%)
- ✅ Cálculo do top 20% é preciso e consistente

### Item 4: Funil Saudável
- ✅ Insight só aparece quando TODAS as taxas estão acima do benchmark máximo
- ✅ Condição é mais rigorosa e significativa

### Item 5: Priorização
- ✅ Insights compostos têm prioridade sobre outros
- ✅ Insights de catálogo têm prioridade sobre temporais e funil
- ✅ Dentro do funil, etapas mais avançadas têm prioridade
- ✅ Máximo de 3 insights é respeitado com priorização correta

---

## 🚀 Próximos Passos

1. Revisar este documento
2. Implementar correções na ordem recomendada
3. Executar testes
4. Validar com dados reais
5. Deploy em produção

---

**Documento criado em:** Janeiro 2025  
**Última atualização:** Janeiro 2025
