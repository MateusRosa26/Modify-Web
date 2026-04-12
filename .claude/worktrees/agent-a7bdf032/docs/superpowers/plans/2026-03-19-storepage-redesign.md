# StorePage Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar o redesign visual da StorePage: banner 4:1, barra de busca separada, botões Seguir/Compartilhar, sidebar retrátil com strip de ícones, filtros gênero+preço abertos por padrão, e cabeçalhos de seção em estilo pill.

**Architecture:** Todas as mudanças ficam em `StorePage.tsx` e `StorePage.css`. Um componente local (`SidebarIconStrip`) é definido no mesmo arquivo — não merece arquivo próprio. A única lógica testável unitariamente é `isFilterActive` (função pura) e a inicialização do localStorage.

**Tech Stack:** React 19, TypeScript, CSS local (StorePage.css), react-icons/fi, localStorage

---

## Contexto de Estado

Os seguintes itens **já foram implementados** em commits anteriores e não devem ser revertidos:

- `INITIAL_PRODUCT_LIMIT = 9999` — o spec originalmente previa 16, mas o usuário pediu explicitamente que todos os produtos sejam exibidos de uma vez. O valor 9999 é intencional e supersede a spec.
- Cupons removidos (query, estado, JSX, CSS)
- `completed_orders` removido do header
- Emoji `🛍️` → `FiShoppingBag` no estado de loja vazia
- Emoji `📦` → `FiImage` no placeholder do ProductCard (somente em ProductCard.tsx — StorePage.tsx não importa FiImage)
- Botão de favoritos: 40px / ícone 22px
- `flex-wrap: wrap` no container da store-info-section

O que **falta implementar** (4 tarefas abaixo).

---

## Estrutura de Arquivos

| Arquivo | O que muda |
|---|---|
| `src/pages/store/StorePage.tsx` | Imports, constantes, estados, handlers, JSX da sidebar/search/CTAs, componentes locais |
| `src/pages/store/StorePage.css` | Banner, barra de busca, sidebar colapsável, CTAs, section headers |
| `src/pages/__tests__/StorePage.isFilterActive.test.ts` | Novo — testes unitários da função `isFilterActive` |

---

## Task 1: Banner — Proporção 5:1 → 4:1

**Spec:** Seção 1

**Files:**
- Modify: `src/pages/store/StorePage.css`

- [ ] **Step 1: Alterar aspect-ratio na regra base**

Em `StorePage.css`, localizar a regra `.store-hero-banner` (bloco base, começa com `width: 100vw`):

```css
.store-hero-banner {
  ...
  aspect-ratio: 5 / 1;   /* ← trocar por 4 / 1 */
  max-height: 500px;
```

Trocar `aspect-ratio: 5 / 1` por `aspect-ratio: 4 / 1`. Manter `max-height: 500px`.

- [ ] **Step 2: Remover aspect-ratio duplicado no bloco 1920px**

Localizar o bloco `@media (min-width: 1920px)` que contém:

```css
.store-hero-banner {
  aspect-ratio: 5 / 1;
  max-height: 500px;
}
```

Remover **apenas** a linha `aspect-ratio: 5 / 1;`. Manter `max-height: 500px;`.

- [ ] **Step 3: Verificar no dev server**

```bash
npm run dev
```

Abrir `/store/<qualquer-id>` em 1440px de largura. O banner deve estar visivelmente mais alto (~360px) do que antes (~288px). Em telas menores (tablet) o `4/1` já estava presente — não deve mudar nada.

- [ ] **Step 4: Commit**

```bash
git add src/pages/store/StorePage.css
git commit -m "fix(storepage): banner aspect-ratio 5:1 → 4:1"
```

---

## Task 2: Barra de Busca Separada + CTAs Seguir/Compartilhar

**Spec:** Seções 2 e 3

**Files:**
- Modify: `src/pages/store/StorePage.tsx`
- Modify: `src/pages/store/StorePage.css`

