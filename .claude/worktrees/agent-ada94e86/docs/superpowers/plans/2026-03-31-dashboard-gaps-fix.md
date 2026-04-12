# Dashboard Gaps Fix — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corrigir todos os 13 gaps identificados na auditoria final do dashboard do vendedor, desde geração de insights até polish visual.

**Architecture:** Correções cirúrgicas nos arquivos existentes — nenhum arquivo novo será criado. Foco em conectar a geração de insights ao dashboard, atualizar benchmarks, e adicionar funcionalidades visuais faltantes.

**Tech Stack:** React 19, TypeScript, Recharts, React Query, Supabase, CSS Modules

**Specs de referência:**
- `docs/superpowers/specs/2026-03-31-seller-dashboard-redesign.md` — spec funcional
- `docs/superpowers/specs/2026-03-31-seller-dashboard-ui-ux.md` — spec visual

---

## File Structure

### Arquivos Modificados

```
src/hooks/dashboard/use-dashboard-insights.ts      (conectar geração de insights ao dashboard)
src/hooks/dashboard/use-dashboard-operations.ts     (adicionar valor do estoque)
src/utils/insights/generate-funnel-insights.ts      (atualizar benchmarks para novo formato)
src/utils/insights/generate-catalog-insights.ts     (adicionar no_new_products_30d)
src/components/dashboard/ProductPerformanceTable.tsx (toggle de métrica no pie + debounce + donut center)
src/components/dashboard/ProductPerformanceTable.module.css (estilos do toggle)
src/components/dashboard/FunnelVisualization.tsx     (info-tips nos labels)
src/components/dashboard/CustomerSegmentation.tsx    (donut center)
src/pages/seller/analytics/SellerAnalyticsPro.tsx    (valor estoque + KPI grid mobile)
src/pages/seller/analytics/SellerAnalyticsPro.module.css (KPI grid 1 col mobile)
```

---

## FASE 1: Gaps Críticos (Tasks 1-2)

### Task 1: Conectar geração de insights ao dashboard

