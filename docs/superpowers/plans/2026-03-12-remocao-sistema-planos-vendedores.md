# Remoção do Sistema de Planos de Vendedores — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remover o sistema de planos pagos (Free/Plus/Premium) e unificar todos os vendedores em um único modelo gratuito com taxa de 15% e acesso irrestrito a todos os recursos.

**Architecture:** Execução em 2 fases de código (Fase 1: liberar acesso; Fase 2: remover código morto), seguida de uma Fase 3 de migration de banco de dados executada manualmente após os testes passarem em produção. Cada fase é independente e verificável antes de avançar.

**Tech Stack:** React 19, TypeScript, Vitest + React Testing Library, Supabase (PostgreSQL), Vite.

**Spec:** `docs/superpowers/specs/2026-03-12-remocao-sistema-planos-vendedores-design.md`

**Pré-condição (já concluída):** Fase 0 — suite de testes 100% verde (31/31 passando). `npm run test` deve passar antes de qualquer passo abaixo.

---

## Chunk 1: Fase 1 — Liberar Acesso

**Objetivo:** Nenhum vendedor perde funcionalidade. Analytics PRO (Insights) fica disponível para todos. Badge de plano some do dashboard. Zero mudança no banco.

---

### Task 1: Simplificar `use-analytics-access.ts`

**Files:**
- Modify: `src/hooks/analytics/use-analytics-access.ts`
- Create: `src/hooks/analytics/__tests__/use-analytics-access.test.ts`

- [ ] **Step 1.1: Escrever o teste que falha**

Criar o arquivo `src/hooks/analytics/__tests__/use-analytics-access.test.ts`:

```ts
import { renderHook } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { useAnalyticsAccess } from '../use-analytics-access';

vi.mock('@hooks/profile/use-profile', () => ({
  useProfile: () => ({ profile: { user_type: 'SELLER', subscription_plan: 'FREE' }, isLoading: false }),
}));

describe('useAnalyticsAccess', () => {
  it('retorna canAccessAnalyticsPro: true para vendedor com plano FREE', () => {
    const { result } = renderHook(() => useAnalyticsAccess());
    expect(result.current.canAccessAnalyticsPro).toBe(true);
  });

  it('retorna hasProAccess: true independente do plano', () => {
    const { result } = renderHook(() => useAnalyticsAccess());
    expect(result.current.hasProAccess).toBe(true);
  });
});
```

- [ ] **Step 1.2: Rodar o teste para confirmar que falha**

```bash
npx vitest run src/hooks/analytics/__tests__/use-analytics-access.test.ts
```

Esperado: **FAIL** — `canAccessAnalyticsPro` retorna `false` para plano FREE no código atual.

- [ ] **Step 1.3: Simplificar o hook**

Substituir **todo o conteúdo** de `src/hooks/analytics/use-analytics-access.ts` por:

```ts
/**
 * Controle de acesso às funcionalidades de analytics.
 * Todos os sellers têm acesso completo (plano único gratuito).
 * @deprecated Este hook será removido na Fase 2. Consumidores: SellerSidebar, SellerAnalyticsPro.
 */
export const useAnalyticsAccess = () => ({
  hasFreeAccess: false,
  hasPlusAccess: false,
  hasProAccess: true,
  canAccessAnalyticsPro: true,
  userType: null,
  subscriptionPlan: null,
});
```

- [ ] **Step 1.4: Rodar o teste para confirmar que passa**

```bash
npx vitest run src/hooks/analytics/__tests__/use-analytics-access.test.ts
```

Esperado: **PASS** — 2 testes.

- [ ] **Step 1.5: Rodar a suite completa**

```bash
npx vitest run
```

Esperado: todos passando (incluindo os 31 testes existentes).

- [ ] **Step 1.6: Commit**

```bash
git add src/hooks/analytics/use-analytics-access.ts src/hooks/analytics/__tests__/use-analytics-access.test.ts
git commit -m "feat(plans): simplify analytics access — all sellers get full access"
```

---