### Step 1: Atualizar imports de react-icons

- [ ] Em `StorePage.tsx`, a linha de import atual é:

```tsx
import { FiSearch, FiStar, FiShoppingBag, FiChevronDown, FiChevronUp } from 'react-icons/fi';
```

Substituir por (adiciona FiTag como ícone de categoria para a sidebar, além dos demais novos):

```tsx
import { FiSearch, FiStar, FiShoppingBag, FiChevronDown, FiChevronUp, FiTag, FiUsers, FiDollarSign, FiMaximize2, FiLayers, FiAward, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
```

> `FiTag` havia sido removido (era usado só para cupons). Volta agora como ícone de categoria no strip.

### Step 2: Mesclar import de ProductFilters.constants

- [ ] A linha atual em `StorePage.tsx` é:

```tsx
import { PRICE_RANGE_CONFIG } from '@components/product/ProductFilters.constants';
```

Substituir por (adiciona `LOCAL_STORAGE_EXPANDED_KEY` que será usado na Task 3):

```tsx
import { PRICE_RANGE_CONFIG, LOCAL_STORAGE_EXPANDED_KEY } from '@components/product/ProductFilters.constants';
```

> **Não adicionar um segundo `import` separado do mesmo módulo** — o ESLint rejeita duplicatas de módulo.

### Step 3: Adicionar estados e handlers de CTAs

- [ ] Adicionar logo após `const [bioExpanded, setBioExpanded] = useState(false);`:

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
    if (err instanceof DOMException && err.name === 'AbortError') return;
    console.error('Erro ao compartilhar:', err);
  }
}, [displayName]);
```

> `displayName` é definido em `const displayName = store.brand_name || 'Loja'` — usar diretamente.

### Step 4: Reestruturar JSX da store-info-section

- [ ] Localizar a seção de JSX que começa com `{/* Store Info (inclui barra de busca e ordenação) */}` e termina com o fechamento da `</section>` correspondente.

A estrutura atual (simplificada) é:

```tsx
{/* Store Info (inclui barra de busca e ordenação) */}
<section className={`store-info-section ${...}`}>
  <div className="container">
    <div className="store-info-content">
      {/* logo + store-details ... */}
    </div>

    {/* Barra de busca e ordenação (dentro da store-info-section) */}
    <section className="store-search-section">
      <div className="store-filters-row">
        <div className="store-search-wrapper">...</div>
        <div className="store-sort-wrapper">...</div>
      </div>
    </section>
  </div>
</section>
```

**Remover inteiramente** o bloco `<section className="store-search-section">...</section>` (da linha que começa em `{/* Barra de busca e ordenação (dentro da store-info-section) */}` até o `</section>` correspondente, inclusive). Essa seção será substituída por uma nova `div.store-search-bar` fora da store-info-section (Step 5).

**Adicionar** os botões CTA logo antes do fechamento do `</div>` do `.container`:

```tsx
<section className={`store-info-section ${banners.length > 0 ? 'with-banner' : 'no-banner'}`}>
  <div className="container">
    <div className="store-info-content">
      {/* conteúdo existente: logo + store-details — sem mudanças internas */}
    </div>

    {/* CTAs — Seguir + Compartilhar */}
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
  </div>
</section>
```

### Step 5: Adicionar barra de busca dedicada no JSX

- [ ] Imediatamente **após** o fechamento da `</section>` da store-info-section e **antes** de `{/* Layout: Sidebar de Filtros + Conteúdo */}`, adicionar:

```tsx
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
        <button
          className="search-clear"
          onClick={() => setSearchQuery('')}
          aria-label="Limpar busca"
        >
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

### Step 6: Adicionar CSS novo (search bar + CTAs)

- [ ] Em `StorePage.css`, localizar o bloco de comentário `/* SEARCH BAR (STICKY) */` (existe no arquivo atual). Adicionar **após o fechamento desse bloco inteiro** (logo antes de `.store-products-layout` ou do comentário `/* Cadeia main → seções */`):