O `useDashboardInsights` atualmente só LÊ insights do banco. Precisa também GERAR quando não houver insights recentes (ciclo semanal ou primeiro acesso).

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-insights.ts`

- [ ] **Step 1: Adicionar lógica de geração no hook**

O hook deve: (1) ler insights do banco, (2) se não houver insights ou o mais recente tiver mais de 7 dias, chamar a pipeline de geração, (3) salvar os novos insights no banco, (4) retornar os insights para exibição.

Editar `src/hooks/dashboard/use-dashboard-insights.ts`:

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import type { DashboardPeriod } from './constants';

export interface DashboardInsight {
  id: string;
  type: string;
  title: string;
  description: string;
  category: string;
  actionUrl: string | null;
  triggerText: string | null;
  createdAt: string;
}

async function shouldRegenerate(sellerId: string): Promise<boolean> {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const { count } = await supabase
    .from('analytics_insights')
    .select('id', { count: 'exact', head: true })
    .eq('seller_id', sellerId)
    .gte('created_at', sevenDaysAgo.toISOString());

  return (count ?? 0) === 0;
}

async function generateAndPersistInsights(sellerId: string): Promise<void> {
  // Importar dinamicamente para evitar carregar toda a pipeline no bundle inicial
  const [{ generateInsights }, { default: useSellerAnalyticsProModule }] = await Promise.all([
    import('@utils/insights/generate-insights'),
    // Não podemos chamar um hook aqui — buscar dados diretamente
    Promise.resolve({ default: null }),
  ]);

  // Buscar dados mínimos para geração de insights
  const { data: orders } = await supabase
    .from('orders')
    .select('id, total_amount, status, created_at, user_id')
    .eq('seller_id', sellerId)
    .order('created_at', { ascending: false })
    .limit(500);

  const { data: events } = await supabase
    .from('analytics_events')
    .select('event_type, product_id, created_at')
    .eq('seller_id', sellerId)
    .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

  if (!events?.length) return; // Sem dados suficientes

  // Montar objeto mínimo compatível com SellerAnalyticsPro para a pipeline
  const successStatuses = ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'];
  const successOrders = (orders || []).filter(o => successStatuses.includes(o.status));
  const storeViews = (events || []).filter(e => e.event_type === 'store_view').length;
  const productViews = (events || []).filter(e => e.event_type === 'product_view').length;
  const cartAdds = (events || []).filter(e => e.event_type === 'cart_add').length;
  const orderReviews = (events || []).filter(e => e.event_type === 'order_review').length;
  const salesCount = successOrders.length;
  const salesRevenue = successOrders.reduce((s, o) => s + (Number(o.total_amount) || 0), 0);

  if (storeViews < 10) return; // Threshold mínimo reduzido para lojas novas

  const analyticsData = {
    store_views: storeViews,
    product_views: productViews,
    sales_count: salesCount,
    sales_revenue: salesRevenue,
    order_reviews: orderReviews,
    avg_ticket: salesCount > 0 ? salesRevenue / salesCount : 0,
    sales_funnel: { cart_adds: cartAdds },
    repeat_customers: 0,
    repeat_customers_count: 0,
    customer_rating: null,
    top_products: [],
    period_comparison: {
      current_period: { store_views: storeViews, product_views: productViews, sales_count: salesCount },
      previous_period: { store_views: 0, product_views: 0, sales_count: 0 },
    },
  } as any;

  try {
    const insights = await generateInsights(analyticsData, '30d', sellerId);

    if (insights.length > 0) {
      // Persistir no banco (upsert por insight_type para evitar duplicatas)
      const rows = insights.map(insight => ({
        seller_id: sellerId,
        insight_type: insight.id,
        title: insight.title,
        description: insight.description,
        priority: insight.type,
        category: insight.category,
        action_url: insight.action_url || null,
        trigger_text: insight.trigger,
        metadata: insight.metadata || {},
        is_read: false,
        expires_at: insight.expires_at,
      }));

      await supabase.from('analytics_insights').insert(rows);
    }
  } catch (err) {
    console.warn('[insights] Erro na geração:', err);
  }
}

export function useDashboardInsights(period: DashboardPeriod) {
  const { sellerId } = useSellerId();

  const query = useQuery({
    queryKey: ['dashboard-insights', sellerId, period],
    queryFn: async (): Promise<DashboardInsight[]> => {
      if (!sellerId) throw new Error('No seller');

      // Verificar se precisa gerar novos insights
      const needsRegen = await shouldRegenerate(sellerId);
      if (needsRegen) {
        await generateAndPersistInsights(sellerId);
      }

      const now = new Date().toISOString();

      const { data, error } = await supabase
        .from('analytics_insights')
        .select('id, insight_type, title, description, priority, category, action_url, trigger_text, created_at')
        .eq('seller_id', sellerId)
        .eq('is_read', false)
        .or(`expires_at.is.null,expires_at.gt.${now}`)
        .order('created_at', { ascending: false })
        .limit(5);

      if (error) throw error;

      return (data || []).map((row) => ({
        id: row.id,
        type: row.priority || 'alert',
        title: row.title,
        description: row.description || '',
        category: row.category || 'compound',
        actionUrl: row.action_url,
        triggerText: row.trigger_text,
        createdAt: row.created_at,
      }));
    },
    enabled: !!sellerId,
    staleTime: 5 * 60 * 1000,
  });

  const queryClient = useQueryClient();

  const resolveMutation = useMutation({
    mutationFn: async (insightId: string) => {
      const { error } = await supabase
        .from('analytics_insights')
        .update({ is_read: true })
        .eq('id', insightId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-insights'] });
    },
  });

  return {
    ...query,
    resolveInsight: resolveMutation.mutate,
  };
}
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit --pretty
```

