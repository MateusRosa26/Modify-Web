# Admin Product Editor — Design Spec

**Date:** 2026-04-30
**Branch:** `feat/admin-product-editor`
**Author:** Mateus + Claude

## Goal

Permitir que administradores (`user_type = 'ADMIN'`) editem qualquer produto de qualquer vendedor, **reusando o mesmo painel de edição que o seller já usa** (`ProductFormSinglePage` em modo edit). Sem duplicar UI, sem nova arquitetura de páginas — apenas estender o que existe para também aceitar o contexto admin.

## Non-goals

- Admin **não cria** produtos do zero (criação fica com sellers).
- Admin **não transfere** produtos entre sellers (`seller_id` permanece imutável; o `state.data.sellerId` é hidratado a partir do produto).
- Sem audit log estruturado por campo (apenas "quem foi o último editor + quando").
- Sem notificação ao seller quando admin altera (decisão MVP).
- Sem exposição das colunas de audit no front-end neste MVP (dados ficam disponíveis para queries; UI fica para depois se houver demanda).

## Decisões consolidadas

| # | Tópico | Decisão |
|---|---|---|
| 1 | UX | Reusar `ProductFormSinglePage` (modo edição). **Mesma página do seller**. |
| 2 | Audit | Adicionar **colunas genéricas** `last_edited_by` (uuid → users.id) + `last_edited_at` (timestamptz). Tocadas em **todo** save (admin **e** seller). Sem UI no MVP. |
| 3 | Notificação ao seller | Não notifica no MVP. |
| 4 | `seller_id` | Imutável. Hidratado do produto, preservado no save. |
| 5 | Permissões | RLS: `products`/`product_quality` já cobertos; `product_images` precisa de 3 policies novas (INSERT/UPDATE/DELETE para admin). |
| 6 | Audit columns são genéricas, não admin-específicas | Discriminar admin via `JOIN users WHERE user_type = 'ADMIN'` quando precisar. Mais reusável e cobre forensics de seller também. |

## Arquitetura

### Rota nova

`src/app/routes/admin.routes.tsx`:

```tsx
const ProductFormSinglePage = lazy(() =>
  import('@pages/seller/products/wizard/ProductFormSinglePage').then(m => ({ default: m.ProductFormSinglePage }))
);

// dentro de adminRoutes
{adminRelativeRoute('/produtos/editar/:id', ProductFormSinglePage)}
```

Mesmo componente do seller, agora também montado sob o guard admin (`AdminLayout` + `RequireAdmin`).

### Detecção de contexto admin no wizard

`src/pages/seller/products/wizard/ProductFormSinglePage.tsx`:

```ts
const isAdminEditRoute = location.pathname.startsWith('/admin/produtos/editar/');
const isSellerEditRoute = location.pathname.startsWith('/vendedor/produtos/editar/');
const isEditRoute = isAdminEditRoute || isSellerEditRoute;

const productIdFromUrl = productIdFromParams
  ?? (isAdminEditRoute
        ? location.pathname.split('/admin/produtos/editar/')[1]?.split('/')[0]?.trim() ?? null
        : isSellerEditRoute
          ? location.pathname.split('/vendedor/produtos/editar/')[1]?.split('/')[0]?.trim() ?? null
          : null);
```

`isAdminEditRoute` propaga para os pontos abaixo.

### Bypass do filtro de seller na hidratação

`src/hooks/product/useSellerProducts.ts` — função `prepareProductForEdit` (linha ~634):

```ts
const prepareProductForEdit = useMutation({
  mutationFn: async ({ productId, bypassSellerFilter = false }: {
    productId: string;
    bypassSellerFilter?: boolean;
  }) => {
    if (!user) throw new Error('Usuário não autenticado');

    let sellerId: string | undefined;
    if (!bypassSellerFilter) {
      // caminho atual do seller
      const { data: sellerProfile } = await supabase
        .from('seller_profiles').select('id').eq('user_id', user.id).maybeSingle();
      sellerId = sellerProfile?.id ?? user.id;
    }

    // Mantém o select atual (joins de images, inventory, exclusivity, quality, color_variants).
    // Garantir que `seller_profiles(id, brand_name, slug)` esteja incluído para hidratar o badge admin.
    let q = supabase.from('products').select(SELECT_FIELDS).eq('id', productId);
    if (!bypassSellerFilter) q = q.eq('seller_id', sellerId);
    const { data } = await q.maybeSingle();
    // Mapeamento subsequente (originalProduct → state.data) permanece idêntico.
  }
});
```

