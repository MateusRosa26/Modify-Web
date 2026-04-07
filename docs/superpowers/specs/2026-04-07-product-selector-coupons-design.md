# Spec: Seletor de Produtos para Cupons

## Problema

O campo "Restringir a produtos específicos" nas páginas de cupons (admin e vendedor) exige que o usuário digite IDs de produtos manualmente separados por vírgula. Vendedores não sabem onde encontrar esses IDs — a funcionalidade é inutilizável na prática.

## Solução

Substituir o input de texto por um seletor visual com busca, thumbnail, nome e preço — reutilizável nas duas páginas. Segue o mesmo padrão visual do seletor de vendedores que já existe no admin.

---

## Componente: `CouponProductSelector`

**Arquivo:** `src/components/coupons/CouponProductSelector.tsx`  
**CSS Module:** `src/components/coupons/CouponProductSelector.module.css`

### Props

```typescript
interface CouponProductSelectorProps {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  sellerId?: string;       // página do vendedor — filtra só produtos dele
  sellerIds?: string[];    // página do admin — filtra por vendedores selecionados (vazio = todos)
}
```

### Query de dados

Query direta ao Supabase dentro do componente. Busca leve — só os campos necessários para exibição:

```typescript
supabase
  .from('products')
  .select('id, name, price, sale_price, seller_id, images:product_images(image, is_primary)')
  .eq('status', 'ACTIVE')
  // + filtros condicionais:
  // - sellerId:  .eq('seller_id', sellerId)
  // - sellerIds (não vazio): .in('seller_id', sellerIds)
  // - sellerIds vazio ou undefined: sem filtro de seller
  .ilike('name', `%${search}%`)  // só quando search.length >= 2
  .order('name', { ascending: true })
  .limit(50)
```

- **Busca com debounce de 300ms** no campo de texto
- Sem busca ativa (search vazio): carrega os primeiros 50 produtos ordenados por nome
- Limite de 50 resultados por query (suficiente para seleção visual)
- Produtos já selecionados que não estão na lista visível continuam selecionados (não são removidos pelo filtro de busca)

### Imagem do produto

Extrair a imagem primária do array `images`:
```typescript
const primaryImage = product.images?.find(img => img.is_primary)?.image 
  ?? product.images?.[0]?.image 
  ?? null;
```

Se não houver imagem, mostrar placeholder cinza com ícone de imagem.

### UI — Estrutura

```
┌─────────────────────────────────────────────┐
│ label: Restringir a produtos (opcional)     │
│ hint: Marque os produtos onde o cupom será  │
│       válido. Sem seleção = todos.          │
│                                             │
│ ┌─────────────────────────────────────────┐ │
│ │ 🔍 Buscar produto...                   │ │
│ └─────────────────────────────────────────┘ │
│                                             │
│ ┌─ lista scrollável (max-height: 220px) ─┐ │
│ │ ☑ [img] Camiseta Oversized    R$ 89,90 │ │
│ │ ☐ [img] Calça Wide Leg      R$ 149,90  │ │
│ │ ☐ [img] Vestido Midi        R$ 199,90  │ │
│ │ ...                                     │ │
│ └─────────────────────────────────────────┘ │
│                                             │
│ (se loading): "Buscando produtos..."        │
│ (se vazio):   "Nenhum produto encontrado"   │
│                                             │
│ 1 produto selecionado: Camiseta Oversized   │
└─────────────────────────────────────────────┘
```

### UI — Cada item da lista

```
┌──────────────────────────────────────────┐
│ [checkbox] [img 32x32] Nome do Produto   │
│                         R$ 89,90         │
│                    ou   ~~R$120~~ R$89,90 │
└──────────────────────────────────────────┘
```

- Checkbox à esquerda
- Thumbnail 32x32px com `object-fit: cover`, border-radius 4px, background #f3f4f6
- Nome do produto (trunca com ellipsis se muito longo)
- Preço: se `sale_price` existe e é menor que `price`, mostra `price` riscado + `sale_price` em destaque
- Hover: background #f9f9f9 (mesmo padrão do seller list)
- Cursor pointer no item inteiro (clica no item = toggle checkbox)

### Estilização (CSS Module)

Seguir exatamente o padrão visual das classes `.admin-coupons-seller-*` do admin:

| Classe admin existente | Nova classe equivalente |
|---|---|
| `.admin-coupons-seller-search` | `.product-search` |
| `.admin-coupons-seller-list` | `.product-list` (max-height: 220px em vez de 180px, por ter thumbnails) |
| `.admin-coupons-seller-checkbox` | `.product-item` |

Adicionar classes específicas para a thumbnail e preço:
- `.product-thumb` — 32x32, object-fit cover, border-radius 4px, flex-shrink 0
- `.product-info` — flex column, flex 1, min-width 0 (para truncar nome)
- `.product-name` — font-size 0.8125rem, truncate com ellipsis
- `.product-price` — font-size 0.75rem, color #6b7280
- `.product-price-original` — text-decoration line-through, color #9ca3af
- `.product-placeholder` — 32x32, background #f3f4f6, border-radius 4px (quando sem imagem)

---

## Mudanças no Form State

### CouponsManagement.tsx (vendedor)

**Antes:**
```typescript
interface CouponFormState {
  applicable_product_ids: string;  // comma-separated
}
```

**Depois:**
```typescript
interface CouponFormState {
  applicable_product_ids: string[];  // array de IDs
}
```

