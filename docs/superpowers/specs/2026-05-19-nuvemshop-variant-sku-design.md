# Nuvemshop — SKU por variante no import

**Data:** 2026-05-19
**Status:** Spec aguardando review
**Spec relacionado:** [2026-05-18-seller-sku-design.md](./2026-05-18-seller-sku-design.md)

> **Revisão pós-redação (agente independente, worktree):**
> Correções incorporadas em 2026-05-19:
> - **Paths corrigidos:** `src/hooks/inventory/use-stock-management.ts` (não `hooks/seller/`); `src/components/orders/OrderDetailsModal.tsx` (não `components/seller/orders/`).
> - **Snapshot em `order_items.sku`:** `useCreateOrder.ts` **não consulta** `product_inventory`. Estratégia revisada: adicionar `sku?: string` em `CartItem` no momento do add-to-cart (product page já tem inventory carregada); ao montar `order_items`, usar `cartItem.sku ?? null`. Sem nova query no checkout.
> - **SELECT de pedidos do seller:** `src/hooks/seller/use-seller-orders.ts:170-200` (não citado antes) precisa incluir `sku` na lista de campos de `order_items` pro modal renderizar.
> - **Verificação de prod antes do deploy:** confirmar via `pg_constraint` que `products_sku_key*` não existe mais.
>
> **Auditoria de loops/ciclos (agente independente, worktree):**
> Loops A-F verificados — todos **safe**. Triggers em `product_inventory`, webhook NS, RPC re-entrance, order_items cascade, CartContext re-render e inline edit não criam ciclo. Detalhes:
> - `trg_enqueue_ns_push` é `AFTER UPDATE OF quantity` (filtro de coluna) — SKU-only UPDATE **não enfileira** NS push. Sem conflito com cron de stock-sync.
> - `nuvemshop-webhook/index.ts:17-23` só aceita `order/*` e `app/uninstalled` — não há handler de `product/updated`. NS não escreve de volta o SKU.
> - `use-stock-management.ts` usa `useState` + refetch manual, **não React Query**. Sem ciclo invalidate→refetch→PATCH.
> - `CartContext` deserializa carrinhos antigos sem schema validation — campo opcional `sku?` é backward-compat.
> - Pre-existing: `fn_decrement_stock_on_order_item` UPDATE em `quantity` dispara `trg_enqueue_ns_push` (sell-on-Modify → push NS). Intencional, não-loop (worker suppress fecha o ciclo). Adicionar `order_items.sku` não muda nada.
>
> Recomendações defensivas incorporadas abaixo:
> 1. Regression test pra trigger filter `OF quantity` (proteção contra broadening futuro)
> 2. Backfill usa `SET LOCAL nuvemshop.suppress_trigger='true'` defensivamente
> 3. `order_items.sku` populado no mesmo INSERT (sem UPDATE separado)

## Objetivo

Preservar o SKU que a Nuvemshop expõe **por variante** (tamanho × cor) durante o import de produtos. Hoje o import descarta os SKUs por variante, salvando só `variants[0].sku` (com sufixo timestamp) em `products.sku`. Resultado: o seller perde a identificação que usa no estoque físico/ERP dele.

## Contexto

### Estado atual

1. **NS API** expõe cada combinação (tamanho × cor) como uma `variant` com `sku: string | null` própria.
2. **Edge function** `supabase/functions/nuvemshop-import-products/index.ts:321-323` faz:
   ```ts
   const baseSku = product.variants[0]?.sku || `NS-${product.nuvemshop_id}`;
   const sku = `${baseSku}-${Date.now().toString(36)}`;
   ```
   - Pega só o primeiro variante e adiciona timestamp pra evitar conflito com UNIQUE legado em `products.sku`.
   - SKUs das demais variantes são jogados fora.
