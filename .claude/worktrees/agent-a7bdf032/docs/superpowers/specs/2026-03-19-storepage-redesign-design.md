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

**Sem mudanças em:** lógica de negócio, hooks, queries Supabase, `ProductFilters.tsx`, `ProductFilters.hooks.ts`, `ProductFilters.css`, bottom sheet mobile (já funciona bem).

---

## Mudanças por Área

### 1. Banner — Proporção `5:1` → `4:1`

**Onde:** `StorePage.css`, regra `.store-hero-banner` (base) e `@media (min-width: 1920px)`

**Antes:**
```css
.store-hero-banner {
  aspect-ratio: 5 / 1;
  max-height: 500px;
}
/* e dentro de @media (min-width: 1920px): */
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
/* dentro de @media (min-width: 1920px): remover apenas a linha aspect-ratio,
   manter max-height: 500px */
@media (min-width: 1920px) {
  .store-hero-banner {
    max-height: 500px; /* aspect-ratio: 5/1 REMOVIDO */
  }
}
```

A regra tablet (`@media max-width: 1024px`) já usa `4/1` — não muda.

`object-fit: cover` já está na imagem; vendedores não precisam subir novas fotos.

---

### 2. Barra de Busca/Ordenação — Separar da Store Info

**Situação atual:** A `store-search-section` vive dentro do `.store-info-section .container` como segundo filho flex, ficando inline ao lado das informações da loja.

**Nova estrutura HTML em StorePage.tsx:**
```tsx
{/* Store Info — só logo, nome, rating, tags, bio, CTAs, cupons */}
<section className={`store-info-section ${banners.length > 0 ? 'with-banner' : 'no-banner'}`}>
  <div className="container">
    <div className="store-info-content">
      {/* logo, store-details — igual ao atual, sem a store-search-section */}
    </div>
    {/* CTAs: Seguir + Compartilhar — ver Seção 3 */}
    <div className="store-info-actions">
      ...
    </div>
  </div>
</section>

{/* Barra de busca e ordenação — faixa dedicada abaixo da store-info */}
<div className="store-search-bar">
  <div className="store-search-bar-inner">
    <div className="store-search-wrapper">
      <FiSearch className="search-icon" />
      <input
        type="text"
        className="store-search-input"
        placeholder="Buscar produtos na loja..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />
      {searchQuery && (
        <button className="search-clear" onClick={() => setSearchQuery('')} aria-label="Limpar busca">
          ×
        </button>
      )}
    </div>
    <div className="store-sort-wrapper">
      <ProductSort
        sortOrder={filters.sortOrder ?? 'trending'}
        onSortChange={(sortOrder) => handleFiltersChange({ ...filters, sortOrder })}
      />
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
  margin: 0 4rem;
  padding: 0 0.5rem;
}

@media (min-width: 1280px) {
  .store-search-bar-inner { margin: 0 5rem; }
}

@media (min-width: 1920px) {
  .store-search-bar-inner { margin: 0 6.5rem; }
}

@media (max-width: 1024px) {
  .store-search-bar-inner { margin: 0 1.5rem; }
}

@media (max-width: 768px) {
  .store-search-bar-inner {
    margin: 0 1rem;
    flex-direction: column;
    gap: 0.75rem;
    align-items: stretch;
  }
  .store-search-bar-inner .store-search-wrapper {
    max-width: 100%;
    min-width: 0;
  }
  .store-search-bar-inner .store-sort-wrapper {
    width: 100%;
  }
  .store-search-bar-inner .product-sort-select-wrapper {
    max-width: 100%;
    width: 100%;
  }
}
```

**Remover do CSS — regras que se tornam dead code:**
- `.store-info-section .container` com `flex-direction: row` e `flex-wrap: nowrap` (linhas 227–235 aprox)
- `.store-info-section .store-info-content` com `flex: 1 1 auto` (linhas 236–242)
- `.store-info-section .store-search-section` e seus filhos (linhas 244–272)
- Em `@media (max-width: 768px)`: as regras `.store-info-section .container`, `.store-info-section .store-search-section`, `.store-info-section .store-filters-row`, `.store-info-section .store-search-wrapper`, `.store-info-section .store-sort-wrapper`, `.store-info-section .store-search-section .product-sort-select-wrapper` (linhas 1043–1082 aprox)

---

### 3. CTAs da Loja — Seguir e Compartilhar

Adicionados na `store-info-section`, abaixo do conteúdo da loja.

