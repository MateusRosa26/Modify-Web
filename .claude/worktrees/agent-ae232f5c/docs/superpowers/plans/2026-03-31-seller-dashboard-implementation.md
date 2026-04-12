# Seller Dashboard Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign completo da pagina SellerAnalyticsPro com 10 secoes de dashboard, 9 hooks de dados, 15 componentes, sistema de insights reformulado e tracking analytics novo.

**Architecture:** Dashboard scroll-vertical com mini-nav sticky, dados buscados diretamente de `orders`, `analytics_events`, `analytics_product_metrics` via hooks React Query separados por secao. Lazy loading com IntersectionObserver. Graficos com Recharts. CSS Modules.

**Tech Stack:** React 19, TypeScript, Recharts, React Query (TanStack), Supabase, CSS Modules, react-icons/fi

**Specs de referencia:**
- `docs/superpowers/specs/2026-03-31-seller-dashboard-redesign.md` — spec funcional
- `docs/superpowers/specs/2026-03-31-seller-dashboard-ui-ux.md` — spec visual

**Checkpoints de revisao:**
- Checkpoint 1: apos Tasks 1-6 (Visao Geral completa)
- Checkpoint 2: apos Tasks 7-9 (Funil + Insights)
- Checkpoint 3: apos Tasks 10-13 (Produtos + Clientes)
- Checkpoint 4: apos Tasks 14-17 (Operacional + Cupons + Comportamento + Responsividade)
- Checkpoint 5: code review final

---

## File Structure

### Novos Arquivos

```
src/
  pages/seller/analytics/
    SellerAnalyticsPro.tsx              (reescrita completa)
    SellerAnalyticsPro.module.css       (reescrita completa)
  
  hooks/dashboard/
    constants.ts                        (SUCCESS_STATUSES, BENCHMARKS, SEGMENT_MAP, cores)
    use-seller-id.ts                    (resolve seller_profiles.id a partir de auth.uid)
    use-dashboard-kpis.ts               (KPIs primarios + secundarios + sparklines)
    use-dashboard-chart.ts              (serie temporal para grafico principal)
    use-dashboard-funnel.ts             (5 estagios do funil)
    use-dashboard-products.ts           (tabela + categoria + cor + tamanho)
    use-dashboard-customers.ts          (segmentacao matricial + retencao + churn)
    use-dashboard-behavior.ts           (horarios de pico por dia)
    use-dashboard-operations.ts         (estoque + alertas + avaliacao + cancelamentos)
    use-dashboard-coupons.ts            (cupons + ROI)
    use-dashboard-insights.ts           (geracao + fetch de insights do banco)
  
  components/dashboard/
    SectionNav.tsx                      (mini-nav sticky com scroll spy)
    SectionNav.module.css
    KpiCard.tsx                         (card de metrica com sparkline)
    KpiCard.module.css
    DashboardChart.tsx                  (Recharts AreaChart com tabs)
    DashboardChart.module.css
    FunnelVisualization.tsx             (funil 5 estagios)
    FunnelVisualization.module.css
    InsightCard.tsx                     (card de insight com CTA)
    InsightCard.module.css
    ProductPerformanceTable.tsx         (tabela rankeada)
    ProductPerformanceTable.module.css
    CustomerSegmentation.tsx            (grid matricial + pie)
    CustomerSegmentation.module.css
    PeakDaysChart.tsx                   (heatmap por dia da semana)
    PeakDaysChart.module.css
    StockAlertList.tsx                  (alertas de estoque)
    StockAlertList.module.css
    CouponPerformance.tsx               (cards de cupons)
    CouponPerformance.module.css
    DashboardSection.tsx                (wrapper com lazy loading)
    DashboardSection.module.css
  
  utils/insights/
    benchmarks.ts                       (novos benchmarks calibrados BR)
    (demais arquivos existentes serao modificados)

supabase/migrations/
    20260331000000_expand_analytics_insights.sql
```

### Arquivos Modificados

```
src/hooks/analytics/use-seller-analytics-pro.ts  (remover debug logs, manter como fallback)
src/pages/seller/analytics/SellerAnalyticsPro.tsx (substituicao completa)
src/pages/seller/analytics/SellerAnalyticsPro.module.css (substituicao completa)
src/utils/insights/generate-funnel-insights.ts    (atualizar benchmarks)
src/utils/insights/generate-compound-insights.ts  (atualizar benchmarks)
src/utils/insights/generate-catalog-insights.ts   (adicionar no_new_products_30d)
src/utils/insights/generate-temporal-insights.ts  (ajustar thresholds)
src/utils/insights/generate-insights.ts           (orquestrador — novos tipos)
src/utils/insights/prioritize.ts                  (aumentar limite para 5)
src/types/insights.ts                             (novas categorias)
package.json                                      (adicionar recharts)
```

---

## FASE 1: Infraestrutura (Tasks 1-3)

### Task 1: Instalar Recharts e criar migration