3. **Schema:**
   - `products.sku` (text) — UM SKU por produto. Não exibido ao seller hoje (não aparece em `InventoryManagement.tsx` nem em `OrderDetailsModal.tsx`).
   - `product_inventory` — uma linha por (size × color) com `quantity`, sem coluna `sku`.
   - `nuvemshop_variant_map` — liga `nuvemshop_variant_id` ↔ `product_inventory.id`. Sem coluna `sku`.
   - `order_items` — guarda `selected_size` e `selected_color` como texto; **sem FK pra `product_inventory`**.
4. **Util `deriveVariantSku`** (`src/utils/product/derive-variant-sku.ts`) já normaliza `<base>-<size>-<color>` em runtime — uso definido por [seller-sku-design](./2026-05-18-seller-sku-design.md). Funciona pra produtos cadastrados manualmente, **mas não pra SKUs arbitrários da NS** que o seller já tem registrado lá.

### Por que adicionar `product_inventory.sku` agora

O spec [2026-05-18-seller-sku-design.md](./2026-05-18-seller-sku-design.md) (linha 270) deferiu a coluna por SKU "quando houver demanda concreta". Este spec É a demanda: SKUs da NS são strings arbitrárias do seller — não derivam de `base+size+color`. Persistir é a única forma de preservar.

### Achados da revisão (worktree)

- `src/utils/nuvemshop/sync/match-variants.ts` é **código morto** em produção — só importado por testes e re-exportado em `index.ts`. Os matchers reais (`nuvemshop-sync-worker/process-job.ts:273-282`, `nuvemshop-drift-monitor/index.ts:78`) usam lookup direto por `nuvemshop_variant_id`. **Não tocar.**
- `trg_enqueue_ns_push` (`20260503000016`) dispara só em `UPDATE OF quantity`. Backfill que altera só `sku` **não causa loop NS-push**.
- `audit_inventory_changes` (`20260503000001`) dispara em INSERT também — backfill deve ser **UPDATE-only**.
- `order_items` não tem FK pra `product_inventory`. Mostrar SKU no pedido via JOIN por texto (size, color) é frágil (selected_color às vezes é UUID, às vezes nome). Solução: **denormalizar `order_items.sku` no checkout**.

## Decisões

1. **Nova coluna `product_inventory.sku TEXT`** (nullable). Casa canônica pro SKU por variante. Sem UNIQUE constraint — duplicados sinalizados via warning na UI.
2. **Nova coluna `order_items.sku TEXT`** (nullable). Snapshot do SKU no momento do checkout. Pedidos legados ficam NULL (sem backfill).
3. **NS SKU vazio → NULL.** Sem auto-geração, sem bloquear import.
4. **Backfill on-demand** via edge function dedicada. UPDATE-only, idempotente, rate-limit aware.
5. **Regra de precedência ao exibir SKU de variante:**
   ```
   1º product_inventory.sku           (NS import ou edição manual futura)
   2º deriveVariantSku(products.sku, size, color)   (manual, util existente)
   3º null
   ```
6. **Limpar `products.sku` do sufixo timestamp** — salvar `variants[0].sku` puro (ou NULL). **Dependência:** migration `20260518120000_seller_sku_remove_unique.sql` (commit `49db7e36`) precisa estar aplicada em prod antes do deploy desta feature, senão imports com `variants[0].sku` duplicado entre produtos do mesmo seller (raro mas possível) violariam o UNIQUE legado. **Verificação pré-deploy:**
   ```sql
   SELECT conname FROM pg_constraint
   WHERE conrelid = 'products'::regclass AND conname LIKE 'products_sku_key%';
   -- esperado: 0 rows
   ```
7. **NÃO mexer em `match-variants.ts`** — dead code, sem retorno.
8. **NÃO adicionar campo SKU no wizard `StockStep`** — produtos não-NS continuam com SKU derivado; coluna fica vazia na tela de estoque (aceitável).

## Schema

### Migration 1 — `2026XXXX_product_inventory_sku.sql`

```sql
-- Não-transacional (CONCURRENTLY)
ALTER TABLE product_inventory ADD COLUMN IF NOT EXISTS sku TEXT;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_product_inventory_sku
  ON product_inventory(sku) WHERE sku IS NOT NULL;

COMMENT ON COLUMN product_inventory.sku IS
  'SKU por variante (size×color). Origem: import NS ou edição manual.
   NULL permitido. Sem UNIQUE — duplicados sinalizados via warning na UI.';
```

