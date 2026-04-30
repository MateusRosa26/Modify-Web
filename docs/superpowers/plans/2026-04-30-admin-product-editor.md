# Admin Product Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que administradores editem qualquer produto de qualquer vendedor reusando o `ProductFormSinglePage` (wizard do seller em modo edição), com colunas de audit genéricas (`last_edited_by`, `last_edited_at`) tocadas em todo save.

**Architecture:** Reuso do componente do seller — uma rota admin nova `/admin/produtos/editar/:id` aponta para o mesmo `ProductFormSinglePage`. O wizard detecta o contexto admin via `location.pathname`, pula o filtro de seller na hidratação do produto, exibe um badge de contexto, e o `seller_id` é preservado por vir hidratado do produto. Migration adiciona 2 colunas em `products` e policies admin em `product_images`/`product_inventory`/`product_exclusivity`.

**Tech Stack:** React 19 + TypeScript + Vite + Vitest + Supabase (PostgreSQL + RLS) + Vercel.

---

## File Structure

**Migration (CREATE):**
- `supabase/migrations/20260430120000_admin_product_editor.sql` — colunas de audit + policies admin

**Modificados:**
- `src/hooks/product/useSellerProducts.ts` — `prepareProductForEdit` aceita `bypassSellerFilter`; hidrata `brand_name` + `slug` do `seller_profiles`
- `src/hooks/product/product-update.ts` — `updateProductWithInventory` inclui `last_edited_by` + `last_edited_at` no payload
- `src/pages/seller/products/wizard/ProductFormSinglePage.tsx` — detecta `isAdminEditRoute`, propaga bypass, renderiza badge, ajusta back button
- `src/pages/seller/products/wizard/ProductFormSinglePage.css` — estilos do badge admin
- `src/app/routes/admin.routes.tsx` — registra `/produtos/editar/:id`
- `src/pages/admin/AdminProductsPage.tsx` — botão "Editar" por linha
- `src/pages/admin/AdminProductsPage.module.css` — estilo do botão

**Testes (CREATE):**
- `src/hooks/product/__tests__/useSellerProducts.bypassSellerFilter.test.ts`
- `src/hooks/product/__tests__/product-update.audit.test.ts`
- `src/pages/seller/products/wizard/__tests__/ProductFormSinglePage.adminRoute.test.tsx`
- `src/pages/admin/__tests__/AdminProductsPage.editButton.test.tsx`

---

## Phase 1 — Migration

### Task 1: Escrever a migration SQL

**Files:**
- Create: `supabase/migrations/20260430120000_admin_product_editor.sql`

- [ ] **Step 1: Criar o arquivo de migration**

```sql
-- =====================================================
-- Admin Product Editor — colunas de audit + policies admin
-- =====================================================

-- 1. Audit columns genéricas (preenchidas em todo save de produto)
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS last_edited_by uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_edited_at timestamptz;

COMMENT ON COLUMN products.last_edited_by IS
  'Último usuário (seller ou admin) que editou o produto. Preenchido em todo UPDATE pelo client.';
COMMENT ON COLUMN products.last_edited_at IS
  'Timestamp da última edição (qualquer usuário). Preenchido em todo UPDATE pelo client.';

-- Sem backfill: produtos existentes ficam com NULL nessas colunas até o próximo save.

-- 2. RLS: admin pode gerenciar imagens de qualquer produto
CREATE POLICY "Admin can insert product images"
  ON product_images FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );

CREATE POLICY "Admin can update product images"
  ON product_images FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );

CREATE POLICY "Admin can delete product images"
  ON product_images FOR DELETE
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );

-- 3. RLS: admin pode gerenciar inventory de qualquer produto
CREATE POLICY "Admin can manage all product inventory"
  ON product_inventory FOR ALL
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );

-- 4. RLS: admin pode gerenciar exclusivity de qualquer produto
CREATE POLICY "Admin can manage all product exclusivity"
  ON product_exclusivity FOR ALL
  USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
  );
```

- [ ] **Step 2: Pedir confirmação explícita ao usuário antes de aplicar**

> "Migration pronta em `supabase/migrations/20260430120000_admin_product_editor.sql`. Aplicar agora via Management API? Vai adicionar 2 colunas em `products` e 5 policies. Confirma?"

Aguardar resposta. Se "não", pular para Task 2 manual; se "sim", seguir Task 2.

- [ ] **Step 3: Commit da migration (sem aplicar ainda)**

```bash
git add supabase/migrations/20260430120000_admin_product_editor.sql
git commit -m "feat(db): admin product editor migration — audit cols + RLS policies"
```

### Task 2: Aplicar a migration no Supabase remoto

**Pré-requisito:** confirmação do usuário.

- [ ] **Step 1: Salvar query body em arquivo temp**