**Files:**
- Modify: `package.json`
- Create: `supabase/migrations/20260331000000_expand_analytics_insights.sql`

- [ ] **Step 1: Instalar Recharts**

```bash
npm install recharts
```

- [ ] **Step 2: Criar migration para expandir analytics_insights**

Criar arquivo `supabase/migrations/20260331000000_expand_analytics_insights.sql`:
```sql
-- Expandir analytics_insights para suportar novo sistema de insights
ALTER TABLE analytics_insights
  ADD COLUMN IF NOT EXISTS trigger_text TEXT,
  ADD COLUMN IF NOT EXISTS category TEXT CHECK (category IN ('funnel', 'catalog', 'temporal', 'compound', 'segmentation', 'product', 'coupon', 'rating')),
  ADD COLUMN IF NOT EXISTS action_url TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

-- Indice para buscar insights ativos de um seller
CREATE INDEX IF NOT EXISTS idx_analytics_insights_seller_active
  ON analytics_insights (seller_id, is_resolved, expires_at);

-- RLS: seller so ve seus proprios insights
CREATE POLICY IF NOT EXISTS "Sellers read own insights"
  ON analytics_insights FOR SELECT
  USING (seller_id IN (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));

CREATE POLICY IF NOT EXISTS "Sellers update own insights"
  ON analytics_insights FOR UPDATE
  USING (seller_id IN (SELECT id FROM seller_profiles WHERE user_id = auth.uid()))
  WITH CHECK (seller_id IN (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));
```

- [ ] **Step 3: Aplicar migration no Supabase**

