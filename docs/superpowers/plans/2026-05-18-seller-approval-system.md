# Sistema de Aceite de Vendedores — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar curadoria manual de vendedores ao marketplace Modify: sellers cadastram e logam normalmente, mas produtos só aparecem publicamente após admin aprovar a loja.

**Architecture:** Defesa primária em RLS no Supabase (`products` + `seller_profiles` + `coupons`), com `seller_approved` denormalizado em products via triggers para performance. View canônica `seller_profiles_visible` para listings. Estados `pending → approved | rejected` em `seller_profiles.approval_status`. UI no admin (`AdminSellersPage`) com fila de pendentes + email best-effort para `contato@modifybr.com` em cada novo signup.

**Tech Stack:** Supabase (PostgreSQL + RLS + Edge Functions Deno), React 19, TypeScript, Vite, React Query, Vitest, pt-BR UI.

**Spec:** `docs/superpowers/specs/2026-05-18-seller-approval-system-design.md`

**Project ID Supabase (prod):** `ubbihsxoyvkprmtaqile`

---

## Fases de deploy

| Fase | O que entrega | Pode ir sozinha em prod? |
|---|---|---|
| 1. Migration | Schema + RLS + grandfather aplicados | Sim (sem código novo, mas RLS já bloqueia produtos de pending) |
| 2. Tipos + hooks de checkout | Bloqueios em checkout/cupom | Sim, depende Fase 1 |
| 3. UX do seller pendente | Banner + wizard + MyProducts | Sim, depende Fase 1+2 |
| 4. Admin moderação UI | Abas pendentes/rejeitadas + mutations | Sim, depende Fase 1 |
| 5. Edge Functions | notify-admin + filtros em campaign emails + NS OAuth | Sim, depende Fase 1 |
| 6. Sitemap + smoke | Sitemap filtra + verificação final | Última |

**Ordem de deploy total:** Fase 1 (migration) → wait → Fase 2/3/4/5/6 (código + edge functions) num único deploy.

---

## Fase 1 — Migration (schema + triggers + RLS + grandfather)

### Task 1: Criar arquivo de migration com schema e índices

**Files:**
- Create: `supabase/migrations/20260519000000_seller_approval_system.sql`

- [ ] **Step 1: Criar o arquivo com PARTE 1 (schema + índices)**

```sql
-- ============================================================
-- Sistema de Aceite de Vendedores (curadoria manual)
-- Spec: docs/superpowers/specs/2026-05-18-seller-approval-system-design.md
-- ============================================================

-- PARTE 1: Schema -----------------------------------------------

ALTER TABLE public.seller_profiles
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending','approved','rejected')),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID NULL REFERENCES public.users(id),
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT NULL;

COMMENT ON COLUMN public.seller_profiles.approval_status IS
  'Curadoria: pending (default) → approved | rejected. Para suspender approved use is_active=false.';

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS seller_approved BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.products.seller_approved IS
  'Denormalizado de seller_profiles.approval_status. Mantido por trigger.';

-- Index parcial para a fila pendente (set pequeno)
CREATE INDEX IF NOT EXISTS idx_seller_profiles_pending
  ON public.seller_profiles(created_at DESC)
  WHERE approval_status = 'pending';

-- Index para defesa RLS em products
CREATE INDEX IF NOT EXISTS idx_products_seller_approved_active
  ON public.products(seller_approved, status)
  WHERE status = 'ACTIVE';
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260519000000_seller_approval_system.sql
git commit -m "feat(db): add approval_status columns and indexes to seller_profiles/products"
```

---

### Task 2: Adicionar triggers de sincronização e validação

**Files:**
- Modify: `supabase/migrations/20260519000000_seller_approval_system.sql`

- [ ] **Step 1: Apender PARTE 2 ao arquivo**

```sql

-- PARTE 2: Triggers --------------------------------------------

-- (a) Propaga mudanças de approval_status para products.seller_approved
CREATE OR REPLACE FUNCTION public.sync_products_seller_approved()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.approval_status IS DISTINCT FROM NEW.approval_status THEN
    UPDATE public.products
       SET seller_approved = (NEW.approval_status = 'approved')
     WHERE seller_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_products_seller_approved ON public.seller_profiles;
CREATE TRIGGER trg_sync_products_seller_approved
AFTER UPDATE OF approval_status ON public.seller_profiles
FOR EACH ROW EXECUTE FUNCTION public.sync_products_seller_approved();

-- (b) Força is_accepting_orders=false em pending/rejected
CREATE OR REPLACE FUNCTION public.enforce_seller_accepting_orders()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.approval_status IN ('pending','rejected') THEN
    NEW.is_accepting_orders := false;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enforce_seller_accepting_orders ON public.seller_profiles;
CREATE TRIGGER trg_enforce_seller_accepting_orders
BEFORE INSERT OR UPDATE OF approval_status, is_accepting_orders ON public.seller_profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_seller_accepting_orders();

-- (c) products INSERT: espelha seller_approved da seller_profile
CREATE OR REPLACE FUNCTION public.products_inherit_seller_approved()
RETURNS TRIGGER AS $$
BEGIN
  SELECT (approval_status = 'approved')
    INTO NEW.seller_approved
    FROM public.seller_profiles
   WHERE id = NEW.seller_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_products_inherit_seller_approved ON public.products;
CREATE TRIGGER trg_products_inherit_seller_approved
BEFORE INSERT ON public.products
FOR EACH ROW EXECUTE FUNCTION public.products_inherit_seller_approved();

-- (d) Valida transições de approval_status
CREATE OR REPLACE FUNCTION public.validate_approval_transition()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.approval_status = 'approved' AND NEW.approval_status <> 'approved' THEN
    RAISE EXCEPTION 'approval_status: nao e permitido sair de approved. Para suspender use is_active=false.';
  END IF;
  IF NEW.approval_status = 'approved' AND OLD.approval_status <> 'approved' THEN
    NEW.approved_at := NOW();
    NEW.rejected_at := NULL;
    -- Libera vendas ao aprovar (trigger (b) forca false enquanto pending/rejected).
    NEW.is_accepting_orders := true;
  END IF;
  IF NEW.approval_status = 'rejected' AND OLD.approval_status <> 'rejected' THEN
    NEW.rejected_at := NOW();
  END IF;
  IF NEW.approval_status = 'pending' AND OLD.approval_status = 'rejected' THEN
    NEW.rejected_at := NULL;
    NEW.rejection_reason := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_approval_transition ON public.seller_profiles;
CREATE TRIGGER trg_validate_approval_transition
BEFORE UPDATE OF approval_status ON public.seller_profiles
FOR EACH ROW EXECUTE FUNCTION public.validate_approval_transition();
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260519000000_seller_approval_system.sql
git commit -m "feat(db): add triggers for seller approval transitions and product sync"
```