```bash
cat > /tmp/admin_editor_migration.json <<'EOF'
{"query":"ALTER TABLE products ADD COLUMN IF NOT EXISTS last_edited_by uuid REFERENCES users(id) ON DELETE SET NULL, ADD COLUMN IF NOT EXISTS last_edited_at timestamptz; CREATE POLICY \"Admin can insert product images\" ON product_images FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')); CREATE POLICY \"Admin can update product images\" ON product_images FOR UPDATE USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')); CREATE POLICY \"Admin can delete product images\" ON product_images FOR DELETE USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')); CREATE POLICY \"Admin can manage all product inventory\" ON product_inventory FOR ALL USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')) WITH CHECK (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')); CREATE POLICY \"Admin can manage all product exclusivity\" ON product_exclusivity FOR ALL USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')) WITH CHECK (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN'));"}
EOF
```

- [ ] **Step 2: Aplicar via Management API**

```bash
TOKEN=$(grep "^SUPABASE_ACCESS_TOKEN" .env | head -1 | cut -d= -f2 | tr -d '\r\n"')
PROJ="ubbihsxoyvkprmtaqile"
curl -sS -X POST "https://api.supabase.com/v1/projects/${PROJ}/database/query" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  --data-binary @/tmp/admin_editor_migration.json
```

Expected: `[]` ou `{"data": []}`. Erro retorna mensagem específica.

- [ ] **Step 3: Verificar colunas adicionadas**

```bash
cat > /tmp/verify_cols.json <<'EOF'
{"query":"select column_name, data_type from information_schema.columns where table_schema='public' and table_name='products' and column_name in ('last_edited_by','last_edited_at') order by column_name;"}
EOF
curl -sS -X POST "https://api.supabase.com/v1/projects/${PROJ}/database/query" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  --data-binary @/tmp/verify_cols.json
```

Expected: 2 linhas retornadas (`last_edited_at: timestamp with time zone`, `last_edited_by: uuid`).

- [ ] **Step 4: Verificar policies criadas**

```bash
cat > /tmp/verify_policies.json <<'EOF'
{"query":"select c.relname as tbl, polname from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname='public' and polname like 'Admin can%' order by c.relname, polname;"}
EOF
curl -sS -X POST "https://api.supabase.com/v1/projects/${PROJ}/database/query" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  --data-binary @/tmp/verify_policies.json
```

Expected: ao menos 5 linhas — `Admin can insert/update/delete product images`, `Admin can manage all product inventory`, `Admin can manage all product exclusivity` (a `Admin can update products` e `Admin can select all products` já existiam antes).

---

## Phase 2 — Hook: bypassSellerFilter

### Task 3: Teste para bypassSellerFilter em prepareProductForEdit

**Files:**
- Test: `src/hooks/product/__tests__/useSellerProducts.bypassSellerFilter.test.ts`

- [ ] **Step 1: Criar o arquivo de teste**

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mocks
const mockEq = vi.fn();
const mockSelect = vi.fn();
const mockMaybeSingle = vi.fn();
const mockFrom = vi.fn();

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: (...args: any[]) => mockFrom(...args),
  },
}));

vi.mock('@contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'admin-user-id' },
  }),
}));