### Task 2: Remover guard de acesso em `SellerAnalyticsPro.tsx`

**Files:**
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.tsx`

> **Nota sobre testes:** `SellerAnalyticsPro.tsx` importa ~14 SVGs com `?url` (Vite-specific) e componentes com deps profundas, tornando um teste de componente isolado frágil e de baixo valor. A mudança comportamental já está garantida pelo teste do hook em Task 1 (hook sempre retorna `canAccessAnalyticsPro: true`). A verificação aqui é estrutural via grep + build.

- [ ] **Step 2.1: Confirmar que o guard existe antes da mudança**

```bash
grep -n "canAccessAnalyticsPro" src/pages/seller/analytics/SellerAnalyticsPro.tsx
```

Esperado: ver linhas com `useAnalyticsAccess`, o `useEffect` de redirect e o `return null` guard (~4 ocorrências).

- [ ] **Step 2.2: Remover o guard em `SellerAnalyticsPro.tsx`**

Localizar e remover em `src/pages/seller/analytics/SellerAnalyticsPro.tsx`:

1. Remover o import de `useAnalyticsAccess` (linha ~3):
```ts
// REMOVER esta linha:
import { useAnalyticsAccess } from '@hooks/analytics/use-analytics-access';
```

2. Remover a chamada ao hook (linha ~303):
```ts
// REMOVER esta linha:
const { canAccessAnalyticsPro } = useAnalyticsAccess();
```

3. Remover o `useEffect` de redirect (linhas ~341–345):
```ts
// REMOVER este bloco inteiro:
React.useEffect(() => {
  if (!canAccessAnalyticsPro) {
    navigate('/area-do-vendedor');
  }
}, [canAccessAnalyticsPro, navigate]);
```

4. Remover o guard de render (linhas ~451–453):
```ts
// REMOVER este bloco inteiro:
if (!canAccessAnalyticsPro) {
  return null; // Será redirecionado pelo useEffect
}
```

- [ ] **Step 2.3: Verificar estruturalmente que o guard foi removido**

```bash
grep -n "canAccessAnalyticsPro" src/pages/seller/analytics/SellerAnalyticsPro.tsx
```

Esperado: **nenhuma ocorrência**.

- [ ] **Step 2.4: Verificar build TypeScript**

```bash
npx tsc --noEmit
```

Esperado: sem erros.

- [ ] **Step 2.5: Rodar a suite completa**

```bash
npx vitest run
```

Esperado: todos os testes passando.

- [ ] **Step 2.6: Commit**

```bash
git add src/pages/seller/analytics/SellerAnalyticsPro.tsx
git commit -m "feat(plans): remove analytics pro access guard — insights open to all sellers"
```

---

### Task 3: Remover `requiresAnalytics` do `SellerSidebar.tsx`

**Files:**
- Modify: `src/components/layout/SellerSidebar/SellerSidebar.tsx`
- Create: `src/components/layout/SellerSidebar/__tests__/SellerSidebar.insights.test.tsx`

- [ ] **Step 3.1: Escrever o teste que falha**

Criar `src/components/layout/SellerSidebar/__tests__/SellerSidebar.insights.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { SellerSidebar } from '../SellerSidebar';

// Simular seller sem acesso PRO — no código atual "Insights" seria ocultado
vi.mock('@hooks/analytics/use-analytics-access', () => ({
  useAnalyticsAccess: () => ({ canAccessAnalyticsPro: false }),
}));
vi.mock('@lib/supabase', () => ({
  supabase: { auth: { getSession: vi.fn(), signOut: vi.fn() } },
}));
// Vite trata assets PNG como strings em vitest (retorna o nome do arquivo).
// O mock abaixo é defensivo para garantir estabilidade caso o env mude.
vi.mock('@assets/Logos/LOGO_MODIFAY_FINAL.png', () => ({ default: 'logo.png' }));