**StorePage.tsx — novos imports necessários** (adicionar à linha de import de `react-icons/fi`):
```tsx
import {
  FiSearch, FiStar, FiShoppingBag, FiChevronDown, FiChevronUp, FiTag,
  // novos para o redesign:
  FiUsers, FiDollarSign, FiMaximize2, FiLayers, FiAward,
  FiChevronLeft, FiChevronRight,
} from 'react-icons/fi';
```

**StorePage.tsx — estado e handlers:**
```tsx
const [isFollowing, setIsFollowing] = useState(false);
const [shareCopied, setShareCopied] = useState(false);

const handleShareClick = useCallback(async () => {
  const url = window.location.href;
  try {
    if (navigator.share) {
      await navigator.share({ title: displayName, url });
    } else {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    }
  } catch (err) {
    // Ignorar cancelamento pelo usuário (AbortError); relançar outros erros
    if (err instanceof DOMException && err.name === 'AbortError') return;
    console.error('Erro ao compartilhar:', err);
  }
}, [displayName]);
```

**StorePage.tsx — JSX dos botões:**
```tsx
<div className="store-info-actions">
  <button
    className={`store-action-btn store-action-btn--follow${isFollowing ? ' is-following' : ''}`}
    onClick={() => setIsFollowing(prev => !prev)}
    aria-pressed={isFollowing}
  >
    {isFollowing ? 'Seguindo' : 'Seguir'}
  </button>
  <button
    className="store-action-btn store-action-btn--share"
    onClick={handleShareClick}
    aria-label="Compartilhar loja"
  >
    {shareCopied ? 'Copiado!' : 'Compartilhar'}
  </button>
</div>
```

**CSS novo:**
```css
.store-info-actions {
  display: flex;
  gap: 0.625rem;
  align-items: center;
  flex-shrink: 0;
  margin-top: 1rem;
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
  border: 1.5px solid transparent;
}

.store-action-btn--follow {
  background: #1a1a1a;
  color: #fff;
}
.store-action-btn--follow:hover { background: #333; }
.store-action-btn--follow.is-following {
  background: transparent;
  color: #1a1a1a;
  border-color: #d1d5db;
}
.store-action-btn--follow.is-following:hover { border-color: #9ca3af; }

.store-action-btn--share {
  background: transparent;
  color: #374151;
  border-color: #e5e7eb;
}
.store-action-btn--share:hover { border-color: #9ca3af; }
```

> **Nota:** O estado de "seguir" é apenas visual nesta iteração (sem persistência em banco). Funcionalidade real de follow fica para sprint futuro. A label do botão de compartilhar mostra "Copiado!" por 2 segundos quando `navigator.share` não está disponível.

---

### 4. Sidebar Retrátil — Toggle de Colapso

**Constante localStorage em StorePage.tsx** (evitar magic string):
```tsx
const SIDEBAR_COLLAPSED_KEY = 'store-sidebar-collapsed';
```

**Nova state:**
```tsx
const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
  // Inicializar filtros abertos por padrão (gênero + preço) na primeira visita.
  // Executado de forma síncrona ANTES de qualquer filho montar, garantindo que
  // ProductFilters leia o valor correto no primeiro render.
  if (!localStorage.getItem(LOCAL_STORAGE_EXPANDED_KEY)) {
    localStorage.setItem(LOCAL_STORAGE_EXPANDED_KEY, JSON.stringify(['gender', 'price']));
  }
  return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
});

const toggleSidebar = useCallback(() => {
  setIsSidebarCollapsed(prev => {
    const next = !prev;
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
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
    <SidebarIconStrip filters={filters} onExpand={() => setIsSidebarCollapsed(false)} />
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

**`SidebarIconStrip`** — componente local inline em StorePage.tsx (definido fora do componente principal, antes de `StorePage`):

```tsx
interface SidebarIconStripProps {
  filters: ProductFiltersData;
  onExpand: () => void;
}

const SIDEBAR_ICONS: Array<{ key: string; icon: React.ComponentType<{ size?: number }>; label: string }> = [
  { key: 'gender',   icon: FiUsers,     label: 'Gênero' },
  { key: 'price',    icon: FiDollarSign, label: 'Preço' },
  { key: 'category', icon: FiTag,       label: 'Categoria' },
  { key: 'size',     icon: FiMaximize2, label: 'Tamanho' },
  // 'color' omitido — não existe em ProductFiltersData
  { key: 'material', icon: FiLayers,    label: 'Material' },
  { key: 'quality',  icon: FiAward,     label: 'Qualidade' },
];