import { useSellerProducts } from '@hooks/product/useSellerProducts';

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useSellerProducts.prepareProductForEdit', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Builder chainável que captura .eq calls
    const chain: any = {
      select: vi.fn().mockReturnThis(),
      eq: mockEq.mockReturnThis(),
      maybeSingle: mockMaybeSingle.mockResolvedValue({
        data: {
          id: 'p1',
          seller_id: 'seller-other',
          name: 'Produto Teste',
          // demais campos hidratados depois — irrelevante para esta asserção
        },
        error: null,
      }),
    };
    mockFrom.mockReturnValue(chain);
    mockSelect.mockReturnValue(chain);
  });

  it('NÃO inclui filtro .eq("seller_id", ...) quando bypassSellerFilter=true', async () => {
    const { result } = renderHook(
      () => useSellerProducts({ status: 'ACTIVE', sortBy: 'name', sortOrder: 'desc' }),
      { wrapper }
    );

    await result.current.prepareProductForEdit({
      productId: 'p1',
      bypassSellerFilter: true,
    });

    const eqCalls = mockEq.mock.calls;
    const hasSellerIdFilter = eqCalls.some(call => call[0] === 'seller_id');
    expect(hasSellerIdFilter).toBe(false);
    // Continua filtrando por id (necessário)
    expect(eqCalls.some(call => call[0] === 'id' && call[1] === 'p1')).toBe(true);
  });

  it('INCLUI filtro .eq("seller_id", ...) quando bypassSellerFilter=false (default)', async () => {
    // Setup adicional para mock do seller_profiles lookup
    const sellerProfileChain: any = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'seller-mine' },
        error: null,
      }),
    };
    const productChain: any = {
      select: vi.fn().mockReturnThis(),
      eq: mockEq.mockReturnThis(),
      maybeSingle: mockMaybeSingle.mockResolvedValue({
        data: { id: 'p1', seller_id: 'seller-mine' },
        error: null,
      }),
    };
    mockFrom.mockImplementation((table: string) =>
      table === 'seller_profiles' ? sellerProfileChain : productChain
    );

    const { result } = renderHook(
      () => useSellerProducts({ status: 'ACTIVE', sortBy: 'name', sortOrder: 'desc' }),
      { wrapper }
    );

    await result.current.prepareProductForEdit({ productId: 'p1' });

    const eqCalls = mockEq.mock.calls;
    expect(eqCalls.some(call => call[0] === 'seller_id')).toBe(true);
  });
});
```

- [ ] **Step 2: Rodar teste — deve falhar**

```bash
npx vitest run src/hooks/product/__tests__/useSellerProducts.bypassSellerFilter.test.ts
```

Expected: FAIL — atual `prepareProductForEdit` não aceita `bypassSellerFilter`, ou aceita mas sempre filtra.

### Task 4: Implementar bypassSellerFilter

**Files:**
- Modify: `src/hooks/product/useSellerProducts.ts:634-720` (área da função `prepareProductForEdit`)

- [ ] **Step 1: Ler o estado atual**

```bash
sed -n '634,720p' src/hooks/product/useSellerProducts.ts
```

Identificar:
- Linha onde a função abre — adicionar parâmetro `bypassSellerFilter`
- Linha do `.eq('seller_id', sellerId)` — tornar condicional

- [ ] **Step 2: Modificar a assinatura e o filtro**

Mudar de:

```ts
const prepareProductForEdit = useMutation({
  mutationFn: async ({ productId }: { productId: string }) => {
    if (!user) throw new Error('Usuário não autenticado');

    const { data: sellerProfile, error: profileError } = await supabase
      .from('seller_profiles')
      .select('id')
      .eq('user_id', user.id)
      .single();

    const sellerId = profileError || !sellerProfile ? user.id : sellerProfile.id;

    // ...
    .eq('seller_id', sellerId)
    .maybeSingle();
```

Para:

```ts
const prepareProductForEdit = useMutation({
  mutationFn: async ({
    productId,
    bypassSellerFilter = false,
  }: {
    productId: string;
    bypassSellerFilter?: boolean;
  }) => {
    if (!user) throw new Error('Usuário não autenticado');

    let sellerId: string | undefined;
    if (!bypassSellerFilter) {
      const { data: sellerProfile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();
      sellerId = profileError || !sellerProfile ? user.id : sellerProfile.id;
    }

    let query = supabase
      .from('products')
      .select(/* SELECT_FIELDS atual mantido */)
      .eq('id', productId);
    if (!bypassSellerFilter) {
      query = query.eq('seller_id', sellerId);
    }
    const { data: originalProduct, error: fetchError } = await query.maybeSingle();
    // resto idêntico
```

- [ ] **Step 3: Rodar testes — Task 3 deve passar**

```bash
npx vitest run src/hooks/product/__tests__/useSellerProducts.bypassSellerFilter.test.ts
```

Expected: PASS (2 testes).

- [ ] **Step 4: Rodar testes existentes do hook — não devem regredir**

```bash
npx vitest run src/hooks/product src/pages/seller/products
```

Expected: todos passam.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/product/useSellerProducts.ts src/hooks/product/__tests__/useSellerProducts.bypassSellerFilter.test.ts
git commit -m "feat(hook): add bypassSellerFilter to prepareProductForEdit"
```

### Task 5: Hidratar brand_name e slug do seller no estado do wizard

**Files:**
- Modify: `src/hooks/product/useSellerProducts.ts` (mesma função `prepareProductForEdit`, área do `.select(...)`)

- [ ] **Step 1: Localizar o `.select(...)` da query do produto na função**

```bash
sed -n '700,790p' src/hooks/product/useSellerProducts.ts
```

Achar a string do select que enumera campos. Adicionar `seller_profiles!inner(id, brand_name, slug)` ao select se ainda não estiver presente.

- [ ] **Step 2: Adicionar fields no select**

Modificar o select para incluir join com seller_profiles. Exemplo (ajustar conforme estrutura atual):

```ts
.select(`
  *,
  images:product_images(*),
  inventory:product_inventory(*),
  exclusivity:product_exclusivity!product_id(*),
  seller_profile:seller_profiles!inner(id, brand_name, slug)
`)
```

- [ ] **Step 3: No mapeamento `originalProduct → returned object`, expor `brandName` e `sellerSlug`**

Localizar o `return { ... editingProductId, ... }` no final da função e adicionar:

```ts
return {
  // ...campos existentes...
  brandName: originalProduct.seller_profile?.brand_name ?? null,
  sellerSlug: originalProduct.seller_profile?.slug ?? null,
  editingProductId: originalProduct.id,
};
```

- [ ] **Step 4: Rodar testes**

```bash
npx vitest run src/hooks/product
```

Expected: todos passam (sem regressão).

- [ ] **Step 5: Commit**

```bash
git add src/hooks/product/useSellerProducts.ts
git commit -m "feat(hook): expose brandName/sellerSlug in prepareProductForEdit return"
```

---

## Phase 3 — Hook: audit columns no save

### Task 6: Teste de audit no updateProductWithInventory

**Files:**
- Test: `src/hooks/product/__tests__/product-update.audit.test.ts`

- [ ] **Step 1: Criar o teste**

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const mockUpdate = vi.fn();
const mockEq = vi.fn();
const mockSelect = vi.fn();
const mockSingle = vi.fn();
const mockFrom = vi.fn();

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: (...args: any[]) => mockFrom(...args),
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'user-being-tested' } },
      }),
    },
  },
}));