**Rollback:** `DROP INDEX CONCURRENTLY IF EXISTS idx_product_inventory_sku;` + `ALTER TABLE ... DROP COLUMN IF EXISTS sku;`

**Interações verificadas:**
- `chk_quantity_non_negative` — só checa `quantity`. OK.
- `audit_inventory_changes` (trigger) — filtra `quantity_change != 0`, UPDATE só de `sku` não cria audit row. OK.
- `sync_product_stock` (trigger) — recomputa `total_stock`, harmless em SKU-only UPDATE. OK.
- `trg_enqueue_ns_push` — `AFTER UPDATE OF quantity`, não dispara em SKU UPDATE. OK.

### Migration 2 — `2026XXXX_order_items_sku.sql`

```sql
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS sku TEXT;

COMMENT ON COLUMN order_items.sku IS
  'Snapshot do SKU da variante no momento do checkout. NULL em pedidos
   legados (sem backfill). Origem: product_inventory.sku no momento da
   reserva de estoque.';
```

**Rollback:** `ALTER TABLE ... DROP COLUMN IF EXISTS sku;`

### Migration 3 — `2026XXXX_import_rpc_variant_sku.sql`

Atualiza `import_nuvemshop_product` RPC pra ler `sku` por item de inventory:

```sql
-- (extrato; resto da função idêntico à v14)
FOR v_inv IN SELECT * FROM jsonb_array_elements(p_inventory) LOOP
  INSERT INTO product_inventory (
    product_id, size_name, color_name,
    standard_color_id, seller_custom_color_id,
    quantity, reserved_quantity, is_active,
    size_table_id, subcategory_size_table_id,
    sku,                                        -- NOVO
    created_at, updated_at
  ) VALUES (
    v_product_id,
    v_inv->>'size_name',
    v_inv->>'color_name',
    ...,
    NULLIF(v_inv->>'sku', ''),                  -- NOVO — '' vira NULL
    now(), now()
  ) RETURNING id INTO v_inventory_id;
  -- (resto idêntico: nuvemshop_variant_map INSERT)
END LOOP;
```

**Rollback:** restaura RPC v14 (sem coluna `sku` no INSERT).

**Backwards-compat:** items sem `sku` no payload → `NULL` em `product_inventory.sku`. Comportamento idêntico ao atual.

## Etapa 1 — Backend

### `supabase/functions/nuvemshop-import-products/index.ts`

**Linhas ~321-323 — limpar `products.sku`:**
```ts
// Antes:
const baseSku = product.variants[0]?.sku || `NS-${product.nuvemshop_id}`;
const sku = `${baseSku}-${Date.now().toString(36)}`;

// Depois:
const sku = product.variants[0]?.sku?.trim() || null;
```

**Bloco que monta `inventory[]` — adicionar SKU por item:**
```ts
inventory.push({
  // ... campos atuais
  nuvemshop_variant_id: variant.id,
  sku: variant.sku?.trim() || null,            // NOVO
});
```

### `src/contexts/CartContext.tsx` (linha 9-23)

Adicionar `sku?: string | null` em `CartItem`:
```ts
export interface CartItem {
  id: string;
  productId: string;
  // ...
  sku?: string | null;   // NOVO — populado no add-to-cart pela product page
}
```

### Product page (chamadas de `addToCart`)

Onde o produto chama `addToCart({ productId, color, size, ... })`, incluir `sku` lido da variante selecionada (`product_inventory.sku` já disponível no fetch da página de produto). Se o produto vier sem SKU, passar `null`/`undefined`.

Localizar todos os call sites de `addToCart` (provavelmente em `pages/product/`, `components/ProductCard*`, `components/wishlist/*`) e estender o payload.

### `src/hooks/checkout/useCreateOrder.ts` (linha 141-151)