describe('SellerSidebar — item Insights', () => {
  it('exibe "Insights" mesmo quando canAccessAnalyticsPro é false', () => {
    render(
      <MemoryRouter>
        <SellerSidebar />
      </MemoryRouter>
    );
    expect(screen.getByText('Insights')).toBeInTheDocument();
  });
});
```

- [ ] **Step 3.2: Rodar o teste para confirmar que falha**

```bash
npx vitest run src/components/layout/SellerSidebar/__tests__/SellerSidebar.insights.test.tsx
```

Esperado: **FAIL** — "Insights" não aparece quando `canAccessAnalyticsPro: false`.

- [ ] **Step 3.3: Modificar `SellerSidebar.tsx`**

Em `src/components/layout/SellerSidebar/SellerSidebar.tsx`:

1. Remover o import de `useAnalyticsAccess` (linha ~3):
```ts
// REMOVER:
import { useAnalyticsAccess } from '@hooks/analytics/use-analytics-access';
```

2. Remover a chamada ao hook (linha ~32):
```ts
// REMOVER:
const { canAccessAnalyticsPro } = useAnalyticsAccess();
```

3. No item de Insights no array `menuSections`, remover a propriedade `requiresAnalytics`:
```ts
// ANTES:
{
  id: 'analytics',
  label: 'Insights',
  icon: <FiBarChart2 size={20} />,
  path: '/seller/analytics-pro',
  requiresAnalytics: true
}

// DEPOIS:
{
  id: 'analytics',
  label: 'Insights',
  icon: <FiBarChart2 size={20} />,
  path: '/seller/analytics-pro',
}
```

4. Remover o guard que oculta o item (dentro do `.map`, linha ~231):
```ts
// REMOVER este bloco:
if (item.requiresAnalytics && !canAccessAnalyticsPro) {
  return null;
}
```

- [ ] **Step 3.4: Rodar o teste para confirmar que passa**

```bash
npx vitest run src/components/layout/SellerSidebar/__tests__/SellerSidebar.insights.test.tsx
```

Esperado: **PASS**.

- [ ] **Step 3.5: Rodar a suite completa**

```bash
npx vitest run
```

Esperado: todos passando.

- [ ] **Step 3.6: Commit**

```bash
git add src/components/layout/SellerSidebar/SellerSidebar.tsx src/components/layout/SellerSidebar/__tests__/SellerSidebar.insights.test.tsx
git commit -m "feat(plans): always show Insights in seller sidebar — no plan gate"
```

---

### Task 4: Remover badge de plano do `SellerDashboard.tsx`

**Files:**
- Modify: `src/pages/seller/dashboard/SellerDashboard.tsx`
- Create: `src/pages/__tests__/SellerDashboard.badge.test.tsx`

- [ ] **Step 4.1: Escrever o teste que falha**

Criar `src/pages/__tests__/SellerDashboard.badge.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { SellerDashboard } from '@pages/seller/dashboard/SellerDashboard';

vi.mock('@hooks/seller/use-seller-subscription', () => ({
  useSellerSubscription: () => ({ subscriptionPlan: 'FREE', isLoading: false }),
}));
vi.mock('@hooks/analytics/use-seller-analytics-adapter', () => ({
  useSellerAnalyticsAdapter: () => ({
    stats: null, periodComparison: null, recentOrders: [], top5Products: [], isLoading: false, error: null,
  }),
}));
vi.mock('@components/orders/OrderCard', () => ({
  OrderCard: () => null,
}));