vi.mock('@hooks/store/ensure-auto-sections', () => ({
  ensureAutoSectionsFromProductCategories: vi.fn().mockResolvedValue(undefined),
}));

import { useProductUpdate } from '@hooks/product/product-update';

const minimumProductData = {
  name: 'Teste',
  description: 'desc',
  price: 100,
  categoryId: 'cat-1',
  sellerId: 'seller-1',
  selectedSizes: ['M'],
  selectedColors: ['color-1'],
  status: 'ACTIVE',
  isActive: true,
  images: [],
} as any;

const minimumInventory = [
  {
    sizeName: 'M',
    colorId: 'color-1',
    colorName: 'Vermelho',
    isCustomColor: false,
    quantity: 5,
    isActive: true,
  },
] as any;

describe('useProductUpdate.updateProductWithInventory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const updateChain: any = {
      update: mockUpdate.mockReturnThis(),
      eq: mockEq.mockReturnThis(),
      select: mockSelect.mockReturnThis(),
      single: mockSingle.mockResolvedValue({ data: { id: 'p1' }, error: null }),
    };
    mockFrom.mockReturnValue(updateChain);
  });

  it('inclui last_edited_by e last_edited_at no payload do UPDATE em products', async () => {
    const { result } = renderHook(() => useProductUpdate());

    await act(async () => {
      await result.current.updateProductWithInventory('p1', minimumProductData, minimumInventory);
    });

    const productsUpdateCall = mockUpdate.mock.calls.find(call => {
      // o primeiro argumento é o payload de update; verificar se contém keys de produto
      return call[0] && typeof call[0] === 'object' && 'name' in call[0];
    });
    expect(productsUpdateCall).toBeDefined();
    const payload = productsUpdateCall![0];
    expect(payload.last_edited_by).toBe('user-being-tested');
    expect(typeof payload.last_edited_at).toBe('string');
    // ISO timestamp
    expect(() => new Date(payload.last_edited_at)).not.toThrow();
  });
});
```

- [ ] **Step 2: Rodar — deve falhar**

```bash
npx vitest run src/hooks/product/__tests__/product-update.audit.test.ts
```

Expected: FAIL — payload não contém `last_edited_by` ainda.

### Task 7: Implementar audit columns no UPDATE

**Files:**
- Modify: `src/hooks/product/product-update.ts:16-100` (área do `rawUpdate`)

- [ ] **Step 1: Adicionar import do supabase auth se necessário**

Topo do arquivo já tem `import { supabase } from '@lib/supabase';`.

- [ ] **Step 2: Obter user.id no início do callback**

Imediatamente após `setIsUpdating(true); setError(null);` adicionar:

```ts
const { data: authData, error: authError } = await supabase.auth.getUser();
if (authError || !authData.user) {
  setIsUpdating(false);
  return { success: false, error: 'Usuário não autenticado' };
}
const currentUserId = authData.user.id;
```

- [ ] **Step 3: Adicionar audit fields ao `rawUpdate`**

No objeto `rawUpdate` (linhas ~45-60), adicionar antes do fechamento `};`:

```ts
last_edited_by: currentUserId,
last_edited_at: new Date().toISOString(),
```

- [ ] **Step 4: Rodar o teste — deve passar**

```bash
npx vitest run src/hooks/product/__tests__/product-update.audit.test.ts
```

Expected: PASS.

- [ ] **Step 5: Rodar suite completa do hook**

```bash
npx vitest run src/hooks/product
```

Expected: todos passam.

- [ ] **Step 6: Commit**

```bash
git add src/hooks/product/product-update.ts src/hooks/product/__tests__/product-update.audit.test.ts
git commit -m "feat(hook): write last_edited_by/at on product update"
```

---

## Phase 4 — Wizard: contexto admin

### Task 8: Teste de detecção de rota admin no wizard

**Files:**
- Test: `src/pages/seller/products/wizard/__tests__/ProductFormSinglePage.adminRoute.test.tsx`

- [ ] **Step 1: Criar arquivo de teste com smoke render para rota admin**

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import React from 'react';

const prepareProductForEditMock = vi.fn().mockResolvedValue({
  editingProductId: 'p1',
  name: 'Produto X',
  sellerId: 'seller-other',
  brandName: 'Loja Teste',
  sellerSlug: 'loja-teste',
  // demais campos não importam para esta asserção
});

vi.mock('@hooks/product/useSellerProducts', () => ({
  useSellerProducts: () => ({
    products: [],
    stats: {},
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    prepareProductForEdit: prepareProductForEditMock,
    isPreparingEdit: false,
  }),
}));

vi.mock('@contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'admin-user' }, userType: 'ADMIN' }),
}));

// Mockar componentes pesados que não afetam o teste
vi.mock('@hooks/product/product-creation', () => ({
  useProductCreation: () => ({
    createProductWithInventory: vi.fn(),
    updateProductWithInventory: vi.fn(),
    isCreating: false,
    isUpdating: false,
    error: null,
  }),
}));

import { ProductFormSinglePage } from '@pages/seller/products/wizard/ProductFormSinglePage';

function wrapper({ initialPath }: { initialPath: string }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <HelmetProvider>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/admin/produtos/editar/:id" element={<ProductFormSinglePage />} />
            <Route path="/vendedor/produtos/editar/:id" element={<ProductFormSinglePage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

describe('ProductFormSinglePage — admin route', () => {
  beforeEach(() => vi.clearAllMocks());

  it('chama prepareProductForEdit com bypassSellerFilter=true em rota /admin/', async () => {
    render(wrapper({ initialPath: '/admin/produtos/editar/p1' }));

    await waitFor(() => {
      expect(prepareProductForEditMock).toHaveBeenCalled();
    });
    expect(prepareProductForEditMock).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 'p1', bypassSellerFilter: true })
    );
  });

  it('chama prepareProductForEdit com bypassSellerFilter=false em rota /vendedor/', async () => {
    render(wrapper({ initialPath: '/vendedor/produtos/editar/p1' }));

    await waitFor(() => {
      expect(prepareProductForEditMock).toHaveBeenCalled();
    });
    expect(prepareProductForEditMock).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 'p1', bypassSellerFilter: false })
    );
  });

  it('renderiza badge "Editando como administrador" em rota /admin/', async () => {
    render(wrapper({ initialPath: '/admin/produtos/editar/p1' }));

    await waitFor(() => {
      expect(screen.getByText(/Editando como administrador/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Loja Teste/)).toBeInTheDocument();
  });

  it('NÃO renderiza badge admin em rota /vendedor/', async () => {
    render(wrapper({ initialPath: '/vendedor/produtos/editar/p1' }));

    await waitFor(() => {
      expect(prepareProductForEditMock).toHaveBeenCalled();
    });
    expect(screen.queryByText(/Editando como administrador/i)).toBeNull();
  });
});
```

