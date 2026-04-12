# Dashboard v1 Polish — Responsividade, Onboarding, Freshness & Visual Polish

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar o dashboard do vendedor em uma experiência mobile-first, acolhedora para novos vendedores, com indicador de atualização e micro-interações polidas.

**Architecture:** CSS-only responsive fixes em 11 módulos existentes, novo componente de onboarding condicional, hook para data freshness com React Query, e adição sistemática de focus/hover states + transições de entrada.

**Tech Stack:** React 19, TypeScript, CSS Modules, React Query, Supabase, react-icons/fi

---

## File Structure

### New Files
- `src/components/dashboard/OnboardingChecklist.tsx` — componente de onboarding para vendedores novos
- `src/components/dashboard/OnboardingChecklist.module.css` — estilos do onboarding

### Modified Files
- `src/pages/seller/analytics/SellerAnalyticsPro.tsx` — integrar onboarding + freshness indicator
- `src/pages/seller/analytics/SellerAnalyticsPro.module.css` — responsive fixes + freshness styles
- `src/components/dashboard/InsightCard.module.css` — adicionar breakpoints mobile
- `src/components/dashboard/StockAlertList.module.css` — adicionar breakpoints mobile
- `src/components/dashboard/DashboardSection.module.css` — adicionar breakpoints mobile
- `src/components/dashboard/DashboardChart.module.css` — melhorar breakpoints mobile
- `src/components/dashboard/SectionNav.module.css` — melhorar tap targets + breakpoint 480px
- `src/components/dashboard/CouponPerformance.tsx` — reorganizar layout de dados
- `src/components/dashboard/CouponPerformance.module.css` — hover states + responsive 480px
- `src/components/dashboard/FunnelVisualization.module.css` — breakpoint 480px
- `src/components/dashboard/KpiCard.module.css` — breakpoints mobile + focus states
- `src/components/dashboard/ProductPerformanceTable.module.css` — breakpoint 480px
- `src/components/dashboard/CustomerSegmentation.module.css` — breakpoint 480px
- `src/components/dashboard/PeakDaysChart.module.css` — breakpoint 480px
- `src/hooks/dashboard/use-seller-id.ts` — adicionar slug ao retorno

---

## Phase 1 — Responsividade Mobile (Tasks 1-5)

### Task 1: Breakpoints mobile — componentes sem nenhum breakpoint

**Files:**
- Modify: `src/components/dashboard/InsightCard.module.css`
- Modify: `src/components/dashboard/StockAlertList.module.css`
- Modify: `src/components/dashboard/DashboardSection.module.css`

- [ ] **Step 1: Adicionar breakpoints mobile ao InsightCard.module.css**

Adicionar no final do arquivo:

```css
/* Tablet */
@media (max-width: 768px) {
  .card {
    padding: 14px;
  }

  .actions {
    flex-wrap: wrap;
    gap: 8px;
  }
}

/* Small mobile */
@media (max-width: 480px) {
  .card {
    padding: 12px;
  }

  .title {
    font-size: 12px;
  }

  .desc {
    font-size: 11px;
  }

  .action {
    font-size: 11px;
  }

  .resolveBtn {
    font-size: 10px;
    padding: 3px 8px;
  }
}
```

- [ ] **Step 2: Adicionar breakpoints mobile ao StockAlertList.module.css**

Adicionar no final do arquivo:

```css
/* Mobile */
@media (max-width: 768px) {
  .alert {
    padding: 10px 12px;
    gap: 10px;
  }

  .action {
    font-size: 11px;
  }
}

/* Small mobile */
@media (max-width: 480px) {
  .title {
    font-size: 13px;
  }

  .text {
    font-size: 11px;
  }

  .action {
    font-size: 11px;
  }
}
```

- [ ] **Step 3: Adicionar breakpoints mobile ao DashboardSection.module.css**

Adicionar no final do arquivo:

```css
/* Mobile */
@media (max-width: 768px) {
  .section {
    margin-bottom: 24px;
  }

  .title {
    font-size: 15px;
  }

  .subtitle {
    font-size: 12px;
  }

  .emptyState {
    padding: 24px 16px;
    min-height: 120px;
  }

  .emptyIcon svg {
    width: 32px;
    height: 32px;
  }

  .emptyTitle {
    font-size: 14px;
  }

  .emptyText {
    font-size: 13px;
    max-width: 90%;
  }
}

/* Small mobile */
@media (max-width: 480px) {
  .section {
    margin-bottom: 20px;
  }

  .title {
    font-size: 14px;
  }

  .emptyState {
    padding: 20px 12px;
  }
}
```

- [ ] **Step 4: Testar responsividade visualmente**

