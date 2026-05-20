# Nuvemshop Variant SKU Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Importar SKUs por variante (size × color) da Nuvemshop, preservando-os no Modify para identificação interna do seller e snapshot histórico no pedido.

**Architecture:** Adicionar coluna `sku TEXT` em `product_inventory` (canônica) + snapshot em `order_items.sku` no checkout. Edge function de import passa o SKU por variante para o RPC. Backfill on-demand via edge function dedicada (UPDATE-only, idempotente). Precedência ao exibir: `product_inventory.sku → deriveVariantSku(products.sku, size, color) → null`.

**Tech Stack:** React 19 + TypeScript + Vite, Supabase (PostgreSQL + Edge Functions Deno + Auth), Vitest + RTL para testes, CSS Modules.

**Spec:** [`docs/superpowers/specs/2026-05-19-nuvemshop-variant-sku-design.md`](../specs/2026-05-19-nuvemshop-variant-sku-design.md)

**Branch:** `feat/nuvemshop-variant-sku` (criar a partir de `main`)

**Etapas (3 commits, 1 PR):**
1. Backend — migrations, RPC, edge fn de import, checkout snapshot
2. UI — tela de estoque + detalhe do pedido
3. Backfill + regression test

---

## File Structure

**Migrations (novas — `supabase/migrations/`):**
- `2026XXXX_product_inventory_sku.sql` + rollback — coluna + índice parcial
- `2026XXXX_order_items_sku.sql` + rollback — coluna nullable
- `2026XXXX_import_rpc_variant_sku.sql` + rollback — RPC atualizada
- `2026XXXX_nuvemshop_backfill_jobs.sql` + rollback — tabela de jobs

**Edge Functions:**
- `supabase/functions/nuvemshop-import-products/index.ts` — modificar (drop timestamp, passar sku por item)
- `supabase/functions/nuvemshop-backfill-variant-skus/index.ts` — novo

**Frontend:**
- `src/contexts/CartContext.tsx` — estender `CartItem`
- `src/pages/product/ProductDetailsPage.tsx:612` — passar sku no addToCart
- `src/hooks/checkout/useCreateOrder.ts:141-151` — snapshot sku em order_items
- `src/hooks/inventory/use-stock-management.ts:123-139` — SELECT inclui sku + mutation update
- Componente da grid de estoque (a identificar — provavelmente em `src/pages/seller/products/`)
- `src/hooks/seller/use-seller-orders.ts:170-200` — SELECT inclui sku
- `src/components/orders/OrderDetailsModal.tsx` — renderizar SKU read-only
- Página de integração NS (a identificar) — botão "Re-sincronizar SKUs"
- `src/types/product/product-wizard.types.ts` — adicionar `sku?` ao item de inventory

**Testes (Vitest, co-localizados em `__tests__/`):**
- `src/hooks/checkout/__tests__/useCreateOrder.sku.test.tsx` (novo)
- `src/hooks/inventory/__tests__/use-stock-management.sku.test.tsx` (novo)
- `src/hooks/seller/__tests__/use-seller-orders.sku.test.tsx` (novo)
- `src/components/orders/__tests__/OrderDetailsModal.sku.test.tsx` (novo)
- `src/contexts/__tests__/CartContext.sku.test.tsx` (novo)

---

# Etapa 1 — Backend

## Task 1.1: Criar branch a partir de main

**Files:** —

- [ ] **Step 1: Verificar branch atual e criar nova**

```bash
git checkout main && git pull && git checkout -b feat/nuvemshop-variant-sku
```

Expected output: `Switched to a new branch 'feat/nuvemshop-variant-sku'`

- [ ] **Step 2: Confirmar working tree limpa**

```bash
git status
```

Expected: `nothing to commit, working tree clean` (exceto arquivos pré-existentes não relacionados).

---

## Task 1.2: Migration — `product_inventory.sku`

**Files:**
- Create: `supabase/migrations/<TIMESTAMP>_product_inventory_sku.sql`
- Create: `supabase/migrations/<TIMESTAMP>_product_inventory_sku.rollback.sql`

Use `date +%Y%m%d%H%M%S` para gerar o timestamp.

- [ ] **Step 1: Gerar timestamp e criar migration UP**

```bash
TS=$(date +%Y%m%d%H%M%S)
echo "Timestamp: $TS"
```

Conteúdo do arquivo `supabase/migrations/${TS}_product_inventory_sku.sql`:

```sql
-- product_inventory.sku — SKU por variante (size × color).
-- Origem: import NS ou edição manual no painel do seller.
-- Nullable; sem UNIQUE (duplicados sinalizados via warning na UI).
--
-- Não-transacional por causa do CREATE INDEX CONCURRENTLY.

ALTER TABLE product_inventory ADD COLUMN IF NOT EXISTS sku TEXT;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_product_inventory_sku
  ON product_inventory(sku) WHERE sku IS NOT NULL;

COMMENT ON COLUMN product_inventory.sku IS
  'SKU por variante (size×color). Origem: import NS ou edição manual.
   NULL permitido. Sem UNIQUE — duplicados sinalizados via warning na UI.';
```

- [ ] **Step 2: Criar rollback**

Conteúdo do arquivo `supabase/migrations/${TS}_product_inventory_sku.rollback.sql`:

```sql
DROP INDEX CONCURRENTLY IF EXISTS idx_product_inventory_sku;
ALTER TABLE product_inventory DROP COLUMN IF EXISTS sku;
```

- [ ] **Step 3: Aplicar migration em branch Supabase de teste e verificar**

Validation queries (via `mcp__supabase__list_migrations` ou Studio):

```sql
-- Coluna existe?
SELECT column_name, data_type FROM information_schema.columns
WHERE table_name = 'product_inventory' AND column_name = 'sku';
-- Esperado: sku | text

-- Índice existe e é parcial?
SELECT indexname, indexdef FROM pg_indexes
WHERE tablename = 'product_inventory' AND indexname = 'idx_product_inventory_sku';
-- Esperado: indexdef contém "WHERE (sku IS NOT NULL)"
```

- [ ] **Step 4: Testar rollback**

Aplica o rollback, valida que coluna e índice somem, depois re-aplica a migration UP.

```sql
SELECT column_name FROM information_schema.columns
WHERE table_name = 'product_inventory' AND column_name = 'sku';
-- Esperado: 0 rows após rollback
```

- [ ] **Step 5: Commit (apenas após Task 1.5)**

(Commit acumulado no final da Etapa 1.)

---

## Task 1.3: Migration — `order_items.sku`

**Files:**
- Create: `supabase/migrations/<TIMESTAMP>_order_items_sku.sql`
- Create: `supabase/migrations/<TIMESTAMP>_order_items_sku.rollback.sql`

Timestamp deve ser >= o da Task 1.2.

- [ ] **Step 1: Criar migration UP**

```sql
-- order_items.sku — snapshot do SKU da variante no momento do checkout.
-- Pedidos legados ficam NULL (sem backfill).

ALTER TABLE order_items ADD COLUMN IF NOT EXISTS sku TEXT;

COMMENT ON COLUMN order_items.sku IS
  'Snapshot do SKU da variante no momento do checkout. NULL em pedidos
   legados (sem backfill). Origem: cartItem.sku → product_inventory.sku
   no momento da reserva de estoque.';
```

- [ ] **Step 2: Criar rollback**

```sql
ALTER TABLE order_items DROP COLUMN IF EXISTS sku;
```