---

### Task 3: Adicionar grandfather + view canônica

**Files:**
- Modify: `supabase/migrations/20260519000000_seller_approval_system.sql`

- [ ] **Step 1: Apender PARTE 3 e PARTE 4**

```sql

-- PARTE 3: Grandfather -----------------------------------------

-- Aprova todas as lojas existentes com brand_name preenchido.
-- Decisao do dono em 2026-05-18: grandfather permissivo (10 sellers no banco).
UPDATE public.seller_profiles
   SET approval_status = 'approved',
       approved_at     = COALESCE(created_at, NOW()),
       is_accepting_orders = true
 WHERE approval_status = 'pending'
   AND brand_name IS NOT NULL;

UPDATE public.products
   SET seller_approved = true
 WHERE seller_id IN (
   SELECT id FROM public.seller_profiles WHERE approval_status = 'approved'
 );

-- PARTE 4: View canonica ---------------------------------------

DROP VIEW IF EXISTS public.seller_profiles_visible;
CREATE VIEW public.seller_profiles_visible
  WITH (security_invoker = on) AS
SELECT * FROM public.seller_profiles
 WHERE approval_status = 'approved'
   AND is_active = true;

COMMENT ON VIEW public.seller_profiles_visible IS
  'View canonica para listings publicos. Combina approval_status=approved e is_active=true.';
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260519000000_seller_approval_system.sql
git commit -m "feat(db): grandfather existing sellers and add seller_profiles_visible view"
```

---

### Task 4: Adicionar RLS policies (products, seller_profiles, coupons)

**Files:**
- Modify: `supabase/migrations/20260519000000_seller_approval_system.sql`

- [ ] **Step 1: Apender PARTE 5-7**

```sql

-- PARTE 5: RLS products ---------------------------------------

-- SELECT publico: produto ACTIVE so visivel se seller_approved
DROP POLICY IF EXISTS products_select_policy ON public.products;
CREATE POLICY products_select_policy ON public.products
  FOR SELECT
  USING (
    (status = 'ACTIVE' AND seller_approved = true)
    OR EXISTS (
      SELECT 1 FROM public.seller_profiles sp
       WHERE sp.id = seller_id AND sp.user_id = auth.uid()
    )
    OR public.is_admin()
  );

-- UPDATE: bloqueia status=ACTIVE se seller nao aprovado
DROP POLICY IF EXISTS products_update_policy ON public.products;
CREATE POLICY products_update_policy ON public.products
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.seller_profiles sp
       WHERE sp.id = seller_id AND sp.user_id = auth.uid()
    )
    OR public.is_admin()
  )
  WITH CHECK (
    status <> 'ACTIVE'
    OR EXISTS (
      SELECT 1 FROM public.seller_profiles sp
       WHERE sp.id = seller_id AND sp.approval_status = 'approved'
    )
    OR public.is_admin()
  );

-- PARTE 6: RLS seller_profiles --------------------------------

-- Substitui select_public_seller_profiles (atual: so is_active=true)
DROP POLICY IF EXISTS select_public_seller_profiles ON public.seller_profiles;
CREATE POLICY select_public_seller_profiles ON public.seller_profiles
  FOR SELECT
  USING (
    (approval_status = 'approved' AND is_active = true)
    OR auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.orders o
       WHERE o.user_id = auth.uid() AND o.seller_id = seller_profiles.id
    )
    OR public.is_admin()
  );

-- PARTE 7: RLS coupons (defesa em profundidade) ---------------

DROP POLICY IF EXISTS seller_create_own_coupons ON public.coupons;
CREATE POLICY seller_create_own_coupons ON public.coupons
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.seller_profiles sp
       WHERE sp.id = seller_id
         AND sp.user_id = auth.uid()
         AND sp.approval_status = 'approved'
    )
  );
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260519000000_seller_approval_system.sql
git commit -m "feat(db): RLS policies for products, seller_profiles and coupons gating on approval_status"
```

---

### Task 5: Aplicar a migration em produção via Supabase MCP

**Files:**
- Read: `supabase/migrations/20260519000000_seller_approval_system.sql`

- [ ] **Step 1: Confirmar com o usuário antes de aplicar (regra do projeto: nunca modificar dados sem confirmação explícita)**

Mensagem para o usuário: "Pronto para aplicar a migration em prod (`ubbihsxoyvkprmtaqile`). Vai criar 5 colunas, 4 triggers, 1 view, atualizar 4 policies e dar grandfather em ~10 sellers + ~79 produtos. Confirma?"

