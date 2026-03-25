# StorePage Responsividade Mobile & Tablet — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tornar a StorePage elegante em mobile (≤640px) e tablet (641–1024px) sem tocar no desktop.

**Architecture:** CSS-only para todos os ajustes de layout — sem lógica nova. Um novo componente `StoreSectionChips` (chips com scroll âncora, mobile only) é o único TSX novo. A `store-products-bar` existente é expandida no TSX para incluir busca e sort (CSS hide/show por breakpoint).

**Tech Stack:** React 19, TypeScript, CSS (vanilla com media queries), Vitest + React Testing Library

---

## Mapa de arquivos

| Arquivo | Ação | Responsabilidade |
|---|---|---|
| `src/pages/store/StoreSectionChips.tsx` | **Criar** | Chips horizontais com scroll âncora e IntersectionObserver |
| `src/pages/__tests__/StoreSectionChips.test.tsx` | **Criar** | Testes do componente |
| `src/pages/store/StorePage.tsx` | **Modificar** | Importar chips, adicionar IDs nas seções, expandir products-bar, wrap share text |
| `src/pages/store/StorePage.css` | **Modificar** | Todos os breakpoints mobile e tablet |

---

## Task 1: Componente `StoreSectionChips` (TDD)

**Files:**
- Create: `src/pages/store/StoreSectionChips.tsx`
- Create: `src/pages/__tests__/StoreSectionChips.test.tsx`

- [ ] **Step 1.1: Criar o arquivo de teste**

```tsx
// src/pages/__tests__/StoreSectionChips.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StoreSectionChips } from '../store/StoreSectionChips';

// IntersectionObserver não existe em jsdom — mock obrigatório
const mockObserve = vi.fn();
const mockDisconnect = vi.fn();
const mockUnobserve = vi.fn();

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', vi.fn(() => ({
    observe: mockObserve,
    disconnect: mockDisconnect,
    unobserve: mockUnobserve,
  })));
  mockObserve.mockClear();
  mockDisconnect.mockClear();
});

const sections = [
  { id: 'abc', name: 'Novidades' },
  { id: 'def', name: 'Básicos' },
  { id: 'ghi', name: 'Promoção' },
];

describe('StoreSectionChips', () => {
  it('renderiza um chip para cada seção', () => {
    render(<StoreSectionChips sections={sections} />);
    expect(screen.getByText('Novidades')).toBeInTheDocument();
    expect(screen.getByText('Básicos')).toBeInTheDocument();
    expect(screen.getByText('Promoção')).toBeInTheDocument();
  });

  it('primeiro chip começa ativo', () => {
    render(<StoreSectionChips sections={sections} />);
    const firstChip = screen.getByText('Novidades').closest('button');
    expect(firstChip).toHaveClass('section-chip--active');
  });

  it('clique no chip chama scrollIntoView do elemento alvo', () => {
    const mockScrollIntoView = vi.fn();
    // Simula a seção no DOM
    const sectionEl = document.createElement('div');
    sectionEl.id = 'section-def';
    sectionEl.scrollIntoView = mockScrollIntoView;
    document.body.appendChild(sectionEl);

    render(<StoreSectionChips sections={sections} />);
    fireEvent.click(screen.getByText('Básicos'));

    expect(mockScrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    document.body.removeChild(sectionEl);
  });

  it('não renderiza nada se há apenas 1 seção', () => {
    const { container } = render(<StoreSectionChips sections={[{ id: 'x', name: 'Única' }]} />);
    expect(container.firstChild).toBeNull();
  });

  it('registra observer em cada elemento data-section-id', () => {
    // Cria elementos de seção simulados no DOM
    sections.forEach(s => {
      const el = document.createElement('div');
      el.dataset.sectionId = s.id;
      document.body.appendChild(el);
    });

    render(<StoreSectionChips sections={sections} />);
    expect(mockObserve).toHaveBeenCalledTimes(sections.length);

    // Limpa
    document.querySelectorAll('[data-section-id]').forEach(el => el.remove());
  });
});
```