```bash
# Verificar com o usuario se deve aplicar agora ou manualmente depois
# A migration e segura (ADD COLUMN IF NOT EXISTS)
```

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json supabase/migrations/20260331000000_expand_analytics_insights.sql
git commit -m "chore: instalar recharts e expandir analytics_insights"
```

---

### Task 2: Criar constantes e hook de seller ID

**Files:**
- Create: `src/hooks/dashboard/constants.ts`
- Create: `src/hooks/dashboard/use-seller-id.ts`

- [ ] **Step 1: Criar constantes compartilhadas**

Criar `src/hooks/dashboard/constants.ts` com:
- `SUCCESS_STATUSES`: array de status de pedidos validos
- `BENCHMARKS`: novos benchmarks calibrados para moda BR (formato `{ poor, average, good }`)
- `SEGMENT_MAP`: mapeamento de recencia x frequencia para nome/cor/justificativa do segmento
- `DASHBOARD_COLORS`: paleta de cores do dashboard
- `FUNNEL_COLORS`: cores das barras do funil
- Tipos TypeScript: `DashboardPeriod`, `TimeSeriesPoint`, `BenchmarkLevel`

Conteudo completo das constantes conforme spec secao 1.6 (cores), secao 3.4 (benchmarks), secao 2.6 (segmentos).

- [ ] **Step 2: Criar hook use-seller-id**

Criar `src/hooks/dashboard/use-seller-id.ts`:
- Usa `useAuth()` para pegar o `user.id`
- Faz query `seller_profiles` WHERE `user_id = auth.uid()` para obter `seller_profiles.id`
- Retorna `{ sellerId, sellerProfileId, isLoading, error }`
- Cache com React Query `staleTime: Infinity` (seller ID nao muda)
- Este hook e usado por TODOS os outros hooks de dashboard

Seguir o padrao do hook existente que ja resolve isso (ver `use-seller-analytics-pro.ts` linhas ~250-280).

- [ ] **Step 3: Commit**

```bash
git add src/hooks/dashboard/constants.ts src/hooks/dashboard/use-seller-id.ts
git commit -m "feat(dashboard): constantes, benchmarks e hook de seller ID"
```

---

### Task 3: Criar componentes base (KpiCard, SectionNav, DashboardSection)

**Files:**
- Create: `src/components/dashboard/KpiCard.tsx` + `.module.css`
- Create: `src/components/dashboard/SectionNav.tsx` + `.module.css`
- Create: `src/components/dashboard/DashboardSection.tsx` + `.module.css`

- [ ] **Step 1: Criar KpiCard**

Componente que aceita props:
```typescript
interface KpiCardProps {
  icon: React.ReactNode;       // Feather icon
  label: string;
  value: string;               // ja formatado (ex: "R$ 12.450")
  trend?: { value: number; label?: string }; // % variacao
  sparklineData?: { date: string; value: number }[];
  sparklineColor?: string;
  tooltip?: string;            // texto do info-tip
}
```

Seguir spec de UI/UX secao 5 exatamente: card branco, border #e5e7eb, border-radius 12px, padding 20px. Label 12px/#737373 com icone 14px. Valor 28px/700/#171717. Trend com seta unicode e cor verde/ambar. Sparkline com Recharts AreaChart 32px sem eixos.

- [ ] **Step 2: Criar SectionNav**

Componente que aceita:
```typescript
interface SectionNavProps {
  sections: { id: string; label: string }[];
  activeSection: string;
  onSectionClick: (id: string) => void;
}
```

Seguir spec UI/UX secao 4: sticky top 72px, background branco, border-bottom, links com border-bottom 2px, active em #C28358/#E6A57E. Scrollavel horizontal no mobile.

A logica de scroll spy (IntersectionObserver) fica na pagina principal, nao neste componente.

- [ ] **Step 3: Criar DashboardSection**

Wrapper para lazy loading:
```typescript
interface DashboardSectionProps {
  id: string;
  title: string;
  subtitle?: string;
  tooltip?: string;
  children: React.ReactNode;
  isLoading?: boolean;
  isEmpty?: boolean;
  emptyIcon?: React.ReactNode;
  emptyTitle?: string;
  emptyText?: string;
}
```

Renderiza: header da secao (titulo + subtitulo + info-tip) + children. Se `isLoading`, mostra skeleton shimmer. Se `isEmpty`, mostra empty state. O lazy loading via IntersectionObserver e controlado pelo hook pai.

Seguir spec UI/UX secao 16 para skeleton e empty states.

- [ ] **Step 4: Criar CSS Modules para os 3 componentes**

Seguir spec de UI/UX para valores exatos de spacing, cores, typography. Incluir responsividade conforme secao 17 (tablet e mobile).

- [ ] **Step 5: Commit**

```bash
git add src/components/dashboard/
git commit -m "feat(dashboard): componentes base KpiCard, SectionNav, DashboardSection"
```

---

## FASE 2: Visao Geral (Tasks 4-6) — CHECKPOINT 1

### Task 4: Hook useDashboardKpis

**Files:**
- Create: `src/hooks/dashboard/use-dashboard-kpis.ts`

- [ ] **Step 1: Implementar hook**

O hook recebe `period` ('7d'|'30d'|'60d'|'90d') e retorna:
```typescript
interface DashboardKpis {
  // Primarios
  revenue: number;
  revenueChange: number;        // % vs periodo anterior
  revenueSeries: TimeSeriesPoint[];
  sales: number;
  salesChange: number;
  salesSeries: TimeSeriesPoint[];
  conversionRate: number;
  conversionChange: number;
  conversionSeries: TimeSeriesPoint[];
  avgTicket: number;
  avgTicketChange: number;
  avgTicketSeries: TimeSeriesPoint[];
  // Secundarios
  storeViews: number;
  storeViewsChange: number;
  productViews: number;
  productViewsChange: number;
  cartAdds: number;
  cartAddsChange: number;
  favorites: number;
  favoritesChange: number;
}
```

Queries (todas com `sellerId` e `period`):
1. `orders` com status sucesso no periodo → revenue (SUM total_amount), sales (COUNT), daily series (GROUP BY date)
2. `orders` do periodo anterior → para calcular % change
3. `analytics_events` WHERE event_type='store_view' → COUNT + daily series
4. `analytics_events` WHERE event_type='product_view' → COUNT (+ logica de 3 fontes do hook existente)
5. `analytics_events` WHERE event_type='cart_add' → COUNT
6. `products` WHERE seller_id → SUM(total_favorites_count)

Usar `Promise.all` para paralelizar as queries. React Query com `staleTime: 5 * 60 * 1000`.

Calculos derivados:
- `conversionRate = sales / (storeViews + productViews) * 100`
- `avgTicket = revenue / sales`
- Series de conversao: derivar dia-a-dia a partir das series de sales e views

- [ ] **Step 2: Validar dados**

Adicionar `console.log` temporario comparando os valores retornados com os do hook existente `useSellerAnalyticsPro` para o mesmo periodo. Os numeros devem bater.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-kpis.ts
git commit -m "feat(dashboard): hook useDashboardKpis com KPIs e sparklines"
```

---

### Task 5: Hook useDashboardChart e componente DashboardChart

**Files:**
- Create: `src/hooks/dashboard/use-dashboard-chart.ts`
- Create: `src/components/dashboard/DashboardChart.tsx` + `.module.css`

- [ ] **Step 1: Implementar hook useDashboardChart**

Recebe `period` e `tab` ('revenue'|'sales'|'visits'|'conversion') e `compareEnabled` (boolean).
Retorna:
```typescript
interface ChartData {
  currentSeries: TimeSeriesPoint[];
  previousSeries?: TimeSeriesPoint[]; // so quando compareEnabled
}
```

O hook reutiliza dados do `useDashboardKpis` quando possivel (as series de revenue/sales ja estao la). Para visitas e conversao, faz queries adicionais.

Quando `compareEnabled`, faz as mesmas queries para o periodo anterior em paralelo.

Granularidade: diaria para 7d/30d, semanal (agrupar por semana) para 60d/90d.

- [ ] **Step 2: Implementar componente DashboardChart**