**Não há fetch de `product_inventory`** no checkout. Ao montar `order_items` a partir de `cartItems`:
```ts
const orderItems = cartItems.map(item => ({
  // ... campos atuais
  selected_size: item.size,
  selected_color: item.color.name,
  sku: item.sku ?? null,    // NOVO — snapshot
}));
```

**Fallback explícito:** se `cartItem.sku` é `undefined` (carrinho antigo de antes desta feature ou variante sem SKU), grava `NULL`. Sem nova query no checkout. Sem fallback fragile por (size+color).

Aceitação: carrinhos pré-feature → `order_items.sku = NULL`. Pedidos futuros → snapshot correto.

**Importante:** o `sku` deve ser populado **no mesmo INSERT** que cria a `order_items`, não num UPDATE subsequente. Evita disparar qualquer trigger futuro que possa ser adicionado em `order_items`.

### `src/types/product/product-wizard.types.ts` (linha ~71-79)

```ts
inventory?: Array<{
  sizeName: string;
  colorName: string;
  // ...
  sku?: string | null;     // NOVO — opcional, populado em imports NS
}>;
```

## Etapa 2 — UI

### Tela de estoque — `src/hooks/inventory/use-stock-management.ts` + componente

- `use-stock-management.ts:123-139` — incluir `sku` no SELECT de `product_inventory`.
- Componente consumidor (a confirmar durante implementação — provavelmente `src/pages/seller/products/InventoryManagement.tsx` ou similar):
  - Nova coluna "SKU" na grid de variantes.
  - Render usa **precedência**:
    ```ts
    const displayed = row.sku ?? deriveVariantSku(product.sku, row.sizeName, row.colorName);
    ```
  - Edição inline em `row.sku` (PATCH em `product_inventory.id`).
  - Detecção client-side de duplicados (Map<sku, count[]>) → banner: "N variantes compartilham o mesmo SKU" (apenas informativo; sem DB constraint).
- **CSV export/import** (`exportStock`/`importStock` no mesmo hook): adicionar coluna `SKU`. Import deve aceitar coluna ausente (backwards-compat).

### Detalhe do pedido — `src/hooks/seller/use-seller-orders.ts` + `src/components/orders/OrderDetailsModal.tsx`

- `use-seller-orders.ts:170-200` (SELECT que alimenta o modal) — incluir `sku` na lista de campos de `order_items`:
  ```ts
  items:order_items(
    id, order_id, product_id, quantity, unit_price, total_price,
    selected_size, selected_color, selected_material,
    sku,    // NOVO
    customization_details, item_status, ...
  )
  ```
- `OrderDetailsModal.tsx` (linhas ~300-340 onde renderiza tamanho/cor) — render `item.sku` ao lado:
  ```tsx
  {item.sku && <span className={s.skuLabel}>SKU: {item.sku}</span>}
  ```
  Read-only. NULL/undefined → não renderiza (pedidos legados). Sem fallback via `deriveVariantSku` no pedido — `order_items.sku` é snapshot histórico, fallback semântico não faz sentido aqui.

## Etapa 3 — Backfill

### Edge function — `supabase/functions/nuvemshop-backfill-variant-skus/index.ts`

**Contrato:**
```ts
// Input
{ integration_id: string }    // ou seller_id; integration_id mais granular

// Output
{
  updated: number;
  skipped: number;    // já tinham SKU igual
  not_found: number;  // NS variant ausente na response (raro, drift)
  errors: Array<{ ns_product_id: number; reason: string }>;
}
```

**Lógica:**

1. Auth: caller deve ser owner da integration. SECURITY DEFINER via service role.
2. Query agrupada:
   ```sql
   SELECT npm.nuvemshop_product_id, nvm.nuvemshop_variant_id, nvm.modify_inventory_id
   FROM nuvemshop_variant_map nvm
   JOIN nuvemshop_product_map npm ON npm.id = nvm.product_map_id
   WHERE npm.integration_id = $1;
   ```