function isFilterActive(key: string, filters: ProductFiltersData): boolean {
  switch (key) {
    case 'gender':   return !!filters.gender;
    case 'price':    return (filters.priceRanges?.length ?? 0) > 0
                       || filters.minPrice !== undefined
                       || filters.maxPrice !== undefined;
    case 'category': return (filters.categoryIds?.length ?? 0) > 0
                       || (filters.subcategoryIds?.length ?? 0) > 0;
    case 'size':     return (filters.sizes?.length ?? 0) > 0;
    case 'material': return (filters.fabricIds?.length ?? 0) > 0;
    case 'quality':  return (filters.qualityLevels?.length ?? 0) > 0;
    default:         return false;
  }
}

const SidebarIconStrip: React.FC<SidebarIconStripProps> = ({ filters, onExpand }) => (
  <div className="store-sidebar-icon-strip">
    {SIDEBAR_ICONS.map(({ key, icon: Icon, label }) => (
      <button
        key={key}
        className={`sidebar-icon-btn${isFilterActive(key, filters) ? ' is-active' : ''}`}
        onClick={onExpand}
        aria-label={`${label}${isFilterActive(key, filters) ? ' (filtro ativo)' : ''}`}
        title={label}
      >
        <Icon size={18} />
      </button>
    ))}
  </div>
);
```

> **Nota:** `color` está em `FILTER_SECTION_ICONS` mas não existe em `ProductFiltersData` — o ícone de cor é intencionalmente omitido do strip. `subcategory` também é omitido (coberto pela lógica de `category`).

**CSS — sidebar retrátil:**
```css
.store-products-layout {
  /* mantém grid-template-columns: minmax(260px, 320px) 1fr */
  transition: grid-template-columns 0.25s ease;
}

/* Grid colapsa quando sidebar está recolhida */
.store-products-layout:has(.store-filters-sidebar--collapsed) {
  grid-template-columns: 44px 1fr;
}