**emptyForm:** `applicable_product_ids: []`

**openEdit (linha ~120):**
```typescript
// Antes:
applicable_product_ids: coupon.applicable_product_ids ? coupon.applicable_product_ids.join(', ') : '',
// Depois:
applicable_product_ids: coupon.applicable_product_ids ?? [],
```

**handleSave payload (linha ~152):**
```typescript
// Antes:
applicable_product_ids: form.applicable_product_ids
  ? form.applicable_product_ids.split(',').map(s => s.trim()).filter(Boolean)
  : null,
// Depois:
applicable_product_ids: form.applicable_product_ids.length > 0
  ? form.applicable_product_ids
  : null,
```

**Template no JSX (linhas ~526-537):** substituir o `<input>` pelo componente:
```tsx
<CouponProductSelector
  selectedIds={form.applicable_product_ids}
  onChange={(ids) => setForm(p => ({ ...p, applicable_product_ids: ids }))}
  sellerId={sellerId ?? undefined}
/>
```

### AdminCouponsPage.tsx (admin)

Mesma mudança no form state e payload. O template fica:
```tsx
<CouponProductSelector
  selectedIds={form.applicable_product_ids}
  onChange={(ids) => setForm(p => ({ ...p, applicable_product_ids: ids }))}
  sellerIds={form.applicable_seller_ids.length > 0 ? form.applicable_seller_ids : undefined}
/>
```

**openEdit (linha ~111):**
```typescript
// Antes:
applicable_product_ids: coupon.applicable_product_ids
  ? coupon.applicable_product_ids.join(', ')
  : '',
// Depois:
applicable_product_ids: coupon.applicable_product_ids ?? [],
```

**handleSave payload (linha ~154):**
```typescript
// Antes:
applicable_product_ids: form.applicable_product_ids
  ? form.applicable_product_ids.split(',').map((v) => v.trim()).filter(Boolean)
  : null,
// Depois:
applicable_product_ids: form.applicable_product_ids.length > 0
  ? form.applicable_product_ids
  : null,
```

---

## Interação Admin: Vendedores → Produtos

Quando o admin muda a seleção de vendedores (`applicable_seller_ids`), os produtos selecionados que não pertencem mais aos vendedores filtrados devem ser removidos automaticamente.

**Implementação:** `useEffect` no `AdminCouponsPage` que observa `form.applicable_seller_ids`:

```typescript
useEffect(() => {
  if (form.applicable_seller_ids.length === 0) return; // sem filtro = todos, não limpa nada
  // productList vem da query do CouponProductSelector — mas não temos acesso aqui
  // Solução: filtrar via query rápida no Supabase
}, [form.applicable_seller_ids]);
```

**Abordagem real:** O `CouponProductSelector` já recebe `sellerIds` e só mostra produtos desses vendedores. Quando o admin muda os vendedores, a lista de produtos atualiza automaticamente. Se um produto que estava selecionado não aparece mais na lista, ele ainda fica no array `selectedIds` — mas isso não causa problema porque:
1. O cupom no banco guarda `applicable_product_ids` como array de UUIDs
2. Na validação do checkout, o check é `product_id IN applicable_product_ids` — se o produto existir, funciona; se não pertencer ao vendedor, o cupom simplesmente não se aplica a ele

**Porém**, para evitar confusão visual, o componente deve exibir os itens selecionados que não estão na lista filtrada com um indicador de "fora do filtro" e permitir removê-los. Implementação mais simples e suficiente: ao mudar `sellerIds`, o componente automaticamente remove do `selectedIds` qualquer produto cujo `seller_id` não está em `sellerIds`. Isso é feito com um `useEffect` dentro do `CouponProductSelector`:

```typescript
useEffect(() => {
  if (!sellerIds || sellerIds.length === 0 || selectedIds.length === 0) return;
  // Buscar seller_id dos produtos selecionados
  supabase
    .from('products')
    .select('id, seller_id')
    .in('id', selectedIds)
    .then(({ data }) => {
      if (!data) return;
      const valid = data.filter(p => sellerIds!.includes(p.seller_id)).map(p => p.id);
      if (valid.length !== selectedIds.length) {
        onChange(valid);
      }
    });
}, [sellerIds]);
```

---

## Ordem dos campos no modal do Admin

Atualmente o form mostra: `produtos → vendedores`. Isso deve ser invertido para `vendedores → produtos`, já que a seleção de vendedores filtra os produtos. Nova ordem:

1. Código do cupom
2. Tipo + Valor de desconto
3. Compra mínima + Desconto máximo
4. Usos
5. Validade
6. **Restringir a vendedores** (antes de produtos)
7. **Restringir a produtos** (filtrado pelos vendedores acima)
8. Visibilidade (público/privado)
9. Status (só no edit)

---

## Arquivos a criar/modificar

| Arquivo | Ação |
|---|---|
| `src/components/coupons/CouponProductSelector.tsx` | Criar |
| `src/components/coupons/CouponProductSelector.module.css` | Criar |
| `src/pages/seller/coupons/CouponsManagement.tsx` | Modificar form state + substituir input |
| `src/pages/admin/AdminCouponsPage.tsx` | Modificar form state + substituir input + reordenar campos |

---

## Fora de escopo

- Paginação infinita (50 produtos + busca é suficiente)
- Criar produto a partir do seletor
- Mostrar estoque ou status do produto
- Drag-and-drop de ordem
