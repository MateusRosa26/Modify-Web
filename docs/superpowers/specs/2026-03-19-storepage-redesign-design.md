# Spec: Redesign da StorePage (Página Pública do Vendedor)

**Data:** 2026-03-19
**Status:** Aprovado
**Decisão:** Opção A — sidebar retrátil + 16 produtos iniciais + banner 4:1 + search/sort em barra separada + CTAs de loja + section headers estilizados.

---

## Contexto

A StorePage (`/store/:id`) é a página pública da loja do vendedor, acessada pelo comprador. Atualmente tem visual funcional mas genérico: banner muito estreito (5:1), sidebar de filtros sem possibilidade de recolher, limite inicial de apenas 8 produtos por seção, barra de busca/ordenação confundida com informações da loja, e cabeçalhos de seção sem destaque.

**Arquivos afetados:**
- `src/pages/store/StorePage.tsx`
- `src/pages/store/StorePage.css`
- `src/components/product/ProductFilters.constants.ts`

**Sem mudanças em:** lógica de negócio, hooks, queries Supabase, `ProductFilters.tsx`, bottom sheet mobile (já funciona bem).

---

## Mudanças por Área

### 1. Banner — Proporção `5:1` → `4:1`

**Onde:** `StorePage.css`, regra `.store-hero-banner`

**Antes:**
```css
.store-hero-banner {
  aspect-ratio: 5 / 1;
  max-height: 500px;
}
```

**Depois:**
```css
.store-hero-banner {
  aspect-ratio: 4 / 1;
  max-height: 500px;
}
```

Remover também a regra duplicada dentro de `@media (min-width: 1920px)` que repete `aspect-ratio: 5/1`. A regra tablet (`@media max-width: 1024px`) já usa `4/1` — não muda.

`object-fit: cover` já está na imagem; vendedores não precisam subir novas fotos.

---

### 2. Barra de Busca/Ordenação — Separar da Store Info

**Situação atual:** A `store-search-section` vive dentro do `.store-info-section .container` como segundo filho flex, ficando inline ao lado das informações da loja.

**Nova estrutura HTML em StorePage.tsx:**
```tsx
{/* Store Info — só logo, nome, rating, tags, bio, CTAs, cupons */}
<section className="store-info-section ...">
  <div className="container">
    <div className="store-info-content">
      {/* logo, store-details (sem busca) */}
    </div>
    {/* CTAs: Seguir + Compartilhar */}
    <div className="store-info-actions">
      <button className="store-action-btn store-action-btn--follow">
        Seguir
      </button>
      <button className="store-action-btn store-action-btn--share">
        Compartilhar
      </button>
    </div>
  </div>
</section>

{/* Barra de busca e ordenação — faixa dedicada abaixo da store-info */}
<div className="store-search-bar">
  <div className="store-search-bar-inner">
    <div className="store-search-wrapper">
      <FiSearch className="search-icon" />
      <input ... />
    </div>
    <div className="store-sort-wrapper">
      <ProductSort ... />
    </div>
  </div>
</div>
```

**CSS novo (StorePage.css):**
```css
.store-search-bar {
  background: #fff;
  border-top: 1px solid #f3f4f6;
  border-bottom: 1px solid #f3f4f6;
  padding: 0.75rem 0;
}

.store-search-bar-inner {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin: 0 4rem;   /* mesmo margin do .container no desktop */
  padding: 0 0.5rem;
}

/* Remover as regras de posicionamento inline que sobrescreviam store-search-section */
/* dentro de .store-info-section .container */
```

**Remover do CSS:** As regras `.store-info-section .container` que forçam `flex-direction: row` para acomodar a search-section inline (linhas 226–272 do CSS atual). O container de store-info voltará a ser `flex-direction: column` ou block simples.

**No mobile** (`max-width: 768px`), a `.store-search-bar-inner` usa `margin: 0 1rem` e a busca e o sort empilham verticalmente (column).

---

### 3. CTAs da Loja — Seguir e Compartilhar

Adicionados na `store-info-section`, à direita do conteúdo em desktop, embaixo em mobile.

**StorePage.tsx:** Adicionar estado `const [isFollowing, setIsFollowing] = useState(false)` e handler `handleShare` usando `navigator.share` com fallback para copiar URL.

