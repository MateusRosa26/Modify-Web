# Sidebar de Filtros Recolhível — ExploreProductsPage

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Portar o padrão de sidebar recolhível da StorePage para a ExploreProductsPage, com ícone strip de 8 ícones (inclui Cor e Marca), grid dinâmico, e persistência completa de todos os filtros na URL e no localStorage.

**Architecture:** Port direto e inline — sem novos componentes ou arquivos. Toda a lógica nova (ExploreIconStrip, isExploreFilterActive, sidebar collapse) fica dentro de ExploreProductsPage.tsx. CSS atualizado com grid transition via `:has()`. O painel expandido usa o mesmo `ProductFilters` com `variant="sheet"` já usado na StorePage — nenhuma mudança no componente de filtros.

**Tech Stack:** React 19, TypeScript, Vite, CSS puro (sem CSS Modules), react-icons/fi, localStorage API, URLSearchParams

**Spec:** `docs/superpowers/specs/2026-03-20-explore-products-collapsible-filter-sidebar-design.md`

**Referência:** `src/pages/store/StorePage.tsx` — padrão completo de sidebar recolhível que estamos portando.

---

## Mapa de Arquivos

| Arquivo | Tipo | O que muda |
|---|---|---|
| `src/pages/product/ExploreProductsPage.tsx` | Modificar | Estado collapse, ExploreIconStrip, URL params completos, sidebar JSX |
| `src/pages/product/ExploreProductsPage.css` | Modificar | Grid transition, estilos de sidebar collapsed/expanded |
| `src/pages/__tests__/ExploreProductsPage.isFilterActive.test.ts` | Criar | Testes para isExploreFilterActive (8 keys, inclui color e brand) |

Nenhum outro arquivo é tocado.

---

## Task 1: Testes para isExploreFilterActive

A função `isExploreFilterActive` determina se cada ícone do strip deve ficar aceso (laranja). É a única lógica nova que tem valor em testar isoladamente — o mesmo padrão do `StorePage.isFilterActive.test.ts` existente.

**Files:**
- Create: `src/pages/__tests__/ExploreProductsPage.isFilterActive.test.ts`

- [ ] **Step 1.1: Criar o arquivo de teste**