- [ ] **Step 3: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-insights.ts
git commit -m "feat(insights): conectar geração de insights ao dashboard com ciclo semanal"
```

---

### Task 2: Atualizar benchmarks do funil para novo formato

Os thresholds em `generate-funnel-insights.ts` usam `{ min: 3, max: 5 }` com valores muito baixos. O spec define `{ poor: 25, average: 45, good: 60 }`.

**Files:**
- Modify: `src/utils/insights/generate-funnel-insights.ts`

- [ ] **Step 1: Substituir BENCHMARKS e atualizar thresholds**

Remover o `BENCHMARKS` local e importar `FASHION_BR_BENCHMARKS`. Atualizar TODOS os thresholds:

| Insight | Threshold antigo | Threshold novo (spec) |
|---------|-----------------|----------------------|
| `low_store_to_product` | `< 2` | `< 25` (poor) |
| `high_store_to_product` | `> 5` | `> 60` (good) |
| `low_product_to_cart` | `< 4` | `< 4` (poor — mantém) |
| `high_product_to_cart` | `> 10` | `> 14` (good) |
| `low_cart_to_review` | `< 15` | `< 25` (poor de cart_to_checkout) |
| `medium_cart_to_review` | `15-20` | `25-45` (poor a average) |
| `high_cart_to_review` | `> 35` | `> 60` (good) |
| `very_low_review_to_sale` | `< 30` | `< 35` (poor) |
| `low_review_to_sale` | `30-40` | `35-50` (poor a average) |
| `high_review_to_sale` | `> 60` | `> 65` (good) |
| `low_total_conversion` | `< 0.5` | `< 0.8` (poor) |
| `high_total_conversion` | `> 3` | `> 3.0` (good — mantém) |

Editar o arquivo — substituir o bloco BENCHMARKS (linhas 6-12) por:

```typescript
import { FASHION_BR_BENCHMARKS } from './benchmarks';
```

E substituir cada threshold hardcoded pelo valor correspondente do `FASHION_BR_BENCHMARKS`. Por exemplo:

```typescript
// Antes: if (storeToProductRate < 2)
// Depois:
if (storeToProductRate < FASHION_BR_BENCHMARKS.store_to_product.poor)
```

Repetir para TODOS os 12 thresholds listados acima.

- [ ] **Step 2: Atualizar benchmark references nos insights**

Onde o insight usa `benchmark: storeToProductBenchmark.min`, mudar para `benchmark: FASHION_BR_BENCHMARKS.store_to_product.poor` (ou `.good` para insights positivos).

- [ ] **Step 3: Verificar build**

```bash
npm run build 2>&1 | grep "error TS"
```

- [ ] **Step 4: Commit**

```bash
git add src/utils/insights/generate-funnel-insights.ts
git commit -m "feat(insights): atualizar thresholds do funil para benchmarks BR calibrados"
```

---

## FASE 2: Gaps Importantes (Tasks 3-6)

### Task 3: Adicionar KPI "Valor do Estoque"

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-operations.ts`
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.tsx`

- [ ] **Step 1: Adicionar cálculo no hook**

No `use-dashboard-operations.ts`, a query de inventário já busca `quantity` e `products`. Precisamos também buscar o preço para calcular valor monetário.

Alterar a query de inventário para incluir `products!inner(seller_id, name, status, price)`.

Adicionar ao interface `DashboardOperations`:
```typescript
stockValue: number; // SUM(quantity * price)
```

Calcular após a query:
```typescript
const stockValue = inventoryItems.reduce((sum, item) => {
  const prod = item.products as unknown as { seller_id: string; name: string; status: string; price: number };
  return sum + (item.quantity || 0) * (Number(prod?.price) || 0);
}, 0);
```

Incluir `stockValue` no return.

- [ ] **Step 2: Exibir na página**

No `SellerAnalyticsPro.tsx`, seção operacional, adicionar um 7o mini KPI:
```tsx
<div className={s.miniKpi}>
  <span className={s.miniKpiLabel}>Valor em Estoque</span>
  <span className={s.miniKpiValue}>{formatCurrency(operations.data.stockValue)}</span>
  <span className={s.miniKpiSub}>estimado</span>
</div>
```

- [ ] **Step 3: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-operations.ts src/pages/seller/analytics/SellerAnalyticsPro.tsx
git commit -m "feat(dashboard): adicionar KPI valor do estoque"
```

---

### Task 4: Adicionar insight `no_new_products_30d`

**Files:**
- Modify: `src/utils/insights/generate-catalog-insights.ts`
- Modify: `src/types/insights.ts`