**CSS novo:**
```css
.store-info-actions {
  display: flex;
  gap: 0.625rem;
  align-items: center;
  flex-shrink: 0;
}

.store-action-btn {
  height: 38px;
  padding: 0 1.125rem;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
}

.store-action-btn--follow {
  background: #1a1a1a;
  color: #fff;
  border: none;
}
.store-action-btn--follow:hover { background: #333; }
.store-action-btn--follow.is-following {
  background: transparent;
  color: #1a1a1a;
  border: 1.5px solid #d1d5db;
}

.store-action-btn--share {
  background: transparent;
  color: #374151;
  border: 1.5px solid #e5e7eb;
}
.store-action-btn--share:hover { border-color: #9ca3af; }
```

> **Nota:** O estado de "seguir" é apenas visual nesta iteração (sem persistência em banco). Funcionalidade real de follow fica para sprint futuro.

---

### 4. Sidebar Retrátil — Toggle de Colapso

**Nova state em StorePage.tsx:**
```tsx
const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
  return localStorage.getItem('store-sidebar-collapsed') === 'true';
});

const toggleSidebar = useCallback(() => {
  setIsSidebarCollapsed(prev => {
    const next = !prev;
    localStorage.setItem('store-sidebar-collapsed', String(next));
    return next;
  });
}, []);
```

**JSX — sidebar com botão de toggle:**
```tsx
<aside className={`store-filters-sidebar${isSidebarCollapsed ? ' store-filters-sidebar--collapsed' : ''}`}>
  <button
    className="store-sidebar-toggle"
    onClick={toggleSidebar}
    aria-label={isSidebarCollapsed ? 'Expandir filtros' : 'Recolher filtros'}
    title={isSidebarCollapsed ? 'Expandir filtros' : 'Recolher filtros'}
  >
    {isSidebarCollapsed ? <FiChevronRight size={18} /> : <FiChevronLeft size={18} />}
  </button>

  {isSidebarCollapsed ? (
    <div className="store-sidebar-icon-strip">
      {/* Ícone para cada filter section com destaque laranja se tiver filtro ativo */}
      <SidebarIconStrip filters={filters} onExpand={() => setIsSidebarCollapsed(false)} />
    </div>
  ) : (
    <ProductFilters
      filters={filters}
      onFiltersChange={handleFiltersChange}
      hideBrandFilter
      sellerId={store?.id}
    />
  )}
</aside>
```

**`SidebarIconStrip`** — componente local inline em StorePage.tsx (não merece arquivo próprio):
- Renderiza ícones de: gênero, preço, categoria, tamanho, cor, material, qualidade
- Usa `FILTER_SECTION_ICONS` do `ProductFilters.constants.ts`
- Ícone destacado com fundo laranja (`#E6A57E`) se o filter correspondente tiver valor ativo
- Clicar em qualquer ícone expande a sidebar

**CSS — sidebar retrátil:**
```css
.store-products-layout {
  /* sem mudança — continua grid-template-columns: minmax(260px, 320px) 1fr */
  transition: grid-template-columns 0.25s ease;
}

.store-products-layout:has(.store-filters-sidebar--collapsed) {
  grid-template-columns: 44px 1fr;
}

.store-filters-sidebar {
  /* já tem position: sticky; top: 2rem */
}

.store-filters-sidebar--collapsed {
  width: 44px;
  overflow: hidden;
}

.store-sidebar-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: 1px solid #e5e7eb;
  background: #f9fafb;
  color: #6b7280;
  cursor: pointer;
  margin-bottom: 0.75rem;
  transition: background 0.15s, border-color 0.15s;
  flex-shrink: 0;
}

.store-sidebar-toggle:hover {
  background: #f3f4f6;
  border-color: #d1d5db;
  color: #374151;
}

.store-sidebar-icon-strip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.sidebar-icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #9ca3af;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.sidebar-icon-btn:hover {
  background: #f3f4f6;
  color: #374151;
}

.sidebar-icon-btn.is-active {
  background: rgba(230, 165, 126, 0.15);
  color: #E6A57E;
}
```

**Compat:** `:has()` tem suporte ≥95% nos browsers modernos. Fallback: se `:has()` não suportar, a sidebar retrátil fica apenas visualmente estreita mas o grid não se ajusta — aceitável, pois o produto já funcionava sem essa feature.

**Mobile:** sidebar já some (`display: none`) em `max-width: 768px`. O toggle e o icon strip são irrelevantes em mobile — não renderizar.

---

### 5. Filtros Abertos por Padrão — Gênero e Preço

**Onde:** `src/components/product/ProductFilters.constants.ts`

**Antes:**
```ts
export const DEFAULT_EXPANDED_SECTIONS = new Set<string>([]);
```