```typescript
// src/pages/__tests__/ExploreProductsPage.isFilterActive.test.ts
import { describe, it, expect } from 'vitest';
import type { ProductFiltersData } from '@components/product';

// isExploreFilterActive será definida em ExploreProductsPage.tsx.
// Replicada aqui para que os testes sirvam como spec executável antes da implementação.
function isExploreFilterActive(key: string, filters: ProductFiltersData): boolean {
  switch (key) {
    case 'gender':   return !!filters.gender;
    case 'price':    return (filters.priceRanges?.length ?? 0) > 0
                       || filters.minPrice !== undefined
                       || filters.maxPrice !== undefined;
    case 'category': return (filters.categoryIds?.length ?? 0) > 0
                       || (filters.subcategoryIds?.length ?? 0) > 0;
    case 'size':     return (filters.sizes?.length ?? 0) > 0;
    case 'color':    return (filters.colors?.length ?? 0) > 0;
    case 'material': return (filters.fabricIds?.length ?? 0) > 0;
    case 'quality':  return (filters.qualityLevels?.length ?? 0) > 0;
    case 'brand':    return (filters.brandIds?.length ?? 0) > 0;
    default:         return false;
  }
}

describe('isExploreFilterActive', () => {
  it('retorna false para filtros vazios', () => {
    const empty: ProductFiltersData = {};
    expect(isExploreFilterActive('gender', empty)).toBe(false);
    expect(isExploreFilterActive('price', empty)).toBe(false);
    expect(isExploreFilterActive('category', empty)).toBe(false);
    expect(isExploreFilterActive('size', empty)).toBe(false);
    expect(isExploreFilterActive('color', empty)).toBe(false);
    expect(isExploreFilterActive('material', empty)).toBe(false);
    expect(isExploreFilterActive('quality', empty)).toBe(false);
    expect(isExploreFilterActive('brand', empty)).toBe(false);
  });

  it('gender: ativo quando gender está definido', () => {
    expect(isExploreFilterActive('gender', { gender: 'FEMININO' })).toBe(true);
    expect(isExploreFilterActive('gender', { gender: 'MASCULINO' })).toBe(true);
    expect(isExploreFilterActive('gender', { gender: 'UNISEX' })).toBe(true);
    expect(isExploreFilterActive('gender', { gender: undefined })).toBe(false);
  });

  it('price: ativo via priceRanges', () => {
    expect(isExploreFilterActive('price', { priceRanges: ['up-to-99'] })).toBe(true);
    expect(isExploreFilterActive('price', { priceRanges: [] })).toBe(false);
  });

  it('price: ativo via minPrice ou maxPrice (incluindo 0)', () => {
    expect(isExploreFilterActive('price', { minPrice: 50 })).toBe(true);
    expect(isExploreFilterActive('price', { maxPrice: 200 })).toBe(true);
    expect(isExploreFilterActive('price', { minPrice: 0 })).toBe(true);
  });

  it('category: ativo via categoryIds ou subcategoryIds', () => {
    expect(isExploreFilterActive('category', { categoryIds: ['1'] })).toBe(true);
    expect(isExploreFilterActive('category', { subcategoryIds: ['2'] })).toBe(true);
    expect(isExploreFilterActive('category', { categoryIds: [], subcategoryIds: [] })).toBe(false);
  });

  it('size: ativo via sizes', () => {
    expect(isExploreFilterActive('size', { sizes: ['M'] })).toBe(true);
    expect(isExploreFilterActive('size', { sizes: [] })).toBe(false);
  });

  it('color: ativo via colors (exclusivo da Explorar — StorePage não tem)', () => {
    expect(isExploreFilterActive('color', { colors: ['preto'] })).toBe(true);
    expect(isExploreFilterActive('color', { colors: [] })).toBe(false);
  });

  it('material: ativo via fabricIds', () => {
    expect(isExploreFilterActive('material', { fabricIds: ['algodao'] })).toBe(true);
  });

  it('quality: ativo via qualityLevels', () => {
    expect(isExploreFilterActive('quality', { qualityLevels: ['premium'] })).toBe(true);
  });

  it('brand: ativo via brandIds (exclusivo da Explorar — StorePage usa hideBrandFilter)', () => {
    expect(isExploreFilterActive('brand', { brandIds: ['seller-123'] })).toBe(true);
    expect(isExploreFilterActive('brand', { brandIds: [] })).toBe(false);
  });

  it('chave desconhecida retorna false', () => {
    expect(isExploreFilterActive('unknown', { gender: 'FEMININO' })).toBe(false);
  });
});
```

- [ ] **Step 1.2: Rodar o teste para confirmar que passa**

```bash
npx vitest run src/pages/__tests__/ExploreProductsPage.isFilterActive.test.ts
```

Esperado: todos os testes PASSAM. A função está replicada localmente no arquivo de teste — esse é o padrão do projeto (igual a `StorePage.isFilterActive.test.ts`). Serve como spec executável; a implementação real vai para `ExploreProductsPage.tsx` na Task 3.

- [ ] **Step 1.3: Commit**

```bash
git add src/pages/__tests__/ExploreProductsPage.isFilterActive.test.ts
git commit -m "test(explore): add isExploreFilterActive tests including color and brand keys"
```

---

## Task 2: Expandir URL params — getFiltersFromURL e handleFiltersChange

Atualmente a ExploreProductsPage só persiste `sort`, `category`, `subcategory`, `brandIds`, `gender`. Esta task expande para incluir todos os filtros.

**Files:**
- Modify: `src/pages/product/ExploreProductsPage.tsx` (funções getFiltersFromURL e handleFiltersChange)

- [ ] **Step 2.1: Adicionar import de PRICE_RANGE_CONFIG**

No topo de `ExploreProductsPage.tsx`, adicionar ao import existente de `@components/product`:

```typescript
import { ProductFilters, ProductSort, type ProductFiltersData, type SortOrder } from '@components/product';
import { PRICE_RANGE_CONFIG, LOCAL_STORAGE_EXPANDED_KEY } from '@components/product/ProductFilters.constants';
```

- [ ] **Step 2.2: Expandir getFiltersFromURL**

Substituir a função `getFiltersFromURL` existente por esta versão completa (igual ao `getStoreFiltersFromURL` do StorePage, mas mantendo o nome original):

```typescript
const getFiltersFromURL = (search: string): ProductFiltersData => {
  const searchParams = new URLSearchParams(search);
  const filters: ProductFiltersData = {};

  const sortParam = searchParams.get('sort');
  if (sortParam && ['trending', 'newest', 'discount_desc', 'price_asc', 'price_desc', 'rating_desc', 'sales_desc'].includes(sortParam)) {
    filters.sortOrder = sortParam as SortOrder;
  }
  const categoryId = searchParams.get('category');
  if (categoryId) filters.categoryIds = [categoryId];
  const subcategoryId = searchParams.get('subcategory');
  if (subcategoryId) filters.subcategoryIds = [subcategoryId];
  const brandIdsParam = searchParams.get('brandIds');
  if (brandIdsParam) filters.brandIds = brandIdsParam.split(',').filter(Boolean);
  const genderParam = searchParams.get('gender');
  if (genderParam && ['FEMININO', 'MASCULINO', 'UNISEX'].includes(genderParam)) {
    filters.gender = genderParam as 'FEMININO' | 'MASCULINO' | 'UNISEX';
  }
  const priceRangeParam = searchParams.get('priceRange');
  if (priceRangeParam && PRICE_RANGE_CONFIG.some(r => r.id === priceRangeParam)) {
    filters.priceRanges = [priceRangeParam];
  }
  const minPriceParam = searchParams.get('minPrice');
  if (minPriceParam) {
    const n = Number(minPriceParam);
    if (!Number.isNaN(n) && n >= 0) filters.minPrice = n;
  }
  const maxPriceParam = searchParams.get('maxPrice');
  if (maxPriceParam) {
    const n = Number(maxPriceParam);
    if (!Number.isNaN(n) && n >= 0) filters.maxPrice = n;
  }
  const sizesParam = searchParams.get('sizes');
  if (sizesParam) filters.sizes = sizesParam.split(',').map(s => s.trim()).filter(Boolean);
  const colorsParam = searchParams.get('colors');
  if (colorsParam) filters.colors = colorsParam.split(',').map(s => s.trim()).filter(Boolean);
  const fabricIdsParam = searchParams.get('fabricIds');
  if (fabricIdsParam) filters.fabricIds = fabricIdsParam.split(',').map(s => s.trim()).filter(Boolean);
  const qualityLevelsParam = searchParams.get('qualityLevels');
  if (qualityLevelsParam) filters.qualityLevels = qualityLevelsParam.split(',').map(s => s.trim()).filter(Boolean);

  return filters;
};
```

- [ ] **Step 2.3: Expandir handleFiltersChange**

Substituir o corpo de `handleFiltersChange` para serializar todos os filtros. Manter a navegação com `replace: true` e a flag `isManualChange.current = true`:

```typescript
const handleFiltersChange = (newFilters: ProductFiltersData) => {
  isManualChange.current = true;
  const searchParams = new URLSearchParams();

  if (newFilters.sortOrder) searchParams.set('sort', newFilters.sortOrder);
  if (newFilters.categoryIds?.length) searchParams.set('category', newFilters.categoryIds[0]);
  if (newFilters.subcategoryIds?.length) searchParams.set('subcategory', newFilters.subcategoryIds[0]);
  if (newFilters.brandIds?.length) searchParams.set('brandIds', newFilters.brandIds.join(','));
  if (newFilters.gender) searchParams.set('gender', newFilters.gender);
  if (newFilters.priceRanges?.length) searchParams.set('priceRange', newFilters.priceRanges[0]);
  if (newFilters.minPrice !== undefined) searchParams.set('minPrice', String(newFilters.minPrice));
  if (newFilters.maxPrice !== undefined) searchParams.set('maxPrice', String(newFilters.maxPrice));
  if (newFilters.sizes?.length) searchParams.set('sizes', newFilters.sizes.join(','));
  if (newFilters.colors?.length) searchParams.set('colors', newFilters.colors.join(','));
  if (newFilters.fabricIds?.length) searchParams.set('fabricIds', newFilters.fabricIds.join(','));
  if (newFilters.qualityLevels?.length) searchParams.set('qualityLevels', newFilters.qualityLevels.join(','));

  const queryString = searchParams.toString();
  navigate(`/explore/products${queryString ? `?${queryString}` : ''}`, { replace: true });
  setFilters(newFilters);
};
```