Abrir `http://localhost:8080/vendedor/analises?demo` no Chrome DevTools, testar em 768px, 480px e 375px (iPhone SE). Verificar que InsightCard, StockAlertList e DashboardSection ficam legíveis e sem overflow.

- [ ] **Step 5: Commit**

```bash
git add src/components/dashboard/InsightCard.module.css src/components/dashboard/StockAlertList.module.css src/components/dashboard/DashboardSection.module.css
git commit -m "fix(dashboard): add mobile breakpoints to InsightCard, StockAlertList, DashboardSection"
```

---

### Task 2: Breakpoints mobile — componentes com breakpoint 768px incompleto

**Files:**
- Modify: `src/components/dashboard/DashboardChart.module.css`
- Modify: `src/components/dashboard/SectionNav.module.css`
- Modify: `src/components/dashboard/KpiCard.module.css`

- [ ] **Step 1: Melhorar DashboardChart.module.css — adicionar 480px**

Adicionar no final do arquivo, APÓS o breakpoint 768px existente:

```css
/* Small mobile */
@media (max-width: 480px) {
  .card {
    padding: 12px;
  }

  .tabs {
    margin-bottom: 16px;
  }

  .tab {
    padding: 4px 8px;
    font-size: 11px;
  }

  .compareToggle {
    font-size: 11px;
  }
}
```

- [ ] **Step 2: Melhorar SectionNav.module.css — tap targets maiores + 480px**

O breakpoint 768px existente já ajusta padding. Adicionar dentro do `@media (max-width: 768px)` existente e um novo 480px:

No breakpoint 768px existente, adicionar ao `.link`:
```css
@media (max-width: 768px) {
  /* ... regras existentes de .nav ... */

  .link {
    padding: 12px 14px;
    font-size: 12px;
  }
}
```

Adicionar novo breakpoint:
```css
/* Small mobile */
@media (max-width: 480px) {
  .link {
    padding: 10px 10px;
    font-size: 11px;
  }
}
```

- [ ] **Step 3: Melhorar KpiCard.module.css — padding + 480px**

O breakpoint 768px existente já reduz `.value` para 22px. Adicionar padding e novo breakpoint:

No breakpoint 768px existente, adicionar:
```css
@media (max-width: 768px) {
  /* ... regra existente de .value ... */

  .card {
    padding: 16px;
  }
}
```

Adicionar novo breakpoint:
```css
/* Small mobile */
@media (max-width: 480px) {
  .card {
    padding: 12px;
  }

  .value {
    font-size: 18px;
  }

  .label {
    font-size: 11px;
  }

  .trend {
    font-size: 11px;
  }
}
```

- [ ] **Step 4: Testar responsividade no Chrome DevTools**

Verificar em 480px e 375px que:
- DashboardChart tabs não dão overflow (scroll horizontal funciona)
- SectionNav tem tap targets adequados
- KpiCards ficam legíveis em tela pequena

- [ ] **Step 5: Commit**

```bash
git add src/components/dashboard/DashboardChart.module.css src/components/dashboard/SectionNav.module.css src/components/dashboard/KpiCard.module.css
git commit -m "fix(dashboard): improve mobile breakpoints for DashboardChart, SectionNav, KpiCard"
```

---

### Task 3: Breakpoints 480px — componentes com grids complexos

**Files:**
- Modify: `src/components/dashboard/FunnelVisualization.module.css`
- Modify: `src/components/dashboard/ProductPerformanceTable.module.css`
- Modify: `src/components/dashboard/CustomerSegmentation.module.css`
- Modify: `src/components/dashboard/PeakDaysChart.module.css`

- [ ] **Step 1: FunnelVisualization.module.css — adicionar breakpoint 480px**

Adicionar após o breakpoint 768px existente:

```css
/* Small mobile */
@media (max-width: 480px) {
  .container {
    padding: 16px;
  }

  .label {
    width: 60px;
    font-size: 10px;
  }

  .bar {
    height: 28px;
  }

  .barValue {
    font-size: 11px;
  }

  .percentage {
    width: 40px;
    font-size: 11px;
  }

  .rate {
    padding-left: 76px;
    font-size: 10px;
  }
}
```

- [ ] **Step 2: ProductPerformanceTable.module.css — adicionar breakpoint 480px**

Adicionar após o breakpoint 768px existente:

```css
/* Small mobile */
@media (max-width: 480px) {
  .table {
    min-width: 520px;
  }

  .table th {
    padding: 8px;
    font-size: 10px;
  }

  .table td {
    padding: 8px;
    font-size: 12px;
  }

  .productName {
    max-width: 120px;
  }

  .donutWrapper {
    width: 100px;
    height: 100px;
  }

  .donutNumber {
    font-size: 13px;
  }

  .chartTitle {
    font-size: 13px;
  }
}
```