- [ ] **Step 1: Expandir CatalogData**

Em `src/types/insights.ts`, adicionar ao interface `CatalogData`:
```typescript
newestProductDate: string | null; // ISO date do produto mais recente
```

- [ ] **Step 2: Adicionar insight no gerador**

Em `src/utils/insights/generate-catalog-insights.ts`, após o insight `low_stock_high_views`, adicionar:

```typescript
  // Insight: Nenhum produto novo nos últimos 30 dias
  if (catalogData.newestProductDate) {
    const daysSinceNew = Math.floor(
      (Date.now() - new Date(catalogData.newestProductDate).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (daysSinceNew > 30) {
      insights.push({
        id: 'no_new_products_30d',
        type: 'alert',
        title: 'Catálogo Sem Novidades',
        description: `Nenhum produto novo há ${daysSinceNew} dias. Adicionar novidades mantém sua loja relevante e atrai clientes de volta.`,
        trigger: `Último produto cadastrado há ${daysSinceNew} dias`,
        category: 'catalog',
        action_url: '/vendedor/produtos/novo',
        created_at: now,
        expires_at: expiresAt,
      });
    }
  }
```

- [ ] **Step 3: Atualizar getCatalogData** (se existir) para popular `newestProductDate`

Verificar `src/utils/insights/catalog-data.ts` e adicionar query:
```typescript
const { data: newestProduct } = await supabase
  .from('products')
  .select('created_at')
  .eq('seller_id', sellerProfileId)
  .order('created_at', { ascending: false })
  .limit(1);
```

- [ ] **Step 4: Commit**

```bash
git add src/utils/insights/generate-catalog-insights.ts src/types/insights.ts
git commit -m "feat(insights): adicionar insight no_new_products_30d"
```

---

### Task 5: Toggle de métrica no pie chart de categorias

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-products.ts`
- Modify: `src/components/dashboard/ProductPerformanceTable.tsx`
- Modify: `src/components/dashboard/ProductPerformanceTable.module.css`

- [ ] **Step 1: Expandir dados do hook**

No `use-dashboard-products.ts`, adicionar ao interface `DashboardProducts`:
```typescript
categorySalesData: { name: string; value: number; color: string }[];
categoryViewsData: { name: string; value: number; color: string }[];
```

Calcular essas arrays da mesma forma que `categoryData` (que é por receita), mas agrupando por count de vendas e por views respectivamente. Usar as mesmas cores.

- [ ] **Step 2: Adicionar toggle no componente**

No `ProductPerformanceTable.tsx`, adicionar state:
```typescript
const [categoryMetric, setCategoryMetric] = useState<'revenue' | 'sales' | 'views'>('revenue');
```

Adicionar botões de toggle acima do pie chart:
```tsx
<div className={styles.metricToggle}>
  {(['revenue', 'sales', 'views'] as const).map((metric) => (
    <button
      key={metric}
      className={`${styles.toggleBtn} ${categoryMetric === metric ? styles.toggleBtnActive : ''}`}
      onClick={() => setCategoryMetric(metric)}
      type="button"
    >
      {metric === 'revenue' ? 'Receita' : metric === 'sales' ? 'Vendas' : 'Views'}
    </button>
  ))}
</div>
```

Usar `data[`category${capitalize(categoryMetric)}Data`]` para o pie chart (ou um switch simples).

- [ ] **Step 3: Adicionar estilos do toggle**

Em `ProductPerformanceTable.module.css`:
```css
.metricToggle {
  display: flex;
  gap: 0;
  margin-bottom: 12px;
  background: #f3f4f6;
  border-radius: 6px;
  padding: 2px;
  width: fit-content;
}
.toggleBtn {
  padding: 4px 12px;
  border: none;
  background: transparent;
  font-size: 11px;
  font-weight: 500;
  color: #737373;
  border-radius: 4px;
  cursor: pointer;
}
.toggleBtnActive {
  background: #fff;
  color: #171717;
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0,0,0,0.06);
}
```

- [ ] **Step 4: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-products.ts src/components/dashboard/ProductPerformanceTable.tsx src/components/dashboard/ProductPerformanceTable.module.css
git commit -m "feat(dashboard): toggle de métrica no pie chart de categorias"
```