- [ ] **Step 2.4: Rodar os testes para confirmar que nada quebrou**

```bash
npx vitest run
```

Esperado: todos os testes passam.

- [ ] **Step 2.5: Commit**

```bash
git add src/pages/product/ExploreProductsPage.tsx
git commit -m "feat(explore): expand URL params to persist all filter types"
```

---

## Task 3: Estado de collapse + ExploreIconStrip + refatoração da sidebar JSX

Esta task adiciona a lógica de collapse da sidebar e o ícone strip, e refatora o `<aside>` para os dois estados (recolhido e expandido).

**Files:**
- Modify: `src/pages/product/ExploreProductsPage.tsx`

- [ ] **Step 3.1: Adicionar constante e imports de ícones**

Logo abaixo dos imports existentes, adicionar:

```typescript
import {
  FiUsers, FiDollarSign, FiTag, FiMaximize2, FiDroplet,
  FiLayers, FiAward, FiBriefcase, FiChevronLeft, FiChevronRight
} from 'react-icons/fi';
```

E adicionar a constante da chave do localStorage (antes do componente `ExploreProductsPage`):

```typescript
const EXPLORE_SIDEBAR_COLLAPSED_KEY = 'explore-sidebar-collapsed';
```

- [ ] **Step 3.2: Adicionar a função isExploreFilterActive (antes do componente)**

```typescript
function isExploreFilterActive(key: string, filters: ProductFiltersData): boolean {
  switch (key) {
    case 'gender':   return !!filters.gender;
    case 'price':    return (filters.priceRanges?.length ?? 0) > 0
                       || filters.minPrice !== undefined
                       || filters.maxPrice !== undefined;
    case 'category': return (filters.categoryIds?.length ?? 0) > 0
                       || (filters.subcategoryIds?.length ?? 0) > 0;
    case 'size':     return (filters.sizes?.length ?? 0) > 0;
    case 'color':    return (filters.colors?.length ?? 0) > 0;
    case 'material': return (filters.fabricIds?.length ?? 0) > 0;
    case 'quality':  return (filters.qualityLevels?.length ?? 0) > 0;
    case 'brand':    return (filters.brandIds?.length ?? 0) > 0;
    default:         return false;
  }
}
```

- [ ] **Step 3.3: Adicionar a lista de ícones do strip (antes do componente)**

```typescript
const EXPLORE_SIDEBAR_ICONS: Array<{ key: string; icon: React.ComponentType<{ size?: number }>; label: string }> = [
  { key: 'gender',   icon: FiUsers,      label: 'Gênero' },
  { key: 'price',    icon: FiDollarSign, label: 'Preço' },
  { key: 'category', icon: FiTag,        label: 'Categ.' },
  { key: 'size',     icon: FiMaximize2,  label: 'Tam.' },
  { key: 'color',    icon: FiDroplet,    label: 'Cor' },
  { key: 'material', icon: FiLayers,     label: 'Mat.' },
  { key: 'quality',  icon: FiAward,      label: 'Qual.' },
  { key: 'brand',    icon: FiBriefcase,  label: 'Marca' },
];
```

- [ ] **Step 3.4: Adicionar o componente ExploreIconStrip (antes do componente principal)**