No wizard:

```ts
prepareProductForEdit({ productId: productIdFromUrl, bypassSellerFilter: isAdminEditRoute })
```

### Save: preservar seller_id e tocar audit

`saveProduct` no wizard chama `updateProductWithInventory(editingProductId, productData, inventoryItems)`. `productData.sellerId` vem de `state.data.sellerId`, que foi populado pela hidratação a partir do produto. Para admin, isso é o seller_id **do produto** (não do admin). Update preserva o seller_id correto.

**Audit:** o payload do UPDATE em `products` ganha:

```ts
{
  ...productData,
  last_edited_by: user.id,        // user.id do auth context (admin OU seller — irrelevante)
  last_edited_at: new Date().toISOString(),
}
```

Aplicado **incondicionalmente** em todo save (não condicional a admin). Centralizado em `updateProductWithInventory` (em `src/hooks/product/useSellerProducts.ts`) para não esquecer em call sites futuros.

A RLS atual em `products` (`Admin can update products`) cobre o UPDATE direto. Operações relacionadas:
- `product_quality`: policy `auth.role() = 'authenticated'` já cobre admin.
- `product_inventory` / `product_inventory_*`: ⚠️ verificar antes do plano (provavelmente igual).
- `product_images`: ❌ não cobre admin — precisa migration.

### UI: badge de contexto admin

Na top bar do wizard (acima da seção de informações básicas), quando `isAdminEditRoute === true`:

```tsx
{isAdminEditRoute && (
  <div className={s.adminContextBadge} role="alert">
    <FiShield /> Editando como administrador — Loja:{' '}
    <strong>{state.data.brandName ?? '—'}</strong>
    <a href={`/loja/${state.data.sellerSlug}`} target="_blank" rel="noreferrer">ver loja</a>
  </div>
);
```

`brandName` e `sellerSlug` precisam ser populados em `state.data` durante a hidratação. O join com `seller_profiles` já existe (linha ~462 e ~641 de `useSellerProducts.ts` fazem buscas no `seller_profiles`), só precisa expor `brand_name` + `slug` no select e mapear para `state.data`. URL da loja usa o padrão `/loja/:slug` (verificado em `public.routes.tsx:108`).

### Botão de saída / breadcrumb

Quando `isAdminEditRoute`, o botão "voltar" navega para `/admin/produtos` (não `/vendedor/produtos`). Detecção pela URL.

### Lista admin

`src/pages/admin/AdminProductsPage.tsx`:
- Cada linha ganha botão **"Editar"** → `<Link to={`/admin/produtos/editar/${product.id}`}>`
- Sem coluna nova de auditoria visível neste MVP. Os dados (`last_edited_by`, `last_edited_at`) ficam acessíveis via query para futuras necessidades.

## Backend / Migration

**Arquivo:** `supabase/migrations/<timestamp>_admin_product_editor.sql`

```sql
-- 1. Audit columns genéricas (preenchidas em todo save de produto)
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS last_edited_by uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_edited_at timestamptz;

-- Backfill inicial (opcional): produtos existentes ficam com last_edited_at = updated_at
-- e last_edited_by = seller (via seller_profiles → user_id).
-- Não é estritamente necessário — colunas começam nulas e são preenchidas no próximo save.
-- Decisão a confirmar no plano: backfill ou começar nulo.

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
```

Policies coexistem (PERMISSIVE) com as policies de seller. Sem mexer nas existentes.

**Sobre escrita das colunas de audit pelo seller:**
A policy `products_update_policy` tem `USING` que checa ownership e `WITH CHECK` nulo. Em PostgreSQL, quando `WITH CHECK` é nulo, o `USING` é reaplicado sobre a linha pós-update — como `seller_id` permanece o mesmo, a linha pós-update continua satisfazendo `USING`. Logo seller pode setar `last_edited_by = auth.uid()` no payload sem ser barrado. Confirmar com teste manual no plano (UPDATE como seller incluindo `last_edited_by`).

> **Verificar antes do plano:** `product_inventory`, `product_inventory_size_color`, `product_subcategories`, `product_color_variants` (ou nomes equivalentes que o save toca) — se são `auth.role() = 'authenticated'` (cobre admin) ou se são scoped por seller (precisa policy admin).