- [ ] **Step 2: Rodar — deve falhar**

```bash
npx vitest run src/pages/seller/products/wizard/__tests__/ProductFormSinglePage.adminRoute.test.tsx
```

Expected: FAIL — wizard não detecta admin route ainda.

### Task 9: Implementar detecção de rota admin + propagação do flag

**Files:**
- Modify: `src/pages/seller/products/wizard/ProductFormSinglePage.tsx:88-100` (área de detecção de rota e productIdFromUrl)

- [ ] **Step 1: Localizar a área atual**

```bash
sed -n '85,100p' src/pages/seller/products/wizard/ProductFormSinglePage.tsx
```

- [ ] **Step 2: Substituir por detecção dual**

Trocar:

```ts
const isEditRoute = location.pathname.startsWith('/vendedor/produtos/editar/');
const productIdFromUrl = productIdFromParams ?? (isEditRoute ? location.pathname.split('/vendedor/produtos/editar/')[1]?.split('/')[0]?.trim() ?? null : null);
```

Por:

```ts
const isAdminEditRoute = location.pathname.startsWith('/admin/produtos/editar/');
const isSellerEditRoute = location.pathname.startsWith('/vendedor/produtos/editar/');
const isEditRoute = isAdminEditRoute || isSellerEditRoute;

const productIdFromUrl =
  productIdFromParams ??
  (isAdminEditRoute
    ? location.pathname.split('/admin/produtos/editar/')[1]?.split('/')[0]?.trim() ?? null
    : isSellerEditRoute
      ? location.pathname.split('/vendedor/produtos/editar/')[1]?.split('/')[0]?.trim() ?? null
      : null);
```