```typescript
interface ExploreIconStripProps {
  filters: ProductFiltersData;
  onExpand: () => void;
}

const ExploreIconStrip: React.FC<ExploreIconStripProps> = ({ filters, onExpand }) => (
  <div className="explore-sidebar-icon-strip">
    {EXPLORE_SIDEBAR_ICONS.map(({ key, icon: Icon, label }) => (
      <button
        key={key}
        className={`explore-sidebar-icon-btn${isExploreFilterActive(key, filters) ? ' is-active' : ''}`}
        onClick={onExpand}
        aria-label={`${label}${isExploreFilterActive(key, filters) ? ' (filtro ativo)' : ''}`}
        title={label}
      >
        <Icon size={16} />
        <span className="explore-sidebar-icon-label">{label}</span>
      </button>
    ))}
  </div>
);

ExploreIconStrip.displayName = 'ExploreIconStrip';
```

- [ ] **Step 3.5: Adicionar estado de collapse dentro do componente ExploreProductsPage**

Logo após os outros `useState` existentes (ex: depois de `isFiltersSheetOpen`), adicionar:

```typescript
const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
  // Garantir que na primeira visita as seções Gênero e Preço estejam abertas
  if (!localStorage.getItem(LOCAL_STORAGE_EXPANDED_KEY)) {
    localStorage.setItem(LOCAL_STORAGE_EXPANDED_KEY, JSON.stringify(['gender', 'price']));
  }
  return localStorage.getItem(EXPLORE_SIDEBAR_COLLAPSED_KEY) === 'true';
});

const toggleSidebar = useCallback(() => {
  setIsSidebarCollapsed(prev => {
    const next = !prev;
    localStorage.setItem(EXPLORE_SIDEBAR_COLLAPSED_KEY, String(next));
    return next;
  });
}, []);

const expandSidebar = useCallback(() => {
  setIsSidebarCollapsed(false);
  localStorage.setItem(EXPLORE_SIDEBAR_COLLAPSED_KEY, 'false');
}, []);
```

Adicionar `useCallback` ao import do React no topo (se ainda não estiver):

```typescript
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
```

- [ ] **Step 3.6: Adicionar clearAllFilters se não existir, e a função de limpar filtros da sidebar**

Verificar se `clearAllFilters` já existe. Se sim, manter. Adicionar também:

```typescript
const clearStoreFilters = () => {
  handleFiltersChange({ sortOrder: filters.sortOrder });
};
```

(Usar `clearStoreFilters` ou renomear `clearAllFilters` — usar o nome existente no arquivo para consistência.)

- [ ] **Step 3.7: Refatorar o JSX da sidebar**

Localizar o bloco:

```tsx
{/* Sidebar de Filtros */}
<aside className="filters-sidebar">
  <ProductFilters filters={filters} onFiltersChange={handleFiltersChange} />
</aside>
```

Substituir por:

```tsx
{/* Sidebar de Filtros — recolhível */}
<aside className={`explore-filters-sidebar${isSidebarCollapsed ? ' explore-filters-sidebar--collapsed' : ''}`}>
  {isSidebarCollapsed ? (
    <>
      <button
        className="explore-sidebar-toggle"
        onClick={toggleSidebar}
        aria-label="Expandir filtros"
        title="Expandir filtros"
      >
        <FiChevronRight size={18} />
      </button>
      <ExploreIconStrip filters={filters} onExpand={expandSidebar} />
    </>
  ) : (
    <div className="explore-sidebar-expanded-wrapper">
      <div className="explore-sidebar-filters-header">
        <button
          className="explore-sidebar-toggle"
          onClick={toggleSidebar}
          aria-label="Recolher filtros"
          title="Recolher filtros"
        >
          <FiChevronLeft size={18} />
        </button>
        <span className="explore-sidebar-filters-title">
          Filtros
          {activeFiltersCount > 0 && (
            <span className="explore-sidebar-filters-badge">{activeFiltersCount}</span>
          )}
        </span>
        {activeFiltersCount > 0 ? (
          <button
            className="explore-sidebar-clear-btn"
            onClick={clearAllFilters}
            aria-label="Limpar filtros"
            title="Limpar filtros"
          >
            Limpar
          </button>
        ) : (
          <span aria-hidden="true" />
        )}
      </div>
      <ProductFilters
        filters={filters}
        onFiltersChange={handleFiltersChange}
        variant="sheet"
      />
    </div>
  )}
</aside>
```