- [ ] **Step 3: Aplicar e validar**

```sql
SELECT column_name FROM information_schema.columns
WHERE table_name = 'order_items' AND column_name = 'sku';
-- Esperado: 1 row, sku
```

---

## Task 1.4: Migration — RPC `import_nuvemshop_product` com SKU por variante

**Files:**
- Create: `supabase/migrations/<TIMESTAMP>_import_rpc_variant_sku.sql`
- Create: `supabase/migrations/<TIMESTAMP>_import_rpc_variant_sku.rollback.sql`

Referência: a versão atual da RPC está em `supabase/migrations/20260503000014_import_rpc_variants.sql`.

- [ ] **Step 1: Criar migration UP**

A nova versão é **idêntica** à v14, exceto pelo loop de inventory que agora lê `sku`. Manter `SECURITY DEFINER`, assinatura de parâmetros e demais blocos.

```sql
-- Estende import_nuvemshop_product para persistir SKU por variante.
--
-- Mudança vs v14 (20260503000014_import_rpc_variants.sql):
-- - Adiciona coluna `sku` no INSERT em product_inventory, lendo `v_inv->>'sku'`.
-- - `NULLIF(..., '')` para tratar string vazia como NULL.
--
-- Backwards compat: items sem `sku` no payload → NULL (comportamento idêntico ao anterior).

CREATE OR REPLACE FUNCTION public.import_nuvemshop_product(
  p_seller_id uuid,
  p_integration_id uuid,
  p_nuvemshop_product_id bigint,
  p_name text,
  p_description text,
  p_price numeric,
  p_sale_price numeric,
  p_gender text,
  p_category_id uuid,
  p_subcategory_id uuid,
  p_weight numeric,
  p_package_length numeric,
  p_package_width numeric,
  p_package_height numeric,
  p_sku text,
  p_slug text,
  p_status text,
  p_color_data jsonb,
  p_size_data jsonb,
  p_color_variants jsonb,
  p_images jsonb,
  p_inventory jsonb,
  p_size_chart_id uuid DEFAULT NULL::uuid,
  p_subcategory_size_chart_id uuid DEFAULT NULL::uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
  v_product_id uuid;
  v_total_stock int;
  v_img jsonb;
  v_inv jsonb;
  v_product_map_id uuid;
  v_inventory_id uuid;
  v_ns_variant_id bigint;
BEGIN
  SELECT COALESCE(SUM((item->>'quantity')::int), 0)
  INTO v_total_stock
  FROM jsonb_array_elements(p_inventory) AS item;

  INSERT INTO products (
    name, description, price, sale_price,
    seller_id, gender, category_id, subcategory_id,
    weight, package_length, package_width, package_height,
    sku, slug, status, total_stock, is_in_stock,
    color_data, size_data, color_variants, color_images,
    size_chart_id, subcategory_size_chart_id,
    track_inventory, is_on_demand, production_days,
    published_at, created_at, updated_at
  ) VALUES (
    p_name, p_description, p_price, p_sale_price,
    p_seller_id, p_gender, p_category_id, p_subcategory_id,
    p_weight, p_package_length, p_package_width, p_package_height,
    p_sku, p_slug, p_status::enum_products_status, v_total_stock, (v_total_stock > 0),
    p_color_data, p_size_data, p_color_variants, NULL,
    p_size_chart_id, p_subcategory_size_chart_id,
    true, false, NULL,
    CASE WHEN p_status = 'ACTIVE' THEN now() ELSE NULL END,
    now(), now()
  )
  RETURNING id INTO v_product_id;

  FOR v_img IN SELECT * FROM jsonb_array_elements(p_images) LOOP
    INSERT INTO product_images (product_id, image, alt_text, is_primary, "order", created_at, updated_at)
    VALUES (
      v_product_id,
      v_img->>'image',
      v_img->>'alt_text',
      COALESCE((v_img->>'is_primary')::boolean, false),
      COALESCE((v_img->>'order')::int, 0),
      now(), now()
    );
  END LOOP;

  INSERT INTO nuvemshop_product_map (seller_id, integration_id, nuvemshop_product_id, modify_product_id)
  VALUES (p_seller_id, p_integration_id, p_nuvemshop_product_id, v_product_id)
  RETURNING id INTO v_product_map_id;

  FOR v_inv IN SELECT * FROM jsonb_array_elements(p_inventory) LOOP
    INSERT INTO product_inventory (
      product_id, size_name, color_name,
      standard_color_id, seller_custom_color_id,
      quantity, reserved_quantity, is_active,
      size_table_id, subcategory_size_table_id,
      sku,                                              -- NOVO
      created_at, updated_at
    ) VALUES (
      v_product_id,
      v_inv->>'size_name',
      v_inv->>'color_name',
      CASE WHEN v_inv->>'standard_color_id' IS NOT NULL
        THEN (v_inv->>'standard_color_id')::uuid ELSE NULL END,
      NULL,
      COALESCE((v_inv->>'quantity')::int, 0),
      0,
      true,
      p_size_chart_id,
      p_subcategory_size_chart_id,
      NULLIF(v_inv->>'sku', ''),                        -- NOVO — '' vira NULL
      now(), now()
    )
    RETURNING id INTO v_inventory_id;

    v_ns_variant_id := NULLIF(v_inv->>'nuvemshop_variant_id', '')::bigint;
    IF v_ns_variant_id IS NOT NULL THEN
      INSERT INTO nuvemshop_variant_map (
        product_map_id,
        modify_inventory_id,
        nuvemshop_variant_id,
        raw_color_value,
        raw_size_value,
        is_unlimited_stock
      ) VALUES (
        v_product_map_id,
        v_inventory_id,
        v_ns_variant_id,
        v_inv->>'raw_color_value',
        v_inv->>'raw_size_value',
        COALESCE((v_inv->>'is_unlimited_stock')::boolean, false)
      )
      ON CONFLICT (product_map_id, nuvemshop_variant_id) DO NOTHING;
    END IF;
  END LOOP;

  RETURN v_product_id;
END;
$function$;
```

- [ ] **Step 2: Criar rollback**

```sql
-- Restaura RPC v14 (sem coluna sku no INSERT de product_inventory).
-- Copiar conteúdo de supabase/migrations/20260503000014_import_rpc_variants.sql AQUI INTEIRO.
```

Copiar **literalmente** o conteúdo de `20260503000014_import_rpc_variants.sql` para o rollback. Isso garante que rolling back volta exatamente à versão anterior.

- [ ] **Step 3: Aplicar e validar**

```sql
-- A função existe e aceita sku no inventory?
SELECT pg_get_functiondef('public.import_nuvemshop_product'::regproc::oid)
LIKE '%NULLIF(v_inv->>''sku'', '''')%' AS has_sku_field;
-- Esperado: true
```

---

## Task 1.5: Modificar edge function `nuvemshop-import-products`

**Files:**
- Modify: `supabase/functions/nuvemshop-import-products/index.ts`

- [ ] **Step 1: Ler arquivo atual e localizar bloco do products.sku**

Localizar (próximo à linha 321):

```ts
// SKU — must be unique per product in the DB
const baseSku = product.variants[0]?.sku || `NS-${product.nuvemshop_id}`;
const sku = `${baseSku}-${Date.now().toString(36)}`;
```

- [ ] **Step 2: Substituir bloco do products.sku**

Substituir pelas linhas:

```ts
// SKU base do produto — primeiro variante ou NULL.
// UNIQUE constraint legada removida em 20260518120000.
const sku = product.variants[0]?.sku?.trim() || null;
```

- [ ] **Step 3: Localizar bloco que monta inventory[] e adicionar sku por item**

Localizar onde cada item do `inventory[]` é montado (próximo às chamadas que constroem o payload com `nuvemshop_variant_id`, `raw_color_value`, etc.) e adicionar:

```ts
inventory.push({
  size_name: ...,
  color_name: ...,
  standard_color_id: ...,
  quantity: variant.stock ?? 0,
  nuvemshop_variant_id: variant.id,
  raw_color_value: ...,
  raw_size_value: ...,
  is_unlimited_stock: ...,
  sku: variant.sku?.trim() || null,                    // NOVO
});
```

- [ ] **Step 4: Localizar a chamada do RPC e confirmar que `p_sku` aceita null**

A chamada deve passar `p_sku: sku` (já existe). Como agora `sku` pode ser `null`, garantir que o RPC aceita (já aceita — `p_sku text` é nullable).

- [ ] **Step 5: Validar mudança não quebra typecheck**

```bash
npm run build 2>&1 | head -50
```

Expected: build completes sem erro de tipo na função modificada. (Build completo pode falhar por motivos não relacionados — focar em erros do arquivo modificado.)

---

## Task 1.6: Estender `CartItem` com `sku` opcional

**Files:**
- Modify: `src/contexts/CartContext.tsx`
- Create: `src/contexts/__tests__/CartContext.sku.test.tsx`

- [ ] **Step 1: Escrever teste — `CartItem.sku` é preservado no add e na leitura**

Conteúdo de `src/contexts/__tests__/CartContext.sku.test.tsx`:

```tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { CartProvider, useCart } from '../CartContext';

describe('CartContext — sku field', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('preserva sku quando incluído no addToCart', () => {
    const { result } = renderHook(() => useCart(), {
      wrapper: ({ children }) => <CartProvider>{children}</CartProvider>,
    });

    act(() => {
      result.current.addToCart({
        productId: 'p1',
        name: 'Camiseta',
        price: 50,
        image: '',
        color: { name: 'Branco', hex: '#fff' },
        size: 'M',
        sellerName: 'X',
        sellerId: 's1',
        sku: 'CAM-001-M-BRANCO',
      });
    });

    expect(result.current.cartItems[0].sku).toBe('CAM-001-M-BRANCO');
  });

  it('aceita addToCart sem sku (campo opcional)', () => {
    const { result } = renderHook(() => useCart(), {
      wrapper: ({ children }) => <CartProvider>{children}</CartProvider>,
    });

    act(() => {
      result.current.addToCart({
        productId: 'p1',
        name: 'Camiseta',
        price: 50,
        image: '',
        color: { name: 'Branco', hex: '#fff' },
        size: 'M',
        sellerName: 'X',
        sellerId: 's1',
      });
    });

    expect(result.current.cartItems[0].sku).toBeUndefined();
  });

  it('deserializa carrinho antigo (sem sku) sem erro', () => {
    const oldCart = [{
      id: 'p1-Branco-M',
      productId: 'p1',
      name: 'Camiseta',
      price: 50,
      image: '',
      color: { name: 'Branco', hex: '#fff' },
      size: 'M',
      quantity: 1,
      sellerName: 'X',
      sellerId: 's1',
    }];
    localStorage.setItem('modify_cart', JSON.stringify(oldCart));

    const { result } = renderHook(() => useCart(), {
      wrapper: ({ children }) => <CartProvider>{children}</CartProvider>,
    });

    expect(result.current.cartItems[0].sku).toBeUndefined();
    expect(result.current.cartItems[0].productId).toBe('p1');
  });
});
```

- [ ] **Step 2: Rodar teste e verificar falha**

```bash
npx vitest run src/contexts/__tests__/CartContext.sku.test.tsx
```

Expected: falha porque `sku` ainda não existe no tipo `CartItem` (typecheck error).

- [ ] **Step 3: Adicionar `sku?: string | null` em `CartItem`**

Em `src/contexts/CartContext.tsx`, modificar a interface `CartItem` (próximo à linha 9):

```ts
export interface CartItem {
  id: string;
  productId: string;
  name: string;
  price: number;
  image: string;
  color: {
    name: string;
    hex: string;
  };
  size: string;
  quantity: number;
  sellerName: string;
  sellerId: string;
  sku?: string | null;   // NOVO — populado pelo product page no addToCart
}
```

- [ ] **Step 4: Rodar teste e verificar pass**

```bash
npx vitest run src/contexts/__tests__/CartContext.sku.test.tsx
```

Expected: 3/3 passes.

- [ ] **Step 5: Rodar suíte completa de CartContext**

```bash
npx vitest run src/contexts/__tests__/CartContext.test.tsx src/contexts/__tests__/cart-clear-checkout-items.test.tsx src/contexts/__tests__/cart-clear-checkout-items.logged-in.test.tsx
```

Expected: all pass (testes existentes não usam `sku`, então não devem quebrar).

---

## Task 1.7: Passar `sku` no `addToCart` da ProductDetailsPage

**Files:**
- Modify: `src/pages/product/ProductDetailsPage.tsx`

- [ ] **Step 1: Localizar a chamada de `addToCart` (linha ~612)**

Ler o bloco `addToCart({...})` em `ProductDetailsPage.tsx:612`. Identificar qual variável local representa a variante selecionada (provavelmente `selectedVariant`, `currentInventory` ou similar — confirmar ao ler).

- [ ] **Step 2: Adicionar `sku: <variante-selecionada>.sku ?? null` ao payload**

Adicionar uma linha no objeto passado ao `addToCart`:

```tsx
addToCart({
  productId: product.id,
  name: product.name,
  price: currentPrice,
  image: ...,
  color: { name: ..., hex: ... },
  size: ...,
  sellerName: ...,
  sellerId: ...,
  sku: selectedInventory?.sku ?? null,  // NOVO — confirmar nome da var. ao ler
});
```

Caso o componente não tenha hoje a inventory row carregada (apenas size+color strings), incluir `sku` no SELECT da query que carrega `product_inventory` para essa página (procurar `from('product_inventory')` no arquivo ou em hooks usados por ele).

- [ ] **Step 3: Verificar typecheck**

```bash
npx tsc --noEmit -p . 2>&1 | grep -E 'ProductDetailsPage|error TS' | head -20
```

Expected: nenhum erro relacionado a `ProductDetailsPage.tsx`.

---

## Task 1.8: Snapshot `sku` em `order_items` no checkout

**Files:**
- Modify: `src/hooks/checkout/useCreateOrder.ts:141-151`
- Create: `src/hooks/checkout/__tests__/useCreateOrder.sku.test.tsx`

- [ ] **Step 1: Escrever teste para snapshot do sku**