Recharts AreaChart conforme spec UI/UX secao 6:
- Tabs no topo (Receita/Vendas/Visitas/Conversao)
- AreaChart com gradiente peach
- Serie de comparacao em #7FBFE6 pontilhada (quando toggle ativo)
- XAxis com datas, YAxis com valores formatados
- Tooltip customizado (fundo escuro, data + valor)
- Checkbox "Comparar com periodo anterior" abaixo do grafico

Props:
```typescript
interface DashboardChartProps {
  data: ChartData;
  activeTab: string;
  onTabChange: (tab: string) => void;
  compareEnabled: boolean;
  onCompareToggle: () => void;
  isLoading?: boolean;
  formatValue: (value: number) => string;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-chart.ts src/components/dashboard/DashboardChart.tsx src/components/dashboard/DashboardChart.module.css
git commit -m "feat(dashboard): grafico temporal principal com Recharts"
```

---

### Task 6: Montar pagina principal (Visao Geral) — CHECKPOINT 1

**Files:**
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.tsx` (substituir conteudo)
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.module.css` (substituir conteudo)

- [ ] **Step 1: Criar estrutura base da pagina**

Reescrever `SellerAnalyticsPro.tsx` com:
- State: `period` (default '30d'), `activeSection` (scroll spy), `chartTab`, `compareEnabled`
- Hook: `useDashboardKpis(period)`
- Layout: Header + SectionNav + DashboardBody
- Secao Visao Geral: 4 KpiCards primarios + DashboardChart + 4 KpiCards secundarios
- Placeholder para demais secoes (renderizar titulo + "Em construcao" temporariamente)

Implementar scroll spy com `IntersectionObserver` (threshold 0.3) que atualiza `activeSection`.

- [ ] **Step 2: Escrever CSS Module completo**

Incluir TODOS os estilos da pagina de uma vez (header, section-nav, dashboard-body, kpi-grid, section headers, etc.) conforme spec UI/UX. Incluir media queries para tablet e mobile.

Nao deixar estilos para depois — o CSS deve estar completo para que cada secao adicionada ja tenha visual correto.

- [ ] **Step 3: Testar visualmente**

```bash
npm run dev
```

Abrir `/vendedor/analises` e verificar:
- Header com seletor de periodo funcional
- Mini-nav sticky colando corretamente abaixo do header
- 4 KPI cards primarios com dados reais e sparklines
- Grafico principal com dados reais e tabs funcionando
- 4 KPI cards secundarios com dados reais
- Layout responsivo (testar em 375px, 768px, 1280px)

**CHECKPOINT 1: Pedir ao usuario para revisar visualmente + validar dados.**

- [ ] **Step 4: Commit**

```bash
git add src/pages/seller/analytics/SellerAnalyticsPro.tsx src/pages/seller/analytics/SellerAnalyticsPro.module.css
git commit -m "feat(dashboard): pagina principal com Visao Geral completa"
```

---

## FASE 3: Funil + Insights (Tasks 7-9) — CHECKPOINT 2

### Task 7: Hook useDashboardFunnel e componente FunnelVisualization

**Files:**
- Create: `src/hooks/dashboard/use-dashboard-funnel.ts`
- Create: `src/components/dashboard/FunnelVisualization.tsx` + `.module.css`

- [ ] **Step 1: Implementar hook**

Retorna:
```typescript
interface FunnelData {
  stages: {
    label: string;
    value: number;
    percentage: number;       // relativo ao primeiro estagio
    color: string;
    benchmarkLevel: 'above' | 'average' | 'below';
  }[];
  rates: {
    label: string;            // "57,4% visualizaram produtos"
    value: number;
    benchmarkLevel: 'above' | 'average' | 'below';
  }[];
}
```

Queries: reutilizar dados de `useDashboardKpis` (storeViews, productViews, cartAdds) + buscar `order_reviews` de `analytics_events`. Sales ja vem do KPIs.

Comparar cada taxa com BENCHMARKS de `constants.ts` para determinar `benchmarkLevel`.

- [ ] **Step 2: Implementar componente FunnelVisualization**

Conforme spec UI/UX secao 7: barras horizontais decrescentes com cores do gradiente peach. Taxas entre etapas com seta e dot de benchmark. Info-tips nos labels.

- [ ] **Step 3: Integrar na pagina principal**