> Nota: `clearAllFilters` já existe no arquivo — usar o nome correto existente.

- [ ] **Step 3.8: Verificar TypeScript sem erros**

```bash
npx tsc --noEmit
```

Esperado: sem erros. Se houver, corrigir antes de prosseguir.

- [ ] **Step 3.9: Rodar os testes**

```bash
npx vitest run
```

Esperado: todos passam.

- [ ] **Step 3.10: Commit**

```bash
git add src/pages/product/ExploreProductsPage.tsx
git commit -m "feat(explore): add collapsible filter sidebar with 8-icon strip"
```

---

## Task 4: CSS — grid transition e estilos da sidebar

**Files:**
- Modify: `src/pages/product/ExploreProductsPage.css`

- [ ] **Step 4.1: Atualizar a classe da sidebar e o grid layout**

Localizar `.filters-sidebar` em `ExploreProductsPage.css` e substituir por `.explore-filters-sidebar`. Atualizar também `.explore-products-layout` para incluir a transição:

```css
/* Substituir o bloco .explore-products-layout existente por: */
.explore-products-layout {
  display: grid;
  grid-template-columns: minmax(260px, 320px) 1fr;
  gap: 2rem;
  align-items: start;
  transition: grid-template-columns 0.25s ease;
}

/* Grid expande quando sidebar está recolhida */
.explore-products-layout:has(.explore-filters-sidebar--collapsed) {
  grid-template-columns: 44px 1fr;
}

/* Sidebar base */
.explore-filters-sidebar {
  position: sticky;
  top: 2rem;
  align-self: start;
  overflow-x: hidden;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow-y: auto;
  max-height: calc(100vh - 4rem);
}

.explore-filters-sidebar::-webkit-scrollbar { width: 6px; }
.explore-filters-sidebar::-webkit-scrollbar-track { background: #f1f1f1; border-radius: 3px; }
.explore-filters-sidebar::-webkit-scrollbar-thumb { background: #888; border-radius: 3px; }
.explore-filters-sidebar::-webkit-scrollbar-thumb:hover { background: #555; }

/* Estado recolhido */
.explore-filters-sidebar--collapsed {
  overflow: visible;
}
```

- [ ] **Step 4.2: Adicionar estilos do botão toggle**

```css
/* Botão toggle (seta) */
.explore-sidebar-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: none;
  background: #f1f5f9;
  color: #374151;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.15s;
}

.explore-sidebar-toggle:hover {
  background: #e2e8f0;
}
```

- [ ] **Step 4.3: Adicionar estilos do header expandido**

```css
/* Header da sidebar expandida: toggle | Filtros [n] | Limpar */
.explore-sidebar-filters-header {
  display: grid;
  grid-template-columns: 28px 1fr 28px;
  align-items: center;
  gap: 0.5rem;
  padding: 0 0 0.75rem 0;
  margin-bottom: 0.5rem;
  border-bottom: 1px solid #e5e7eb;
}

.explore-sidebar-filters-title {
  font-size: 0.875rem;
  font-weight: 700;
  color: #111827;
  text-align: center;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
}

.explore-sidebar-filters-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  border-radius: 9px;
  background: #111827;
  color: #fff;
  font-size: 0.625rem;
  font-weight: 700;
  padding: 0 4px;
}

.explore-sidebar-clear-btn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 0.75rem;
  font-weight: 600;
  color: #e6a57e;
  padding: 0;
  white-space: nowrap;
  text-align: right;
}

.explore-sidebar-clear-btn:hover {
  color: #d4834a;
}
```

- [ ] **Step 4.4: Adicionar estilos do ícone strip (estado recolhido)**

```css
/* Ícone strip — estado recolhido */
.explore-sidebar-icon-strip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 4px 0;
}

.explore-sidebar-icon-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 40px;
  padding: 6px 4px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #9ca3af;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.explore-sidebar-icon-btn:hover {
  background: #f1f5f9;
  color: #374151;
}

.explore-sidebar-icon-btn.is-active {
  color: #e6a57e;
  background: rgba(230, 165, 126, 0.1);
}

.explore-sidebar-icon-label {
  font-size: 0.4rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 1;
}
```