**Depois:**
```ts
export const DEFAULT_EXPANDED_SECTIONS = new Set<string>(['gender', 'price']);
```

O hook `useExpandedSections` em `ProductFilters.hooks.ts` já inicializa do localStorage, com fallback para `DEFAULT_EXPANDED_SECTIONS`. Usuários que já usaram os filtros terão seu estado salvo; novos usuários verão gênero e preço abertos por padrão.

---

### 6. Limite Inicial de Produtos — 8 → 16

**Onde:** `src/pages/store/StorePage.tsx`, linha 22

**Antes:**
```ts
const INITIAL_PRODUCT_LIMIT = 8;
```

**Depois:**
```ts
const INITIAL_PRODUCT_LIMIT = 16;
```

O botão "Ver mais N produtos" e a lógica de paginação em `StoreSection` usam esta constante — nenhuma outra mudança necessária.

---

### 7. Cabeçalhos de Seção — Estilo Pill + Linha + Contagem

**Situação atual:** `<h2 className="section-title">{section.name}</h2>` — texto simples.

**Nova estrutura em `StoreSection` (StorePage.tsx):**
```tsx
<div className="section-header">
  <div className="section-title-group">
    <span className="section-title-pill">{section.name}</span>
    <div className="section-title-line" aria-hidden="true" />
  </div>
  <span className="section-product-count" aria-live="polite">
    {Math.min(visibleCount, total)} de {total}
  </span>
</div>
```

**CSS novo:**
```css
.section-title-group {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex: 1;
  min-width: 0;
}

.section-title-pill {
  font-size: 0.8125rem;
  font-weight: 700;
  color: #1a1a1a;
  background: #f3f4f6;
  border: 1px solid #e5e7eb;
  padding: 0.25rem 0.875rem;
  border-radius: 20px;
  white-space: nowrap;
  flex-shrink: 0;
}

.section-title-line {
  flex: 1;
  height: 1px;
  background: #e5e7eb;
  min-width: 20px;
}
```

**Remover:** A classe `.section-title` (h2) pode ser mantida na regra CSS mas o h2 deixa de ser usado como label visual — ou manter o h2 como elemento semântico invisible com `sr-only` para acessibilidade.

Recomendação: manter o h2 no DOM com `aria-label` usando o nome da seção e renderizar `.section-title-pill` como `aria-hidden`, para preservar semântica de heading.

---

## Resumo das Mudanças por Arquivo

| Arquivo | Mudança |
|---|---|
| `StorePage.tsx` | Adicionar `isSidebarCollapsed` state + toggle; mover search-section para fora do store-info-section container; adicionar CTAs Seguir/Compartilhar; `INITIAL_PRODUCT_LIMIT` 8→16; section-header com pill+linha; `SidebarIconStrip` componente local |
| `StorePage.css` | Banner `5/1` → `4/1`; remover regras de layout inline da store-info; adicionar `.store-search-bar`; adicionar sidebar toggle + collapsed styles; adicionar section-title-pill + line; adicionar store-info-actions |
| `ProductFilters.constants.ts` | `DEFAULT_EXPANDED_SECTIONS` = `new Set(['gender', 'price'])` |

**Não mudam:** `ProductFilters.tsx`, `ProductFilters.hooks.ts`, `ProductFilters.css`, todos os hooks e queries Supabase.

---

## Critérios de Conclusão

- [ ] Banner renderiza visivelmente mais alto em desktop (comparar antes/depois em 1440px)
- [ ] Barra de busca/sort aparece em faixa separada abaixo das informações da loja
- [ ] Botões Seguir e Compartilhar aparecem no header da loja
- [ ] Sidebar tem botão de toggle; ao clicar, colapsa para faixa de 44px com ícones
- [ ] Ícones na faixa destacados em laranja quando filtro correspondente está ativo
- [ ] Estado colapsado persiste entre navegações (localStorage)
- [ ] Grid de produtos expande ao colapsar sidebar (`:has()` ou lógica de classe)
- [ ] Gênero e Preço aparecem abertos por padrão em novos usuários
- [ ] Seções mostram 16 produtos por padrão (sem precisar clicar "Ver mais")
- [ ] Cabeçalho de seção tem pill + linha horizontal + contagem
- [ ] Em mobile (`max-width: 768px`): sidebar e toggle não aparecem; bottom sheet permanece inalterado
- [ ] Fotos de banner existentes continuam renderizando corretamente com `object-fit: cover`