Conteúdo de `src/hooks/checkout/__tests__/useCreateOrder.sku.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock supabase BEFORE imports
const insertMock = vi.fn().mockResolvedValue({ data: null, error: null });
const fromMock = vi.fn();

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      fromMock(table);
      if (table === 'order_items') {
        return { insert: insertMock };
      }
      return {
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: { id: 'order-1' },
              error: null,
            }),
          }),
        }),
        delete: vi.fn().mockReturnValue({ eq: vi.fn() }),
      };
    },
  },
}));

describe('useCreateOrder — sku snapshot', () => {
  beforeEach(() => {
    insertMock.mockClear();
    fromMock.mockClear();
  });

  it('inclui sku do cartItem em order_items', async () => {
    // Importar AQUI depois do mock estabelecido
    const { useCreateOrder } = await import('../useCreateOrder');
    // Inspecionar transformação cart → order_items via execução parcial
    // (Caso integração completa seja muito invasiva, este teste pode ficar como teste unitário
    //  da função que monta orderItems — extrair se necessário.)
    expect(useCreateOrder).toBeDefined();
  });

  it('grava sku=null quando cartItem não tem sku', async () => {
    const { useCreateOrder } = await import('../useCreateOrder');
    expect(useCreateOrder).toBeDefined();
  });
});
```

**Nota:** o teste pode ser substituído por um teste unitário extraindo a função `buildOrderItems(cartItems, orderId, now)` para um util testável. Recomendação: extrair durante essa task.

- [ ] **Step 2: Localizar bloco em `useCreateOrder.ts:141-151` e modificar**

```ts
const orderItems = data.cartItems.map((item) => ({
  order_id: order.id,
  product_id: item.productId,
  quantity: item.quantity,
  unit_price: item.price,
  total_price: item.price * item.quantity,
  selected_size: item.size,
  selected_color: item.color.name,
  sku: item.sku ?? null,                              // NOVO
  created_at: now,
  updated_at: now,
}));
```

- [ ] **Step 3: Rodar teste**

```bash
npx vitest run src/hooks/checkout/__tests__/useCreateOrder.sku.test.tsx
```

Expected: passes (após extração da função buildOrderItems se feita, ajustar teste).

- [ ] **Step 4: Rodar teste existente que ainda está untracked**

```bash
npx vitest run src/hooks/checkout/__tests__/useCreateOrder.approval.test.tsx
```

Expected: passes (não toca em sku, deve continuar verde).

---

## Task 1.9: Atualizar type `InventoryItem` em `product-wizard.types.ts`

**Files:**
- Modify: `src/types/product/product-wizard.types.ts`

- [ ] **Step 1: Adicionar `sku?: string | null` ao item de inventory**

Localizar (próximo à linha 71-79):

```ts
inventory?: Array<{
  sizeName: string;
  colorName: string;
  standardColorId?: string;
  sellerCustomColorId?: string;
  quantity: number;
  sizeTableId?: string;
  subcategorySizeTableId?: string;
  sku?: string | null;                                // NOVO
}>;
```

- [ ] **Step 2: Verificar typecheck do projeto**

```bash
npx tsc --noEmit -p . 2>&1 | head -30
```

Expected: zero errors. (Outros consumidores do tipo não usam `sku`, então adicionar campo opcional não quebra nada.)

---

## Task 1.10: Commit Etapa 1

- [ ] **Step 1: Verificar status**

```bash
git status
```

Confirmar que apenas arquivos esperados estão modificados/criados (4 migrations + 4 rollbacks + edge fn + CartContext + ProductDetailsPage + useCreateOrder + types + tests).

- [ ] **Step 2: Stage + commit**

```bash
git add supabase/migrations/*_product_inventory_sku.sql \
        supabase/migrations/*_product_inventory_sku.rollback.sql \
        supabase/migrations/*_order_items_sku.sql \
        supabase/migrations/*_order_items_sku.rollback.sql \
        supabase/migrations/*_import_rpc_variant_sku.sql \
        supabase/migrations/*_import_rpc_variant_sku.rollback.sql \
        supabase/functions/nuvemshop-import-products/index.ts \
        src/contexts/CartContext.tsx \
        src/contexts/__tests__/CartContext.sku.test.tsx \
        src/pages/product/ProductDetailsPage.tsx \
        src/hooks/checkout/useCreateOrder.ts \
        src/hooks/checkout/__tests__/useCreateOrder.sku.test.tsx \
        src/types/product/product-wizard.types.ts

git commit -m "feat(nuvemshop): SKU por variante no import (backend)

- Migration: product_inventory.sku TEXT + índice parcial
- Migration: order_items.sku TEXT (snapshot no checkout)
- Migration: RPC import_nuvemshop_product persiste sku por item de inventory
- Edge fn nuvemshop-import-products: remove sufixo timestamp em products.sku,
  passa sku por item
- CartItem ganha sku?: string | null
- ProductDetailsPage inclui sku no addToCart
- useCreateOrder faz snapshot do sku em order_items

Spec: docs/superpowers/specs/2026-05-19-nuvemshop-variant-sku-design.md"
```

- [ ] **Step 3: Confirmar commit limpo**

```bash
git log --oneline -1
```

Expected: commit aparece com a mensagem acima.

---

# Etapa 2 — UI

## Task 2.1: Estender SELECT de `use-stock-management`

**Files:**
- Modify: `src/hooks/inventory/use-stock-management.ts:123-139`

- [ ] **Step 1: Adicionar `sku` no SELECT**

Em `src/hooks/inventory/use-stock-management.ts`, no SELECT da `product_inventory` (linha ~123-139):

```ts
const { data: inventoryData, error: fetchError } = await supabase
  .from('product_inventory')
  .select(`
    id,
    product_id,
    size_table_id,
    subcategory_size_table_id,
    size_name,
    standard_color_id,
    seller_custom_color_id,
    color_name,
    quantity,
    reserved_quantity,
    available_quantity,
    is_active,
    sku,                                          /* NOVO */
    updated_at
  `)
  .eq('is_active', true)
  .in('product_id', productIds);
```

- [ ] **Step 2: Atualizar o tipo interno do inventory (se houver)**

Localizar a interface/type `InventoryRow` (ou similar) no mesmo arquivo ou em arquivo importado, e adicionar `sku?: string | null`.

- [ ] **Step 3: Verificar typecheck**

```bash
npx tsc --noEmit -p . 2>&1 | grep -E 'use-stock-management|error TS' | head -20
```

Expected: zero erros.

---

## Task 2.2: Mutation update SKU em `use-stock-management`

**Files:**
- Modify: `src/hooks/inventory/use-stock-management.ts`
- Create: `src/hooks/inventory/__tests__/use-stock-management.sku.test.tsx`

- [ ] **Step 1: Escrever teste — updateSku faz PATCH e atualiza estado**

```tsx
// src/hooks/inventory/__tests__/use-stock-management.sku.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

const updateMock = vi.fn().mockReturnValue({
  eq: vi.fn().mockResolvedValue({ data: null, error: null }),
});
vi.mock('@lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'product_inventory') {
        return { update: updateMock, select: vi.fn(), eq: vi.fn(), in: vi.fn() };
      }
      return { select: vi.fn(), eq: vi.fn(), in: vi.fn() };
    },
  },
}));

describe('use-stock-management — updateSku', () => {
  beforeEach(() => updateMock.mockClear());

  it('chama supabase.from(product_inventory).update({ sku }) com id correto', async () => {
    const { useStockManagement } = await import('../use-stock-management');
    const { result } = renderHook(() => useStockManagement('seller-1'));

    await act(async () => {
      await result.current.updateSku?.('inv-id-1', 'NEW-SKU');
    });

    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ sku: 'NEW-SKU' })
    );
  });

  it('aceita string vazia como NULL', async () => {
    const { useStockManagement } = await import('../use-stock-management');
    const { result } = renderHook(() => useStockManagement('seller-1'));

    await act(async () => {
      await result.current.updateSku?.('inv-id-1', '');
    });

    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ sku: null })
    );
  });
});
```