- [ ] **Step 4.5: Atualizar breakpoints responsivos**

No breakpoint `@media (max-width: 1024px)`, substituir referência ao `.explore-products-layout`:

```css
@media (max-width: 1024px) {
  .explore-products-layout {
    grid-template-columns: minmax(240px, 280px) 1fr;
    gap: 1.5rem;
  }

  .explore-products-layout:has(.explore-filters-sidebar--collapsed) {
    grid-template-columns: 44px 1fr;
  }
}
```

No breakpoint `@media (max-width: 768px)`, substituir `.filters-sidebar` por `.explore-filters-sidebar`:

```css
@media (max-width: 768px) {
  .explore-products-layout {
    grid-template-columns: 1fr;
    gap: 1.5rem;
  }

  .explore-filters-sidebar {
    display: none; /* Mobile usa bottom sheet */
  }

  /* ... resto do CSS mobile permanece igual ... */
}
```

- [ ] **Step 4.6: Rodar os testes**

```bash
npx vitest run
```

Esperado: todos passam.

- [ ] **Step 4.7: Commit**

```bash
git add src/pages/product/ExploreProductsPage.css
git commit -m "style(explore): add collapsible sidebar CSS with grid transition"
```

---

## Task 5: Verificação manual e ajustes finos

- [ ] **Step 5.1: Iniciar o servidor de desenvolvimento**

```bash
npm run dev
```

Abrir `http://localhost:8080/explore/products`

- [ ] **Step 5.2: Verificar estado expandido**

- Sidebar aparece com a largura correta (260–320px)
- Header mostra: seta ← | "Filtros" [badge se houver filtros] | "Limpar" (se houver filtros)
- `ProductFilters` renderiza com os cards arredondados, ícones, seções expansíveis
- Visual idêntico ao da StorePage (comparar abrindo `/store/<id>` ao lado)

- [ ] **Step 5.3: Verificar estado recolhido**

- Clicar na seta ← → sidebar recolhe para 44px
- Ícone strip aparece com os 8 ícones (Gênero, Preço, Categ., Tam., Cor, Mat., Qual., Marca)
- Grid de produtos ganha uma coluna (auto-fill `minmax(280px, 1fr)` responde ao espaço extra)
- Ícones com filtro ativo ficam laranja com dot indicador

- [ ] **Step 5.4: Verificar localStorage persistence**

- Recolher a sidebar e recarregar a página → sidebar continua recolhida
- Expandir e recarregar → continua expandida

- [ ] **Step 5.5: Verificar URL params**

- Selecionar filtros de preço, tamanho e cor
- Verificar que a URL atualiza com `?priceRange=...&sizes=...&colors=...`
- Copiar a URL e colar numa nova aba → filtros restaurados corretamente

- [ ] **Step 5.6: Verificar mobile**

- Redimensionar para < 768px
- Sidebar some (display: none) — correto
- Botão "Filtros" na barra de controles abre o bottom sheet normalmente
- Bottom sheet funciona igual a antes

- [ ] **Step 5.7: Rodar build de produção para garantir sem erros**

```bash
npm run build
```

Esperado: build sem erros de TypeScript ou lint.

- [ ] **Step 5.8: Commit final**

```bash
git add -A
git commit -m "feat(explore): collapsible filter sidebar — identical to StorePage pattern

- 8-icon strip (adds Color and Brand vs StorePage's 6)
- Dynamic product grid (gains column when collapsed)
- Full URL params persistence for all filter types
- localStorage state persistence across page reloads
- Mobile: no change, bottom sheet unchanged"
```

---

## Resumo do que NÃO muda

- `ProductFilters.tsx` — nenhuma alteração
- `StorePage.tsx` — nenhuma alteração
- Bottom sheet mobile — nenhuma alteração
- `ProductSort` — nenhuma alteração
- Qualquer outra página — nenhuma alteração