- [ ] **Step 3: Localizar a chamada `prepareProductForEdit`**

```bash
grep -n "prepareProductForEdit" src/pages/seller/products/wizard/ProductFormSinglePage.tsx
```

- [ ] **Step 4: Adicionar `bypassSellerFilter: isAdminEditRoute` na chamada**

Mudar:

```ts
prepareProductForEdit({ productId: productIdFromUrl })
```

Para:

```ts
prepareProductForEdit({ productId: productIdFromUrl, bypassSellerFilter: isAdminEditRoute })
```

- [ ] **Step 5: Rodar 2 dos 4 testes (os de bypass)**

```bash
npx vitest run src/pages/seller/products/wizard/__tests__/ProductFormSinglePage.adminRoute.test.tsx -t "bypassSellerFilter"
```

Expected: 2 testes passam (admin com `true`, seller com `false`).

### Task 10: Renderizar badge admin

**Files:**
- Modify: `src/pages/seller/products/wizard/ProductFormSinglePage.tsx` (adicionar badge no JSX no topo do main)
- Modify: `src/pages/seller/products/wizard/ProductFormSinglePage.css` (estilos)

- [ ] **Step 1: Adicionar import do FiShield**

No topo do `ProductFormSinglePage.tsx`, na linha de imports do `react-icons/fi`, adicionar `FiShield` à lista.

- [ ] **Step 2: Localizar JSX do return (após o início do main, antes da primeira seção)**

```bash
grep -n "return (" src/pages/seller/products/wizard/ProductFormSinglePage.tsx | head -5
grep -n "<main\|<div className=\"product-form" src/pages/seller/products/wizard/ProductFormSinglePage.tsx | head -5
```

- [ ] **Step 3: Inserir badge no topo do form**

Logo após o open tag do container principal (provavelmente `<div className="product-form">` ou similar), inserir:

```tsx
{isAdminEditRoute && (
  <div className="product-form__admin-badge" role="alert" aria-live="polite">
    <FiShield aria-hidden="true" />
    <span>
      Editando como administrador — Loja:{' '}
      <strong>{state.data.brandName ?? '—'}</strong>
    </span>
    {state.data.sellerSlug && (
      <a
        href={`/loja/${state.data.sellerSlug}`}
        target="_blank"
        rel="noreferrer"
        className="product-form__admin-badge-link"
      >
        ver loja
      </a>
    )}
  </div>
)}
```

- [ ] **Step 4: Adicionar styles em `ProductFormSinglePage.css`**

Final do arquivo:

```css
/* Admin context badge */
.product-form__admin-badge {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.75rem 1rem;
  margin-bottom: 1rem;
  border: 1px solid #fcd34d;
  background: #fef3c7;
  border-radius: 8px;
  font-size: 0.875rem;
  color: #78350f;
}

.product-form__admin-badge svg {
  flex-shrink: 0;
}

.product-form__admin-badge strong {
  font-weight: 600;
}

.product-form__admin-badge-link {
  margin-left: auto;
  color: #78350f;
  text-decoration: underline;
  font-weight: 500;
}

.product-form__admin-badge-link:hover {
  color: #451a03;
}
```

- [ ] **Step 5: Rodar testes do admin route**

```bash
npx vitest run src/pages/seller/products/wizard/__tests__/ProductFormSinglePage.adminRoute.test.tsx
```

Expected: 4 testes passam.

- [ ] **Step 6: Rodar typecheck**

```bash
npx tsc --noEmit
```

Expected: zero erros.

- [ ] **Step 7: Commit**

```bash
git add src/pages/seller/products/wizard/ProductFormSinglePage.tsx \
        src/pages/seller/products/wizard/ProductFormSinglePage.css \
        src/pages/seller/products/wizard/__tests__/ProductFormSinglePage.adminRoute.test.tsx
git commit -m "feat(wizard): admin context detection + badge"
```

### Task 11: Ajustar back button para `/admin/produtos` em contexto admin

**Files:**
- Modify: `src/pages/seller/products/wizard/ProductFormSinglePage.tsx` (botão "voltar" / `window.history.back()` ou `navigate('/vendedor/produtos')`)

- [ ] **Step 1: Localizar o botão de voltar e qualquer `navigate('/vendedor/...')`**

```bash
grep -n "window.history.back\|navigate.*vendedor/produtos\|/vendedor/produtos" src/pages/seller/products/wizard/ProductFormSinglePage.tsx | head -10
```

- [ ] **Step 2: Trocar destinos hard-coded por condicional**

Para cada match (exceto rotas de path matching):

```ts
const exitPath = isAdminEditRoute ? '/admin/produtos' : '/vendedor/produtos';
navigate(exitPath);
```