- [ ] **Step 3: CustomerSegmentation.module.css — adicionar breakpoint 480px**

Adicionar após o breakpoint 768px existente:

```css
/* Small mobile */
@media (max-width: 480px) {
  .segmentCount {
    font-size: 16px;
  }

  .miniKpiValue {
    font-size: 16px;
  }

  .miniKpi {
    padding: 12px;
  }

  .donutWrapper {
    width: 100px;
    height: 100px;
  }

  .pieTitle {
    font-size: 13px;
  }
}
```

- [ ] **Step 4: PeakDaysChart.module.css — adicionar breakpoint 480px**

Adicionar após o breakpoint 768px existente:

```css
/* Small mobile */
@media (max-width: 480px) {
  .grid {
    gap: 2px;
  }

  .day {
    padding: 6px 2px;
  }

  .dayLabel {
    font-size: 9px;
  }

  .dayValue {
    font-size: 11px;
  }
}
```

- [ ] **Step 5: Testar responsividade em 480px e 375px**

Abrir `http://localhost:8080/vendedor/analises?demo` e verificar:
- Funnel labels não cortam em 480px
- Tabela de produtos tem scroll horizontal funcional
- Segmentação de clientes legível
- Peak days chart cabe em 375px sem overflow

- [ ] **Step 6: Commit**

```bash
git add src/components/dashboard/FunnelVisualization.module.css src/components/dashboard/ProductPerformanceTable.module.css src/components/dashboard/CustomerSegmentation.module.css src/components/dashboard/PeakDaysChart.module.css
git commit -m "fix(dashboard): add 480px breakpoints for Funnel, Products, Customers, PeakDays"
```

---

### Task 4: Responsividade do header e body principal