## Componentes — boundaries

Nenhum componente novo. Mudanças:

```
ProductFormSinglePage  (modificado: detecta admin route, badge, bypass filter)
useSellerProducts      (modificado: prepareProductForEdit aceita bypassSellerFilter)
AdminProductsPage      (modificado: botão Editar)
admin.routes.tsx       (modificado: nova rota)
+ migration SQL
```

## Fluxo de dados

1. Admin acessa `/admin/produtos` → clica "Editar" no produto X
2. Navega para `/admin/produtos/editar/X` → renderiza `ProductFormSinglePage` sob `AdminLayout`
3. Wizard detecta `isAdminEditRoute = true` via `location.pathname`
4. `prepareProductForEdit({ productId: 'X', bypassSellerFilter: true })` carrega o produto sem filtro de seller
5. Form hidrata: `state.data.sellerId = <seller_id do produto X>`, `state.data.brandName`, etc.
6. Badge "Editando como administrador — Loja: \<X\>" no topo
7. Admin altera campos, clica "Salvar Alterações"
8. `saveProduct` → `updateProductWithInventory(productId, productData, inventoryItems)` — `productData.sellerId` é o original do produto
9. UPDATE em `products` inclui `last_edited_by = user.id` + `last_edited_at = now()`, autorizado pela policy `Admin can update products`
10. UPDATE em `product_images` (caso imagens mudem) autorizado pelas policies admin novas
11. `updated_at` é tocado automaticamente; `last_edited_by`/`last_edited_at` são tocadas pelo payload
12. Toast sucesso → volta para `/admin/produtos`

## Tratamento de erros

- **Produto não encontrado** (RLS retorna nada mesmo com bypass): erro "Produto não encontrado" → redireciona `/admin/produtos`
- **Sem permissão (não-admin acessa rota admin)**: `AdminLayout`/`RequireAdmin` já redireciona para login
- **Falha no save**: toast com mensagem do Supabase, estado local preservado
- **Conflito (produto editado em paralelo)**: fora do escopo MVP — aceitar last-write-wins com `updated_at`. Documentar como limitação.

## Testes

Adicionar:
- `src/pages/seller/products/wizard/__tests__/ProductFormSinglePage.adminRoute.test.tsx` — rota admin propaga `bypassSellerFilter`, exibe badge, mantém `seller_id` no save
- `src/hooks/product/__tests__/useSellerProducts.bypassSellerFilter.test.ts` — `prepareProductForEdit({ bypassSellerFilter: true })` não inclui `.eq('seller_id', ...)` na query
- `src/hooks/product/__tests__/useSellerProducts.audit.test.ts` — todo `updateProductWithInventory` envia `last_edited_by` + `last_edited_at` no payload (admin **e** seller)
- `src/pages/admin/__tests__/AdminProductsPage.editButton.test.tsx` — botão "Editar" e navegação

Testes existentes do fluxo seller devem continuar passando intactos (regressão zero).

## Code splitting

`ProductFormSinglePage` está no chunk `seller-admin` (já configurado). Importado também por `admin.routes.tsx` — Vite resolve naturalmente.

## SEO

Página interna admin → `noIndex: true` aplicado pela `PageHelmet` quando `isAdminEditRoute`.

## Pendências para a fase de plano

- Confirmar policies das tabelas que o save toca (`product_inventory`, `product_inventory_size_color`, `product_color_variants`) — se já permissivas para authenticated, ou se precisam de policy admin adicional
- Confirmar nome do field `brand_name` e `slug` no join com `seller_profiles` na query do `prepareProductForEdit`
- Decisão sobre **backfill** das colunas `last_edited_by` / `last_edited_at`: deixar nulo para produtos existentes (mais simples) ou fazer backfill com `updated_at` + seller atual (mais completo). Recomendação: deixar nulo, valor preenche no primeiro save após a migration
- Confirmar via teste manual que seller consegue setar `last_edited_by = auth.uid()` no UPDATE (se policy `WITH CHECK` bloquear, ajustar payload ou trigger no banco)
- Decidir copy do badge admin (pt-BR, texto curto)
- Follow-up fora do escopo MVP: indicar "produto editado por admin" na lista do seller (`MyProducts`) — se sellers reclamarem da invisibilidade da edição admin
