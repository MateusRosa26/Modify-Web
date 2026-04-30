# Admin Product Editor — Design Spec

**Date:** 2026-04-30
**Branch:** `feat/admin-product-editor`
**Author:** Mateus + Claude

## Goal

Permitir que administradores (`user_type = 'ADMIN'`) editem qualquer produto de qualquer vendedor através de uma página dedicada, single-page, focada em edições cirúrgicas (não fluxo guiado). O admin não cria produtos — apenas modifica produtos já existentes.

## Non-goals

- Admin **não** cria produtos do zero (a criação fica com sellers).
- Admin **não** transfere produtos entre sellers (`seller_id` é imutável).
- Sem notificação ao seller quando admin altera (decisão MVP — vide seção "Decisões")
- Sem audit log estruturado por campo (decisão MVP — vide seção "Decisões")

## Decisões já tomadas

| # | Tópico | Decisão |
|---|---|---|
| 1 | UX | Página dedicada single-page (B), não wizard (A) |
| 2 | Audit | Colunas `last_edited_by_admin` (uuid) + `last_edited_by_admin_at` (timestamptz) em `products` |
| 3 | Notificação ao seller | Não notifica no MVP |
| 4 | Layout | Todas as seções abertas e editáveis ao mesmo tempo |
| 5 | Permissões | `seller_id` imutável; demais campos editáveis |

## Arquitetura

### Rota
- **Nova:** `/admin/produtos/editar/:id` (registrada em `src/app/routes/admin.routes.tsx`)
- Renderiza componente `AdminProductEditPage` lazy-loaded (segue o padrão das demais páginas admin)

### Página
**Arquivo:** `src/pages/admin/AdminProductEditPage.tsx` (+ `.module.css`)

Layout single-page com seções colapsáveis (todas começam expandidas), na seguinte ordem:

1. **Cabeçalho** — nome, status, link para `/produto/<slug>`, badge "loja: \<brand_name\>" + link para perfil pública do seller, indicador "Última edição admin: \<data\>"
2. **Informações Básicas** — nome, descrição, slug, preço, sale_price, discount_value, status
3. **Categoria** — gender, category_id, subcategory_id (com queries para listas)
4. **Qualidade & Materiais** — `product_quality.quality_level_id`, `product_quality.fabric_id`
5. **Cores** — `color_data` (suporta os 2 formatos atuais: array de IDs, objeto `{colors: [names]}`)
6. **Tamanhos & Estoque** — `size_data` + tabela de estoque por SKU/variação
7. **Imagens** — listar `product_images` ordenadas por `is_primary` + `order`. Permitir reordenar, marcar primária, excluir, substituir, adicionar nova
8. **Frete** — dimensões e peso (mesmas colunas que o seller wizard usa)
9. **Exclusividade / Flags** — `is_exclusive`, `is_in_stock` (manual override)

Cada seção é um sub-componente em `src/components/admin/product-edit/` (`BasicInfoSection.tsx`, `CategorySection.tsx`, etc), recebendo `{ product, onChange }`.

**Botões fixos no rodapé (sticky):**
- "Cancelar" (volta para `/admin/produtos`)
- "Salvar alterações" (executa save)
- Toast com sucesso/erro

### Hook de domínio
**Arquivo:** `src/hooks/admin/use-admin-product-edit.ts`

Responsabilidades:
- `loadProduct(productId)` → fetch completo do produto (joins com `product_images`, `product_quality`, `seller_profiles`, `product_categories`, `product_subcategories`)
- `saveProduct(productId, partial)` → UPDATE no Supabase com `last_edited_by_admin = currentUser.id` + `last_edited_by_admin_at = now()`
- `replaceImages(productId, newImages)` → orquestra upload, ordenação, exclusão de imagens
- Não reusa `useSellerProducts` (scope diferente)

### Lista admin
**Arquivo modificado:** `src/pages/admin/AdminProductsPage.tsx`

- Cada linha ganha botão **"Editar"** (`<Link to="/admin/produtos/editar/:id">`)
- Coluna nova "Última edição": exibe data se `last_edited_by_admin_at` ≠ null, senão "—"
- Hook `useAdminAllProducts` passa a selecionar `last_edited_by_admin_at`

### Backend / Banco

**Migration:** `supabase/migrations/<timestamp>_admin_product_edit_audit_and_rls.sql`