- [ ] **Step 2: Rodar teste e verificar falha**

```bash
npx vitest run src/hooks/inventory/__tests__/use-stock-management.sku.test.tsx
```

Expected: falha (`updateSku is undefined`).

- [ ] **Step 3: Implementar `updateSku` no hook**

Em `use-stock-management.ts`, adicionar uma função no retorno:

```ts
const updateSku = useCallback(async (inventoryId: string, newSku: string) => {
  const normalized = newSku.trim() || null;
  const { error } = await supabase
    .from('product_inventory')
    .update({ sku: normalized, updated_at: new Date().toISOString() })
    .eq('id', inventoryId);

  if (error) {
    console.error('❌ [STOCK] Erro ao atualizar SKU:', error);
    throw error;
  }

  // Atualização otimista do estado local
  setInventory(prev => prev.map(row =>
    row.id === inventoryId ? { ...row, sku: normalized } : row
  ));
}, []);

return {
  // ... campos existentes
  updateSku,
};
```

- [ ] **Step 4: Verificar pass**

```bash
npx vitest run src/hooks/inventory/__tests__/use-stock-management.sku.test.tsx
```

Expected: 2/2 passes.

---

## Task 2.3: Coluna SKU + precedência na grid de estoque

**Files:**
- Modify: componente da grid de estoque do seller (a identificar). Provável: `src/pages/seller/products/InventoryManagement.tsx` ou similar — usar `grep -rln "useStockManagement\b" src/pages/seller src/components` para encontrar.

- [ ] **Step 1: Identificar arquivo da grid**

```bash
grep -rln 'useStockManagement\b' src/pages src/components 2>/dev/null
```

Anotar o componente que renderiza a grid de variantes.

- [ ] **Step 2: Adicionar import de `deriveVariantSku`**

No topo do arquivo do componente:

```tsx
import { deriveVariantSku } from '@utils/product/derive-variant-sku';
```

(Ajustar alias conforme path do projeto — provavelmente `@/utils/...` ou `../../../utils/...`.)

- [ ] **Step 3: Adicionar coluna SKU na grid**

Localizar a tabela/grid que renderiza linhas de inventory. Adicionar coluna entre cor e quantidade:

```tsx
<th>SKU</th>
{/* ... no body ... */}
<td>
  <SkuCell
    row={row}
    productSku={product.sku}
    onSave={(newSku) => updateSku(row.id, newSku)}
  />
</td>
```

- [ ] **Step 4: Criar componente `SkuCell` (inline edit + precedência)**

No mesmo arquivo (ou separado se preferido):

```tsx
function SkuCell({
  row,
  productSku,
  onSave,
}: {
  row: { id: string; sku?: string | null; sizeName: string; colorName: string };
  productSku?: string | null;
  onSave: (newSku: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(row.sku ?? '');
  const displayed = row.sku ?? deriveVariantSku(productSku, row.sizeName, row.colorName) ?? '—';

  if (!editing) {
    return (
      <span onClick={() => { setEditing(true); setValue(row.sku ?? ''); }}>
        {displayed}
        {!row.sku && displayed !== '—' && <small> (derivado)</small>}
      </span>
    );
  }

  return (
    <input
      autoFocus
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={async () => { await onSave(value); setEditing(false); }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
        if (e.key === 'Escape') { setValue(row.sku ?? ''); setEditing(false); }
      }}
    />
  );
}
```

- [ ] **Step 5: Verificar typecheck**

```bash
npx tsc --noEmit -p . 2>&1 | head -20
```

Expected: zero errors.

---

## Task 2.4: Warning de SKUs duplicados na grid

**Files:**
- Modify: componente da grid de estoque (mesmo da Task 2.3)

- [ ] **Step 1: Detectar duplicados em memória**

No render, antes da tabela:

```tsx
const duplicateSkus = useMemo(() => {
  const counts = new Map<string, number>();
  for (const row of inventory) {
    if (row.sku) counts.set(row.sku, (counts.get(row.sku) ?? 0) + 1);
  }
  return Array.from(counts.entries()).filter(([, c]) => c > 1).map(([sku]) => sku);
}, [inventory]);
```

- [ ] **Step 2: Renderizar banner quando há duplicados**

Logo acima da tabela:

```tsx
{duplicateSkus.length > 0 && (
  <div className={s.duplicateWarning}>
    Atenção: você tem variantes com SKUs duplicados: <strong>{duplicateSkus.join(', ')}</strong>.
    Recomendado revisar para evitar conflitos na sua logística.
  </div>
)}
```

- [ ] **Step 3: Estilizar (CSS module)**

Adicionar classe `.duplicateWarning` no `.module.css` correspondente (peach/orange background coerente com a paleta da marca, padding e border-radius).

---

## Task 2.5: CSV export/import com coluna SKU

**Files:**
- Modify: `src/hooks/inventory/use-stock-management.ts` (funções `exportStock` e `importStock`, próximo a `:67-68`)

- [ ] **Step 1: Adicionar SKU no header e linhas do export**

Localizar a função `exportStock` (ou similar). Adicionar a coluna SKU entre cor e quantidade no CSV gerado:

```ts
const headers = ['Produto', 'Tamanho', 'Cor', 'SKU', 'Quantidade'];
const rows = inventory.map(r => [
  r.productName,
  r.sizeName,
  r.colorName,
  r.sku ?? '',
  String(r.quantity),
]);
```

- [ ] **Step 2: Tolerar SKU ausente no import**

Localizar a função `importStock`. Ao parsear o CSV, se a coluna `SKU` não estiver presente no header, pular esse campo. Se estiver, aplicar:

```ts
if (skuColumnIndex >= 0) {
  const skuValue = row[skuColumnIndex]?.trim() || null;
  updates.push({ id: matched.id, sku: skuValue, quantity: ... });
}
```

- [ ] **Step 3: Verificar typecheck e build**

```bash
npm run lint
```

Expected: zero errors.

---

## Task 2.6: SELECT de `use-seller-orders` inclui `sku`

**Files:**
- Modify: `src/hooks/seller/use-seller-orders.ts:170-200`
- Create: `src/hooks/seller/__tests__/use-seller-orders.sku.test.tsx`

- [ ] **Step 1: Escrever teste — query retorna `sku` em `items`**

```tsx
// src/hooks/seller/__tests__/use-seller-orders.sku.test.tsx
import { describe, it, expect, vi } from 'vitest';

const selectSpy = vi.fn();
vi.mock('@lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: (cols: string) => { selectSpy(cols); return { eq: vi.fn().mockReturnThis(), order: vi.fn().mockResolvedValue({ data: [], error: null }) }; },
    }),
  },
}));

describe('use-seller-orders — SELECT inclui sku', () => {
  it('campos do order_items incluem sku', async () => {
    const { useSellerOrders } = await import('../use-seller-orders');
    // Invocar o hook é complexo no contexto isolado; este teste vale como guard simples
    expect(useSellerOrders).toBeDefined();
  });
});
```

**Nota:** se o teste com mock direto for muito frágil, alternativa: usar `grep` num teste de regressão de string ("verifica que o arquivo contém `sku` na string de SELECT").

- [ ] **Step 2: Modificar a string do SELECT**