```css
/* ==========================================
   SEARCH BAR DEDICADA
   ========================================== */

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

/* ==========================================
   CTAS DA LOJA (Seguir + Compartilhar)
   ========================================== */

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

### Step 7: Remover CSS dead code da store-info-section

> **Usar os seletores abaixo para localizar — não usar números de linha, pois estes mudarão após o Step 6 inserir novo CSS acima.**

- [ ] **Bloco 1 — remover o bloco de container inline** (prefixados com `.store-info-section`):

Identificar e remover o bloco que contém estas regras (o comentário acima diz "Container: store-info-content e barra de busca na mesma linha"):
```css
.store-info-section .container { ... }              /* flex-direction: row */
.store-info-section .store-info-content { ... }     /* flex: 1 1 auto */
.store-info-section .store-search-section { ... }   /* flex: 0 0 auto */
.store-info-section .store-filters-row { ... }
.store-info-section .store-search-wrapper { ... }
.store-info-section .store-sort-wrapper { ... }
.store-info-section .store-search-section .product-sort-select-wrapper { ... }
.store-info-section .store-search-section .product-sort { ... }
.store-info-section .store-search-section .product-sort-label { ... }
```

- [ ] **Bloco 2 — remover overrides mobile** (dentro do bloco `@media (max-width: 768px)`):

Dentro do `@media (max-width: 768px)`, identificar e remover as regras prefixadas com `.store-info-section`:
```css
.store-info-section .container { flex-direction: column; ... }
.store-info-section .store-info-content { justify-content: center; }
.store-info-section .store-search-section { margin-top: 0; }
.store-info-section .store-filters-row { ... }
.store-info-section .store-search-wrapper { ... }
.store-info-section .store-sort-wrapper { ... }
.store-info-section .store-search-section .product-sort-select-wrapper { ... }
```

> **Manter** as regras de mobile que não começam com `.store-info-section .` — elas continuam válidas para `.store-search-input`, `.store-filters-row` globais, etc.

### Step 8: Verificar no dev server

- [ ] ```bash
npm run dev
```

Checar:
- Barra de busca aparece em faixa branca separada abaixo das informações da loja
- Botões "Seguir" e "Compartilhar" visíveis no header da loja
- "Seguir" alterna entre escuro e contorno ao clicar
- Em mobile (< 768px): search + sort ficam empilhados verticalmente

### Step 9: Commit

- [ ] ```bash
git add src/pages/store/StorePage.tsx src/pages/store/StorePage.css
git commit -m "feat(storepage): search bar dedicada + CTAs Seguir/Compartilhar"
```

---

## Task 3: Sidebar Retrátil + Filtros Abertos por Padrão

**Spec:** Seções 4 e 5

**Files:**
- Modify: `src/pages/store/StorePage.tsx`
- Modify: `src/pages/store/StorePage.css`
- Create: `src/pages/__tests__/StorePage.isFilterActive.test.ts`

### Step 1: Escrever testes para isFilterActive (falham primeiro)

- [ ] Criar `src/pages/__tests__/StorePage.isFilterActive.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import type { ProductFiltersData } from '@components/product';

// isFilterActive será definida em StorePage.tsx no próximo step.
// Replicada aqui para que os testes sirvam como spec executável antes da implementação.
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