- [ ] **Step 1.2: Rodar e confirmar que falha**

```bash
npx vitest run src/pages/__tests__/StoreSectionChips.test.tsx
```
Esperado: FAIL — `StoreSectionChips` não existe.

- [ ] **Step 1.3: Implementar `StoreSectionChips`**

```tsx
// src/pages/store/StoreSectionChips.tsx
import React, { useState, useEffect, useRef } from 'react';

interface StoreSectionChipsProps {
  sections: Array<{ id: string; name: string }>;
}

export const StoreSectionChips: React.FC<StoreSectionChipsProps> = ({ sections }) => {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? '');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const elements: Element[] = [];
    const observer = new IntersectionObserver(
      (entries) => {
        // O primeiro entry visível com intersectionRatio ≥ 0.3 vira o ativo
        const visible = entries.find(e => e.isIntersecting);
        if (visible) {
          const id = (visible.target as HTMLElement).dataset.sectionId ?? '';
          if (id) setActiveId(id);
        }
      },
      { threshold: 0.3 }
    );

    sections.forEach(({ id }) => {
      const el = document.querySelector(`[data-section-id="${id}"]`);
      if (el) {
        observer.observe(el);
        elements.push(el);
      }
    });

    return () => observer.disconnect();
  }, [sections]);

  if (sections.length <= 1) return null;

  const handleChipClick = (id: string) => {
    setActiveId(id);
    const el = document.getElementById(`section-${id}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="store-section-chips" ref={scrollRef} role="navigation" aria-label="Seções da loja">
      {sections.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          className={`section-chip ${id === activeId ? 'section-chip--active' : 'section-chip--inactive'}`}
          onClick={() => handleChipClick(id)}
          aria-current={id === activeId ? 'true' : undefined}
        >
          {name}
        </button>
      ))}
    </div>
  );
};
```

- [ ] **Step 1.4: Rodar e confirmar que passa**

```bash
npx vitest run src/pages/__tests__/StoreSectionChips.test.tsx
```
Esperado: 5/5 PASS

- [ ] **Step 1.5: Commit**

```bash
git add src/pages/store/StoreSectionChips.tsx src/pages/__tests__/StoreSectionChips.test.tsx
git commit -m "feat(store): add StoreSectionChips component with IntersectionObserver"
```

---

## Task 2: Integrar `StoreSectionChips` no `StorePage.tsx`

**Files:**
- Modify: `src/pages/store/StorePage.tsx`

- [ ] **Step 2.1: Importar o componente**

Adicionar no bloco de imports de `StorePage.tsx` (após o import de `'./StorePage.css'`):

```tsx
import { StoreSectionChips } from './StoreSectionChips';
```

- [ ] **Step 2.2: Adicionar `id` e `data-section-id` nas seções**

Localizar o render das seções (~linha 691):
```tsx
{sections.map((section) => (
  <StoreSection
    key={section.id}
    section={section}
```

Envolver cada `StoreSection` num div com os atributos:
```tsx
{sections.map((section) => (
  <div
    key={section.id}
    id={`section-${section.id}`}
    data-section-id={section.id}
  >
    <StoreSection
      section={section}
      sellerId={store.id}
      brandName={store.brand_name}
      searchQuery={searchQuery}
      filters={filters}
      isExpanded={expandedSections.has(section.id)}
      onToggleExpand={() => toggleSectionExpand(section.id)}
      onProductClick={handleProductClick}
      onFilteredCount={handleSectionFilteredCount}
      initialLimit={INITIAL_PRODUCT_LIMIT}
    />
  </div>
))}
```

- [ ] **Step 2.3: Inserir chips entre store-info-section e store-main**

Localizar `{/* Layout: Sidebar de Filtros... */}` (~linha 581). Inserir antes do `<main>`:

```tsx
{/* Chips de seção — mobile only (oculto via CSS em ≥641px) */}
{sections.length > 1 && (
  <StoreSectionChips
    sections={sections.map(s => ({ id: s.id, name: s.name }))}
  />
)}
```

- [ ] **Step 2.4: Verificar build sem erros**

```bash
npx tsc --noEmit
```
Esperado: sem erros de tipo.

- [ ] **Step 2.5: Commit**

```bash
git add src/pages/store/StorePage.tsx
git commit -m "feat(store): integrate StoreSectionChips and add section anchor IDs"
```

---

## Task 3: Expandir `store-products-bar` com busca e sort

**Files:**
- Modify: `src/pages/store/StorePage.tsx`

O objetivo é ter busca e sort disponíveis em `store-products-bar` para tablet e mobile, enquanto o `store-info-search` do header permanece para desktop. Ambos compartilham o mesmo estado (`searchQuery`, `filters.sortOrder`).

- [ ] **Step 3.1: Expandir o JSX da `store-products-bar`**

Localizar o bloco `store-products-bar` (~linha 640):
```tsx
<div className="store-products-bar">
  <button
    type="button"
    className={`store-filters-trigger${...}`}
    onClick={() => setIsFiltersSheetOpen(true)}
    aria-label="Abrir filtros"
  >
    ...
  </button>
</div>
```

Substituir por:
```tsx
<div className="store-products-bar">
  {/* Botão filtros */}
  <button
    type="button"
    className={`store-filters-trigger${activeStoreFiltersCount > 0 ? ' has-active' : ''}`}
    onClick={() => setIsFiltersSheetOpen(true)}
    aria-label="Abrir filtros"
  >
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="8" y1="12" x2="20" y2="12" />
      <line x1="12" y1="18" x2="20" y2="18" />
    </svg>
    Filtros
    {activeStoreFiltersCount > 0 && (
      <span className="store-filters-trigger-badge">{activeStoreFiltersCount}</span>
    )}
  </button>

  {/* Busca — oculta em desktop via CSS (≥1025px) */}
  <div className="store-search-wrapper store-bar-search">
    <FiSearch className="search-icon" />
    <input
      type="text"
      className="store-search-input"
      placeholder="Buscar produtos..."
      value={searchQuery}
      onChange={(e) => setSearchQuery(e.target.value)}
    />
    {searchQuery && (
      <button className="search-clear" onClick={() => setSearchQuery('')} aria-label="Limpar busca">
        ×
      </button>
    )}
  </div>

  {/* Sort — oculto em desktop via CSS (≥1025px) */}
  <div className="store-bar-sort">
    <ProductSort
      sortOrder={filters.sortOrder ?? 'trending'}
      onSortChange={(sortOrder) => handleFiltersChange({ ...filters, sortOrder })}
    />
  </div>
</div>
```

- [ ] **Step 3.2: Envolver o texto "Compartilhar" em span com classe**

Localizar o botão share (~linha 496):
```tsx
{shareCopied ? 'Copiado!' : 'Compartilhar'}
```

Substituir por:
```tsx
{shareCopied ? 'Copiado!' : <span className="share-btn-text">Compartilhar</span>}
```

- [ ] **Step 3.3: Verificar build**

```bash
npx tsc --noEmit
```

- [ ] **Step 3.4: Commit**

```bash
git add src/pages/store/StorePage.tsx
git commit -m "feat(store): expand products-bar with search/sort for tablet+mobile"
```

---

## Task 4: CSS — Ajustar breakpoint existente `max-width: 1024px`

**Files:**
- Modify: `src/pages/store/StorePage.css`

O bloco existente `@media (max-width: 1024px)` foi escrito para um layout com sidebar visível. Precisamos remover as regras que assumem sidebar e atualizar o que ainda é válido.

- [ ] **Step 4.1: Dentro do bloco `@media (max-width: 1024px)`, remover e ajustar**

Localizar o bloco completo `@media (max-width: 1024px)` (~linha 1320). Substituir por:

```css
@media (max-width: 1024px) {
  .container {
    margin-left: 0;
    margin-right: 0;
    padding: 0 1.5rem;
  }

  /* store-products-layout sem sidebar: 1 coluna full width */
  .store-products-layout {
    grid-template-columns: 1fr;
    gap: 1.5rem;
    padding: 0 1rem;
  }

  /* Sidebar oculta — filtros via bottom sheet */
  .store-filters-sidebar {
    display: none;
  }

  .store-hero-banner {
    aspect-ratio: 3.5 / 1;
    max-height: none;
  }

  .store-info-section.with-banner {
    margin-top: 0;
    border-radius: 0;
  }

  .store-logo {
    width: 76px;
    height: 76px;
  }

  .store-name {
    font-size: 1.5rem;
  }
}
```

> **Por que:** Removemos `grid-template-columns: minmax(240px, 280px) 1fr` (causava cards de 140px) e alteramos `store-filters-sidebar` de `max-height: none` para `display: none`. O `section-products repeat(3,1fr)` foi removido daqui e vai para o bloco tablet explícito na Task 5.

- [ ] **Step 4.2: Alterar `min-width: 769px` para `min-width: 1025px`**

Localizar (~linha 1820):
```css
/* No desktop/tablet, esconder o trigger e a barra mobile */
@media (min-width: 769px) {
  .store-products-bar {
    display: none;
  }
}
```

Substituir por:
```css
/* Ocultar barra de controles no desktop */
@media (min-width: 1025px) {
  .store-products-bar {
    display: none;
  }

  /* Ocultar busca/sort duplicados no desktop */
  .store-bar-search,
  .store-bar-sort {
    display: none;
  }
}
```

- [ ] **Step 4.3: Commit**

```bash
git add src/pages/store/StorePage.css
git commit -m "fix(store): remove sidebar-dependent tablet CSS, shift products-bar hide to 1025px"
```

---

## Task 5: CSS — Novo bloco tablet `min-width: 641px and max-width: 1024px`

**Files:**
- Modify: `src/pages/store/StorePage.css`

- [ ] **Step 5.1: Adicionar o bloco tablet logo após o bloco `max-width: 1024px`**

Inserir após o bloco modificado na Task 4:

```css
/* ==========================================
   RESPONSIVE - TABLET (641px – 1024px)
   Sem sidebar. 3 colunas. Controles na barra.
   ========================================== */

@media (min-width: 641px) and (max-width: 1024px) {
  /* Barra de controles: filtros + busca + sort em linha */
  .store-products-bar {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 1rem;
  }

  /* Busca ocupa o espaço restante */
  .store-bar-search {
    flex: 1;
    min-width: 0;
  }

  /* Sort fixo */
  .store-bar-sort .product-sort-select-wrapper {
    max-width: 160px;
  }

  .store-bar-sort .product-sort-label {
    display: none;
  }

  .store-bar-sort .product-sort {
    margin: 0;
    padding: 0;
  }

  /* Ocultar busca/sort do header — migrou para a barra */
  .store-info-search {
    display: none;
  }

  /* Ocultar texto "Compartilhar" — só ícone */
  .share-btn-text {
    display: none;
  }

  .store-action-btn--share {
    padding: 0 0.75rem;
    min-width: 38px;
    justify-content: center;
  }

  /* 3 colunas de produto sem sidebar */
  .section-products {
    grid-template-columns: repeat(3, 1fr);
    gap: 1rem;
  }
}
```

- [ ] **Step 5.2: Commit**

```bash
git add src/pages/store/StorePage.css
git commit -m "feat(store): add tablet responsive block (641-1024px), 3 columns, unified controls bar"
```

---

## Task 6: CSS — Bloco mobile `max-width: 768px`: remover conflitos

**Files:**
- Modify: `src/pages/store/StorePage.css`

O bloco `max-width: 768px` tem regras que conflitam com o novo sistema. Precisamos remover as que agora são tratadas pelos novos blocos.

- [ ] **Step 6.1: Remover `section-products` do bloco `max-width: 768px`**

Localizar dentro do bloco `@media (max-width: 768px)`:
```css
  .section-products {
    grid-template-columns: repeat(2, 1fr);
    gap: 0.75rem;
  }
```

Remover essas 4 linhas. (O bloco mobile ≤640px da Task 7 vai definir as 2 colunas corretamente.)

- [ ] **Step 6.2: Remover `store-filters-sidebar: display: none` do bloco `max-width: 768px`**

Localizar dentro do mesmo bloco:
```css
  .store-filters-sidebar {
    display: none; /* Oculto em mobile — filtros aparecem no bottom sheet */
  }
```

Remover essas 3 linhas. (Já está definido no bloco `max-width: 1024px` da Task 4.)

- [ ] **Step 6.3: Commit**

```bash
git add src/pages/store/StorePage.css
git commit -m "fix(store): remove cascade conflicts from max-width:768px block"
```

---

## Task 7: CSS — Reescrever bloco mobile `max-width: 640px`

**Files:**
- Modify: `src/pages/store/StorePage.css`

O bloco atual `max-width: 640px` empilha o store-info verticalmente e centraliza tudo. Precisamos revertê-lo para o novo layout horizontal compacto.

- [ ] **Step 7.1: Substituir o bloco `@media (max-width: 640px)` completo**

Localizar o bloco atual (~linha 1747). Substituir completamente por:

```css
/* ==========================================
   RESPONSIVE - MOBILE COMPACTO (≤640px)
   Layout horizontal: logo + info + CTAs
   ========================================== */

@media (max-width: 640px) {
  /* Banner menor para liberar espaço para os produtos */
  .store-hero-banner {
    aspect-ratio: 2.5 / 1;
  }

  /* Store info: horizontal (reverte o column do 480px herdado) */
  .store-info-content {
    flex-direction: row;
    align-items: flex-start;
    text-align: left;
    gap: 0.75rem;
  }

  /* Logo compacta */
  .store-logo {
    width: 38px;
    height: 38px;
    border-radius: 8px;
    border-width: 2px;
    flex-shrink: 0;
  }

  .store-logo-placeholder {
    font-size: 1rem;
  }

  /* Detalhes alinhados à esquerda */
  .store-details {
    align-items: flex-start;
  }

  .store-details-header {
    justify-content: flex-start;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin-bottom: 0.375rem;
  }

  .store-name {
    font-size: 0.875rem;
    text-align: left;
    flex-shrink: 0;
  }

  .store-stats {
    justify-content: flex-start;
  }

  .store-style-badges {
    justify-content: flex-start;
  }

  /* Bio oculta — não há espaço no mobile */
  .store-page .store-bio-wrapper {
    display: none;
  }

  /* CTAs: coluna compacta à direita */
  .store-info-actions {
    align-self: flex-start;
    padding-top: 0;
    align-items: flex-end;
    flex-shrink: 0;
    gap: 4px;
  }

  .store-info-actions-btns {
    flex-direction: column;
    gap: 4px;
  }

  .store-action-btn {
    height: 32px;
    padding: 0 0.75rem;
    font-size: 0.8125rem;
  }

  .store-action-btn--share {
    padding: 0 0.625rem;
    min-width: 32px;
    justify-content: center;
  }

  /* Texto "Compartilhar" oculto no mobile — só ícone */
  .share-btn-text {
    display: none;
  }

  /* Busca e sort estão na store-products-bar — ocultar do header */
  .store-info-search {
    display: none;
  }

  /* Menu de share abre para a esquerda (evita sair da tela) */
  .store-share-menu {
    right: auto;
    left: 0;
  }

  /* Section header compacto */
  .section-title-pill {
    font-size: 0.6875rem;
    padding: 0.1875rem 0.625rem;
  }

  .store-page .store-section .section-header {
    margin-bottom: 0.5rem;
  }

  /* 2 colunas de produto com gap menor */
  .section-products {
    grid-template-columns: repeat(2, 1fr);
    gap: 0.5rem;
  }

  .section-expand-btn {
    padding: 0.5rem 1.125rem;
    font-size: 0.8125rem;
  }
}
```

- [ ] **Step 7.2: Commit**

```bash
git add src/pages/store/StorePage.css
git commit -m "feat(store): compact horizontal mobile layout (≤640px) — products visible above fold"
```

---

## Task 8: CSS — Chips de seção (estilos)

**Files:**
- Modify: `src/pages/store/StorePage.css`

- [ ] **Step 8.1: Adicionar estilos dos chips ao final do arquivo CSS**

Inserir antes do bloco `/* BOTTOM SHEET DE FILTROS */`:

```css
/* ==========================================
   STORE SECTION CHIPS — mobile only
   ========================================== */

/* Oculto em tablet e desktop */
.store-section-chips {
  display: none;
}

@media (max-width: 640px) {
  .store-section-chips {
    display: flex;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    gap: 0.5rem;
    padding: 0.625rem 1rem;
    background: #fff;
    border-bottom: 1px solid #f3f4f6;
    /* Sem scrollbar visível */
    scrollbar-width: none;
  }

  .store-section-chips::-webkit-scrollbar {
    display: none;
  }

  .section-chip {
    flex-shrink: 0;
    height: 28px;
    padding: 0 0.875rem;
    border-radius: 14px;
    font-size: 0.75rem;
    font-weight: 600;
    border: none;
    cursor: pointer;
    white-space: nowrap;
    font-family: inherit;
    transition: background 0.15s, color 0.15s;
  }

  .section-chip--inactive {
    background: #f3f4f6;
    color: #6b7280;
  }

  .section-chip--inactive:hover {
    background: #e5e7eb;
    color: #374151;
  }

  .section-chip--active {
    background: #1a1a1a;
    color: #fff;
  }
}
```

- [ ] **Step 8.2: Também adicionar CSS para os novos elementos da `store-products-bar`**

No mesmo bloco de adições, inserir:

```css
/* ==========================================
   STORE PRODUCTS BAR — busca e sort (tablet + mobile)
   ========================================== */

/* Wrapper de busca dentro da barra */
.store-bar-search {
  position: relative;
}

.store-bar-search .search-icon {
  position: absolute;
  left: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  width: 14px;
  height: 14px;
  color: #9ca3af;
  pointer-events: none;
}

.store-bar-search .store-search-input {
  padding: 0.4375rem 2rem 0.4375rem 2rem;
  height: 36px;
  font-size: 0.8125rem;
  width: 100%;
}

/* Sort dentro da barra */
.store-bar-sort .product-sort {
  margin: 0;
  padding: 0;
}

.store-bar-sort .product-sort-label {
  display: none;
}

.store-bar-sort .product-sort-select-wrapper {
  max-width: 140px;
}

.store-bar-sort .product-sort-select {
  height: 36px;
  font-size: 0.8125rem;
  padding: 0.4375rem 1.75rem 0.4375rem 0.5rem;
}
```

- [ ] **Step 8.3: Rodar todos os testes para confirmar nenhuma regressão**

```bash
npx vitest run
```
Esperado: todos PASS (incluindo o StoreSectionChips da Task 1).

- [ ] **Step 8.4: Build de produção sem erros**

```bash
npm run build
```
Esperado: build concluído sem erros.

- [ ] **Step 8.5: Commit final**

```bash
git add src/pages/store/StorePage.css
git commit -m "feat(store): add section chips styles and products-bar search/sort styles"
```

---

## Verificação manual (checklist)

Após todas as tasks, verificar nos DevTools:

- [ ] **iPhone SE (375px):** Pelo menos 1 linha de produto visível sem scroll
- [ ] **iPad Mini portrait (768px):** 3 colunas, barra Filtros+Busca+Sort visível, logo+nome sem overflow
- [ ] **iPad Mini landscape (1024px):** 3 colunas, sem sidebar
- [ ] **Desktop (1280px):** Layout idêntico ao original — sidebar visível, busca no header
- [ ] **Chips mobile:** Clique em chip faz scroll suave até a seção
- [ ] **Bio:** Não aparece em ≤640px
- [ ] **Filtros:** Bottom sheet abre em mobile e tablet ao clicar "Filtros"
- [ ] **Busca funcional:** Busca em `store-bar-search` filtra produtos (mesmo estado que o header search)