.store-filters-sidebar--collapsed {
  width: 44px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center; /* centraliza toggle e ícones horizontalmente */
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
  flex-shrink: 0;
  transition: background 0.15s, border-color 0.15s;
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

**Compat:** `:has()` tem suporte ≥95% nos browsers modernos. Fallback (browsers sem suporte): sidebar recolhe visualmente mas o grid não expande — aceitável pois o produto já funcionava sem essa feature.

**Mobile:** sidebar já some (`display: none`) em `max-width: 768px`. O toggle e `SidebarIconStrip` não são renderizados em mobile (o JSX pode checar a classe CSS ou usar um estado, mas o mais simples é deixar o CSS fazer o trabalho com `display: none` na sidebar inteira).

---

### 5. Filtros Abertos por Padrão — Gênero e Preço (escopo: somente StorePage)

O hook `useExpandedSections` em `ProductFilters.hooks.ts` usa `DEFAULT_EXPANDED_SECTIONS` como fallback quando não há estado salvo no localStorage. **Mudar essa constante global afetaria todos os contextos** (Explorar Produtos, etc.). Portanto, **não alterar** `ProductFilters.constants.ts`.

**Solução: inicializar o localStorage de forma síncrona dentro do lazy initializer de `isSidebarCollapsed`**

A inicialização do localStorage deve ocorrer de forma **síncrona**, antes que qualquer componente filho monte. Isso garante que `ProductFilters` leia o valor correto já no primeiro render. Um `useEffect` seria executado pós-montagem, quando `ProductFilters` já teria inicializado com o default vazio — causando falha silenciosa na primeira visita.

O código de inicialização é colocado no lazy initializer de `isSidebarCollapsed` (na Seção 4), que já usa o padrão correto. Ver o trecho:

```tsx
const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
  // Inicializar filtros abertos por padrão na primeira visita (síncrono)
  if (!localStorage.getItem(LOCAL_STORAGE_EXPANDED_KEY)) {
    localStorage.setItem(LOCAL_STORAGE_EXPANDED_KEY, JSON.stringify(['gender', 'price']));
  }
  return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
});
```

Importar `LOCAL_STORAGE_EXPANDED_KEY` de `ProductFilters.constants.ts` em StorePage.tsx. Esta abordagem não afeta outras páginas: se o usuário já visitou qualquer página com filtros, o localStorage já terá um valor e a condição `!saved` não executará.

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

**Nova estrutura em `StoreSection` (StorePage.tsx) — caminhos normal E loading:**

O cabeçalho atualizado deve ser aplicado tanto no path de loading quanto no path de conteúdo para evitar inconsistência visual durante o skeleton:

```tsx
{/* Header — mesmo estilo nos dois estados */}
<div className="section-header">
  <div className="section-title-group">
    <h2 className="section-title-sr-only">{section.name}</h2>
    <span className="section-title-pill" aria-hidden="true">{section.name}</span>
    <div className="section-title-line" aria-hidden="true" />
  </div>
  {/* section-product-count só no path não-loading */}
  {!isLoading && hasMore && (
    <span className="section-product-count" aria-live="polite">
      {Math.min(visibleCount, total)} de {total}
    </span>
  )}
</div>
```

- `.section-title-sr-only` aplica `sr-only` do Tailwind (ou CSS equivalente) para manter semântica de heading para leitores de tela sem renderizar visualmente
- `.section-title-pill` tem `aria-hidden="true"` — é puramente visual
- A linha horizontal `.section-title-line` ocupa o espaço restante

**CSS novo:**
```css
.section-title-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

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

**CSS antigo a remover:** A regra `.section-title` (h2 visual) pode ser mantida no CSS para não quebrar referências, mas não será mais usada no JSX. Remover os `!important` overrides de `border-bottom: none` que foram necessários para suprimir estilos globais no h2 (linhas ~826–856 do CSS atual) — o novo h2 é `sr-only` e não tem estilo visual.

---

## Resumo das Mudanças por Arquivo

| Arquivo | Mudança |
|---|---|
| `StorePage.tsx` | Adicionar imports: `FiUsers`, `FiDollarSign`, `FiMaximize2`, `FiLayers`, `FiAward`, `FiChevronLeft`, `FiChevronRight`; importar `LOCAL_STORAGE_EXPANDED_KEY` de `ProductFilters.constants`; adicionar `SIDEBAR_COLLAPSED_KEY` const; `isSidebarCollapsed` state com inicialização síncrona do filtro padrão; `isFollowing` + `shareCopied` states; `handleShareClick` com AbortError guard; `SidebarIconStrip` + `isFilterActive` + `SIDEBAR_ICONS` (definidos antes do componente principal); mover JSX da `store-search-section` para `store-search-bar`; `INITIAL_PRODUCT_LIMIT` 8→16; section-header com pill+sr-only h2+linha |
| `StorePage.css` | Banner `aspect-ratio` `5/1` → `4/1` (base e 1920px); remover regras inline de store-info-section e overrides mobile associados; adicionar `.store-search-bar` e `.store-search-bar-inner` com responsive; sidebar collapsed styles; store-info-actions; section-title-pill + line + sr-only |
| `ProductFilters.constants.ts` | **Sem mudanças** |

**Não mudam:** `ProductFilters.tsx`, `ProductFilters.hooks.ts`, `ProductFilters.css`, todos os hooks e queries Supabase.

---

## Critérios de Conclusão

- [ ] Banner renderiza visivelmente mais alto em desktop — comparar em 1440px (antes ~288px, depois ~360px de altura)
- [ ] Em 1920px+ o banner continua usando `4/1` (max-height: 500px ainda se aplica)
- [ ] Barra de busca/sort aparece em faixa branca separada abaixo das informações da loja
- [ ] Barra de busca alinhada com o grid de produtos em todos os breakpoints (1280px, 1440px, 1920px, tablet, mobile)
- [ ] Botão "Seguir" alterna entre estado escuro (seguindo=false) e borda cinza (seguindo=true) ao clicar; usa `aria-pressed`
- [ ] Botão "Compartilhar" usa `navigator.share` se disponível; exibe "Copiado!" por 2s no fallback
- [ ] Sidebar tem botão de toggle visível e centralizado horizontalmente (em collapsed e expanded)
- [ ] Ao colapsar sidebar, largura vai para 44px e o grid de produtos expande (em viewport ≥ 769px)
- [ ] Ícones no strip refletem corretamente o estado ativo: gender, price (3 campos), category (2 campos), size, material, quality
- [ ] `color` e `subcategory` NÃO aparecem como ícones separados no strip
- [ ] Estado colapsado persiste ao navegar para outra página e voltar
- [ ] Em primeira visita (sem localStorage de filtros), gênero e preço aparecem abertos por padrão; outras páginas de filtros não são afetadas
- [ ] Seções mostram 16 produtos por padrão (sem precisar clicar "Ver mais")
- [ ] Cabeçalho de seção tem pill + linha horizontal; h2 semântico visível apenas para screen readers
- [ ] Cabeçalho de seção exibe o mesmo estilo durante o loading skeleton (sem flash de estilo antigo)
- [ ] Em mobile (`max-width: 768px`): sidebar e toggle não aparecem; bottom sheet permanece inalterado; search/sort empilhados verticalmente
- [ ] Fotos de banner existentes continuam renderizando corretamente com `object-fit: cover`