```sql
-- 1. Audit columns
ALTER TABLE products
  ADD COLUMN last_edited_by_admin uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN last_edited_by_admin_at timestamptz;

-- 2. RLS UPDATE policy: admins can update any product
CREATE POLICY "admins_can_update_any_product"
  ON products FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.user_type = 'ADMIN')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.user_type = 'ADMIN')
  );

-- 3. Same UPDATE/INSERT/DELETE for related tables
--    product_images, product_quality (admins precisam tocar quando editam)
CREATE POLICY "admins_can_manage_any_product_images" ON product_images
  FOR ALL
  USING (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.user_type = 'ADMIN'))
  WITH CHECK (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.user_type = 'ADMIN'));

CREATE POLICY "admins_can_manage_any_product_quality" ON product_quality
  FOR ALL
  USING (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.user_type = 'ADMIN'))
  WITH CHECK (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.user_type = 'ADMIN'));
```

> **Decisão sobre RLS:** policies separadas para admin vez de modificar a do seller. Mantém a regra "seller só acessa seus produtos" intacta e adiciona uma nova para admin. Mais auditável.

> **Atribuição de `last_edited_by_admin`:** feita no client (`useAdminProductEdit.saveProduct`) — incluímos no payload de UPDATE. RLS garante que só ADMIN consegue setar essa coluna (a policy de admin permite UPDATE; a de seller continua não tocando essas colunas porque a coluna não está no schema antigo do seller wizard).

> **Nota sobre o RLS atual:** se a tabela `products` já tem policy de UPDATE só para o owner (`auth.uid() = seller_id`), as duas policies coexistem (`PERMISSIVE`, lógica `OR`). Se for `RESTRICTIVE`, precisamos converter. Verificar antes da migration.

## Componentes — boundaries

```
AdminProductEditPage
├── useAdminProductEdit(productId)    [hook]
├── BasicInfoSection
├── CategorySection
├── QualitySection
├── ColorSection
├── SizeStockSection
├── ImagesSection
├── ShippingSection
└── FlagsSection
```

Cada section é puro: recebe `value` e `onChange`. A página é o estado dono. Validação por seção (erros locais), submit valida o todo.

## Fluxo de dados

1. Usuário admin acessa `/admin/produtos` → clica em "Editar" na linha do produto X
2. Navega para `/admin/produtos/editar/X`
3. `AdminProductEditPage` monta → `useAdminProductEdit('X')` faz fetch
4. Hook retorna `{ product, isLoading, save, error }`
5. Página renderiza sections com `product` como valor inicial
6. Usuário edita campos → estado local da página atualiza (não salva ainda)
7. Click em "Salvar alterações":
   - Hook chama `save(updatedProduct)` → UPDATE no Supabase com audit columns
   - Toast de sucesso → navega para `/admin/produtos` (com flag pra atualizar a lista)
8. Lista mostra "Última edição: \<agora\>" na linha

## Tratamento de erros

- **Produto não encontrado** (404): mostra "Produto não encontrado" + link para lista
- **Sem permissão** (403): mostra "Você não tem permissão" — improvável (rota guarded), mas defensivo
- **Falha no save**: toast de erro com mensagem do Supabase, mantém estado local intacto (usuário não perde edições)
- **Falha em upload de imagem**: a imagem que falhou marca-se como erro inline; outras alterações ainda salvam
- **Conflito (produto editado em paralelo)**: detectar via `updated_at` no fetch vs. `updated_at` no momento do save. Se diferente → modal "Outro usuário editou este produto. Recarregar?"

## Testes

Co-localizados em `src/pages/admin/__tests__/`:

- `AdminProductEditPage.test.tsx` — renderização básica, hidratação a partir de produto mockado, callback de save
- `AdminProductEditPage.permissions.test.tsx` — comportamento sem auth admin (redirect/erro)

Hook:
- `src/hooks/admin/__tests__/use-admin-product-edit.test.ts` — load, save, audit columns, error paths

## Code splitting

`AdminProductEditPage` entra no chunk `seller-admin` (já configurado em `vite.config.ts` para `pages/admin`). Sem mudanças.

## Roteamento

```tsx
// admin.routes.tsx
const AdminProductEditPage = lazy(() =>
  import('@pages/admin/AdminProductEditPage').then(m => ({ default: m.AdminProductEditPage }))
);

// dentro do <Routes>
{adminRelativeRoute('/produtos/editar/:id', AdminProductEditPage)}
```

## SEO / Helmet

Página interna admin → `noIndex: true` no `PageHelmet`.

## Pendências para a fase de plano

- Validar nomes exatos das colunas (ex.: `is_in_stock`, `discount_value`, `quality_level_id`) lendo schema atualizado antes da migration
- Confirmar se `product_quality` é 1:1 ou 1:N com `products` (na query de `useProductsExplore` aparece como array — investigar)
- Confirmar storage path de imagens (mesmo bucket que seller wizard usa)
- Conferir se há policies `RESTRICTIVE` em `products` que possam bloquear admin
- Decidir copy dos textos pt-BR (header da página, labels das seções, mensagens de sucesso/erro)