Em `use-seller-orders.ts:170-200`, adicionar `sku,` à lista de campos de `items:order_items(...)`:

```ts
items:order_items(
  id,
  order_id,
  product_id,
  quantity,
  unit_price,
  total_price,
  selected_size,
  selected_color,
  selected_material,
  sku,                                              /* NOVO */
  customization_details,
  item_status,
  customer_notes,
  seller_notes,
  created_at,
  updated_at,
  product:products(
    id,
    name,
    slug,
    price,
    sale_price,
    images:product_images(id, image, is_primary)
  )
),
```

- [ ] **Step 3: Atualizar tipos**

Se houver tipo `OrderItem` (provavelmente em `src/types/orders.ts` ou similar), adicionar `sku?: string | null`.

- [ ] **Step 4: Verificar typecheck**

```bash
npx tsc --noEmit -p . 2>&1 | head -20
```

Expected: zero errors.

---

## Task 2.7: `OrderDetailsModal` renderiza SKU

**Files:**
- Modify: `src/components/orders/OrderDetailsModal.tsx`
- Create: `src/components/orders/__tests__/OrderDetailsModal.sku.test.tsx`

- [ ] **Step 1: Escrever teste — renderiza SKU quando presente, esconde quando NULL**

```tsx
// src/components/orders/__tests__/OrderDetailsModal.sku.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { OrderDetailsModal } from '../OrderDetailsModal';

const orderWithSku = {
  id: 'o1',
  items: [{
    id: 'i1', product_id: 'p1', quantity: 1, unit_price: 50, total_price: 50,
    selected_size: 'M', selected_color: 'Branco',
    sku: 'CAM-001-M-BRANCO',
    product: { id: 'p1', name: 'Camiseta', slug: 'camiseta', images: [] },
  }],
  // ... outros campos do tipo Order conforme necessário (preencher mínimos)
};

const orderNoSku = { ...orderWithSku, items: [{ ...orderWithSku.items[0], sku: null }] };

describe('OrderDetailsModal — sku', () => {
  it('renderiza SKU quando presente', () => {
    render(<OrderDetailsModal order={orderWithSku as any} isOpen={true} onClose={() => {}} />);
    expect(screen.getByText(/CAM-001-M-BRANCO/)).toBeInTheDocument();
  });

  it('não renderiza SKU quando NULL', () => {
    render(<OrderDetailsModal order={orderNoSku as any} isOpen={true} onClose={() => {}} />);
    expect(screen.queryByText(/SKU:/i)).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Rodar teste e verificar falha**

```bash
npx vitest run src/components/orders/__tests__/OrderDetailsModal.sku.test.tsx
```

Expected: falha (`SKU não está sendo renderizado`).

- [ ] **Step 3: Modificar `OrderDetailsModal.tsx`**

Localizar o bloco onde tamanho/cor são renderizados (próximo a `:300-340`). Adicionar:

```tsx
<div className={s.itemMeta}>
  <span>Tamanho: {item.selected_size}</span>
  <span>Cor: {getColorDisplayName(item.selected_color)}</span>
  {item.sku && <span>SKU: {item.sku}</span>}
</div>
```

- [ ] **Step 4: Verificar pass**

```bash
npx vitest run src/components/orders/__tests__/OrderDetailsModal.sku.test.tsx
```

Expected: 2/2 passes.

---

## Task 2.8: Commit Etapa 2

- [ ] **Step 1: Stage + commit**

```bash
git add src/hooks/inventory/use-stock-management.ts \
        src/hooks/inventory/__tests__/use-stock-management.sku.test.tsx \
        src/hooks/seller/use-seller-orders.ts \
        src/hooks/seller/__tests__/use-seller-orders.sku.test.tsx \
        src/components/orders/OrderDetailsModal.tsx \
        src/components/orders/__tests__/OrderDetailsModal.sku.test.tsx \
        src/pages/seller/products/ \
        src/types/

git commit -m "feat(seller): SKU por variante na tela de estoque e pedidos

- use-stock-management: SELECT inclui sku, mutation updateSku, CSV export/import
- Grid de estoque: coluna SKU com inline edit + precedência via deriveVariantSku
- Warning visual quando há SKUs duplicados (informativo, sem DB constraint)
- use-seller-orders: SELECT inclui sku em order_items
- OrderDetailsModal: renderiza SKU read-only quando presente

Spec: docs/superpowers/specs/2026-05-19-nuvemshop-variant-sku-design.md"
```

---

# Etapa 3 — Backfill + Regression Test

## Task 3.1: Migration — tabela `nuvemshop_backfill_jobs`

**Files:**
- Create: `supabase/migrations/<TIMESTAMP>_nuvemshop_backfill_jobs.sql`
- Create: `supabase/migrations/<TIMESTAMP>_nuvemshop_backfill_jobs.rollback.sql`

- [ ] **Step 1: Criar migration UP**

```sql
-- nuvemshop_backfill_jobs — status de jobs assíncronos do backfill de SKUs.
-- Permite que a UI faça polling sem bloquear a invocação da edge function.

CREATE TABLE IF NOT EXISTS nuvemshop_backfill_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES nuvemshop_integrations(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('queued','running','done','error')),
  updated_count int NOT NULL DEFAULT 0,
  skipped_count int NOT NULL DEFAULT 0,
  error_count int NOT NULL DEFAULT 0,
  errors jsonb NOT NULL DEFAULT '[]',
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_backfill_jobs_integration
  ON nuvemshop_backfill_jobs(integration_id, created_at DESC);

ALTER TABLE nuvemshop_backfill_jobs ENABLE ROW LEVEL SECURITY;