describe('SellerDashboard — badge de plano', () => {
  it('não exibe badge de plano no header', () => {
    render(
      <MemoryRouter>
        <SellerDashboard />
      </MemoryRouter>
    );
    expect(screen.queryByText('Free')).not.toBeInTheDocument();
    expect(screen.queryByText('Plus')).not.toBeInTheDocument();
    expect(screen.queryByText('Pro')).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 4.2: Rodar o teste para confirmar que falha**

```bash
npx vitest run src/pages/__tests__/SellerDashboard.badge.test.tsx
```

Esperado: **FAIL** — badge "Free" aparece no header com o código atual.

- [ ] **Step 4.3: Modificar `SellerDashboard.tsx`**

Em `src/pages/seller/dashboard/SellerDashboard.tsx`:

1. Remover o import de `useSellerSubscription` (linha ~5):
```ts
// REMOVER:
import { useSellerSubscription } from '@hooks/seller/use-seller-subscription';
```

2. Remover a chamada ao hook (linha ~60):
```ts
// REMOVER:
const { subscriptionPlan, isLoading: isLoadingSubscription } = useSellerSubscription();
```

3. Remover toda a função `getCurrentPlanBadge` (linhas ~63–93):
```ts
// REMOVER o bloco inteiro:
const getCurrentPlanBadge = () => {
  // ...
};
```

4. Remover o JSX do badge no header (linhas ~121–125):
```tsx
// REMOVER este bloco:
{getCurrentPlanBadge() && (
  <div className="subscription-badges-container">
    {getCurrentPlanBadge()}
  </div>
)}
```

- [ ] **Step 4.4: Rodar o teste para confirmar que passa**

```bash
npx vitest run src/pages/__tests__/SellerDashboard.badge.test.tsx
```

Esperado: **PASS**.

- [ ] **Step 4.5: Rodar a suite completa**

```bash
npx vitest run
```

Esperado: todos passando.

- [ ] **Step 4.6: Confirmar build TypeScript sem erros**

```bash
npx tsc --noEmit
```

Esperado: sem erros.

- [ ] **Step 4.7: Commit**

```bash
git add src/pages/seller/dashboard/SellerDashboard.tsx src/pages/__tests__/SellerDashboard.badge.test.tsx
git commit -m "feat(plans): remove subscription plan badge from seller dashboard"
```

---

## Chunk 2: Fase 2 — Limpar Código Morto

**Objetivo:** Remover todos os arquivos e referências que existiam exclusivamente para suportar o sistema de planos. O build deve passar sem erros após cada task.

---

### Task 5: Remover rota `/pricing` e constante `PRICING`

**Files:**
- Modify: `src/app/routes/seller.routes.tsx`
- Modify: `src/constants/routes.ts`

- [ ] **Step 5.1: Remover de `src/constants/routes.ts`**

Localizar e remover a linha:
```ts
// REMOVER:
PRICING: '/pricing',
```

- [ ] **Step 5.2: Remover de `src/app/routes/seller.routes.tsx`**

Remover as **3 referências** a `PricingPage` neste arquivo:

1. Lazy import (linhas 42–44):
```ts
// REMOVER:
const PricingPage = lazy(() =>
  import('@pages/pricing/PricingPage').then(m => ({ default: m.PricingPage }))
);
```

2. Rota dentro do componente `SellerRoutes` (linha ~91):
```tsx
// REMOVER:
{sellerRoute('/pricing', PricingPage)}
```

3. Rota dentro do export `sellerRoutes` (linha ~114):
```tsx
// REMOVER:
{sellerRoute('/pricing', PricingPage)}
```

- [ ] **Step 5.3: Verificar build sem erros**

```bash
npx tsc --noEmit
```

Esperado: sem erros relacionados a `PricingPage` ou `PRICING`.

- [ ] **Step 5.4: Rodar testes**

```bash
npx vitest run
```

Esperado: todos passando.

- [ ] **Step 5.5: Commit**

```bash
git add src/app/routes/seller.routes.tsx src/constants/routes.ts
git commit -m "feat(plans): remove /pricing route and PRICING constant"
```

---

### Task 6: Remover item "Planos" do sidebar e limpar `EmailPreviewPage.tsx`

**Files:**
- Modify: `src/components/layout/SellerSidebar/SellerSidebar.tsx`
- Modify: `src/pages/dev/EmailPreviewPage.tsx`

- [ ] **Step 6.1: Remover item "Planos" do `SellerSidebar.tsx`**

Localizar e remover o objeto inteiro do item "Planos" no array `menuSections` (seção "Suporte"):

```ts
// REMOVER este objeto do array:
{
  id: 'pricing',
  label: 'Planos',
  icon: <FiCreditCard size={20} />,
  path: '/pricing'
},
```

Após remoção, o import de `FiCreditCard` ficará sem uso — remover também:
```ts
// REMOVER do import do react-icons/fi:
FiCreditCard,
```

- [ ] **Step 6.2: Limpar `EmailPreviewPage.tsx`**

Em `src/pages/dev/EmailPreviewPage.tsx`, remover as 3 referências a `seller_plan_change`:

1. Linha ~30 — remover `'seller_plan_change'` do array `TEMPLATE_KEYS`:
```ts
// REMOVER esta entrada do array:
'seller_plan_change',
```

2. Linha ~177 — remover o objeto de dados mock correspondente:
```ts
// REMOVER o bloco:
seller_plan_change: {
  // ... (todos os campos do objeto)
},
```

3. Linha ~233 — remover o label no objeto de mapeamento:
```ts
// REMOVER esta entrada:
seller_plan_change: 'Mudança de plano (S14)',
```

- [ ] **Step 6.3: Verificar build**

```bash
npx tsc --noEmit
```

Esperado: sem erros.

- [ ] **Step 6.4: Rodar testes**

```bash
npx vitest run
```

Esperado: todos passando.

- [ ] **Step 6.5: Commit**

```bash
git add src/components/layout/SellerSidebar/SellerSidebar.tsx src/pages/dev/EmailPreviewPage.tsx
git commit -m "feat(plans): remove Planos sidebar item and seller_plan_change email template references"
```

---

### Task 7: Deletar arquivos de subscription hooks

**Files:**
- Delete: `src/hooks/subscription/use-subscription-plans.ts`
- Delete: `src/hooks/subscription/use-subscription-management.ts`
- Delete: `src/hooks/subscription/index.ts`
- Modify: `src/hooks/seller/index.ts`

- [ ] **Step 7.1: Deletar os 3 arquivos de subscription**

```bash
rm src/hooks/subscription/use-subscription-plans.ts
rm src/hooks/subscription/use-subscription-management.ts
rm src/hooks/subscription/index.ts
```

Verificar que o diretório ficou vazio (pode deletar a pasta também):

```bash
rmdir src/hooks/subscription 2>/dev/null || echo "diretório não está vazio"
```

- [ ] **Step 7.2: Remover export de `useSellerSubscription` em `src/hooks/seller/index.ts`**

Localizar e remover estas linhas:
```ts
// REMOVER:
export { useSellerSubscription } from './use-seller-subscription';
// e:
export type { SellerSubscription } from './use-seller-subscription';
```

- [ ] **Step 7.3: Verificar build**

```bash
npx tsc --noEmit
```

Esperado: sem erros. Se aparecer algum import quebrado de `@hooks/subscription`, rastrear e remover.

- [ ] **Step 7.4: Rodar testes**

```bash
npx vitest run
```

Esperado: todos passando.

- [ ] **Step 7.5: Commit**

```bash
git add -A
git commit -m "feat(plans): delete subscription hooks — use-subscription-plans, management, seller-subscription"
```

---

### Task 8: Deletar arquivos restantes de planos

**Files:**
- Delete: `src/hooks/seller/use-seller-subscription.ts`
- Delete: `src/hooks/analytics/use-analytics-access.ts`
- Delete: `src/utils/email/templates/seller-plan-change.ts`
- Modify: `src/utils/email/templates.ts`

- [ ] **Step 8.1: Deletar os 3 arquivos**

```bash
rm src/hooks/seller/use-seller-subscription.ts
rm src/hooks/analytics/use-analytics-access.ts
rm src/utils/email/templates/seller-plan-change.ts
```

- [ ] **Step 8.2: Remover referências a `seller-plan-change` em `src/utils/email/templates.ts`**

Localizar e remover as 2 ocorrências:

1. Import na linha ~178:
```ts
// REMOVER:
import { sellerPlanChangeTemplate } from './templates/seller-plan-change';
```

2. Entrada no objeto `templates` na linha ~206:
```ts
// REMOVER esta linha do objeto templates:
seller_plan_change: sellerPlanChangeTemplate as (data: any) => EmailTemplate,
```

- [ ] **Step 8.3: Verificar build**

```bash
npx tsc --noEmit
```

Esperado: sem erros.

- [ ] **Step 8.4: Rodar testes**

```bash
npx vitest run
```

Esperado: todos passando.

- [ ] **Step 8.5: Commit**

```bash
git add -A
git commit -m "feat(plans): delete use-seller-subscription, use-analytics-access, seller-plan-change template"
```

---

### Task 9: Deletar `PricingPage` e limpar `SellerDashboard.css`

**Files:**
- Delete: `src/pages/pricing/PricingPage.tsx`
- Delete: `src/pages/pricing/PricingPage.css`
- Modify: `src/pages/seller/dashboard/SellerDashboard.css`

- [ ] **Step 9.1: Deletar `PricingPage`**

```bash
rm src/pages/pricing/PricingPage.tsx
rm src/pages/pricing/PricingPage.css
rmdir src/pages/pricing 2>/dev/null || echo "diretório não está vazio"
```

- [ ] **Step 9.2: Remover estilos mortos de `SellerDashboard.css`**

No arquivo `src/pages/seller/dashboard/SellerDashboard.css`, localizar e remover todos os blocos relacionados a subscription badges. Buscar por:
- `.subscription-badge`
- `.subscription-badge-free`
- `.subscription-badge-plus`
- `.subscription-badge-pro`
- `.subscription-badges-container`

Remover todos os blocos CSS que começam com esses seletores.

- [ ] **Step 9.3: Verificar build completo**

```bash
npm run build
```

Esperado: build completo sem erros de TypeScript, imports ou CSS.

- [ ] **Step 9.4: Rodar testes**

```bash
npx vitest run
```

Esperado: todos passando.

- [ ] **Step 9.5: Commit**

```bash
git add -A
git commit -m "feat(plans): delete PricingPage, remove dead subscription CSS from dashboard"
```

---

### Task 10: Atualizar textos do FAQ e Guia do Vendedor

**Files:**
- Modify: `src/data/seller-faq-data.ts`
- Modify: `src/data/seller-guide-data.ts`

- [ ] **Step 10.1: Atualizar `seller-faq-data.ts`**

Localizar a questão com `id: 'plans'` (na seção `id: 'payments-commissions'`) e atualizar a resposta:

```ts
// ANTES:
{
  id: 'plans',
  question: 'Quais são os planos?',
  answer: 'Free: R$0/mês, 15% comissão | Plus: R$49,90/mês, 12% | Pro: R$149,90/mês, 10%.',
},

// DEPOIS:
{
  id: 'plans',
  question: 'Como funciona a comissão da Modify?',
  answer: 'A Modify opera com um único modelo gratuito: sem mensalidade e 15% de comissão por venda. Todos os recursos da plataforma estão incluídos.',
},
```

Localizar também a questão com `id: 'product-limit'` e atualizar:

```ts
// ANTES:
{
  id: 'product-limit',
  question: 'Quantos produtos posso cadastrar?',
  answer: 'Free: 20 | Plus: 50 | Pro: ilimitado.',
},

// DEPOIS:
{
  id: 'product-limit',
  question: 'Quantos produtos posso cadastrar?',
  answer: 'Ilimitado. Não há restrição de quantidade de produtos na Modify.',
},
```

- [ ] **Step 10.2: Atualizar `seller-guide-data.ts`**

Localizar a seção com `id: 'planos-disponiveis'` e atualizar:

```ts
// ANTES:
{
  id: 'planos-disponiveis',
  title: 'Planos disponíveis',
  content: 'Escolha o plano que melhor se adapta ao seu negócio:\n\nFREE - R$ 0/mês:\nComissão: 15% por venda|Até 20 produtos ativos|Dashboard básico\n\nPLUS - R$ 49,90/mês:\nComissão: 12% por venda|Até 50 produtos ativos|Dashboard básico\n\nPRO - R$ 149,90/mês:\nComissão: 10% por venda|Produtos ativos ilimitados|Dashboard com insights avançados\n\nQuer saber todas as funcionalidades? Consulte a página de planos completa.',
  note: '[TIP] Você pode fazer upgrade a qualquer momento. Ao mudar de plano, os dias pagos do plano anterior são somados ao novo.'
},

// DEPOIS:
{
  id: 'modelo-comercial',
  title: 'Modelo comercial',
  content: 'A Modify opera com um único modelo gratuito:\n\nSem mensalidade|Comissão: 15% por venda|Produtos ativos ilimitados|Dashboard com analytics e insights avançados|Cupons e promoções|Destaque em buscas e seções|Suporte incluído',
  note: '[TIP] Não há planos pagos. Todos os recursos estão disponíveis gratuitamente para todos os vendedores.'
},
```

Localizar a seção com `id: 'pagamento-mensalidade'` e atualizar ou remover:

```ts
// ANTES:
{
  id: 'pagamento-mensalidade',
  title: 'Pagamento da mensalidade',
  content: 'Planos PLUS e PRO são cobrados mensalmente via cartão de crédito.'
}

// DEPOIS (substituir por):
{
  id: 'sobre-comissao',
  title: 'Sobre a comissão',
  content: 'A Modify cobra 15% de comissão sobre o valor de cada venda realizada. Não há mensalidade, taxa de setup ou cobranças fixas.'
}
```

- [ ] **Step 10.3: Verificar build**

```bash
npx tsc --noEmit
```

Esperado: sem erros.

- [ ] **Step 10.4: Rodar testes**

```bash
npx vitest run
```

Esperado: todos passando.

- [ ] **Step 10.5: Commit**

```bash
git add src/data/seller-faq-data.ts src/data/seller-guide-data.ts
git commit -m "content(plans): update seller FAQ and guide to reflect single free plan model"
```

---

### Task 11: Verificação final — build + testes completos

- [ ] **Step 11.1: Build de produção completo**

```bash
npm run build
```

Esperado: build sem erros. Output semelhante a:
```
✓ built in X.XXs
dist/index.html                 X kB
...
```

- [ ] **Step 11.2: Suite de testes completa**

```bash
npx vitest run
```

Esperado: **todos os testes passando**. Contar os testes — deve ser mais que 31 (os novos testes das Tasks 1–4 foram adicionados).

- [ ] **Step 11.3: Confirmar que `/pricing` não existe mais**

```bash
grep -r "'/pricing'" src/ --include="*.ts" --include="*.tsx"
```

Esperado: **nenhuma ocorrência**.

- [ ] **Step 11.4: Confirmar que subscription hooks não são mais importados**

```bash
grep -r "subscription" src/ --include="*.ts" --include="*.tsx" -l
```

Esperado: apenas arquivos que mencionam "subscription" em contexto não relacionado a planos (ex: comentários antigos). Nenhum import de `hooks/subscription`.

- [ ] **Step 11.5: Commit final da Fase 2**

```bash
git add -A
git commit -m "feat(plans): complete phase 2 — all dead code removed, build clean"
```

---

## Fase 3 — Migration do Banco (Manual, Executar por Último)

> **⚠️ Esta fase é executada manualmente no Supabase Dashboard após as Fases 1 e 2 estarem em produção e estáveis.**

Ver instruções completas no spec: `docs/superpowers/specs/2026-03-12-remocao-sistema-planos-vendedores-design.md`

Resumo dos passos:
1. Criar tabelas de backup (`_backup_user_subscriptions_20260312`, `_backup_users_plan_20260312`)
2. Cancelar assinaturas ativas e migrar todos os users para FREE
3. Remover triggers e funções DB
4. Aguardar 30 dias, depois dropar tabelas de subscription
5. Dropar coluna `users.subscription_plan`

Critério de conclusão:
- `SELECT COUNT(*) FROM user_subscriptions WHERE status = 'active'` → `0`
- `SELECT DISTINCT subscription_plan FROM users` → apenas `'FREE'`