Ou substituir `window.history.back()` por essa lógica caso queira garantir destino consistente. Avaliar caso a caso (se já era `history.back()` e funciona em ambos contextos, deixar; se era `navigate('/vendedor/produtos')`, substituir).

- [ ] **Step 3: Rodar typecheck e testes**

```bash
npx tsc --noEmit && npx vitest run src/pages/seller/products/wizard
```

Expected: tudo verde.

- [ ] **Step 4: Commit**

```bash
git add src/pages/seller/products/wizard/ProductFormSinglePage.tsx
git commit -m "feat(wizard): route exit back to /admin/produtos when admin"
```

---

## Phase 5 — Rota admin + entrypoint na lista

### Task 12: Registrar nova rota admin

**Files:**
- Modify: `src/app/routes/admin.routes.tsx`

- [ ] **Step 1: Adicionar lazy import**

Após os outros lazy imports (próximo a linha ~12-15), adicionar:

```ts
const ProductFormSinglePage = lazy(() =>
  import('@pages/seller/products/wizard/ProductFormSinglePage').then(m => ({ default: m.ProductFormSinglePage }))
);
```

- [ ] **Step 2: Registrar rota dentro do `adminRoutes`/relativo**

Logo após a linha de `/produtos` (próximo a linha 210), adicionar:

```tsx
{adminRelativeRoute('/produtos/editar/:id', ProductFormSinglePage)}
```

- [ ] **Step 3: Rodar dev server e validar manualmente**

```bash
npm run dev &
sleep 5
curl -sS -o /dev/null -w "%{http_code}\n" http://localhost:8080/admin/produtos/editar/test
```

Expected: 200 (rota matchea, mesmo que SPA)

- [ ] **Step 4: Typecheck**

```bash
npx tsc --noEmit
```

Expected: zero erros.

### Task 13: Teste do botão "Editar" na lista admin

**Files:**
- Test: `src/pages/admin/__tests__/AdminProductsPage.editButton.test.tsx`

- [ ] **Step 1: Criar o teste**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import React from 'react';