---

### Task 6: Botão Exportar funcional

Este é adiado para v2 conforme decisão do planejamento original. Manter como TODO.

**Nenhuma ação necessária.**

---

## FASE 3: Gaps Menores (Tasks 7-13)

### Task 7: Centro do donut (número + label)

**Files:**
- Modify: `src/components/dashboard/ProductPerformanceTable.tsx`
- Modify: `src/components/dashboard/CustomerSegmentation.tsx`
- Modify: `src/components/dashboard/ProductPerformanceTable.module.css`
- Modify: `src/components/dashboard/CustomerSegmentation.module.css`

- [ ] **Step 1: Adicionar texto central nos PieCharts de ProductPerformanceTable**

Recharts não suporta texto central nativamente. Usar uma `<text>` SVG sobreposta. Envolver o `<ResponsiveContainer>` em um `div` posicionado relativamente e adicionar texto absoluto centralizado:

```tsx
<div className={styles.donutWrapper}>
  <ResponsiveContainer width={130} height={130}>
    <PieChart>...</PieChart>
  </ResponsiveContainer>
  <div className={styles.donutCenter}>
    <span className={styles.donutNumber}>{data.categoryData.length}</span>
    <span className={styles.donutLabel}>categorias</span>
  </div>
</div>
```

Mesma abordagem para o donut de cores (`{data.colorData.length}` / `"cores"`).

- [ ] **Step 2: Adicionar texto central no PieChart de CustomerSegmentation**

Mesmo padrão: `{segments.length}` / `"segmentos"`.

- [ ] **Step 3: Adicionar estilos**

Em ambos os CSS modules:
```css
.donutWrapper {
  position: relative;
  width: 130px;
  height: 130px;
  flex-shrink: 0;
}
.donutCenter {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
}
.donutNumber {
  font-size: 16px;
  font-weight: 700;
  color: #171717;
  display: block;
}
.donutLabel {
  font-size: 10px;
  color: #a3a3a3;
  display: block;
}
```

- [ ] **Step 4: Commit**

```bash
git add src/components/dashboard/ProductPerformanceTable.tsx src/components/dashboard/ProductPerformanceTable.module.css src/components/dashboard/CustomerSegmentation.tsx src/components/dashboard/CustomerSegmentation.module.css
git commit -m "feat(dashboard): centro do donut com contagem e label"
```

---

### Task 8: Debounce 300ms na busca de produtos

**Files:**
- Modify: `src/components/dashboard/ProductPerformanceTable.tsx`

- [ ] **Step 1: Adicionar debounce**

Substituir o `onChange` direto por um pattern com `useRef` e `setTimeout`:

```typescript
const searchTimeout = useRef<ReturnType<typeof setTimeout>>();
const [searchInput, setSearchInput] = useState('');

// O input controla searchInput (instantâneo), o filter usa search (debounced)
const handleSearchChange = (value: string) => {
  setSearchInput(value);
  clearTimeout(searchTimeout.current);
  searchTimeout.current = setTimeout(() => {
    setSearch(value);
    setPage(0);
  }, 300);
};
```

Mudar o `<input>` para usar `value={searchInput}` e `onChange={(e) => handleSearchChange(e.target.value)}`.

- [ ] **Step 2: Commit**

```bash
git add src/components/dashboard/ProductPerformanceTable.tsx
git commit -m "feat(dashboard): debounce 300ms na busca de produtos"
```

---

### Task 9: Info-tips nos labels das etapas do funil

**Files:**
- Modify: `src/components/dashboard/FunnelVisualization.tsx`
- Modify: `src/components/dashboard/FunnelVisualization.module.css`

- [ ] **Step 1: Adicionar tooltips nos labels**

Cada label do funil deve ter um `?` com tooltip explicativo para vendedores iniciantes.