**Files:**
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.module.css`

- [ ] **Step 1: Adicionar breakpoint 480px ao SellerAnalyticsPro.module.css**

Adicionar após o breakpoint 768px existente:

```css
/* Small mobile */
@media (max-width: 480px) {
  .header {
    padding: 12px;
  }

  .headerTitle {
    font-size: 18px;
  }

  .headerSubtitle {
    font-size: 12px;
  }

  .periodBtn {
    padding: 5px 10px;
    font-size: 12px;
  }

  .body {
    padding: 12px 8px 32px;
  }

  .kpiGrid {
    gap: 8px;
  }

  .miniKpiGrid {
    grid-template-columns: 1fr;
  }

  .deviceGrid {
    gap: 24px;
  }

  .deviceValue {
    font-size: 20px;
  }

  .trafficLabel {
    flex: 0 0 60px;
    font-size: 11px;
  }
}
```

- [ ] **Step 2: Testar em 375px (iPhone SE)**

Verificar que header, period selector, KPI grid, mini KPI grid e seções de dispositivos/tráfego ficam adequados.

- [ ] **Step 3: Commit**

```bash
git add src/pages/seller/analytics/SellerAnalyticsPro.module.css
git commit -m "fix(dashboard): add 480px breakpoint to main dashboard page"
```

---

### Task 5: Responsividade do CouponPerformance — breakpoint 480px

**Files:**
- Modify: `src/components/dashboard/CouponPerformance.module.css`

- [ ] **Step 1: Adicionar breakpoint 480px**

Adicionar após o breakpoint 768px existente:

```css
/* Small mobile */
@media (max-width: 480px) {
  .card {
    padding: 12px;
    gap: 10px;
  }

  .code {
    font-size: 12px;
    padding: 3px 8px;
  }

  .infoMain {
    font-size: 12px;
  }

  .stats {
    font-size: 11px;
  }

  .roi {
    font-size: 11px;
  }

  .perfValue {
    font-size: 14px;
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/dashboard/CouponPerformance.module.css
git commit -m "fix(dashboard): add 480px breakpoint to CouponPerformance"
```

---

## Phase 2 — Onboarding para Vendedores Novos (Tasks 6-8)

### Task 6: Hook — adicionar slug ao useSellerId

**Files:**
- Modify: `src/hooks/dashboard/use-seller-id.ts`

- [ ] **Step 1: Adicionar slug e hasProducts ao retorno do hook**

Modificar `src/hooks/dashboard/use-seller-id.ts`:

Alterar a interface:
```typescript
interface UseSellerIdResult {
  sellerId: string | null;        // auth user id
  sellerProfileId: string | null; // seller_profiles.id
  slug: string | null;            // store slug for public URL
  hasProducts: boolean | null;    // whether seller has any active products
  isLoading: boolean;
  error: Error | null;
}
```

Alterar a queryFn para buscar slug e product count:
```typescript
queryFn: async () => {
  if (!user?.id) throw new Error('User not authenticated');

  const { data, error } = await supabase
    .from('seller_profiles')
    .select('id, slug')
    .eq('user_id', user.id)
    .single();

  if (error) throw error;

  // Check if seller has any active products
  const { count } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('seller_id', data.id)
    .eq('status', 'active');

  return {
    id: data.id as string,
    slug: (data.slug || '') as string,
    hasProducts: (count ?? 0) > 0,
  };
},
```

Alterar o retorno:
```typescript
return {
  sellerId: user?.id ?? null,
  sellerProfileId: data?.id ?? null,
  slug: data?.slug ?? null,
  hasProducts: data?.hasProducts ?? null,
  isLoading,
  error: error as Error | null,
};
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/dashboard/use-seller-id.ts
git commit -m "feat(dashboard): add slug and hasProducts to useSellerId hook"
```

---

### Task 7: Componente OnboardingChecklist

**Files:**
- Create: `src/components/dashboard/OnboardingChecklist.tsx`
- Create: `src/components/dashboard/OnboardingChecklist.module.css`

- [ ] **Step 1: Criar OnboardingChecklist.tsx**

```tsx
import { FiCheckCircle, FiCircle, FiPackage, FiShare2, FiShoppingBag, FiArrowRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import styles from './OnboardingChecklist.module.css';

interface OnboardingChecklistProps {
  hasProducts: boolean;
  storeUrl: string;       // e.g. "https://www.modifybr.com.br/loja/minha-marca"
  hasSales: boolean;
}

export function OnboardingChecklist({ hasProducts, storeUrl, hasSales }: OnboardingChecklistProps) {
  const steps = [
    {
      id: 'products',
      label: 'Publique seu primeiro produto',
      description: 'Cadastre pelo menos um produto para sua loja ficar visível',
      done: hasProducts,
      icon: <FiPackage />,
      action: hasProducts ? undefined : { to: '/vendedor/produtos/novo', label: 'Cadastrar produto' },
    },
    {
      id: 'share',
      label: 'Compartilhe sua loja',
      description: 'Divulgue o link da sua loja nas redes sociais para atrair visitantes',
      done: false, // always show — it's a continuous action
      icon: <FiShare2 />,
      action: { onClick: () => copyStoreLink(storeUrl), label: 'Copiar link da loja' },
    },
    {
      id: 'sales',
      label: 'Faça sua primeira venda',
      description: 'Quando sua primeira venda for confirmada, seus dados começam a aparecer aqui',
      done: hasSales,
      icon: <FiShoppingBag />,
    },
  ];

  const completedCount = [hasProducts, hasSales].filter(Boolean).length;

  // Hide the whole checklist once all core steps are done
  if (hasProducts && hasSales) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2 className={styles.title}>Primeiros passos</h2>
        <span className={styles.progress}>{completedCount}/2 completos</span>
      </div>
      <p className={styles.subtitle}>
        Complete estes passos para ativar seu dashboard com dados reais
      </p>
      <div className={styles.steps}>
        {steps.map((step) => (
          <div key={step.id} className={`${styles.step} ${step.done ? styles.stepDone : ''}`}>
            <div className={styles.stepIcon}>
              {step.done ? (
                <FiCheckCircle size={20} className={styles.checkDone} />
              ) : (
                <FiCircle size={20} className={styles.checkPending} />
              )}
            </div>
            <div className={styles.stepContent}>
              <div className={styles.stepRow}>
                <div>
                  <span className={styles.stepLabel}>{step.label}</span>
                  <p className={styles.stepDesc}>{step.description}</p>
                </div>
                {step.action && !step.done && (
                  'to' in step.action ? (
                    <Link to={step.action.to} className={styles.stepAction}>
                      {step.action.label} <FiArrowRight size={14} />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className={styles.stepAction}
                      onClick={step.action.onClick}
                    >
                      {step.action.label} <FiArrowRight size={14} />
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className={styles.demoHint}>
        <span>Quer ver como seu dashboard vai ficar?</span>
        <Link to="/vendedor/analises?demo" className={styles.demoLink}>
          Ver preview com dados de exemplo
        </Link>
      </div>
    </div>
  );
}

function copyStoreLink(url: string) {
  navigator.clipboard.writeText(url).then(() => {
    // Simple feedback - could be enhanced with toast later
    const el = document.querySelector('[data-copy-feedback]');
    if (el) {
      el.textContent = 'Link copiado!';
      setTimeout(() => { el.textContent = 'Copiar link da loja'; }, 2000);
    }
  });
}
```

- [ ] **Step 2: Criar OnboardingChecklist.module.css**

```css
.container {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 24px;
  margin-bottom: 32px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.title {
  font-size: 18px;
  font-weight: 700;
  color: #171717;
  margin: 0;
}

.progress {
  font-size: 12px;
  font-weight: 600;
  color: #a3a3a3;
  background: #f3f4f6;
  padding: 4px 10px;
  border-radius: 12px;
}

.subtitle {
  font-size: 13px;
  color: #737373;
  margin: 4px 0 20px;
}

.steps {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.step {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 0;
  border-bottom: 1px solid #f3f4f6;
}

.step:last-child {
  border-bottom: none;
}

.stepDone {
  opacity: 0.6;
}

.stepIcon {
  flex-shrink: 0;
  padding-top: 2px;
}

.checkDone {
  color: #16a34a;
}

.checkPending {
  color: #d4d4d4;
}

.stepContent {
  flex: 1;
  min-width: 0;
}

.stepRow {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.stepLabel {
  font-size: 14px;
  font-weight: 600;
  color: #171717;
}

.stepDesc {
  font-size: 12px;
  color: #737373;
  margin: 2px 0 0;
  line-height: 1.4;
}

.stepAction {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #C28358;
  background: #fdf6f0;
  border: 1px solid #E6A57E;
  border-radius: 8px;
  padding: 8px 14px;
  cursor: pointer;
  text-decoration: none;
  white-space: nowrap;
  transition: all 0.2s;
  flex-shrink: 0;
}

.stepAction:hover {
  background: #faeade;
  color: #a67245;
}

.stepAction:focus-visible {
  outline: 2px solid #E6A57E;
  outline-offset: 2px;
}

.demoHint {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #f3f4f6;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #a3a3a3;
}

.demoLink {
  font-weight: 600;
  color: #7FBFE6;
  text-decoration: none;
}

.demoLink:hover {
  text-decoration: underline;
}

/* Mobile */
@media (max-width: 768px) {
  .container {
    padding: 16px;
    margin-bottom: 24px;
  }

  .title {
    font-size: 16px;
  }

  .stepRow {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .stepAction {
    font-size: 12px;
    padding: 6px 12px;
  }

  .demoHint {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
}

/* Small mobile */
@media (max-width: 480px) {
  .container {
    padding: 14px;
  }

  .stepLabel {
    font-size: 13px;
  }

  .stepDesc {
    font-size: 11px;
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/dashboard/OnboardingChecklist.tsx src/components/dashboard/OnboardingChecklist.module.css
git commit -m "feat(dashboard): create OnboardingChecklist component for new sellers"
```

---

### Task 8: Integrar OnboardingChecklist no SellerAnalyticsPro

**Files:**
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.tsx`

- [ ] **Step 1: Importar e integrar o OnboardingChecklist**

Adicionar import no topo:
```typescript
import { OnboardingChecklist } from '@components/dashboard/OnboardingChecklist';
```

Na função `SellerAnalyticsPro`, extrair slug e hasProducts do hook `useSellerId`. O hook `useSellerId` já é usado indiretamente via os hooks de KPIs. Precisamos chamá-lo diretamente:
```typescript
import { useSellerId } from '@hooks/dashboard/use-seller-id';
```

Dentro do componente, adicionar:
```typescript
const { slug, hasProducts } = useSellerId();
const hasSales = (kpiData?.sales ?? 0) > 0;
const showOnboarding = !isDemo && hasProducts !== null && (!hasProducts || !hasSales);
const storeUrl = slug ? `https://www.modifybr.com.br/loja/${slug}` : '';
```

Dentro do JSX, ANTES do primeiro `<DashboardSection>` (após o `<div className={s.body}>`), adicionar:

```tsx
{showOnboarding && (
  <OnboardingChecklist
    hasProducts={hasProducts ?? false}
    storeUrl={storeUrl}
    hasSales={hasSales}
  />
)}
```

- [ ] **Step 2: Testar com vendedor novo vs vendedor com dados**

- Vendedor novo (sem produtos): deve ver checklist com 0/2 completos
- Vendedor com produtos sem vendas: deve ver checklist com 1/2
- Vendedor com vendas: checklist não aparece
- Demo mode: checklist não aparece

- [ ] **Step 3: Commit**

```bash
git add src/pages/seller/analytics/SellerAnalyticsPro.tsx
git commit -m "feat(dashboard): integrate onboarding checklist for new sellers"
```

---

## Phase 3 — Indicador de Atualização dos Dados (Task 9)

### Task 9: Freshness indicator no header

**Files:**
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.tsx`
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.module.css`

- [ ] **Step 1: Adicionar import e lógica de freshness**

Adicionar import:
```typescript
import { FiRefreshCw } from 'react-icons/fi';
import { useQueryClient } from '@tanstack/react-query';
```

Dentro do componente, adicionar:
```typescript
const queryClient = useQueryClient();
const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
const [isRefreshing, setIsRefreshing] = useState(false);

const handleRefresh = useCallback(async () => {
  setIsRefreshing(true);
  await queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
  await queryClient.invalidateQueries({ queryKey: ['dashboard-chart'] });
  await queryClient.invalidateQueries({ queryKey: ['dashboard-funnel'] });
  await queryClient.invalidateQueries({ queryKey: ['dashboard-insights'] });
  await queryClient.invalidateQueries({ queryKey: ['dashboard-products'] });
  await queryClient.invalidateQueries({ queryKey: ['dashboard-customers'] });
  await queryClient.invalidateQueries({ queryKey: ['dashboard-behavior'] });
  await queryClient.invalidateQueries({ queryKey: ['dashboard-operations'] });
  await queryClient.invalidateQueries({ queryKey: ['dashboard-coupons'] });
  setLastUpdated(new Date());
  setIsRefreshing(false);
}, [queryClient]);

// Format relative time
function formatRelativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  return `há ${diffHours}h`;
}

// Update relative time display every minute
const [, setTick] = useState(0);
useEffect(() => {
  const interval = setInterval(() => setTick((t) => t + 1), 60000);
  return () => clearInterval(interval);
}, []);
```

- [ ] **Step 2: Adicionar freshness indicator no header JSX**

Dentro do `.headerControls`, ANTES do `.periodSelector`, adicionar:

```tsx
<div className={s.freshness}>
  <span className={s.freshnessText}>
    Atualizado {formatRelativeTime(lastUpdated)}
  </span>
  <button
    type="button"
    className={`${s.refreshBtn} ${isRefreshing ? s.refreshing : ''}`}
    onClick={handleRefresh}
    disabled={isRefreshing}
    aria-label="Atualizar dados"
  >
    <FiRefreshCw size={14} />
  </button>
</div>
```

- [ ] **Step 3: Adicionar estilos de freshness**

No `SellerAnalyticsPro.module.css`, adicionar antes dos media queries:

```css
/* Freshness indicator */
.freshness {
  display: flex;
  align-items: center;
  gap: 6px;
}

.freshnessText {
  font-size: 12px;
  color: #a3a3a3;
  white-space: nowrap;
}

.refreshBtn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: 1px solid #e5e7eb;
  background: #fff;
  color: #737373;
  cursor: pointer;
  transition: all 0.2s;
}

.refreshBtn:hover {
  background: #f3f4f6;
  color: #171717;
}

.refreshBtn:focus-visible {
  outline: 2px solid #E6A57E;
  outline-offset: 2px;
}

.refreshing {
  pointer-events: none;
}

.refreshing svg {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
```

Adicionar ao breakpoint 768px existente:
```css
.freshness {
  order: -1;
  width: 100%;
}
```

Adicionar ao breakpoint 480px:
```css
.freshnessText {
  font-size: 11px;
}
```

- [ ] **Step 4: Testar o freshness indicator**

- Deve mostrar "Atualizado agora" ao abrir
- Após 1 minuto deve mostrar "Atualizado há 1 min"
- Botão de refresh deve girar durante o refresh
- Após refresh, deve voltar a "Atualizado agora"

- [ ] **Step 5: Commit**

```bash
git add src/pages/seller/analytics/SellerAnalyticsPro.tsx src/pages/seller/analytics/SellerAnalyticsPro.module.css
git commit -m "feat(dashboard): add data freshness indicator with manual refresh"
```

---

## Phase 4 — Micro-interações e Visual Polish (Tasks 10-12)

### Task 10: Focus states globais para todos os componentes interativos

**Files:**
- Modify: `src/components/dashboard/SectionNav.module.css`
- Modify: `src/components/dashboard/InsightCard.module.css`
- Modify: `src/components/dashboard/DashboardChart.module.css`
- Modify: `src/components/dashboard/KpiCard.module.css`
- Modify: `src/components/dashboard/StockAlertList.module.css`
- Modify: `src/components/dashboard/CouponPerformance.module.css`

- [ ] **Step 1: Adicionar focus-visible a todos os elementos interativos**

**SectionNav.module.css** — adicionar após `.active`:
```css
.link:focus-visible {
  outline: 2px solid #E6A57E;
  outline-offset: -2px;
  border-radius: 4px;
}
```

**InsightCard.module.css** — adicionar após `.action:hover`:
```css
.action:focus-visible {
  outline: 2px solid #E6A57E;
  outline-offset: 2px;
}

.resolveBtn:focus-visible {
  outline: 2px solid #E6A57E;
  outline-offset: 2px;
}
```

**DashboardChart.module.css** — adicionar após `.tabActive`:
```css
.tab:focus-visible {
  outline: 2px solid #E6A57E;
  outline-offset: -2px;
  border-radius: 4px;
}
```

**KpiCard.module.css** — adicionar após `.card:hover`:
```css
.card:focus-visible {
  outline: 2px solid #E6A57E;
  outline-offset: 2px;
}
```

**StockAlertList.module.css** — adicionar após `.action:hover`:
```css
.action:focus-visible {
  outline: 2px solid #E6A57E;
  outline-offset: 2px;
}
```

**CouponPerformance.module.css** — não há elementos interativos (somente display), pular.

- [ ] **Step 2: Commit**

```bash
git add src/components/dashboard/SectionNav.module.css src/components/dashboard/InsightCard.module.css src/components/dashboard/DashboardChart.module.css src/components/dashboard/KpiCard.module.css src/components/dashboard/StockAlertList.module.css
git commit -m "fix(dashboard): add focus-visible states to all interactive elements"
```

---

### Task 11: Hover states e transições para componentes que não têm

**Files:**
- Modify: `src/components/dashboard/CouponPerformance.module.css`
- Modify: `src/components/dashboard/FunnelVisualization.module.css`

- [ ] **Step 1: Adicionar hover state ao CouponPerformance**

Após `.card` existente, adicionar:
```css
.card {
  /* ... estilos existentes ... */
  transition: all 0.2s;
}

.card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}
```

(Nota: adicionar `transition: all 0.2s;` na regra `.card` existente e a nova regra `.card:hover` logo abaixo)

- [ ] **Step 2: Adicionar hover sutil às barras do funil**

No FunnelVisualization.module.css, adicionar após `.step`:
```css
.step {
  /* ... estilos existentes ... */
  transition: background 0.2s;
}

.step:hover {
  background: #fafafa;
}
```

(Nota: adicionar `transition: background 0.2s;` à regra `.step` existente)

- [ ] **Step 3: Commit**

```bash
git add src/components/dashboard/CouponPerformance.module.css src/components/dashboard/FunnelVisualization.module.css
git commit -m "fix(dashboard): add hover states to CouponPerformance and FunnelVisualization"
```

---

### Task 12: Transições de entrada ao lazy-load (fade-in nas seções)

**Files:**
- Modify: `src/components/dashboard/DashboardSection.module.css`

- [ ] **Step 1: Adicionar animação de fade-in-up**

Adicionar ao final do `DashboardSection.module.css` (antes dos media queries):

```css
/* Fade-in animation for sections */
@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.section {
  animation: fadeInUp 0.4s ease-out;
}
```

(Nota: como `.section` já tem `margin-bottom: 32px`, precisamos adicionar `animation` à regra existente)

- [ ] **Step 2: Testar as animações**

Scroll down no dashboard — cada seção deve fazer um fade-in suave ao aparecer. A animação deve ser sutil e não atrapalhar a experiência.

- [ ] **Step 3: Commit**

```bash
git add src/components/dashboard/DashboardSection.module.css
git commit -m "fix(dashboard): add fade-in-up animation to dashboard sections"
```

---

## Phase 5 — Melhoria do Display de Cupons (Task 13)

### Task 13: Reorganizar layout do CouponPerformance

**Files:**
- Modify: `src/components/dashboard/CouponPerformance.tsx`
- Modify: `src/components/dashboard/CouponPerformance.module.css`

O layout atual mostra as métricas de cupom (desconto dado, ROI, ticket médio) numa única linha de texto com pipes (|) separando. Vamos reorganizar em mini-cards com labels claras.

- [ ] **Step 1: Reescrever o JSX do CouponPerformance**

Substituir o conteúdo de `CouponPerformance.tsx`:

```tsx
import { formatCurrency } from '@utils/formatters';
import type { CouponData } from '@hooks/dashboard/use-dashboard-coupons';
import styles from './CouponPerformance.module.css';

interface CouponPerformanceProps {
  coupons: CouponData[];
}

function formatDiscountLabel(type: string, value: number): string {
  if (type === 'percentage') return `${value}% de desconto`;
  if (type === 'fixed') return `${formatCurrency(value)} de desconto`;
  if (type === 'free_shipping') return 'Frete grátis';
  return `${value} desconto`;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return 'Sem validade';
  const d = new Date(dateStr);
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
}

function formatUsage(current: number, limit: number | null): string {
  if (limit === null) return `${current} usos`;
  return `${current}/${limit}`;
}

export function CouponPerformance({ coupons }: CouponPerformanceProps) {
  if (coupons.length === 0) return null;

  return (
    <div className={styles.list}>
      {coupons.map((coupon) => (
        <div key={coupon.id} className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.code}>{coupon.code}</span>
            <span className={styles.discount}>
              {formatDiscountLabel(coupon.discountType, coupon.discountValue)}
            </span>
          </div>
          <div className={styles.metrics}>
            <div className={styles.metric}>
              <span className={styles.metricValue}>{formatCurrency(coupon.revenue)}</span>
              <span className={styles.metricLabel}>Receita gerada</span>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricValue}>{coupon.roi.toFixed(1)}x</span>
              <span className={styles.metricLabel}>ROI</span>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricValue}>{formatCurrency(coupon.avgTicket)}</span>
              <span className={styles.metricLabel}>Ticket médio</span>
            </div>
            <div className={styles.metric}>
              <span className={styles.metricValue}>{formatUsage(coupon.currentUses, coupon.usageLimit)}</span>
              <span className={styles.metricLabel}>Usos</span>
            </div>
          </div>
          <div className={styles.cardFooter}>
            <span className={styles.footerItem}>
              Desconto dado: {formatCurrency(coupon.totalDiscount)}
            </span>
            <span className={styles.footerItem}>
              Validade: {formatDate(coupon.validUntil)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Reescrever o CSS do CouponPerformance**

Substituir o conteúdo de `CouponPerformance.module.css`:

```css
.list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.card {
  background: #fff;
  border-radius: 10px;
  padding: 16px;
  border: 1px solid #e5e7eb;
  transition: all 0.2s;
}

.card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

/* Card header: code + discount label */
.cardHeader {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.code {
  font-family: 'Courier New', monospace;
  font-size: 13px;
  font-weight: 700;
  color: #C28358;
  background: #fdf6f0;
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px dashed #E6A57E;
  white-space: nowrap;
}

.discount {
  font-size: 13px;
  font-weight: 500;
  color: #525252;
}

/* Metrics grid */
.metrics {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 12px;
}

.metric {
  text-align: center;
  padding: 10px 4px;
  background: #fafafa;
  border-radius: 8px;
}

.metricValue {
  font-size: 15px;
  font-weight: 700;
  color: #171717;
  display: block;
}

.metricLabel {
  font-size: 11px;
  color: #a3a3a3;
  display: block;
  margin-top: 2px;
}

/* Card footer: secondary info */
.cardFooter {
  display: flex;
  gap: 16px;
  padding-top: 10px;
  border-top: 1px solid #f3f4f6;
}

.footerItem {
  font-size: 12px;
  color: #737373;
}

/* Tablet */
@media (max-width: 768px) {
  .metrics {
    grid-template-columns: repeat(2, 1fr);
  }

  .cardFooter {
    flex-direction: column;
    gap: 4px;
  }
}

/* Small mobile */
@media (max-width: 480px) {
  .card {
    padding: 12px;
  }

  .code {
    font-size: 12px;
    padding: 3px 8px;
  }

  .discount {
    font-size: 12px;
  }

  .metricValue {
    font-size: 14px;
  }

  .metricLabel {
    font-size: 10px;
  }

  .footerItem {
    font-size: 11px;
  }
}
```

- [ ] **Step 3: Testar no demo mode**

Verificar em `http://localhost:8080/vendedor/analises?demo` que:
- Cupons mostram as 4 métricas em grid
- Grid colapsa para 2 colunas em 768px
- Footer mostra desconto dado e validade
- Layout funciona bem em 480px e 375px

- [ ] **Step 4: Commit**

```bash
git add src/components/dashboard/CouponPerformance.tsx src/components/dashboard/CouponPerformance.module.css
git commit -m "feat(dashboard): redesign CouponPerformance with organized metrics grid"
```

---

## Review Checkpoints

**After Phase 1 (Tasks 1-5):** Testar todos os componentes em 768px, 480px e 375px no Chrome DevTools. Verificar que nada quebra ou dá overflow.

**After Phase 2 (Tasks 6-8):** Testar com a conta de um vendedor novo (sem produtos) e um vendedor com produtos. Verificar que o onboarding aparece/desaparece corretamente.

**After Phase 3 (Task 9):** Verificar que o freshness indicator atualiza o tempo corretamente e que o botão de refresh funciona.

**After Phase 4 (Tasks 10-12):** Navegar pelo dashboard com Tab (teclado) para verificar focus rings. Scroll para ver fade-in das seções.

**After Phase 5 (Task 13):** Comparar visual do CouponPerformance antes/depois. Verificar que todas as informações continuam visíveis e bem organizadas.