3. Para cada `nuvemshop_product_id` único:
   - `GET /products/:id` na NS (variantes embutidas, sem paginação — `nuvemshop-fetch-product-variants/index.ts:93-114` prova o padrão)
   - Para cada `variant` retornado:
     - Match por `variant.id === nvm.nuvemshop_variant_id`
     - `UPDATE product_inventory SET sku = $1, updated_at = now() WHERE id = $2 AND sku IS DISTINCT FROM $1`
     - `sku IS DISTINCT FROM` torna idempotente.
   - Persistir rate-limit headers via `persistRateLimit` (`nuvemshop-sync-worker/rate-limit.ts`).
4. Try/catch por produto — erro num produto não aborta o batch.

**Garantias:**
- UPDATE-only → não dispara `audit_inventory_changes`.
- Sem mudar `quantity` → não dispara `trg_enqueue_ns_push` → **sem conflito com stock-sync cron em produção**.
- **Defensivo (future-proof):** ao abrir a transação do bulk UPDATE, executar `SET LOCAL nuvemshop.suppress_trigger='true'`. Hoje não é estritamente necessário (filtro `OF quantity` já protege), mas garante segurança se alguém alterar o trigger no futuro pra `AFTER UPDATE` sem filtro de coluna.

**Escala/orçamento:** rate-limit típico da NS = ~2 req/s por token. Para um seller com 1000 produtos → ~8 min de execução total. Edge function deve ser invocada de forma async (fire-and-forget) e o status reportado via polling de uma tabela `nuvemshop_backfill_jobs` (id, integration_id, status, updated_count, errors, started_at, finished_at). UI mostra progresso. Para integration_id com >2000 produtos, considerar dividir em chunks ou rodar como cron one-shot.

### UI de trigger

Botão "Re-sincronizar SKUs" na página de integração NS do seller (provavelmente `src/pages/seller/integrations/NuvemshopIntegration.tsx` — confirmar durante implementação):
- Confirma com dialog
- Chama edge function via `supabase.functions.invoke`
- Toast: "X SKUs atualizados, Y já estavam OK"

## Error handling

| Cenário | Comportamento |
|---|---|
| NS variant.sku ausente/vazio | `NULL` em `product_inventory.sku`. Sem erro. |
| Edge fn antiga chama RPC novo sem `sku` | RPC aceita; SKU fica NULL (backwards-compat) |
| Checkout: variante com SKU NULL | `order_items.sku = NULL`. Sem erro. |
| Backfill: produto NS retorna 404 | Log, conta `errors[]`, continua. |
| Backfill: rate limit | Backoff via util existente. |
| Duplicados detectados na UI | Warning visual (banner), sem bloquear edição. |
| Edição inline falha (PATCH) | Toast erro, valor revertido otimisticamente. |

## Testes

### Unit (Vitest)

- `src/hooks/seller/__tests__/use-stock-management.test.ts` (novo ou estendido):
  - SELECT retorna `sku`
  - Update inline persiste corretamente
  - Detecção de duplicados retorna IDs corretos
- `src/hooks/checkout/__tests__/useCreateOrder.test.tsx` (existente):
  - Novo caso: `order_items` recebe `sku` snapshot da inventory selecionada
  - Edge: inventory com SKU NULL → `order_items.sku = NULL`
- `src/components/seller/orders/__tests__/OrderDetailsModal.test.tsx`:
  - Renderiza SKU quando presente
  - Esconde linha quando NULL

### Integration / SQL smoke

- RPC `import_nuvemshop_product`:
  - `p_inventory` com items contendo SKU → `product_inventory.sku` populado
  - Items sem SKU → NULL
  - Mix → cada linha tem o valor correto

### Regression — trigger safety net

Validar que `trg_enqueue_ns_push` continua filtrado por coluna `quantity` (não broadening):

```sql
-- Esperado: tgattr não-vazio referenciando apenas a coluna quantity
SELECT t.tgname, t.tgattr
FROM pg_trigger t
WHERE t.tgrelid = 'product_inventory'::regclass
  AND t.tgname = 'trg_enqueue_ns_push';
```