Definir constante com as dicas:
```typescript
const STEP_TOOLTIPS: Record<string, string> = {
  'Visitas à Loja': 'Pessoas que visitaram a página da sua loja',
  'Viram Produtos': 'Visitantes que clicaram para ver um produto em detalhe',
  'Add ao Carrinho': 'Visitantes que adicionaram um produto ao carrinho de compras',
  'Revisaram Pedido': 'Clientes que avançaram para a tela de finalização do pedido',
  'Compraram': 'Pedidos finalizados com pagamento confirmado',
};
```

No JSX do label, adicionar o info-tip:
```tsx
<span className={styles.label}>
  {stage.label}
  <span className={styles.infoTip} title={STEP_TOOLTIPS[stage.label]}>?</span>
</span>
```

- [ ] **Step 2: Adicionar estilo do info-tip**

Em `FunnelVisualization.module.css`:
```css
.infoTip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #f3f4f6;
  border: 1px solid #e5e7eb;
  font-size: 9px;
  font-weight: 700;
  color: #a3a3a3;
  cursor: help;
  margin-left: 4px;
  flex-shrink: 0;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/dashboard/FunnelVisualization.tsx src/components/dashboard/FunnelVisualization.module.css
git commit -m "feat(dashboard): info-tips nos labels do funil"
```

---

### Task 10: Acessibilidade — aria em cards e SVG

**Files:**
- Modify: `src/components/dashboard/InsightCard.tsx`
- Modify: `src/components/dashboard/CustomerSegmentation.tsx`

- [ ] **Step 1: Adicionar aria em InsightCard**

No `InsightCard.tsx`, o card com CTA deve ter `role="article"` e `tabIndex={0}`:
```tsx
<div className={...} role="article" tabIndex={0}>
```

- [ ] **Step 2: Adicionar aria nos segment cards**

No `CustomerSegmentation.tsx`, cada segment card:
```tsx
<div className={styles.segmentCard} role="article" tabIndex={0} style={...}>
```

- [ ] **Step 3: Commit**

```bash
git add src/components/dashboard/InsightCard.tsx src/components/dashboard/CustomerSegmentation.tsx
git commit -m "feat(dashboard): acessibilidade aria em cards interativos"
```

---

### Task 11: KPI grid mobile — 1 coluna

**Files:**
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.module.css`

- [ ] **Step 1: Alterar breakpoint mobile**

Mudar o KPI grid no mobile de `repeat(2, 1fr)` para `1fr`:

```css
@media (max-width: 768px) {
  .kpiGrid {
    grid-template-columns: 1fr;
    gap: 10px;
  }
}
```

Nota: isso segue o spec funcional (secao 5.3: "Mobile: KPI grid 1 coluna"). O spec de UI/UX diz `repeat(2, 1fr)` — há conflito entre os specs. Se o usuário preferir 2 colunas no mobile, manter como está e pular esta task.

- [ ] **Step 2: Commit**

```bash
git add src/pages/seller/analytics/SellerAnalyticsPro.module.css
git commit -m "feat(dashboard): KPI grid 1 coluna no mobile"
```

---

### Task 12: Sort por header da tabela (alternativa ao dropdown)

**Não implementar.** O dropdown de sort é uma solução melhor para mobile. Manter a implementação atual.

---

### Task 13: Recharts SVG title/desc para screen readers

**Files:**
- Modify: `src/components/dashboard/DashboardChart.tsx`

- [ ] **Step 1: Adicionar accessibilityLayer ao AreaChart**

Recharts suporta a prop `accessibilityLayer` no componente `<AreaChart>`:
```tsx
<AreaChart data={chartData} accessibilityLayer>
```

Isso adiciona automaticamente interação por teclado no gráfico.

- [ ] **Step 2: Commit**

```bash
git add src/components/dashboard/DashboardChart.tsx
git commit -m "feat(dashboard): acessibilidade nos gráficos Recharts"
```

---

## Checklist Final

Após todas as tasks, executar:

```bash
npm run lint 2>&1 | grep -E "src.hooks.dashboard|src.components.dashboard|src.pages.seller.analytics|src.utils.insights" | grep error
npm run build 2>&1 | grep "error TS"
```

Ambos devem retornar zero erros nos nossos arquivos.