Adicionar secao "Funil de Vendas" no `SellerAnalyticsPro.tsx`, dentro de um `DashboardSection`.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-funnel.ts src/components/dashboard/FunnelVisualization.tsx src/components/dashboard/FunnelVisualization.module.css src/pages/seller/analytics/SellerAnalyticsPro.tsx
git commit -m "feat(dashboard): secao Funil de Vendas com benchmarks"
```

---

### Task 8: Atualizar sistema de insights (benchmarks + novos tipos + persistencia)

**Files:**
- Create: `src/utils/insights/benchmarks.ts`
- Modify: `src/utils/insights/generate-funnel-insights.ts`
- Modify: `src/utils/insights/generate-compound-insights.ts`
- Modify: `src/utils/insights/generate-catalog-insights.ts`
- Modify: `src/utils/insights/generate-temporal-insights.ts`
- Modify: `src/utils/insights/generate-insights.ts`
- Modify: `src/utils/insights/prioritize.ts`
- Modify: `src/types/insights.ts`

- [ ] **Step 1: Criar benchmarks.ts**

Extrair todos os benchmarks de `generate-funnel-insights.ts` e `generate-compound-insights.ts` para um unico arquivo `benchmarks.ts` com o formato `{ poor, average, good }` conforme spec secao 3.4.

- [ ] **Step 2: Atualizar generate-funnel-insights.ts**

Importar benchmarks de `benchmarks.ts`. Atualizar todos os thresholds:
- `store_to_product < 2` → `< poor (25)`
- `product_to_cart < 4` → manter (4 e o `poor` no novo benchmark)
- `cart_to_review < 15` → renomear para `cart_to_checkout` e usar `< poor (25)`
- `review_to_sale < 30` → `checkout_to_sale < poor (35)`
- `total_conversion < 0.5` → `< poor (0.8)`
- Positivos: `> good` em vez de valores hardcoded

Adicionar `action_url` a cada insight conforme spec secao 3.5.

- [ ] **Step 3: Adicionar novos tipos de insight**

Adicionar no orquestrador `generate-insights.ts`:
- `no_new_products_30d` (em catalog-insights) — verificar MAX(products.created_at) < 30 dias
- `product_low_conversion`, `product_high_favorites_low_sales`, `product_declining` (novo arquivo `generate-product-insights.ts`)
- `at_risk_growing`, `loyal_base_strong` (novo arquivo `generate-segmentation-insights.ts`)
- `coupon_low_roi` (novo arquivo `generate-coupon-insights.ts`)
- `rating_dropping` (novo arquivo `generate-rating-insights.ts`)

Cada novo arquivo segue o mesmo padrao dos existentes (funcao pura que recebe dados e retorna Insight[]).

- [ ] **Step 4: Atualizar prioritize.ts**

Mudar limite de 3 para 5 insights. Mudar max positivos de 1 para 2. Adicionar novas categorias ao sort.

- [ ] **Step 5: Atualizar types/insights.ts**

Adicionar novas categorias: `'segmentation' | 'product' | 'coupon' | 'rating'`. Adicionar campo `action_url?: string`.

- [ ] **Step 6: Commit**

```bash
git add src/utils/insights/ src/types/insights.ts
git commit -m "feat(insights): benchmarks BR, novos tipos, persistencia no banco, limite 5"
```

---

### Task 9: Hook useDashboardInsights e componente InsightCard — CHECKPOINT 2

**Files:**
- Create: `src/hooks/dashboard/use-dashboard-insights.ts`
- Create: `src/components/dashboard/InsightCard.tsx` + `.module.css`

- [ ] **Step 1: Implementar hook useDashboardInsights**

O hook:
1. Busca insights ativos do banco (`analytics_insights` WHERE seller_id AND is_resolved=false AND expires_at > now())
2. Verifica se precisa gerar novos (ciclo semanal OU alertas criticos imediatos)
3. Se precisa, chama `generateInsights()` com os dados necessarios
4. Salva novos insights no banco (UPSERT por insight_id)
5. Retorna array de insights para exibicao

Expor funcao `resolveInsight(insightId)` que faz UPDATE is_resolved=true.

- [ ] **Step 2: Implementar InsightCard**

Conforme spec UI/UX secao 8: card com borda lateral, badge com icone, titulo, descricao, CTA como `<Link>` com `to={insight.action_url}`, botao "Resolver" que chama `resolveInsight`.

- [ ] **Step 3: Integrar na pagina**

Adicionar secao "Insights da Semana" com grid de InsightCards.

**CHECKPOINT 2: Pedir ao usuario para revisar Funil + Insights.**

- [ ] **Step 4: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-insights.ts src/components/dashboard/InsightCard.tsx src/components/dashboard/InsightCard.module.css src/pages/seller/analytics/SellerAnalyticsPro.tsx
git commit -m "feat(dashboard): secao Insights com cards acionaveis e persistencia"
```

---

## FASE 4: Produtos + Clientes (Tasks 10-13) — CHECKPOINT 3

### Task 10: Hook useDashboardProducts

**Files:**
- Create: `src/hooks/dashboard/use-dashboard-products.ts`

- [ ] **Step 1: Implementar hook**

Retorna:
```typescript
interface DashboardProducts {
  // Tabela rankeada
  products: {
    id: string; name: string; imageUrl?: string;
    views: number; cartAdds: number; sales: number;
    revenue: number; conversionRate: number;
    trend: 'up' | 'stable' | 'down';
    categoryId?: string;
  }[];
  // Segmentacao por categoria
  categoryData: { name: string; value: number; color: string }[];
  // Vendas por cor
  colorData: { name: string; value: number; hex: string }[];
  // Vendas por tamanho
  sizeData: { size: string; count: number }[];
  // Categorias disponiveis (para filtro)
  categories: { id: string; name: string }[];
}
```