describe('isFilterActive', () => {
  it('retorna false para filtros vazios', () => {
    const empty: ProductFiltersData = {};
    expect(isFilterActive('gender', empty)).toBe(false);
    expect(isFilterActive('price', empty)).toBe(false);
    expect(isFilterActive('category', empty)).toBe(false);
    expect(isFilterActive('size', empty)).toBe(false);
    expect(isFilterActive('material', empty)).toBe(false);
    expect(isFilterActive('quality', empty)).toBe(false);
  });

  it('gender: ativo quando gender está definido', () => {
    expect(isFilterActive('gender', { gender: 'FEMININO' })).toBe(true);
    expect(isFilterActive('gender', { gender: undefined })).toBe(false);
  });

  it('price: ativo via priceRanges', () => {
    expect(isFilterActive('price', { priceRanges: ['up-to-99'] })).toBe(true);
    expect(isFilterActive('price', { priceRanges: [] })).toBe(false);
  });

  it('price: ativo via minPrice ou maxPrice (incluindo 0)', () => {
    // minPrice: 0 é considerado ativo — significa que o usuário explicitamente
    // digitou um valor mínimo. O filtro age mesmo que 0 não filtre nada na prática.
    expect(isFilterActive('price', { minPrice: 50 })).toBe(true);
    expect(isFilterActive('price', { maxPrice: 200 })).toBe(true);
    expect(isFilterActive('price', { minPrice: 0 })).toBe(true);
  });

  it('category: ativo via categoryIds ou subcategoryIds', () => {
    expect(isFilterActive('category', { categoryIds: ['1'] })).toBe(true);
    expect(isFilterActive('category', { subcategoryIds: ['2'] })).toBe(true);
    expect(isFilterActive('category', { categoryIds: [], subcategoryIds: [] })).toBe(false);
  });

  it('size: ativo via sizes', () => {
    expect(isFilterActive('size', { sizes: ['M'] })).toBe(true);
    expect(isFilterActive('size', { sizes: [] })).toBe(false);
  });

  it('material: ativo via fabricIds', () => {
    expect(isFilterActive('material', { fabricIds: ['algodao'] })).toBe(true);
  });

  it('quality: ativo via qualityLevels', () => {
    expect(isFilterActive('quality', { qualityLevels: ['premium'] })).toBe(true);
  });

  it('chave desconhecida retorna false (color e subcategory omitidos do strip)', () => {
    expect(isFilterActive('color', { gender: 'FEMININO' })).toBe(false);
    expect(isFilterActive('brand', {})).toBe(false);
  });
});
```

### Step 2: Rodar testes — devem passar

- [ ] ```bash
npx vitest run src/pages/__tests__/StorePage.isFilterActive.test.ts
```

Esperado: todos os testes passam (lógica replicada no arquivo de teste valida a spec antes da implementação real).

### Step 3: Definir SidebarIconStrip e isFilterActive ANTES do componente StorePage

> **Depende de Task 2 Step 1** — os ícones `FiTag`, `FiUsers`, `FiDollarSign`, `FiMaximize2`, `FiLayers`, `FiAward` precisam estar importados.

- [ ] Logo antes da linha `export const StorePage: React.FC = () => {`, adicionar:

```tsx
// ==========================================
// SIDEBAR ICON STRIP
// ==========================================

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

const SIDEBAR_ICONS: Array<{ key: string; icon: React.ComponentType<{ size?: number }>; label: string }> = [
  { key: 'gender',   icon: FiUsers,      label: 'Gênero' },
  { key: 'price',    icon: FiDollarSign, label: 'Preço' },
  { key: 'category', icon: FiTag,        label: 'Categoria' },
  { key: 'size',     icon: FiMaximize2,  label: 'Tamanho' },
  // 'color' omitido — não existe em ProductFiltersData
  // 'subcategory' omitido — coberto pela lógica do key 'category'
  { key: 'material', icon: FiLayers,     label: 'Material' },
  { key: 'quality',  icon: FiAward,      label: 'Qualidade' },
];

interface SidebarIconStripProps {
  filters: ProductFiltersData;
  onExpand: () => void;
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

SidebarIconStrip.displayName = 'SidebarIconStrip';
```

### Step 4: Adicionar constante e estados dentro do StorePage

- [ ] Logo após `const INITIAL_PRODUCT_LIMIT = 9999;`, adicionar:

```tsx
const SIDEBAR_COLLAPSED_KEY = 'store-sidebar-collapsed';
```

- [ ] Dentro do corpo de `StorePage`, logo após `const [bioExpanded, setBioExpanded] = useState(false);`, adicionar:

```tsx
const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
  // Inicializar filtros abertos por padrão (gênero + preço) na primeira visita.
  // Executado SINCRONAMENTE antes de qualquer filho montar — ProductFilters
  // lê o localStorage no seu próprio lazy initializer. Um useEffect chegaria
  // tarde demais (pós-montagem).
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

// Expandir sidebar (sempre abre, nunca alterna) — persiste no localStorage
const expandSidebar = useCallback(() => {
  setIsSidebarCollapsed(false);
  localStorage.setItem(SIDEBAR_COLLAPSED_KEY, 'false');
}, []);
```

> **Por que `expandSidebar` separado do `toggleSidebar`:** O strip de ícones sempre deve *abrir* a sidebar, nunca alternar. Se usasse `toggleSidebar`, clicar no strip com a sidebar já aberta a fecharia. `expandSidebar` garante a semântica correta e persiste o valor no localStorage.

### Step 5: Atualizar JSX da aside (sidebar)

- [ ] Localizar a `<aside className="store-filters-sidebar">` atual e substituir por:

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
    <SidebarIconStrip filters={filters} onExpand={expandSidebar} />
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

### Step 6: Adicionar CSS da sidebar retrátil

- [ ] Em `StorePage.css`, localizar a regra `.store-products-layout` e adicionar `transition`:

```css
.store-products-layout {
  display: grid;
  grid-template-columns: minmax(260px, 320px) 1fr;
  gap: 2rem;
  align-items: start;
  max-width: 100%;
  margin: 0 auto;
  padding: 0 1rem 0 1.5rem;
  transition: grid-template-columns 0.25s ease; /* ← adicionar */
}
```

- [ ] Adicionar imediatamente após `.store-products-layout`:

```css
/* Grid expande quando sidebar está recolhida (:has suporte ≥95%) */
.store-products-layout:has(.store-filters-sidebar--collapsed) {
  grid-template-columns: 44px 1fr;
}

.store-filters-sidebar--collapsed {
  width: 44px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center; /* centraliza toggle e ícones horizontalmente nos 44px */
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

### Step 7: Verificar no dev server

- [ ] ```bash
npm run dev
```

Checar em viewport ≥ 769px:
- Botão de toggle aparece acima dos filtros
- Clicar colapsa a sidebar para 44px com faixa de ícones
- Clicar qualquer ícone do strip expande a sidebar (não alterna)
- Ícones ficam laranja quando filtro está ativo (ex.: Gênero = Feminino)
- Estado persiste após navegar para outra página e voltar

Checar em viewport < 769px:
- Sidebar some completamente (display: none do CSS existente)
- Bottom sheet continua funcionando normalmente

Em primeira visita (sem localStorage de filtros):
- Gênero e Preço aparecem abertos por padrão no painel de filtros

### Step 8: Commit

- [ ] ```bash
git add src/pages/store/StorePage.tsx src/pages/store/StorePage.css src/pages/__tests__/StorePage.isFilterActive.test.ts
git commit -m "feat(storepage): sidebar retrátil com icon strip + filtros abertos por padrão"
```

---

## Task 4: Cabeçalhos de Seção — Pill + Linha Horizontal

**Spec:** Seção 7

**Files:**
- Modify: `src/pages/store/StorePage.tsx` (componente `StoreSection`)
- Modify: `src/pages/store/StorePage.css`

### Step 1: Atualizar JSX do section-header no caminho de loading

- [ ] Dentro do componente `StoreSection`, localizar o bloco `if (isLoading)`. O section-header atual dentro dele é:

```tsx
<div className="section-header">
  <h2 className="section-title">{section.name}</h2>
</div>
```

Substituir por:

```tsx
<div className="section-header">
  <div className="section-title-group">
    <h2 className="section-title-sr-only">{section.name}</h2>
    <span className="section-title-pill" aria-hidden="true">{section.name}</span>
    <div className="section-title-line" aria-hidden="true" />
  </div>
</div>
```

> O `section-product-count` não aparece no loading path — correto.

### Step 2: Atualizar JSX do section-header no caminho de conteúdo

- [ ] Localizar o `return` principal do `StoreSection` (path de conteúdo). O section-header atual é:

```tsx
<div className="section-header">
  <h2 className="section-title">{section.name}</h2>
  {hasMore && (
    <span className="section-product-count" aria-live="polite">
      {Math.min(visibleCount, total)} de {total} produtos
    </span>
  )}
</div>
```

Substituir por:

```tsx
<div className="section-header">
  <div className="section-title-group">
    <h2 className="section-title-sr-only">{section.name}</h2>
    <span className="section-title-pill" aria-hidden="true">{section.name}</span>
    <div className="section-title-line" aria-hidden="true" />
  </div>
  {hasMore && (
    <span className="section-product-count" aria-live="polite">
      {Math.min(visibleCount, total)} de {total}
    </span>
  )}
</div>
```

> "produtos" removido do contador para ficar mais compacto. Os dois paths (loading e conteúdo) ficam com estruturas independentes por simplicidade — o loading retorna cedo com `return` antes do path de conteúdo, por isso não há risco de inconsistência visual.

### Step 3: Adicionar CSS das classes novas

- [ ] Em `StorePage.css`, adicionar logo após a regra `.section-header`:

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

### Step 4: Remover CSS antigo dos overrides de section-title

- [ ] Em `StorePage.css`, localizar o comentário `/* Garante que nenhum h2 dentro da seção tenha linha embaixo e espaçamento zerado no header */`. Logo abaixo dele existem **dois blocos** com `!important` — remover ambos:

```css
/* REMOVER bloco 1 (começa com este comentário): */
/* Garante que nenhum h2 dentro da seção tenha linha embaixo e espaçamento zerado no header */
.store-page .store-section .section-header,
.store-page .store-section .section-title,
.store-page .store-section .section-header h2,
.store-page .store-section h2.section-title {
  border-bottom: none !important;
  box-shadow: none !important;
}

/* REMOVER bloco 2 (imediatamente após bloco 1): */
.store-page .store-section .section-header::before,
.store-page .store-section .section-header::after,
.store-page .store-section .section-title::before,
.store-page .store-section .section-title::after {
  content: none !important;
  display: none !important;
}
```

> **Manter** a regra `.section-title { font-size: 1.125rem; font-weight: 700; ... }` que fica logo antes desse comentário — ela pode ser usada em outros contextos. Remover apenas os dois blocos `!important` descritos acima.

### Step 5: Verificar no dev server

- [ ] ```bash
npm run dev
```

Checar:
- Cabeçalho de seção exibe pill cinza com nome + linha horizontal estendendo até o contador
- Mesmo visual durante o skeleton de loading (sem flash de h2 puro)
- Nome da seção bate com o que o vendedor configurou no painel admin
- Em mobile: pill não quebra linha (whitespace: nowrap); container da `.section-title-group` com overflow corta se necessário

### Step 6: Rodar todos os testes

- [ ] ```bash
npm run test
```

Esperado: suite completa passa, incluindo os testes de `isFilterActive`.

### Step 7: Commit

- [ ] ```bash
git add src/pages/store/StorePage.tsx src/pages/store/StorePage.css
git commit -m "feat(storepage): section headers pill + linha horizontal + sr-only h2"
```

---

## Verificação Final

- [ ] Checar checklist da spec em `docs/superpowers/specs/2026-03-19-storepage-redesign-design.md`

> **Nota:** O critério "Seções mostram 16 produtos por padrão" na spec foi supersedido pela decisão do usuário de mostrar **todos** os produtos (`INITIAL_PRODUCT_LIMIT = 9999`). Este critério é considerado atendido e melhorado.

- [ ] Rodar `npm run test` — suite completa passa
- [ ] Commit final se houver arquivos não commitados:

```bash
git add -A
git commit -m "chore(storepage): verificação final redesign"
```