Adicionar como teste em `supabase/migrations/__tests__/` (ou equivalente) pra detectar regressão se alguém futuramente mudar pra `AFTER UPDATE` sem filtro.

### Backfill — manual no Supabase branch

1. Importar produto pré-feature (sem SKU por variante)
2. Rodar `nuvemshop-backfill-variant-skus` → `UPDATE` ocorre
3. Rodar de novo → `updated: 0` (idempotência)
4. Mockar rate-limit baixo → backoff disparado

### End-to-end manual (antes do merge)

1. Migrations em branch Supabase
2. Import novo da NS → `product_inventory.sku` populado
3. Checkout → `order_items.sku` snapshot correto
4. Detalhe do pedido (seller) mostra SKU
5. Tela de estoque mostra SKU, edição inline persiste
6. Import com SKU vazio → cols NULL, sem erro
7. Backfill em produtos antigos → atualizados; 2ª rodada no-op

## Não-escopo

- **Wizard `StockStep`** não recebe campo SKU. Produtos manuais continuam com SKU derivado em runtime via `deriveVariantSku`. Coluna na tela de estoque fica vazia pra esses (aceitável; precedência cobre).
- **UI admin** — sem visualização de SKO no painel admin.
- **UNIQUE constraint** — só índice; duplicados sinalizados via warning.
- **Match-variants.ts** — dead code, não tocar.
- **Backfill de `order_items.sku`** em pedidos legados — ficam NULL. Aceitável.
- **Sync 2-way (Modify edita SKU → NS)** — não. Sentido único (NS → Modify) por enquanto.

## Rollout

**Branch única:** `feat/nuvemshop-variant-sku`

**3 commits/etapas:**

1. **`feat(nuvemshop): import per-variant SKU (backend)`**
   - 3 migrations + rollbacks
   - Edge fn `nuvemshop-import-products` (remove sufixo timestamp, passa SKU por item)
   - `useCreateOrder.ts` (snapshot SKU em order_items)
   - Types
2. **`feat(seller): per-variant SKU na tela de estoque e detalhe do pedido`**
   - Hook `use-stock-management` + grid de estoque (col SKU + edit inline + warning duplicados)
   - `OrderDetailsModal` renderiza SKU
3. **`feat(nuvemshop): backfill on-demand de SKUs por variante`**
   - Edge fn `nuvemshop-backfill-variant-skus`
   - Botão UI na página de integração NS

**Merge:** só após validação end-to-end completa em branch Supabase.

## Impacto em código adjacente

- `seller-sku-design.md` (2026-05-18) — precedência consolidada aqui referencia o util `deriveVariantSku` que esse spec já entregou. Sem retrabalho ali.
- `feat/seller-approval-system` (branch atual) — `useCreateOrder.ts` está modificado lá; merge com este feature precisa cuidar do snapshot de `order_items.sku`.
- `project_nuvemshop_stock_sync.md` (memória) — backfill **não conflita** com o cron de sync (triggers de quantity-only).

## Resumo do diff esperado

- 3 migrations + 3 rollbacks (`supabase/migrations/`) — incluindo `nuvemshop_backfill_jobs` table
- 1 nova edge function (`supabase/functions/nuvemshop-backfill-variant-skus/`)
- 1 edge function modificada (`supabase/functions/nuvemshop-import-products/`)
- `CartContext.tsx` (CartItem ganha `sku?`)
- Product page e demais call sites de `addToCart` (incluir `sku` no payload)
- `useCreateOrder.ts` (snapshot `cartItem.sku` em `order_items`)
- `use-stock-management.ts` (`hooks/inventory/`) — SELECT inclui `sku`, edit inline, CSV export/import com SKU
- `use-seller-orders.ts` — SELECT inclui `sku` em `order_items`
- `OrderDetailsModal.tsx` (`components/orders/`) — renderiza SKU read-only
- Grid de estoque (InventoryManagement ou equivalente — confirmar) — col SKU + warning duplicados
- Página de integração NS — botão "Re-sincronizar SKUs"
- Type estendido (`product-wizard.types.ts`)
- Testes (Vitest co-localizados)