Queries:
1. `analytics_product_metrics` + `products` → tabela com views/sales/revenue por produto
2. `order_items` JOIN `orders` → para trend (comparar periodo atual vs anterior por product_id)
3. `order_items.selected_color` JOIN `orders` → agrupar por cor
4. `order_items.selected_size` JOIN `orders` → agrupar por tamanho
5. Para cor: buscar hex de `standard_colors` ou `seller_custom_colors` via JOIN
6. `categories` para nomes das categorias

- [ ] **Step 2: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-products.ts
git commit -m "feat(dashboard): hook useDashboardProducts com cor, tamanho e tendencia"
```

---

### Task 11: Componente ProductPerformanceTable + PieCharts + SizeAnalysis

**Files:**
- Create: `src/components/dashboard/ProductPerformanceTable.tsx` + `.module.css`

- [ ] **Step 1: Implementar ProductPerformanceTable**

Componente que inclui internamente:
- Barra de filtros (select categoria + input busca + sort order)
- Tabela com colunas: #, Produto (thumb+nome), Views, Carrinho, Vendas, Receita, Conversao, Tendencia
- Paginacao (5 por pagina)
- Logica de filtro/busca/sort client-side (dados ja vem do hook)

Tendencia: FiTrendingUp (verde), FiMinus (cinza), FiTrendingDown (ambar) conforme spec.

Conversao com cor: >= 3% verde, < poor ambar.

- [ ] **Step 2: Adicionar pie charts e bar chart na mesma secao**

Dentro da secao Produtos na pagina:
- `<ResponsiveContainer>` com Recharts PieChart donut para categorias (conforme spec UI/UX secao 10)
- PieChart donut para cores (com hex real dos produtos)
- Recharts BarChart horizontal para tamanhos (conforme spec UI/UX secao 11)

Layout: tabela em full-width, depois two-col com pie charts, depois bar chart de tamanhos.

- [ ] **Step 3: Integrar na pagina**

- [ ] **Step 4: Commit**

```bash
git add src/components/dashboard/ProductPerformanceTable.tsx src/components/dashboard/ProductPerformanceTable.module.css src/pages/seller/analytics/SellerAnalyticsPro.tsx
git commit -m "feat(dashboard): secao Produtos com tabela, categorias, cores e tamanhos"
```

---

### Task 12: Hook useDashboardCustomers

**Files:**
- Create: `src/hooks/dashboard/use-dashboard-customers.ts`

- [ ] **Step 1: Implementar hook**

Retorna:
```typescript
interface DashboardCustomers {
  // Segmentacao matricial
  segments: {
    key: string;           // 'recent_new', 'distant_loyal', etc.
    name: string;          // 'Novo Ativo', 'Fiel', etc.
    count: number;
    percentage: number;
    color: string;
    justification: string;
    suggestedAction: string;
  }[];
  totalCustomers: number;
  // Metricas complementares
  uniqueCustomersPeriod: number;
  repeatRate: number;      // % com 2+ pedidos
  churnRate: number;       // % que saiu de "Ativo"
  loyalRevenue: number;    // receita de 4+ pedidos
  loyalRevenuePercentage: number;
  cartAbandonment: number;
  cartAbandonmentData: { totalCarts: number; totalSales: number; abandoned: number };
}
```

Query principal: `orders` WHERE seller_id + status sucesso (ALL TIME) → agrupar por user_id → calcular recencia (dias desde ultimo pedido) e frequencia (count).

Classificar cada cliente na matriz conforme SEGMENT_MAP de constants.ts.

Churn reformulado: comparar segmentacao do periodo anterior com atual.

- [ ] **Step 2: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-customers.ts
git commit -m "feat(dashboard): hook useDashboardCustomers com segmentacao matricial"
```

---

### Task 13: Componente CustomerSegmentation — CHECKPOINT 3

**Files:**
- Create: `src/components/dashboard/CustomerSegmentation.tsx` + `.module.css`

- [ ] **Step 1: Implementar componente**

Conforme spec UI/UX secao 12:
- Grid de segment cards (so renderiza segmentos com count > 0)
- Cada card: nome, count, %, justificativa, acao sugerida
- Borda lateral colorida por grupo (verde/ambar/terracota)
- Mini KPIs abaixo: clientes unicos, recorrentes, churn, abandono
- Recharts PieChart donut mostrando proporcao dos segmentos

- [ ] **Step 2: Integrar na pagina**

**CHECKPOINT 3: Pedir ao usuario para revisar Produtos + Clientes.**

- [ ] **Step 3: Commit**