- [ ] **Step 2: Aplicar via MCP**

Usar `mcp__supabase__execute_sql` colando o SQL completo do arquivo (ou usar `mcp__supabase__apply_migration` se disponível).

- [ ] **Step 3: Verificar grandfather rodou correto**

```sql
SELECT approval_status, COUNT(*) FROM public.seller_profiles GROUP BY 1;
-- esperado: approved=10, pending=0 (todos os 10 tem brand_name)

SELECT seller_approved, COUNT(*) FROM public.products GROUP BY 1;
-- esperado: true=N (todos produtos de sellers aprovados)
```

Rodar via `mcp__supabase__execute_sql`. Se contagem não bater, NÃO seguir — investigar.

- [ ] **Step 4: Rodar advisors de segurança**

```bash
# Via MCP: mcp__supabase__get_advisors type=security
# E mcp__supabase__get_advisors type=performance
```

Esperado: zero warnings novos. Se houver, anotar e revisar antes do deploy do código.

- [ ] **Step 5: Commit (sem mudanças, mas marca milestone)**

Não há mudanças locais. Apenas reportar status para o usuário: "Migration aplicada. Grandfather aprovou 10 sellers. Zero advisors novos. Pode prosseguir para Fase 2."

---

## Fase 2 — Tipos + Hooks de checkout

### Task 6: Atualizar tipo `SellerProfile`

**Files:**
- Modify: `src/hooks/seller/use-seller-profile.ts` (interface `SellerProfile` definido inline na linha 5; `src/types/seller/seller.types.ts` existe mas é placeholder vazio — manter inline pra evitar refator de imports)

- [ ] **Step 1: Adicionar campos no interface**

Em `src/hooks/seller/use-seller-profile.ts:5`, adicionar ao final do interface `SellerProfile`:

```ts
approval_status: 'pending' | 'approved' | 'rejected';
approved_at: string | null;
rejected_at: string | null;
reviewed_by: string | null;
rejection_reason: string | null;
```

- [ ] **Step 2: Rodar typecheck**

```bash
npx tsc --noEmit
```

Esperado: zero erros (campos são adicionais, todos `string | null`, não quebram consumers existentes).

- [ ] **Step 3: Commit**

```bash
git add src/hooks/seller/use-seller-profile.ts
git commit -m "feat(types): add approval fields to SellerProfile"
```

---

### Task 7: `useCreateOrder` bloqueia seller não aprovado

**Files:**
- Test: `src/hooks/checkout/__tests__/useCreateOrder.approval.test.ts`
- Modify: `src/hooks/checkout/useCreateOrder.ts` (linhas 52-62 — onde já busca `seller_profiles`)

- [ ] **Step 1: Escrever teste falho**

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCreateOrder } from '../useCreateOrder';

const mockSingle = vi.fn();
vi.mock('@lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({ single: mockSingle }),
          single: mockSingle,
        }),
      }),
    }),
    auth: { getUser: vi.fn(() => Promise.resolve({ data: { user: { id: 'u1' } } })) },
  },
}));