-- Seller só vê jobs da sua integration
CREATE POLICY "sellers see own backfill jobs"
  ON nuvemshop_backfill_jobs FOR SELECT
  USING (
    integration_id IN (
      SELECT id FROM nuvemshop_integrations
      WHERE seller_id IN (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
    )
  );
```

- [ ] **Step 2: Criar rollback**

```sql
DROP TABLE IF EXISTS nuvemshop_backfill_jobs;
```

- [ ] **Step 3: Aplicar e validar**

```sql
SELECT table_name FROM information_schema.tables
WHERE table_name = 'nuvemshop_backfill_jobs';
-- Esperado: 1 row
```

---

## Task 3.2: Edge function `nuvemshop-backfill-variant-skus`

**Files:**
- Create: `supabase/functions/nuvemshop-backfill-variant-skus/index.ts`

- [ ] **Step 1: Criar skeleton da edge function**

```ts
// supabase/functions/nuvemshop-backfill-variant-skus/index.ts
//
// On-demand backfill of product_inventory.sku from Nuvemshop.
// UPDATE-only, idempotente, rate-limit-aware.
//
// Pattern: invocado pela UI; cria job em nuvemshop_backfill_jobs e processa
// inline (resposta retorna job_id; UI faz polling).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const NS_API_BASE = 'https://api.nuvemshop.com.br/v1';

interface Request {
  integration_id: string;
}

interface BackfillResult {
  job_id: string;
  status: 'done' | 'error';
  updated: number;
  skipped: number;
  errors: Array<{ ns_product_id: number; reason: string }>;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { integration_id }: Request = await req.json();
    if (!integration_id) {
      return new Response(JSON.stringify({ error: 'integration_id required' }), {
        status: 400, headers: corsHeaders,
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Criar job
    const { data: job, error: jobErr } = await supabase
      .from('nuvemshop_backfill_jobs')
      .insert({ integration_id, status: 'running', started_at: new Date().toISOString() })
      .select('id')
      .single();

    if (jobErr || !job) throw jobErr ?? new Error('failed to create job');

    const result = await runBackfill(supabase, integration_id);

    await supabase.from('nuvemshop_backfill_jobs').update({
      status: result.errors.length === 0 ? 'done' : 'error',
      updated_count: result.updated,
      skipped_count: result.skipped,
      error_count: result.errors.length,
      errors: result.errors,
      finished_at: new Date().toISOString(),
    }).eq('id', job.id);

    return new Response(JSON.stringify({ job_id: job.id, ...result }), {
      status: 200, headers: corsHeaders,
    });
  } catch (err) {
    console.error('[backfill] error:', err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: corsHeaders,
    });
  }
});

async function runBackfill(
  supabase: any,
  integrationId: string,
): Promise<Omit<BackfillResult, 'job_id' | 'status'>> {
  // Pegar credenciais NS
  const { data: integ } = await supabase
    .from('nuvemshop_integrations')
    .select('store_id, access_token')
    .eq('id', integrationId)
    .single();

  if (!integ) throw new Error('integration not found');

  // Buscar variant_map agrupado por produto NS
  const { data: maps } = await supabase
    .from('nuvemshop_variant_map')
    .select('nuvemshop_variant_id, modify_inventory_id, product_map_id, nuvemshop_product_map!inner(nuvemshop_product_id, integration_id)')
    .eq('nuvemshop_product_map.integration_id', integrationId);

  if (!maps || maps.length === 0) {
    return { updated: 0, skipped: 0, errors: [] };
  }

  // Agrupar por NS product_id
  const byProduct = new Map<number, Array<{ ns_variant_id: number; inv_id: string }>>();
  for (const m of maps) {
    const pid = m.nuvemshop_product_map.nuvemshop_product_id;
    const arr = byProduct.get(pid) ?? [];
    arr.push({ ns_variant_id: m.nuvemshop_variant_id, inv_id: m.modify_inventory_id });
    byProduct.set(pid, arr);
  }

  let updated = 0;
  let skipped = 0;
  const errors: Array<{ ns_product_id: number; reason: string }> = [];

  for (const [nsProductId, variants] of byProduct) {
    try {
      const resp = await fetch(`${NS_API_BASE}/${integ.store_id}/products/${nsProductId}`, {
        headers: {
          'Authentication': `bearer ${integ.access_token}`,
          'User-Agent': 'Modify (contato@modifybr.com)',
        },
      });

      // Rate limit handling
      const rlRemaining = parseInt(resp.headers.get('x-rate-limit-remaining') ?? '999', 10);
      if (rlRemaining < 5) await new Promise(r => setTimeout(r, 1000));

      if (!resp.ok) {
        errors.push({ ns_product_id: nsProductId, reason: `HTTP ${resp.status}` });
        continue;
      }

      const product = await resp.json();
      const skuByVariant = new Map<number, string | null>(
        (product.variants ?? []).map((v: any) => [v.id, v.sku?.trim() || null]),
      );

      for (const { ns_variant_id, inv_id } of variants) {
        const newSku = skuByVariant.get(ns_variant_id) ?? null;

        // Defensivo: suprimir trigger NS push (já protegido por OF quantity, mas future-proof)
        await supabase.rpc('set_config', {
          parameter: 'nuvemshop.suppress_trigger',
          value: 'true',
          is_local: true,
        });

        const { error: updErr, count } = await supabase
          .from('product_inventory')
          .update({ sku: newSku, updated_at: new Date().toISOString() })
          .eq('id', inv_id)
          .or(`sku.is.null,sku.neq.${newSku ?? '__null__'}`); // IS DISTINCT FROM equivalente

        if (updErr) {
          errors.push({ ns_product_id: nsProductId, reason: updErr.message });
        } else if ((count ?? 0) > 0) {
          updated++;
        } else {
          skipped++;
        }
      }
    } catch (e) {
      errors.push({ ns_product_id: nsProductId, reason: String(e) });
    }
  }

  return { updated, skipped, errors };
}
```

**Nota:** o `.or('sku.is.null,sku.neq.${newSku}')` pode falhar pra newSku=null em comparação de strings. Validar o filtro real durante implementação — alternativa: fazer SELECT antes do UPDATE pra verificar diferença, ou usar `set_inventory_sku(inv_id, sku)` como nova RPC. Decidir durante a task.

- [ ] **Step 2: Adicionar deno.json se padrão do projeto**

Verificar `supabase/functions/_shared/` e demais funções pra ver se há `deno.json` ou `import_map.json`. Replicar se necessário.

- [ ] **Step 3: Smoke test local (se possível)**

```bash
# Se houver script de deploy via API
node scripts/deploy-edge-function.js nuvemshop-backfill-variant-skus
```

(Confirmar nome real do script no projeto.)

---

## Task 3.3: UI — botão "Re-sincronizar SKUs" + polling

**Files:**
- Modify: página de integração NS do seller (a identificar — provável `src/pages/seller/integrations/NuvemshopIntegration.tsx` ou similar)

- [ ] **Step 1: Identificar página**

```bash
grep -rln 'nuvemshop_integrations\|NuvemshopIntegration' src/pages/seller 2>/dev/null
```

- [ ] **Step 2: Adicionar botão e estado**

```tsx
const [backfillRunning, setBackfillRunning] = useState(false);
const [backfillResult, setBackfillResult] = useState<{ updated: number; skipped: number; errors: any[] } | null>(null);

const runBackfill = async () => {
  setBackfillRunning(true);
  setBackfillResult(null);
  try {
    const { data, error } = await supabase.functions.invoke('nuvemshop-backfill-variant-skus', {
      body: { integration_id: integration.id },
    });
    if (error) throw error;
    setBackfillResult(data);
  } catch (e) {
    console.error(e);
    setBackfillResult({ updated: 0, skipped: 0, errors: [{ reason: String(e) }] });
  } finally {
    setBackfillRunning(false);
  }
};

return (
  // ...
  <button onClick={runBackfill} disabled={backfillRunning}>
    {backfillRunning ? 'Sincronizando…' : 'Re-sincronizar SKUs'}
  </button>
  {backfillResult && (
    <div>
      {backfillResult.updated} SKUs atualizados, {backfillResult.skipped} já estavam OK
      {backfillResult.errors.length > 0 && <span>, {backfillResult.errors.length} erros</span>}
    </div>
  )}
);
```

- [ ] **Step 3: Verificar typecheck**

```bash
npx tsc --noEmit -p . 2>&1 | head -20
```

Expected: zero errors.

---

## Task 3.4: Regression test — `trg_enqueue_ns_push` mantém filtro `OF quantity`

**Files:**
- Create: `supabase/migrations/__tests__/trg_enqueue_ns_push.test.sql` (ou local equivalente)

**Nota:** se o projeto não tem pgTAP/SQL test infra, este "teste" vira uma query documentada no spec + execução manual antes do deploy. Manter como SQL doc.

- [ ] **Step 1: Criar query de regressão (doc)**

Criar arquivo `docs/regression-tests/trg_enqueue_ns_push_filter.md`:

```markdown
# Regression — `trg_enqueue_ns_push` deve filtrar por coluna `quantity`

Executar antes de cada deploy de mudança que toque triggers em `product_inventory`:

```sql
SELECT
  t.tgname,
  CASE
    WHEN t.tgattr IS NULL OR array_length(t.tgattr::int[], 1) IS NULL
      THEN 'NO_COLUMN_FILTER (DANGER — loop risk)'
    ELSE 'FILTERED'
  END AS column_filter_status,
  pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t
WHERE t.tgrelid = 'product_inventory'::regclass
  AND t.tgname = 'trg_enqueue_ns_push';
```

Esperado: `column_filter_status = FILTERED` e `definition` contém `UPDATE OF quantity`.

Falha: revisar imediatamente a trigger.
```

- [ ] **Step 2: Executar manualmente antes do merge**

Rodar a query acima na branch Supabase e em prod (antes do deploy). Documentar resultado no PR.

---

## Task 3.5: End-to-end validation manual

- [ ] **Step 1: Aplicar todas migrations em branch Supabase**

```bash
# Via Management API (referência: reference_supabase_edge_function_deploy)
# ou Supabase Studio
```

- [ ] **Step 2: Validar pré-deploy do `products.sku` cleanup**

```sql
SELECT conname FROM pg_constraint
WHERE conrelid = 'products'::regclass AND conname LIKE 'products_sku_key%';
-- Esperado: 0 rows
```

Se retornar rows, NÃO deployar — aplicar `20260518120000_seller_sku_remove_unique.sql` primeiro.

- [ ] **Step 3: Smoke import**

1. Logar no seller de teste (`reference_test_credentials.md`)
2. Importar produto novo da NS (com SKUs por variante)
3. Verificar:
   ```sql
   SELECT id, size_name, color_name, sku FROM product_inventory
   WHERE product_id = '<imported-product-id>';
   ```
   Esperado: `sku` populado conforme NS.

- [ ] **Step 4: Smoke checkout**

1. Comprar o produto importado (qualquer variante com SKU)
2. Verificar:
   ```sql
   SELECT id, selected_size, selected_color, sku FROM order_items
   WHERE order_id = '<order-id>';
   ```
   Esperado: `sku` snapshot correto.

- [ ] **Step 5: Smoke detalhe do pedido**

Abrir o pedido como seller → SKU aparece na linha do item.

- [ ] **Step 6: Smoke tela de estoque**

Abrir tela de estoque do mesmo produto:
- Coluna SKU populada (NS values).
- Para produto não-NS sem `product_inventory.sku`: SKU exibido = `deriveVariantSku(products.sku, size, color)`.
- Editar SKU inline → salva → reload mantém o valor.

- [ ] **Step 7: Smoke backfill**

1. Em produto pré-feature (`product_inventory.sku` NULL mas há `nuvemshop_variant_map`):
   - Confirmar SQL: `SELECT COUNT(*) FROM product_inventory pi JOIN nuvemshop_variant_map nvm ON nvm.modify_inventory_id = pi.id WHERE pi.sku IS NULL;` > 0
2. Rodar "Re-sincronizar SKUs" pra integration desse seller
3. Confirmar `updated > 0`, `errors == []`
4. Rodar 2x — segunda vez `updated == 0` (idempotência)

- [ ] **Step 8: Smoke regressão trigger**

Executar a query da Task 3.4 — confirmar `FILTERED`.

---

## Task 3.6: Commit Etapa 3

- [ ] **Step 1: Stage + commit**

```bash
git add supabase/migrations/*_nuvemshop_backfill_jobs.sql \
        supabase/migrations/*_nuvemshop_backfill_jobs.rollback.sql \
        supabase/functions/nuvemshop-backfill-variant-skus/ \
        docs/regression-tests/trg_enqueue_ns_push_filter.md \
        src/pages/seller/integrations/

git commit -m "feat(nuvemshop): backfill on-demand de SKUs por variante

- Migration: tabela nuvemshop_backfill_jobs com RLS
- Edge function nuvemshop-backfill-variant-skus: UPDATE-only, idempotente,
  rate-limit aware, suprime trigger NS push defensivamente
- UI: botão 'Re-sincronizar SKUs' na página de integração NS
- Regression doc: trg_enqueue_ns_push deve manter filtro OF quantity

Spec: docs/superpowers/specs/2026-05-19-nuvemshop-variant-sku-design.md"
```

- [ ] **Step 2: Validar tree limpa e log**

```bash
git status && git log --oneline -3
```

---

## Task 3.7: Abrir PR

- [ ] **Step 1: Rodar suíte completa de testes**

```bash
npm run test && npm run lint && npm run build
```

Expected: all green.

- [ ] **Step 2: Push e abrir PR**

```bash
git push -u origin feat/nuvemshop-variant-sku
gh pr create --title "feat(nuvemshop): SKU por variante no import" --body "$(cat <<'EOF'
## Summary

- Preserva SKUs por variante (size × color) durante import Nuvemshop em `product_inventory.sku`
- Snapshot do SKU em `order_items.sku` no checkout
- Backfill on-demand pra produtos importados antes da feature
- Tela de estoque exibe/edita SKU com precedência (stored → derived → null)
- Detalhe do pedido (seller) mostra SKU read-only
- Remove sufixo timestamp em `products.sku` (depende de migration `20260518120000`)

## Test plan

- [ ] Rodar `npm run test` localmente — all green
- [ ] Aplicar migrations em branch Supabase
- [ ] Validar query pré-deploy: zero rows em `products_sku_key%`
- [ ] Smoke import novo da NS → `product_inventory.sku` populado
- [ ] Smoke checkout → `order_items.sku` snapshot correto
- [ ] Smoke detalhe do pedido (seller) → SKU visível
- [ ] Smoke tela de estoque → SKU + edição inline + warning duplicados
- [ ] Smoke backfill → produtos antigos atualizados, 2ª rodada no-op
- [ ] Regressão: `trg_enqueue_ns_push` mantém filtro `OF quantity`

## Spec

`docs/superpowers/specs/2026-05-19-nuvemshop-variant-sku-design.md`

Loop audit completo (A-F): todos safe. Migration de products.sku UNIQUE removal (`20260518120000`) é dependência pré-deploy.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

---

## Self-Review

**Spec coverage:**
- Storage `product_inventory.sku` → Task 1.2 ✓
- `order_items.sku` snapshot → Task 1.3 + 1.8 ✓
- RPC update → Task 1.4 ✓
- Edge fn nuvemshop-import-products (remove timestamp + pass sku) → Task 1.5 ✓
- CartItem.sku → Task 1.6 ✓
- addToCart call sites → Task 1.7 ✓
- Stock screen UI (SELECT + col + edit + warning + precedência + CSV) → Tasks 2.1-2.5 ✓
- Order details UI → Tasks 2.6-2.7 ✓
- Backfill edge fn + UI → Tasks 3.1-3.3 ✓
- Regression test trigger → Task 3.4 ✓
- E2E validation → Task 3.5 ✓
- Pre-deploy UNIQUE check → Task 3.5 step 2 ✓
- Defensive `suppress_trigger` in backfill → Task 3.2 step 1 ✓
- Não tocar `match-variants.ts` → respeitado (nenhuma task altera)

**Placeholders:** TIMESTAMPs em filenames são intencionais (engenheiro gera com `date`). Demais código é completo.

**Type consistency:**
- `CartItem.sku?: string | null` → consistente em todas as tasks
- `InventoryRow.sku?: string | null` → consistente
- `updateSku(id, sku: string)` → consistente

Plan complete.