```bash
git add src/components/dashboard/CustomerSegmentation.tsx src/components/dashboard/CustomerSegmentation.module.css src/pages/seller/analytics/SellerAnalyticsPro.tsx
git commit -m "feat(dashboard): secao Clientes com segmentacao matricial"
```

---

## FASE 5: Operacional + Cupons + Comportamento (Tasks 14-17) — CHECKPOINT 4

### Task 14: Hook useDashboardOperations e componente StockAlertList

**Files:**
- Create: `src/hooks/dashboard/use-dashboard-operations.ts`
- Create: `src/components/dashboard/StockAlertList.tsx` + `.module.css`

- [ ] **Step 1: Implementar hook**

Retorna: avaliacao media (90d), cancelamentos (count + %), reembolsos (count + %), produtos ativos, estoque total, valor estoque, aguardando envio, alertas de estoque (produtos com stock <= 3 + alto volume).

- [ ] **Step 2: Implementar StockAlertList**

Conforme spec UI/UX secao 14: lista com dots de severidade, nome, unidades, vendas, botao "Repor" linkando para `/vendedor/estoque`.

- [ ] **Step 3: Integrar na pagina com mini-kpi grid**

- [ ] **Step 4: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-operations.ts src/components/dashboard/StockAlertList.tsx src/components/dashboard/StockAlertList.module.css src/pages/seller/analytics/SellerAnalyticsPro.tsx
git commit -m "feat(dashboard): secao Operacional com alertas de estoque"
```

---

### Task 15: Hook useDashboardCoupons e componente CouponPerformance

**Files:**
- Create: `src/hooks/dashboard/use-dashboard-coupons.ts`
- Create: `src/components/dashboard/CouponPerformance.tsx` + `.module.css`

- [ ] **Step 1: Implementar hook**

Retorna array de cupons ativos com: codigo, tipo, usos/limite, validade, receita gerada, desconto total, ROI, ticket medio com cupom.

Query: `coupons` WHERE seller_id + is_active → para cada cupom, JOIN `coupon_usage` + `orders`.

- [ ] **Step 2: Implementar CouponPerformance**

Conforme spec UI/UX secao 15: cards com codigo dashed, stats, receita, ROI.

- [ ] **Step 3: Integrar na pagina**

- [ ] **Step 4: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-coupons.ts src/components/dashboard/CouponPerformance.tsx src/components/dashboard/CouponPerformance.module.css src/pages/seller/analytics/SellerAnalyticsPro.tsx
git commit -m "feat(dashboard): secao Cupons com ROI"
```

---

### Task 16: Hook useDashboardBehavior e componente PeakDaysChart

**Files:**
- Create: `src/hooks/dashboard/use-dashboard-behavior.ts`
- Create: `src/components/dashboard/PeakDaysChart.tsx` + `.module.css`

- [ ] **Step 1: Implementar hook**

Retorna:
- `peakDays`: array de 7 items (Seg-Dom) com count de eventos por dia da semana
- `hasDeviceData`: boolean (verifica se existem eventos com device_type)
- `deviceData`: { mobile, desktop, tablet } percentuais (quando disponivel)
- `hasTrafficData`: boolean
- `trafficData`: array de { source, percentage } (quando disponivel)

Query horarios: `analytics_events` WHERE seller_id + periodo → agrupar por EXTRACT(dow FROM created_at) client-side.

Query device/traffic: `analytics_events` WHERE event_data->>'device_type' IS NOT NULL → se count > 0, agregar.

- [ ] **Step 2: Implementar PeakDaysChart**

Conforme spec UI/UX secao 13: grid 7 colunas com intensidade de cor. Cada bloco mostra dia + count. Cor interpolada entre #f3f4f6 e #e6a57e.

- [ ] **Step 3: Integrar na pagina**

Secao Comportamento com: PeakDaysChart sempre visivel. Dispositivos e Trafego condicionais (so renderizar se `hasDeviceData`/`hasTrafficData`).