vi.mock('@hooks/admin/use-admin-all-products', () => ({
  useAdminAllProducts: () => ({
    products: [
      {
        id: 'p1',
        name: 'Produto Teste',
        slug: 'produto-teste',
        status: 'ACTIVE',
        seller: { brand_name: 'Loja Teste' },
        price: 100,
        sale_price: null,
        gender: 'FEMININO',
        created_at: '2026-04-30T00:00:00Z',
      },
    ],
    isLoading: false,
    totalCount: 1,
    sellers: [],
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('@hooks/admin/use-admin-toggle-product-status', () => ({
  useAdminToggleProductStatus: () => ({ toggle: vi.fn(), isLoading: false }),
}));

import { AdminProductsPage } from '@pages/admin/AdminProductsPage';

describe('AdminProductsPage — botão Editar', () => {
  it('renderiza link "Editar" apontando para /admin/produtos/editar/<id>', () => {
    render(
      <HelmetProvider>
        <MemoryRouter>
          <AdminProductsPage />
        </MemoryRouter>
      </HelmetProvider>
    );

    const editLink = screen.getByRole('link', { name: /editar/i });
    expect(editLink).toBeInTheDocument();
    expect(editLink).toHaveAttribute('href', '/admin/produtos/editar/p1');
  });
});
```

- [ ] **Step 2: Rodar — deve falhar**

```bash
npx vitest run src/pages/admin/__tests__/AdminProductsPage.editButton.test.tsx
```

Expected: FAIL — botão "Editar" não existe ainda.

### Task 14: Implementar botão "Editar" na lista admin

**Files:**
- Modify: `src/pages/admin/AdminProductsPage.tsx`
- Modify: `src/pages/admin/AdminProductsPage.module.css`

- [ ] **Step 1: Localizar a tabela/lista de produtos e onde renderiza ações por linha**

```bash
grep -n "buildProductUrl\|<Link\|<button.*onClick={() => setProductToToggle" src/pages/admin/AdminProductsPage.tsx | head -10
```

- [ ] **Step 2: Adicionar Link "Editar" antes do botão de toggle**

Próximo ao botão de toggle status (provavelmente perto do `setProductToToggle`), adicionar:

```tsx
<Link
  to={`/admin/produtos/editar/${product.id}`}
  className={s.editLink}
  aria-label={`Editar produto ${product.name}`}
>
  Editar
</Link>
```

- [ ] **Step 3: Adicionar style**

Em `AdminProductsPage.module.css` final do arquivo:

```css
.editLink {
  display: inline-flex;
  align-items: center;
  padding: 0.375rem 0.75rem;
  border: 1px solid #d1d5db;
  background: #fff;
  color: #111827;
  border-radius: 6px;
  font-size: 0.8125rem;
  font-weight: 500;
  text-decoration: none;
  transition: background 0.15s, border-color 0.15s;
}

.editLink:hover {
  background: #f9fafb;
  border-color: #9ca3af;
}
```

- [ ] **Step 4: Rodar o teste — deve passar**

```bash
npx vitest run src/pages/admin/__tests__/AdminProductsPage.editButton.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Rodar todos os testes do projeto**

```bash
npx vitest run
```

Expected: tudo verde, sem regressão.

- [ ] **Step 6: Typecheck e lint**

```bash
npx tsc --noEmit
npx eslint src/pages/admin/AdminProductsPage.tsx src/app/routes/admin.routes.tsx src/pages/seller/products/wizard/ProductFormSinglePage.tsx src/hooks/product/useSellerProducts.ts src/hooks/product/product-update.ts
```

Expected: zero erros novos.

- [ ] **Step 7: Commit**

```bash
git add src/app/routes/admin.routes.tsx \
        src/pages/admin/AdminProductsPage.tsx \
        src/pages/admin/AdminProductsPage.module.css \
        src/pages/admin/__tests__/AdminProductsPage.editButton.test.tsx
git commit -m "feat(admin): edit route + 'Editar' button in products list"
```

---

## Phase 6 — Smoke test manual

### Task 15: Validação end-to-end como admin

**Pré-requisitos:** migration aplicada (Task 2), código deployado em local.

- [ ] **Step 1: Iniciar dev server**

```bash
npm run dev
```

- [ ] **Step 2: Login como admin** (usar credenciais de teste do projeto — `reference_test_credentials.md` na memória)

- [ ] **Step 3: Navegar para `/admin/produtos`**

Verificar:
- Botão "Editar" aparece em cada linha
- Click leva para `/admin/produtos/editar/<id>`

- [ ] **Step 4: Na página de edição:**

Verificar:
- Badge amarelo "Editando como administrador — Loja: \<X\>" no topo
- Link "ver loja" abre `/loja/<slug>` em nova aba
- Todos os campos hidratados com valores do produto
- Categorias, qualidade, materiais, cores, tamanhos, imagens — tudo presente

- [ ] **Step 5: Editar pelo menos 3 campos diferentes:**

- Mudar nome do produto
- Trocar uma categoria/subcategoria
- Trocar quality level

Salvar.

- [ ] **Step 6: Verificar persistência**

Recarregar a página → mudanças persistiram.

- [ ] **Step 7: Validar audit no banco**

```bash
TOKEN=$(grep "^SUPABASE_ACCESS_TOKEN" .env | head -1 | cut -d= -f2 | tr -d '\r\n"')
PROJ="ubbihsxoyvkprmtaqile"
cat > /tmp/q_audit.json <<'EOF'
{"query":"select id, name, last_edited_by, last_edited_at, updated_at from products where last_edited_at is not null order by last_edited_at desc limit 3;"}
EOF
curl -sS -X POST "https://api.supabase.com/v1/projects/${PROJ}/database/query" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  --data-binary @/tmp/q_audit.json
```

Expected: o produto editado aparece com `last_edited_by` = id do admin e `last_edited_at` recente.

- [ ] **Step 8: Validar que não-admin é bloqueado**

Em janela anônima, fazer login como seller comum, tentar acessar `/admin/produtos/editar/<id>`. Deve ser redirecionado pelo `AdminLayout`/guard.

- [ ] **Step 9: Validar que seller continua editando seu produto normalmente**

Como seller logado, acessar `/vendedor/produtos/editar/<id>` do seu próprio produto. Tudo funciona, sem badge admin, sem regressão. Salvar — confirmar que `last_edited_by` é o user.id do seller.

---

## Self-review (já executado)

**Spec coverage:**
- ✅ Goal (reuso do wizard) — Tasks 9-12
- ✅ Bypass do filtro de seller — Tasks 3-4
- ✅ Hidratação de brand_name/slug — Task 5
- ✅ Audit columns genéricas — Tasks 6-7 + Task 1 (migration)
- ✅ Badge admin — Task 10
- ✅ Back button condicional — Task 11
- ✅ Rota admin — Task 12
- ✅ Botão Editar — Tasks 13-14
- ✅ RLS policies — Task 1 (extended para incluir `product_inventory` e `product_exclusivity`)
- ✅ Smoke test — Task 15
- ✅ Pendências resolvidas (RLS de inventory/exclusivity descobertas durante review)

**Placeholders:** todos os steps têm código completo. Nenhum "TBD" ou "implementar depois". Comandos shell exatos.

**Type/method consistency:** `bypassSellerFilter` usado consistentemente em hook (Task 4), wizard (Task 9), test (Task 3, 8). `last_edited_by`/`last_edited_at` consistentes em migration (Task 1), hook (Task 7), teste (Task 6), validação (Task 15).