vi.mock('@hooks/auth/use-auth-supabase', () => ({
  useAuthSupabase: () => ({ user: { id: 'u1' } }),
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe('useCreateOrder approval gate', () => {
  beforeEach(() => mockSingle.mockReset());

  it('rejects order when seller is pending', async () => {
    mockSingle.mockResolvedValueOnce({
      data: { id: 's1', approval_status: 'pending' },
      error: null,
    });
    const { result } = renderHook(() => useCreateOrder(), { wrapper });
    await expect(result.current.mutateAsync({ sellerId: 's1', items: [] } as any))
      .rejects.toThrow(/não está disponível/i);
  });
});
```

- [ ] **Step 2: Rodar — esperar falhar**

```bash
npx vitest run src/hooks/checkout/__tests__/useCreateOrder.approval.test.ts
```

Esperado: FAIL (hook ainda não checa approval_status).

- [ ] **Step 3: Editar `useCreateOrder.ts` — adicionar filtro e check**

Localizar o trecho `.from('seller_profiles').select(...).eq('id', sellerId)`. Substituir o `select` por incluir `approval_status` e adicionar validação após retorno:

```ts
const { data: sellerProfile, error: sellerError } = await supabase
  .from('seller_profiles')
  .select('id, approval_status')
  .eq('id', sellerId)
  .single();

if (sellerError || !sellerProfile) {
  throw new Error('Loja não encontrada. Tente novamente.');
}
if (sellerProfile.approval_status !== 'approved') {
  throw new Error('Esta loja não está disponível para pedidos no momento.');
}
```

- [ ] **Step 4: Rodar — esperar passar**

```bash
npx vitest run src/hooks/checkout/__tests__/useCreateOrder.approval.test.ts
```

Esperado: PASS.

- [ ] **Step 5: Rodar suite de checkout — sem regressão**

```bash
npx vitest run src/hooks/checkout/
```

- [ ] **Step 6: Commit**

```bash
git add src/hooks/checkout/useCreateOrder.ts src/hooks/checkout/__tests__/useCreateOrder.approval.test.ts
git commit -m "feat(checkout): block order creation for non-approved sellers"
```

---

### Task 8: `useValidateCoupon` bloqueia seller não aprovado

**Files:**
- Test: `src/hooks/checkout/__tests__/useValidateCoupon.test.ts` (atualizar)
- Modify: `src/hooks/checkout/useValidateCoupon.ts:76`

- [ ] **Step 1: Adicionar teste no arquivo existente**

```ts
it('rejects coupon when seller not approved', async () => {
  // Setup: mock retorna seller com approval_status='pending'
  // Expect: validateCoupon retorna inválido / throw
  // Mensagem genérica em pt-BR: "Cupom inválido."
});
```

(Adaptar à estrutura de mocks existente do arquivo.)

- [ ] **Step 2: Rodar — falhar**

```bash
npx vitest run src/hooks/checkout/__tests__/useValidateCoupon.test.ts
```

- [ ] **Step 3: Editar `useValidateCoupon.ts` linha 76**

Localizar query a `seller_profiles`. Adicionar `approval_status` no select e check:

```ts
const { data: seller } = await supabase
  .from('seller_profiles')
  .select('brand_name, approval_status')
  .eq('id', sellerId)
  .single();

if (!seller || seller.approval_status !== 'approved') {
  return { valid: false, error: 'Cupom inválido.' };
}
```

(Não revelar motivo real ao usuário.)

- [ ] **Step 4: Rodar — passar**

```bash
npx vitest run src/hooks/checkout/__tests__/useValidateCoupon.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/hooks/checkout/useValidateCoupon.ts src/hooks/checkout/__tests__/useValidateCoupon.test.ts
git commit -m "feat(checkout): coupon validation gated by seller approval"
```

---

### Task 9: Migrar hooks de listing para `seller_profiles_visible`

**Files:**
- Modify: `src/hooks/homepage/use-homepage-stores.ts:47` (`from('seller_profiles')`)
- Modify: `src/hooks/homepage/use-explore-stores.ts`
- Modify: `src/hooks/store/use-public-store.ts`
- Modify: `src/hooks/search/use-search-autocomplete.ts` (apenas onde seleciona seller_profiles)

- [ ] **Step 1: `use-homepage-stores.ts`**

Trocar `.from('seller_profiles')` por `.from('seller_profiles_visible')`. Remover linha redundante `.eq('is_active', true)` (a view já filtra). Mantém demais filtros.

- [ ] **Step 2: `use-explore-stores.ts`**

Idem. Verificar via `grep -n "from('seller_profiles')" src/hooks/homepage/use-explore-stores.ts` e trocar.

- [ ] **Step 3: `use-public-store.ts`**

Idem. Onde está `.eq('is_active', true)`, remover (a view já filtra).

- [ ] **Step 4: `use-search-autocomplete.ts`**

`grep -n "from('seller_profiles')" src/hooks/search/use-search-autocomplete.ts` — para cada hit que lista sellers publicamente, trocar pela view.

- [ ] **Step 5: Verificar tests não regridem**

```bash
npx vitest run src/hooks/homepage/ src/hooks/store/ src/hooks/search/
npm run lint
npx tsc --noEmit
```

- [ ] **Step 6: Testar visualmente no dev server**

```bash
npm run dev
```

Abrir http://localhost:8080, verificar:
- Homepage carrega lojas (10 lojas approved devem aparecer)
- Página de loja individual abre por slug
- Busca/autocomplete retorna sellers

Documentar OK ou anotar regressão. Se regressão, NÃO commitar — debugar.

- [ ] **Step 7: Commit**

```bash
git add src/hooks/homepage/use-homepage-stores.ts src/hooks/homepage/use-explore-stores.ts src/hooks/store/use-public-store.ts src/hooks/search/use-search-autocomplete.ts
git commit -m "feat(listings): use seller_profiles_visible view for public listings"
```

---

## Fase 3 — UX do seller pendente

### Task 10: Banner de status no SellerDashboard

**Files:**
- Create: `src/pages/seller/dashboard/components/ApprovalStatusBanner.tsx`
- Create: `src/pages/seller/dashboard/components/ApprovalStatusBanner.module.css`
- Modify: `src/pages/seller/dashboard/SellerDashboard.tsx`

- [ ] **Step 1: Criar o banner**

```tsx
// ApprovalStatusBanner.tsx
import React from 'react';
import { FiClock, FiXCircle } from 'react-icons/fi';
import s from './ApprovalStatusBanner.module.css';

interface Props {
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason: string | null;
}

export const ApprovalStatusBanner: React.FC<Props> = ({ status, rejectionReason }) => {
  if (status === 'approved') return null;

  if (status === 'pending') {
    return (
      <div className={s.banner} role="status" data-variant="pending">
        <FiClock aria-hidden /> 
        <div>
          <strong>Sua loja está em análise</strong>
          <p>Você pode cadastrar produtos como rascunho enquanto isso. Avisamos por email quando aprovado.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={s.banner} role="alert" data-variant="rejected">
      <FiXCircle aria-hidden />
      <div>
        <strong>Sua loja foi reprovada</strong>
        {rejectionReason && <p>Motivo: {rejectionReason}</p>}
        <p>Entre em contato: <a href="mailto:contato@modifybr.com">contato@modifybr.com</a></p>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Criar CSS**

```css
/* ApprovalStatusBanner.module.css */
.banner {
  display: flex;
  align-items: flex-start;
  gap: var(--spacing-md);
  padding: var(--spacing-md);
  border-radius: var(--radius-md);
  margin-bottom: var(--spacing-md);
  font-size: 0.9375rem;
}
.banner[data-variant="pending"] {
  background: #fff8e1;
  border: 1px solid #f5d76e;
  color: #5d4500;
}
.banner[data-variant="rejected"] {
  background: #fdecea;
  border: 1px solid #e0908b;
  color: #7d1a13;
}
.banner svg { flex-shrink: 0; margin-top: 2px; font-size: 1.25rem; }
.banner strong { display: block; margin-bottom: 4px; }
.banner p { margin: 2px 0; }
.banner a { color: inherit; text-decoration: underline; }
```

- [ ] **Step 3: Integrar no SellerDashboard.tsx**

Achar onde a página renderiza o conteúdo principal (provavelmente um `<div>` raiz ou um header). Adicionar logo no topo:

```tsx
import { ApprovalStatusBanner } from './components/ApprovalStatusBanner';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';

// dentro do componente:
const { profile } = useSellerProfile();

// no JSX, topo do conteúdo:
{profile && (
  <ApprovalStatusBanner
    status={profile.approval_status}
    rejectionReason={profile.rejection_reason}
  />
)}
```

- [ ] **Step 4: Testar visualmente**

```bash
npm run dev
```

- Login como seller approved → sem banner
- Via SQL temporário: `UPDATE seller_profiles SET approval_status='pending' WHERE user_id=<test-id>` (NÃO em prod) → banner amarelo
- `UPDATE ... SET approval_status='rejected', rejection_reason='Test'` → banner vermelho
- Reverter para approved depois

- [ ] **Step 5: Commit**

```bash
git add src/pages/seller/dashboard/
git commit -m "feat(seller): approval status banner on dashboard"
```

---

### Task 11: Wizard de produto força DRAFT se pending/rejected

**Files:**
- Modify: `src/pages/seller/products/wizard/ProductFormSinglePage.tsx:344,1011` (botões publicar / save)

- [ ] **Step 1: Localizar lugares de status**

```bash
grep -n "status.*ACTIVE\|status.*DRAFT\|Publicar Produto" src/pages/seller/products/wizard/ProductFormSinglePage.tsx
```

- [ ] **Step 2: Obter approval_status no componente**

Adicionar import e hook:

```ts
import { useSellerProfile } from '@hooks/seller/use-seller-profile';

// dentro do componente:
const { profile: sellerProfile } = useSellerProfile();
const canPublish = sellerProfile?.approval_status === 'approved';
```

- [ ] **Step 3: Esconder botão Publicar**

Localizar `<button>Publicar Produto</button>` (ou similar). Envolver com:

```tsx
{canPublish ? (
  <button onClick={() => saveProduct('ACTIVE')}>Publicar Produto</button>
) : (
  <div className={s.hint}>
    Após a aprovação da loja, você poderá publicar produtos.
  </div>
)}
```

- [ ] **Step 4: Forçar DRAFT no save**

Na função `saveProduct(status)` ou similar, no topo:

```ts
const effectiveStatus = canPublish ? status : 'DRAFT';
// usar effectiveStatus em vez de status no resto da função
```

- [ ] **Step 5: Testar visualmente**

```bash
npm run dev
```

- Seller pending: botão "Publicar" sumiu, hint aparece. Save sempre DRAFT.
- Seller approved: tudo como antes.

- [ ] **Step 6: Commit**

```bash
git add src/pages/seller/products/wizard/ProductFormSinglePage.tsx
git commit -m "feat(seller): wizard forces DRAFT when seller is not approved"
```

---

### Task 12: `MyProducts.tsx` desabilita toggle "Ativar" se pending

**Files:**
- Modify: `src/pages/seller/products/list/MyProducts.tsx:213` (toggleProductStatus call)

- [ ] **Step 1: Localizar o botão de ativar e o hook do profile**

```bash
grep -n "toggleProductStatus\|approval_status" src/pages/seller/products/list/MyProducts.tsx
```

- [ ] **Step 2: Adicionar gate**

```tsx
const { profile: sellerProfile } = useSellerProfile();
const canPublish = sellerProfile?.approval_status === 'approved';

// no botão "Ativar":
<button
  disabled={!canPublish}
  title={!canPublish ? 'Aguardando aprovação da loja' : undefined}
  onClick={() => canPublish && toggleProductStatus({ id, status: 'ACTIVE' })}
>
  Ativar
</button>
```

- [ ] **Step 3: Testar visualmente**

Seller pending: botão Ativar disabled com tooltip. Seller approved: funciona.

- [ ] **Step 4: Commit**

```bash
git add src/pages/seller/products/list/MyProducts.tsx
git commit -m "feat(seller): disable activate product button when not approved"
```

---

### Task 13: Esconder/bloquear Nuvemshop e MP Connect se pending

**Files:**
- Modify: páginas de integrações sellersettings (`grep -rln "Nuvemshop\|nuvemshop_connected" src/pages/seller/integrations/`)
- Modify: secção de pagamento (`grep -rln "mp_connected\|Mercado Pago" src/pages/seller/`)

- [ ] **Step 1: Localizar**

```bash
grep -rln "Conectar Nuvemshop\|nuvemshop_connected\|mp_connected" src/pages/seller/
```

- [ ] **Step 2: Em cada componente de "Conectar X", gate com `canPublish` e mostrar mensagem pt-BR**

```tsx
const { profile } = useSellerProfile();
const canConnect = profile?.approval_status === 'approved';

if (!canConnect) {
  return (
    <div className={s.notice}>
      A integração com {nomeDaIntegracao} fica disponível após a aprovação da loja.
    </div>
  );
}
// renderiza o botão de OAuth normal
```

- [ ] **Step 3: Testar visualmente como pending**

Confirmar que botões Connect somem com mensagem clara.

- [ ] **Step 4: Commit**

```bash
git add src/pages/seller/integrations/ src/pages/seller/settings/  # caminhos reais
git commit -m "feat(seller): gate integrations (Nuvemshop, MP) behind approval"
```

---

## Fase 4 — Admin moderação UI

### Task 14: Atualizar `use-admin-sellers.ts` com novas colunas e mutations

**Files:**
- Modify: `src/hooks/admin/use-admin-sellers.ts`

- [ ] **Step 1: Atualizar tipo `AdminSeller`**

Adicionar campos: `approval_status`, `approved_at`, `rejected_at`, `reviewed_by`, `rejection_reason`.

- [ ] **Step 2: Atualizar `.select(...)` para incluir as colunas novas**

Localizar query principal e expandir o select.

- [ ] **Step 3: Adicionar mutations**

```ts
export function useApproveSeller() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (sellerId: string) => {
      const { data: user } = await supabase.auth.getUser();
      const { error } = await supabase
        .from('seller_profiles')
        .update({ approval_status: 'approved', reviewed_by: user.user?.id })
        .eq('id', sellerId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-sellers'] }),
  });
}

export function useRejectSeller() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ sellerId, reason }: { sellerId: string; reason: string }) => {
      const { data: user } = await supabase.auth.getUser();
      const { error } = await supabase
        .from('seller_profiles')
        .update({
          approval_status: 'rejected',
          rejection_reason: reason,
          reviewed_by: user.user?.id,
        })
        .eq('id', sellerId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-sellers'] }),
  });
}

export function useReopenSeller() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (sellerId: string) => {
      const { error } = await supabase
        .from('seller_profiles')
        .update({ approval_status: 'pending' })
        .eq('id', sellerId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-sellers'] }),
  });
}
```

- [ ] **Step 4: Typecheck**

```bash
npx tsc --noEmit
```

- [ ] **Step 5: Commit**

```bash
git add src/hooks/admin/use-admin-sellers.ts
git commit -m "feat(admin): expose approval mutations and fields in useAdminSellers"
```

---

### Task 15: Modal de rejeição com motivo

**Files:**
- Create: `src/pages/admin/components/RejectSellerModal.tsx`
- Create: `src/pages/admin/components/RejectSellerModal.module.css`

- [ ] **Step 1: Componente**

```tsx
import React, { useState } from 'react';
import { useRejectSeller } from '@hooks/admin/use-admin-sellers';
import s from './RejectSellerModal.module.css';

interface Props {
  sellerId: string;
  sellerName: string;
  isOpen: boolean;
  onClose: () => void;
}

export const RejectSellerModal: React.FC<Props> = ({ sellerId, sellerName, isOpen, onClose }) => {
  const [reason, setReason] = useState('');
  const reject = useRejectSeller();

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (reason.trim().length < 10) return;
    await reject.mutateAsync({ sellerId, reason: reason.trim() });
    onClose();
  };

  return (
    <div className={s.overlay} onClick={onClose}>
      <div className={s.modal} onClick={(e) => e.stopPropagation()}>
        <h2>Rejeitar loja: {sellerName}</h2>
        <p>O seller verá este motivo no dashboard. Seja claro e respeitoso.</p>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ex: As fotos dos produtos não atendem ao padrão da Modify. Solicitamos imagens com fundo neutro..."
          rows={6}
          maxLength={500}
        />
        <div className={s.actions}>
          <button onClick={onClose}>Cancelar</button>
          <button
            onClick={handleSubmit}
            disabled={reason.trim().length < 10 || reject.isPending}
            className={s.reject}
          >
            {reject.isPending ? 'Rejeitando…' : 'Rejeitar loja'}
          </button>
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: CSS básico (overlay, modal, actions)**

```css
.overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.modal { background: white; padding: var(--spacing-lg); border-radius: var(--radius-md); max-width: 480px; width: 90%; }
.modal h2 { margin-top: 0; }
.modal textarea { width: 100%; padding: var(--spacing-sm); border: 1px solid #ddd; border-radius: var(--radius-sm); font-family: inherit; resize: vertical; }
.actions { display: flex; gap: var(--spacing-sm); justify-content: flex-end; margin-top: var(--spacing-md); }
.reject { background: #d9534f; color: white; border: none; padding: var(--spacing-sm) var(--spacing-md); border-radius: var(--radius-sm); cursor: pointer; }
.reject:disabled { opacity: 0.5; cursor: not-allowed; }
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/admin/components/RejectSellerModal.tsx src/pages/admin/components/RejectSellerModal.module.css
git commit -m "feat(admin): reject seller modal with required reason"
```

---

### Task 16: `AdminSellersPage` ganha 3 abas (Pendentes / Aprovadas / Rejeitadas)

**Files:**
- Modify: `src/pages/admin/AdminSellersPage.tsx`

- [ ] **Step 1: Adicionar state de aba e ler novos campos**

```tsx
const [tab, setTab] = useState<'pending' | 'approved' | 'rejected'>('pending');
// já existe statusFilter para is_active — manter na aba 'approved'
```

- [ ] **Step 2: Filtrar lista pela aba**

No `useAdminSellers` (ou query interna), passar `approval_status` filter:

```ts
const { data: sellers } = useAdminSellers({ approvalStatus: tab });
// (adaptar para sua API real do hook)
```

- [ ] **Step 3: Renderizar tabs**

```tsx
<div className={s.tabs}>
  <button onClick={() => setTab('pending')} data-active={tab === 'pending'}>
    Pendentes {pendingCount > 0 && <span className={s.badge}>{pendingCount}</span>}
  </button>
  <button onClick={() => setTab('approved')} data-active={tab === 'approved'}>Aprovadas</button>
  <button onClick={() => setTab('rejected')} data-active={tab === 'rejected'}>Rejeitadas</button>
</div>
```

- [ ] **Step 4: Renderizar ações condicionais por aba**

```tsx
{tab === 'pending' && (
  <>
    <button onClick={() => approve.mutate(seller.id)}>Aprovar</button>
    <button onClick={() => openRejectModal(seller)}>Rejeitar</button>
  </>
)}
{tab === 'approved' && (
  <button onClick={() => toggleActive(seller)}>
    {seller.is_active ? 'Desativar' : 'Reativar'}
  </button>
)}
{tab === 'rejected' && (
  <>
    <p className={s.rejectionReason}>Motivo: {seller.rejection_reason}</p>
    <button onClick={() => reopen.mutate(seller.id)}>Reabrir (→ pending)</button>
  </>
)}
```

- [ ] **Step 5: Aba "Pendentes" mostra preview de produtos rascunho**

Para cada seller na aba pending, buscar até 3 produtos via `useQuery` separado (ou já no select do `useAdminSellers` se quiser join). Mostrar miniatura + nome.

```tsx
// Pode ser componente <SellerPendingCard seller={seller}/> com seu próprio hook
```

- [ ] **Step 6: Testar visualmente**

```bash
npm run dev
```

Login como admin → /admin/sellers → ver 3 abas. Como tudo está approved hoje, aba "Pendentes" estará vazia. Criar um seller-teste novo (via signup) para popular pending e validar fluxo aprovar/rejeitar.

- [ ] **Step 7: Commit**

```bash
git add src/pages/admin/AdminSellersPage.tsx src/pages/admin/AdminSellersPage.module.css src/pages/admin/components/
git commit -m "feat(admin): 3-tab moderation queue for sellers (pending/approved/rejected)"
```

---

## Fase 5 — Edge Functions

### Task 17: Criar Edge Function `notify-admin-new-seller`

**Files:**
- Create: `supabase/functions/notify-admin-new-seller/index.ts`

- [ ] **Step 1: Inspecionar uma edge function existente que envia email**

```bash
ls supabase/functions/_shared/
cat supabase/functions/send-welcome-seller/index.ts | head -50
```

Para reusar helpers de email (provavelmente em `_shared/email.ts` ou similar).

- [ ] **Step 2: Criar a função**

```ts
// supabase/functions/notify-admin-new-seller/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';
// Reutilizar o helper de email existente do projeto (ajustar caminho)
import { sendEmail } from '../_shared/email.ts';

const ADMIN_EMAIL = 'contato@modifybr.com';

serve(async (req) => {
  try {
    const { seller_id } = await req.json();
    if (!seller_id) {
      return new Response(JSON.stringify({ error: 'seller_id required' }), { status: 400 });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: seller, error } = await supabase
      .from('seller_profiles')
      .select('id, brand_name, slug, bio, instagram, category_key, user_id, users:users(email)')
      .eq('id', seller_id)
      .single();

    if (error || !seller) {
      return new Response(JSON.stringify({ error: 'seller not found' }), { status: 404 });
    }

    const subject = `Nova loja aguardando aprovacao: ${seller.brand_name ?? '(sem nome)'}`;
    const html = `
      <h2>Novo cadastro de loja</h2>
      <ul>
        <li><strong>Nome:</strong> ${seller.brand_name ?? '—'}</li>
        <li><strong>Email:</strong> ${(seller as any).users?.email ?? '—'}</li>
        <li><strong>Instagram:</strong> ${seller.instagram ?? '—'}</li>
        <li><strong>Categoria:</strong> ${seller.category_key ?? '—'}</li>
        <li><strong>Bio:</strong> ${seller.bio ?? '—'}</li>
      </ul>
      <p><a href="https://modifybr.com.br/admin/sellers?tab=pending">Abrir fila de moderação</a></p>
    `;

    await sendEmail({ to: ADMIN_EMAIL, subject, html });

    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  } catch (e) {
    console.error('notify-admin-new-seller error', e);
    return new Response(JSON.stringify({ error: String(e) }), { status: 500 });
  }
});
```

(Adaptar imports e signature de `sendEmail` ao padrão real do projeto.)

- [ ] **Step 3: Deploy via Management API**

Seguir referência `reference_supabase_edge_function_deploy.md` na memória: POST /functions/deploy multipart com `SUPABASE_ACCESS_TOKEN` do .env. Ou:

```bash
npx supabase functions deploy notify-admin-new-seller --use-api
```

- [ ] **Step 4: Test invoke**

```bash
curl -X POST "https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/notify-admin-new-seller" \
  -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"seller_id":"<id-de-teste-real>"}'
```

Esperado: 200 + email chega em `contato@modifybr.com`.

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/notify-admin-new-seller/
git commit -m "feat(edge): notify-admin-new-seller emails admin on signup"
```

---

### Task 18: Gancho em `create-seller-user` para chamar `notify-admin-new-seller`

**Files:**
- Modify: `supabase/functions/create-seller-user/index.ts` (após Step 4, antes do response final)

- [ ] **Step 1: Localizar fim do Step 4 (UPDATE seller_profiles completo)**

```bash
grep -n "Step 4\|seller_profiles.*update\|return new Response" supabase/functions/create-seller-user/index.ts | head -20
```

- [ ] **Step 2: Adicionar fetch best-effort**

Após o UPDATE final do seller_profile e antes do return, inserir:

```ts
// Notify admin (best-effort, sem rollback)
try {
  const notifyUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/notify-admin-new-seller`;
  await fetch(notifyUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ seller_id: sellerProfileId }),
  });
} catch (e) {
  console.error('[create-seller-user] notify-admin failed:', e);
  // não falha o signup
}
```

(Ajustar `sellerProfileId` ao nome real da variável no escopo.)

- [ ] **Step 3: Redeploy**

```bash
npx supabase functions deploy create-seller-user --use-api
```

- [ ] **Step 4: Smoke test**

Em prod (cuidado): fazer signup novo via `/signup/seller` com email de teste descartável. Verificar:
- seller_profile criada com approval_status='pending'
- email chegou em contato@modifybr.com

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/create-seller-user/index.ts
git commit -m "feat(edge): notify admin on new seller signup (best-effort)"
```

---

### Task 19: Filtrar `approval_status='approved'` em Edge Functions de campanha

**Files:**
- Modify: `supabase/functions/dispatch-campaign-emails/index.ts:80,113`
- Modify: `supabase/functions/prepare-campaign/index.ts:49`
- Modify: `supabase/functions/check-seller-reengagement/index.ts:84`

- [ ] **Step 1: Em cada arquivo, localizar `.from('seller_profiles')` na linha indicada e adicionar filtro**

```ts
.from('seller_profiles')
.select('...')
.eq('approval_status', 'approved')  // <-- adicionar
// resto dos filtros existentes
```

- [ ] **Step 2: Redeploy as 3**

```bash
for fn in dispatch-campaign-emails prepare-campaign check-seller-reengagement; do
  npx supabase functions deploy $fn --use-api
done
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/dispatch-campaign-emails/ supabase/functions/prepare-campaign/ supabase/functions/check-seller-reengagement/
git commit -m "fix(edge): gate campaign emails by seller approval_status"
```

---

### Task 20: Bloquear OAuth Nuvemshop para seller pending

**Files:**
- Modify: `supabase/functions/nuvemshop-oauth-callback/index.ts`

- [ ] **Step 1: Localizar handler do callback**

```bash
grep -n "user_id\|seller_id\|approval" supabase/functions/nuvemshop-oauth-callback/index.ts | head -10
```

- [ ] **Step 2: Buscar approval_status antes de prosseguir**

Logo após identificar o seller que está conectando:

```ts
const { data: seller } = await supabase
  .from('seller_profiles')
  .select('approval_status')
  .eq('id', sellerId)
  .single();

if (seller?.approval_status !== 'approved') {
  return new Response(
    'Conecte sua loja Nuvemshop somente apos a aprovacao da Modify.',
    { status: 403 }
  );
}
```

(Adaptar à estrutura real — pode usar `Response` JSON ou redirect com query param de erro.)

- [ ] **Step 3: Redeploy**

```bash
npx supabase functions deploy nuvemshop-oauth-callback --use-api
```

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/nuvemshop-oauth-callback/
git commit -m "fix(edge): block Nuvemshop OAuth for non-approved sellers"
```

---

## Fase 6 — Sitemap + verificação final

### Task 21: Sitemap filtra sellers/produtos não aprovados

**Files:**
- Modify: `scripts/generate-sitemap.js:163,213`

- [ ] **Step 1: Ler o trecho atual**

```bash
sed -n '155,225p' scripts/generate-sitemap.js
```

- [ ] **Step 2: Linha 163 (produtos)**

Adicionar `.eq('seller_approved', true)` à query de products.

- [ ] **Step 3: Linha 213 (lojas)**

Trocar `.from('seller_profiles')` por `.from('seller_profiles_visible')` (já filtra approved+active). Remover filtros redundantes.

- [ ] **Step 4: Testar local**

```bash
node scripts/generate-sitemap.js
```

Inspeção: `public/sitemap.xml` não contém URLs de sellers não aprovados.

- [ ] **Step 5: Commit**

```bash
git add scripts/generate-sitemap.js
git commit -m "fix(sitemap): exclude non-approved sellers and products"
```

---

### Task 22: Verificação final (advisors + smoke)

**Files:** nenhuma alteração — só verificação.

- [ ] **Step 1: Rodar build completo**

```bash
npm run build
```

Esperado: build verde, sitemap gerado sem produtos/sellers pending.

- [ ] **Step 2: Lint + typecheck**

```bash
npm run lint
npx tsc --noEmit
```

- [ ] **Step 3: Todos os testes**

```bash
npm run test
```

- [ ] **Step 4: Advisors finais**

Via MCP:

```
mcp__supabase__get_advisors type=security
mcp__supabase__get_advisors type=performance
```

Esperado: zero warnings novos vs baseline pre-migration.

- [ ] **Step 5: Smoke test manual em prod**

1. Signup novo (email descartável) em `/signup/seller`
2. Confirma: seller criado com `approval_status='pending'`, email chegou em `contato@modifybr.com`
3. Login como seller-teste → banner amarelo "Aguardando aprovação" no dashboard
4. Tenta publicar produto no wizard → não consegue (DRAFT forçado)
5. Login como admin → `/admin/sellers?tab=pending` → vê o seller na fila
6. Aprovar → email-teste loga de novo → banner some, pode publicar
7. Voltar admin → desativar (toggle is_active) → seller fica invisível no site
8. Cleanup: deletar o seller-teste manualmente via SQL

- [ ] **Step 6: PR / merge**

```bash
git push origin <branch>
# abrir PR via gh pr create — copiar descrição da spec
```

- [ ] **Step 7: Reportar ao usuário**

"Sistema de aceite de vendedores no ar. Migration aplicada, código deployed, smoke test OK. Próximos signups passam pela fila em `/admin/sellers?tab=pending`. Total sellers no admin pode crescer com pendings — comportamento esperado."

---

## Checklist global (alto nível)

- [ ] Fase 1 (migration) aplicada e verificada
- [ ] Fase 2 (checkout/cupom) com testes verdes
- [ ] Fase 3 (UX seller pendente) validada visualmente
- [ ] Fase 4 (admin queue) funcional ponta a ponta
- [ ] Fase 5 (edge functions) deployed e smoke testadas
- [ ] Fase 6 (sitemap + final) OK e PR mergeado