- [ ] **Step 4: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-behavior.ts src/components/dashboard/PeakDaysChart.tsx src/components/dashboard/PeakDaysChart.module.css src/pages/seller/analytics/SellerAnalyticsPro.tsx
git commit -m "feat(dashboard): secao Comportamento com horarios de pico"
```

---

### Task 17: Lazy loading, performance e responsividade final — CHECKPOINT 4

**Files:**
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.tsx`
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.module.css`

- [ ] **Step 1: Implementar lazy loading com IntersectionObserver**

Criar hook interno `useSectionVisibility` que:
- Recebe array de section IDs
- Cria refs para cada secao
- Usa IntersectionObserver (threshold 0.1, rootMargin '200px') para detectar quando cada secao entra no viewport
- Retorna `{ refs, visibleSections }` onde `visibleSections` e um Set
- Cada hook de dados recebe `enabled: visibleSections.has(sectionId)`

Secoes que carregam imediatamente (sem lazy): Visao Geral, Funil.
Secoes lazy: Insights, Produtos, Clientes, Comportamento, Operacional, Cupons.

- [ ] **Step 2: Adicionar skeleton placeholders**

Cada DashboardSection no estado `isLoading` mostra skeleton shimmer conforme spec UI/UX secao 16.

- [ ] **Step 3: Revisar responsividade completa**

Verificar TODOS os breakpoints (375px, 768px, 1024px, 1280px) para:
- KPI grids colapsando corretamente
- Tabela com scroll horizontal no mobile
- Pie charts empilhando em vez de side-by-side
- Mini-nav scrollavel horizontalmente
- Header empilhando controles no mobile
- Funil com labels menores no mobile
- Segment grid colapsando

Ajustar CSS onde necessario.

**CHECKPOINT 4: Pedir ao usuario para revisar tudo + testar no celular.**

- [ ] **Step 4: Commit**

```bash
git add src/pages/seller/analytics/
git commit -m "feat(dashboard): lazy loading, skeletons e responsividade mobile"
```

---

## FASE 6: Tracking Analytics (Task 18)

### Task 18: Sistema de tracking novo

**Files:**
- Create: `src/utils/analytics/session.ts`
- Create: `src/utils/analytics/utm.ts`
- Create: `src/utils/analytics/device.ts`
- Create: `src/utils/analytics/event-queue.ts`
- Create: `src/utils/analytics/init.ts`
- Modify: `src/hooks/analytics/use-analytics.ts` (enriquecer eventos com session/device/utm)

- [ ] **Step 1: Criar session.ts**

Gera/recupera UUID de sessao via `sessionStorage`. Funcoes: `getSessionId()`, `getSessionDurationMs()`.

- [ ] **Step 2: Criar utm.ts**

Captura UTM params da URL no primeiro load, persiste em `sessionStorage`. Funcao: `captureUtmParams()`, `getUtmData()`. Limpa params da URL apos captura.

- [ ] **Step 3: Criar device.ts**

Detecta device type (mobile/desktop/tablet), browser, OS via User-Agent. Funcao: `getDeviceInfo()`. Retorna `{ device_type, browser, os, screen_size }` com screen_size bucketed (small/medium/large).

- [ ] **Step 4: Criar event-queue.ts**

Fila de eventos com batch insert. Funcoes: `enqueueEvent()`, `flush()`, `startFlushTimer()`. Flush a cada 10 eventos ou 30s. `sendBeacon` no page unload.

Cada evento recebe automaticamente: `session_id`, `device_type`, `utm_source/medium/campaign`, `referrer`.

- [ ] **Step 5: Criar init.ts**

Funcao `initAnalytics()` que: gera session, captura UTMs, detecta device, inicia timer, envia `session_start`.

- [ ] **Step 6: Integrar no hook de analytics existente**

Modificar `use-analytics.ts` (o hook que ja envia eventos) para incluir os dados de session/device/utm em todo `event_data` enviado.

- [ ] **Step 7: Commit**

```bash
git add src/utils/analytics/ src/hooks/analytics/use-analytics.ts
git commit -m "feat(tracking): session, UTM, device detection e event batching"
```

---

## FASE 7: Review Final (Task 19) — CHECKPOINT 5

### Task 19: Code review e validacao final

- [ ] **Step 1: Rodar lint**

```bash
npm run lint
```

Corrigir todos os erros.

- [ ] **Step 2: Rodar build**

```bash
npm run build
```

Verificar que nao ha erros de TypeScript.

- [ ] **Step 3: Validacao de dados**

Para cada secao, comparar os numeros exibidos com queries manuais no Supabase:
- KPIs: conferir receita, vendas, conversao contra `orders` table
- Funil: conferir cada estagio contra `analytics_events` counts
- Produtos: conferir ranking contra `analytics_product_metrics`
- Clientes: conferir segmentacao contra `orders` por user_id
- Operacional: conferir estoque contra `product_inventory`
- Cupons: conferir ROI contra `coupon_usage` + `orders`

- [ ] **Step 4: Teste de responsividade**

Verificar em 375px, 768px, 1024px, 1280px que:
- Nenhum conteudo esta cortado ou sobrando
- Scroll horizontal so existe onde esperado (tabela)
- Touch targets >= 44px no mobile
- Mini-nav scrollavel no mobile

- [ ] **Step 5: Review de seguranca**

Verificar:
- Nenhum hook faz INSERT/UPDATE/DELETE sem necessidade (exceto insights resolve)
- Todas as queries filtram por seller_id (RLS ativo)
- Nenhum input de usuario e renderizado sem sanitizacao
- Nenhum `dangerouslySetInnerHTML`
- Tracking nao armazena dados pessoais identificaveis

- [ ] **Step 6: Remover debug logs**

Buscar e remover todos os `console.log` temporarios adicionados durante implementacao.

- [ ] **Step 7: Commit final**

```bash
git add .
git commit -m "feat(dashboard): review final, lint, validacao de dados e seguranca"
```
