# Search Autocomplete + Results Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the dumb header search form with an autocomplete dropdown (Lojas + Produtos) and a dedicated `/search?q=...` results page with two tabs.

**Architecture:** A debounced React Query hook fetches stores and products in parallel; a self-contained `SearchAutocomplete` component renders the dropdown and owns all its styles; a new `SearchPage` renders the full results with tabs, reusing existing hooks and `ProductCard`. The Header swaps its `<form>` for `<SearchAutocomplete>` — no other existing files change behavior.

**Tech Stack:** React 19, TypeScript, Vite, Supabase JS client, @tanstack/react-query, react-router-dom, react-icons/fi

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `src/constants/routes.ts` | Modify | Add `SEARCH: '/search'` constant |
| `src/app/routes/public.routes.tsx` | Modify | Register `/search` route under `MarketplaceLayout` |
| `src/hooks/search/use-search-autocomplete.ts` | **Create** | Debounced hook — parallel store + product queries |
| `src/components/search/SearchAutocomplete.tsx` | **Create** | Dropdown UI — fully self-contained |
| `src/components/search/SearchAutocomplete.css` | **Create** | All styles for the component (no dependency on Header.css) |
| `src/pages/search/SearchPage.tsx` | **Create** | `/search` page with Produtos/Lojas tabs |
| `src/pages/search/SearchPage.css` | **Create** | Styles for the results page |
| `src/components/layout/Header/Header.tsx` | Modify | Replace `<form>` + remove `searchQuery` state + `handleSearch` |
| `src/pages/__tests__/search/SearchAutocomplete.test.tsx` | **Create** | Unit tests for hook + component behavior |

---

## Task 1: Route constant + public route registration

**Files:**
- Modify: `src/constants/routes.ts`
- Modify: `src/app/routes/public.routes.tsx`

- [ ] **Step 1: Add SEARCH constant**

In `src/constants/routes.ts`, add after `EXPLORE_STORES` line:

```ts
SEARCH: '/search',
```

- [ ] **Step 2: Register route in public.routes.tsx**

Add lazy import after the `StorePage` lazy import block:

```tsx
const SearchPage = lazy(() =>
  import('@pages/search/SearchPage').then(m => ({ default: m.SearchPage }))
)
```

Then add the route inside the `<Route element={<MarketplaceLayout />}>` block (after the `/store/:id` route):

```tsx
<Route path="/search" element={<Suspense fallback={<PageFallback />}><SearchPage /></Suspense>} />
```

- [ ] **Step 3: TypeScript check**

```bash
npx tsc --noEmit
```

Expected: error only about missing `SearchPage` module (acceptable at this stage — will resolve in Task 5). If other errors appear, fix them before continuing.

- [ ] **Step 4: Commit**

```bash
git add src/constants/routes.ts src/app/routes/public.routes.tsx
git commit -m "feat(search): add /search route constant and public route registration"
```

---

## Task 2: `use-search-autocomplete` hook

**Files:**
- Create: `src/hooks/search/use-search-autocomplete.ts`

- [ ] **Step 1: Create the hook file**

Create `src/hooks/search/use-search-autocomplete.ts`:

```ts
import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface AutocompleteStore {
  id: string;
  brand_name: string;
  first_style_tag: string | null;
  product_count: number;
}

export interface AutocompleteProduct {
  id: string;
  name: string;
  price: number;
  sale_price?: number | null;
  slug?: string | null;
  image_url?: string | null;
  brand_name: string;
}

interface AutocompleteData {
  stores: AutocompleteStore[];
  products: AutocompleteProduct[];
}

async function fetchAutocomplete(query: string): Promise<AutocompleteData> {
  const q = query.trim();

  try {
  // Run 3 independent queries in parallel
  const [storesByName, storesByTag, productsResult] = await Promise.all([
    // 1. Stores matching by brand name
    supabase
      .from('seller_profiles')
      .select('id, brand_name')
      .ilike('brand_name', `%${q}%`)
      .eq('is_active', true)
      .eq('is_accepting_orders', true)
      .limit(3),

    // 2. Stores matching by style tag
    supabase
      .from('seller_profile_tags')
      .select('seller_profile_id')
      .ilike('tag_value', `%${q}%`)
      .limit(10),

    // 3. Products matching by name
    supabase
      .from('products')
      .select(`
        id,
        name,
        price,
        sale_price,
        slug,
        seller:seller_profiles!seller_id(brand_name),
        images:product_images(image, is_primary)
      `)
      .ilike('name', `%${q}%`)
      .eq('status', 'ACTIVE')
      .eq('is_in_stock', true)
      .order('sales_count', { ascending: false })
      .limit(4),
  ]);

  // Merge stores from name + tag matches (deduplicate by id), keep up to 3
  const seenIds = new Set<string>();
  const mergedStoreBase: Array<{ id: string; brand_name: string }> = [];

  for (const s of storesByName.data ?? []) {
    if (!seenIds.has(s.id)) {
      seenIds.add(s.id);
      mergedStoreBase.push(s);
    }
  }

  if (storesByTag.data && storesByTag.data.length > 0) {
    const tagStoreIds = [...new Set(storesByTag.data.map((r: any) => r.seller_profile_id))];
    if (tagStoreIds.length > 0) {
      const { data: tagStores } = await supabase
        .from('seller_profiles')
        .select('id, brand_name')
        .in('id', tagStoreIds)
        .eq('is_active', true)
        .eq('is_accepting_orders', true)
        .limit(3);

      for (const s of tagStores ?? []) {
        if (!seenIds.has(s.id) && mergedStoreBase.length < 3) {
          seenIds.add(s.id);
          mergedStoreBase.push(s);
        }
      }
    }
  }

  const storeIds = mergedStoreBase.map(s => s.id);

  // Batch enrich stores: product counts + first style tag
  let productCountMap: Record<string, number> = {};
  let firstTagMap: Record<string, string | null> = {};

  if (storeIds.length > 0) {
    const [productCountResult, tagsResult] = await Promise.all([
      supabase
        .from('products')
        .select('seller_id')
        .in('seller_id', storeIds)
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true),
      supabase
        .from('seller_profile_tags')
        .select('seller_profile_id, tag_value')
        .in('seller_profile_id', storeIds),
    ]);

    // Count products per seller in JS
    for (const row of productCountResult.data ?? []) {
      productCountMap[row.seller_id] = (productCountMap[row.seller_id] ?? 0) + 1;
    }

    // Get first tag value per store, then resolve labels
    const firstTagValues: Record<string, string> = {};
    for (const row of tagsResult.data ?? []) {
      if (!firstTagValues[row.seller_profile_id]) {
        firstTagValues[row.seller_profile_id] = row.tag_value;
      }
    }

    const uniqueTagValues = [...new Set(Object.values(firstTagValues))];
    if (uniqueTagValues.length > 0) {
      const { data: tagLabels } = await supabase
        .from('seller_tags')
        .select('value, label')
        .in('value', uniqueTagValues);

      const labelMap: Record<string, string> = {};
      for (const t of tagLabels ?? []) {
        labelMap[t.value] = t.label;
      }

      for (const [storeId, tagValue] of Object.entries(firstTagValues)) {
        firstTagMap[storeId] = labelMap[tagValue] ?? tagValue;
      }
    }
  }

  const stores: AutocompleteStore[] = mergedStoreBase.map(s => ({
    id: s.id,
    brand_name: s.brand_name,
    first_style_tag: firstTagMap[s.id] ?? null,
    product_count: productCountMap[s.id] ?? 0,
  }));

  // Process products
  const products: AutocompleteProduct[] = (productsResult.data ?? []).map((p: any) => {
    const images: Array<{ image: string; is_primary: boolean }> = Array.isArray(p.images)
      ? p.images
      : [];
    const primaryImg = images.find(img => img.is_primary) ?? images[0];
    const sellerArr = Array.isArray(p.seller) ? p.seller : p.seller ? [p.seller] : [];
    return {
      id: p.id,
      name: p.name,
      price: p.price,
      sale_price: p.sale_price,
      slug: p.slug,
      image_url: primaryImg?.image ?? null,
      brand_name: sellerArr[0]?.brand_name ?? '',
    };
  });

  return { stores, products };
  } catch (err) {
    console.error('[useSearchAutocomplete] fetchAutocomplete error:', err);
    return { stores: [], products: [] };
  }
}

export function useSearchAutocomplete(query: string) {
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const { data, isLoading } = useQuery({
    queryKey: ['search-autocomplete', debouncedQuery],
    queryFn: () => fetchAutocomplete(debouncedQuery),
    enabled: debouncedQuery.trim().length >= 2,
    staleTime: 30_000,
    gcTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const isPending = query.trim().length >= 2 && (isLoading || debouncedQuery !== query.trim());

  return {
    stores: data?.stores ?? [],
    products: data?.products ?? [],
    isLoading: isPending,
  };
}
```

- [ ] **Step 2: TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep "use-search-autocomplete"
```

Expected: no errors for this file (route error from Task 1 may still appear — ignore it).

- [ ] **Step 3: Commit**

```bash
git add src/hooks/search/use-search-autocomplete.ts
git commit -m "feat(search): add useSearchAutocomplete hook with debounce + parallel queries"
```

---

## Task 3: `SearchAutocomplete` component + styles

**Files:**
- Create: `src/components/search/SearchAutocomplete.tsx`
- Create: `src/components/search/SearchAutocomplete.css`

- [ ] **Step 1: Create CSS file**

Create `src/components/search/SearchAutocomplete.css`:

```css
/* ── Search Pill (self-contained — does not depend on Header.css) ── */
.search-autocomplete {
  position: relative;
  flex: 0 0 480px;
  width: 480px;
}

.search-pill {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #f8f4f0;
  border: 1.5px solid #e0d5cc;
  border-radius: 100px;
  padding: 0 16px;
  height: 42px;
  transition: border-color 0.15s ease, background 0.15s ease, border-radius 0.15s ease;
  cursor: text;
}

.search-pill:focus-within {
  border-color: #e6a57e;
  background: #ffffff;
}

.search-pill--open {
  border-radius: 20px 20px 0 0;
  border-color: #e6a57e;
  background: #ffffff;
}

.search-pill__input {
  flex: 1;
  border: none;
  background: none;
  font-size: 13px;
  color: #1a1a1a;
  outline: none;
  min-width: 0;
}

.search-pill__input::placeholder {
  color: #aaa;
}

.search-pill__btn {
  display: flex;
  align-items: center;
  background: none;
  border: none;
  padding: 0;
  color: #bbb;
  cursor: pointer;
  flex-shrink: 0;
  transition: color 0.15s ease;
}

.search-pill__btn:hover {
  color: #e6a57e;
}

/* ── Dropdown ── */
.search-dropdown {
  position: absolute;
  top: 100%;
  left: -1.5px;
  right: -1.5px;
  background: #ffffff;
  border: 1.5px solid #e6a57e;
  border-top: none;
  border-radius: 0 0 14px 14px;
  box-shadow: 0 14px 36px -8px rgba(0, 0, 0, 0.14);
  z-index: 10010;
  overflow: hidden;
  animation: searchDropdownIn 0.18s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes searchDropdownIn {
  from { opacity: 0; transform: translateY(-6px); }
  to   { opacity: 1; transform: translateY(0); }
}

/* ── Sections ── */
.search-dropdown__section-label {
  padding: 9px 14px 3px;
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  color: #c4824f;
}

.search-dropdown__divider {
  height: 1px;
  background: #f4f4f4;
  margin: 4px 0;
}

/* ── Items ── */
.search-dropdown__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  cursor: pointer;
  background: none;
  border: none;
  width: 100%;
  text-align: left;
  transition: background 0.1s ease;
}

.search-dropdown__item:hover {
  background: #fdf6f1;
}

.search-dropdown__store-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: linear-gradient(135deg, #f0ddd0, #c4824f);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  flex-shrink: 0;
}

.search-dropdown__product-thumb {
  width: 34px;
  height: 34px;
  border-radius: 7px;
  object-fit: cover;
  flex-shrink: 0;
  background: #f3ede8;
}

.search-dropdown__product-thumb--placeholder {
  width: 34px;
  height: 34px;
  border-radius: 7px;
  background: #f3ede8;
  flex-shrink: 0;
}

.search-dropdown__item-info {
  flex: 1;
  min-width: 0;
}

.search-dropdown__item-name {
  font-size: 12.5px;
  font-weight: 500;
  color: #1a1a1a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.search-dropdown__item-name mark {
  background: none;
  color: #e6a57e;
  font-weight: 700;
}

.search-dropdown__item-sub {
  font-size: 10.5px;
  color: #999;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.search-dropdown__item-price {
  font-size: 11px;
  font-weight: 600;
  color: #c4824f;
  flex-shrink: 0;
  margin-left: auto;
  padding-left: 8px;
}

/* ── Footer ── */
.search-dropdown__footer {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 14px;
  border-top: 1px solid #f0f0f0;
  font-size: 11.5px;
  font-weight: 600;
  color: #e6a57e;
  cursor: pointer;
  background: none;
  border-left: none;
  border-right: none;
  border-bottom: none;
  width: 100%;
  text-align: left;
  transition: background 0.1s ease;
}

.search-dropdown__footer:hover {
  background: #fdf6f1;
}

/* ── Empty / Skeleton ── */
.search-dropdown__empty {
  padding: 20px 14px;
  text-align: center;
  color: #aaa;
  font-size: 12px;
}

.search-dropdown__skeleton-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
}

.search-dropdown__skel-circle {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  flex-shrink: 0;
  background: linear-gradient(90deg, #f0f0f0 25%, #e8e8e8 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeletonShimmer 1.2s infinite;
}

.search-dropdown__skel-rect {
  width: 34px;
  height: 34px;
  border-radius: 7px;
  flex-shrink: 0;
  background: linear-gradient(90deg, #f0f0f0 25%, #e8e8e8 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeletonShimmer 1.2s infinite;
}

.search-dropdown__skel-lines {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.search-dropdown__skel-line {
  height: 9px;
  border-radius: 4px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e8e8e8 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: skeletonShimmer 1.2s infinite;
}

.search-dropdown__skel-line--short {
  width: 55%;
}

@keyframes skeletonShimmer {
  0%   { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* ── Dropdown max-height (desktop) ── */
.search-dropdown {
  max-height: 480px;
  overflow-y: auto;
}

/* ── Mobile: full-width fixed dropdown ── */
@media (max-width: 768px) {
  .search-autocomplete {
    flex: 1;
    width: auto;
  }

  .search-dropdown {
    position: fixed;
    left: 0;
    right: 0;
    border-left: none;
    border-right: none;
    border-radius: 0 0 14px 14px;
    max-height: 60vh;
    overflow-y: auto;
    /* top is set inline via JS (container bottom edge) */
  }
}

/* ── Tablet ── */
@media (max-width: 1024px) {
  .search-autocomplete {
    flex: 0 0 360px;
    width: 360px;
  }
}

@media (max-width: 900px) {
  .search-autocomplete {
    flex: 0 0 280px;
    width: 280px;
  }
}
```

- [ ] **Step 2: Create the component file**

Create `src/components/search/SearchAutocomplete.tsx`:

```tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiSearch } from 'react-icons/fi';
import { formatCurrency } from '@utils/formatters';
import { useSearchAutocomplete } from '@hooks/search/use-search-autocomplete';
import { ROUTES } from '@constants/routes';
import './SearchAutocomplete.css';

interface SearchAutocompleteProps {
  /** Called after any navigation — use to close mobile drawer, etc. */
  onNavigate?: () => void;
}

/** Highlights the matched substring in bold orange. */
function HighlightMatch({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase().trim();
  const idx = lowerText.indexOf(lowerQuery);
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark>{text.slice(idx, idx + lowerQuery.length)}</mark>
      {text.slice(idx + lowerQuery.length)}
    </>
  );
}

export const SearchAutocomplete: React.FC<SearchAutocompleteProps> = ({ onNavigate }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownTop, setDropdownTop] = useState<number | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isMobileRef = useRef(false);

  const { stores, products, isLoading } = useSearchAutocomplete(query);

  const hasResults = stores.length > 0 || products.length > 0;
  const showDropdown = isOpen && query.trim().length >= 2;

  // Track mobile for dropdown positioning
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    isMobileRef.current = mq.matches;
    const handler = (e: MediaQueryListEvent) => { isMobileRef.current = e.matches; };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Update dropdown top position when it opens (for mobile fixed positioning)
  useEffect(() => {
    if (showDropdown && isMobileRef.current && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setDropdownTop(rect.bottom);
    }
  }, [showDropdown]);

  // Close on click outside
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isOpen]);

  const close = useCallback((clearInput = true) => {
    setIsOpen(false);
    if (clearInput) setQuery('');
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      close(true);
      inputRef.current?.blur();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(`${ROUTES.SEARCH}?q=${encodeURIComponent(query.trim())}`);
    close(true);
    onNavigate?.();
  };

  const handleStoreClick = (storeId: string) => {
    navigate(`/store/${storeId}`);
    close(true);
    onNavigate?.();
  };

  const handleProductClick = (slug?: string | null, id?: string) => {
    const path = slug ? `/product/${slug}` : `/product/${id}`;
    navigate(path);
    close(true);
    onNavigate?.();
  };

  const handleSeeAll = () => {
    if (!query.trim()) return;
    navigate(`${ROUTES.SEARCH}?q=${encodeURIComponent(query.trim())}`);
    close(true);
    onNavigate?.();
  };

  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;

  return (
    <div className="search-autocomplete" ref={containerRef}>
      <form
        className={`search-pill${showDropdown ? ' search-pill--open' : ''}`}
        onSubmit={handleSubmit}
        role="search"
      >
        <input
          ref={inputRef}
          type="text"
          className="search-pill__input"
          placeholder={isMobile ? 'Buscar' : 'Buscar por peça, marca ou estilo...'}
          value={query}
          autoComplete="off"
          aria-label="Campo de busca"
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => { if (query.trim().length >= 2) setIsOpen(true); }}
          onKeyDown={handleKeyDown}
        />
        <button type="submit" className="search-pill__btn" aria-label="Buscar">
          <FiSearch size={18} />
        </button>
      </form>

      {showDropdown && (
        <div
          className="search-dropdown"
          style={isMobileRef.current && dropdownTop != null ? { top: dropdownTop } : undefined}
        >
          {isLoading ? (
            <SkeletonRows />
          ) : !hasResults ? (
            <div className="search-dropdown__empty">
              Nenhum resultado para "{query}"
            </div>
          ) : (
            <>
              {stores.length > 0 && (
                <>
                  <div className="search-dropdown__section-label">Lojas</div>
                  {stores.map(store => (
                    <button
                      key={store.id}
                      type="button"
                      className="search-dropdown__item"
                      onClick={() => handleStoreClick(store.id)}
                    >
                      <div className="search-dropdown__store-avatar">
                        {(store.brand_name?.[0] ?? '?').toUpperCase()}
                      </div>
                      <div className="search-dropdown__item-info">
                        <div className="search-dropdown__item-name">
                          <HighlightMatch text={store.brand_name} query={query} />
                        </div>
                        <div className="search-dropdown__item-sub">
                          {store.first_style_tag
                            ? `${store.first_style_tag} · ${store.product_count} produtos`
                            : `${store.product_count} produtos`}
                        </div>
                      </div>
                    </button>
                  ))}
                </>
              )}

              {stores.length > 0 && products.length > 0 && (
                <div className="search-dropdown__divider" />
              )}

              {products.length > 0 && (
                <>
                  <div className="search-dropdown__section-label">Produtos</div>
                  {products.map(product => (
                    <button
                      key={product.id}
                      type="button"
                      className="search-dropdown__item"
                      onClick={() => handleProductClick(product.slug, product.id)}
                    >
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="search-dropdown__product-thumb"
                        />
                      ) : (
                        <div className="search-dropdown__product-thumb--placeholder" />
                      )}
                      <div className="search-dropdown__item-info">
                        <div className="search-dropdown__item-name">
                          <HighlightMatch text={product.name} query={query} />
                        </div>
                        <div className="search-dropdown__item-sub">{product.brand_name}</div>
                      </div>
                      <div className="search-dropdown__item-price">
                        {formatCurrency(product.sale_price ?? product.price)}
                      </div>
                    </button>
                  ))}
                </>
              )}

              <button type="button" className="search-dropdown__footer" onClick={handleSeeAll}>
                <FiSearch size={12} />
                Ver todos os resultados para "{query}"
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

function SkeletonRows() {
  return (
    <>
      {[0, 1].map(i => (
        <div key={i} className="search-dropdown__skeleton-row">
          <div className="search-dropdown__skel-circle" />
          <div className="search-dropdown__skel-lines">
            <div className="search-dropdown__skel-line" />
            <div className="search-dropdown__skel-line search-dropdown__skel-line--short" />
          </div>
        </div>
      ))}
      <div className="search-dropdown__divider" style={{ margin: '6px 0' }} />
      {[0, 1, 2].map(i => (
        <div key={i} className="search-dropdown__skeleton-row">
          <div className="search-dropdown__skel-rect" />
          <div className="search-dropdown__skel-lines">
            <div className="search-dropdown__skel-line" />
            <div className="search-dropdown__skel-line search-dropdown__skel-line--short" />
          </div>
        </div>
      ))}
    </>
  );
}
```

- [ ] **Step 3: TypeScript check on new files**

```bash
npx tsc --noEmit 2>&1 | grep -E "SearchAutocomplete|use-search-autocomplete"
```

Expected: no errors for these files.

- [ ] **Step 4: Commit**

```bash
git add src/components/search/SearchAutocomplete.tsx src/components/search/SearchAutocomplete.css
git commit -m "feat(search): add SearchAutocomplete component with dropdown, skeleton, and highlight"
```

---

## Task 4: Integrate `SearchAutocomplete` into Header

**Files:**
- Modify: `src/components/layout/Header/Header.tsx`

- [ ] **Step 1: Add import, remove old import**

At the top of `Header.tsx`, add:

```tsx
import { SearchAutocomplete } from '@components/search/SearchAutocomplete';
```

Remove `FiSearch` from the react-icons/fi import line (it's no longer used in the Header itself).

- [ ] **Step 2: Remove `searchQuery` state and `handleSearch` function**

Remove line 31:
```tsx
const [searchQuery, setSearchQuery] = useState('');
```

Remove lines 184–190:
```tsx
const handleSearch = (e: React.FormEvent) => {
  e.preventDefault();
  if (searchQuery.trim()) {
    navigate(`/marketplace?search=${encodeURIComponent(searchQuery.trim())}`);
    setSearchQuery('');
  }
};
```

- [ ] **Step 3: Replace the `<form>` with `<SearchAutocomplete>`**

Replace (lines ~317–333):
```tsx
{/* Centro — barra de busca */}
<form className="header-search-pill" onSubmit={handleSearch} role="search">
  <input
    type="text"
    className="header-search-input"
    placeholder={isMobile ? 'Buscar' : 'Buscar por peça, marca ou estilo...'}
    value={searchQuery}
    onChange={(e) => setSearchQuery(e.target.value)}
    aria-label="Campo de busca"
  />
  <button
    type="submit"
    className="header-search-icon-btn"
    aria-label="Buscar"
  >
    <FiSearch size={20} />
  </button>
</form>
```

With:
```tsx
{/* Centro — barra de busca com autocomplete */}
<SearchAutocomplete onNavigate={() => setIsMobileMenuOpen(false)} />
```

- [ ] **Step 4: Remove unused `isMobile` usage if needed**

Check if `isMobile` is still used elsewhere in `Header.tsx` (it was used only for the placeholder). If it's no longer referenced, remove the `isMobile` state and its `useEffect` listener as well. If still used elsewhere, keep it.

- [ ] **Step 5: TypeScript check**

```bash
npx tsc --noEmit
```

Expected: only error is missing `SearchPage` module (from Task 1 lazy import). No Header-related errors.

- [ ] **Step 6: Commit**

```bash
git add src/components/layout/Header/Header.tsx
git commit -m "feat(search): integrate SearchAutocomplete into Header, remove old form"
```

---

## Task 5: `SearchPage` — results page with tabs

**Files:**
- Create: `src/pages/search/SearchPage.tsx`
- Create: `src/pages/search/SearchPage.css`

- [ ] **Step 1: Create CSS**

Create `src/pages/search/SearchPage.css`:

```css
.search-page {
  max-width: 1600px;
  margin: 0 auto;
  padding: 2rem 1.5rem 4rem;
}

.search-page__header {
  margin-bottom: 0;
}

.search-page__title {
  font-size: 22px;
  font-weight: 700;
  color: #1a1a1a;
  margin-bottom: 16px;
}

.search-page__title em {
  font-style: normal;
  color: #e6a57e;
}

/* ── Tabs ── */
.search-page__tabs {
  display: flex;
  border-bottom: 1px solid #ebebeb;
  margin-bottom: 28px;
}

.search-page__tab {
  padding: 10px 20px;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #999;
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s;
}

.search-page__tab:hover {
  color: #e6a57e;
}

.search-page__tab--active {
  color: #e6a57e;
  border-bottom-color: #e6a57e;
}

/* ── Product grid (mirrors ExploreProductsPage) ── */
.search-page__product-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 1.5rem;
}

/* ── Store list (simple rows, no extra component) ── */
.search-page__store-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.search-page__store-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 0;
  border-bottom: 1px solid #f4f4f4;
  cursor: pointer;
  text-decoration: none;
  transition: background 0.1s;
}

.search-page__store-row:hover {
  background: #fdf6f1;
  margin: 0 -12px;
  padding-left: 12px;
  padding-right: 12px;
  border-radius: 8px;
}

.search-page__store-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  background: linear-gradient(135deg, #f0ddd0, #c4824f);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 700;
  color: #fff;
}

.search-page__store-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.search-page__store-info {
  flex: 1;
  min-width: 0;
}

.search-page__store-name {
  font-size: 15px;
  font-weight: 700;
  color: #1a1a1a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.search-page__store-sub {
  font-size: 12px;
  color: #999;
  margin-top: 3px;
}

.search-page__store-arrow {
  color: #ddd;
  flex-shrink: 0;
}

/* ── Empty state ── */
.search-page__empty {
  padding: 48px 0;
  text-align: center;
  color: #aaa;
}

.search-page__empty-title {
  font-size: 16px;
  font-weight: 600;
  color: #555;
  margin-bottom: 8px;
}

.search-page__empty-hint {
  font-size: 13px;
}

/* ── Skeleton grid ── */
.search-page__skeleton-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 1.5rem;
}

.search-page__skeleton-card {
  border-radius: 12px;
  overflow: hidden;
  background: linear-gradient(90deg, #f0f0f0 25%, #e8e8e8 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: searchSkeletonShimmer 1.2s infinite;
  aspect-ratio: 3/4;
}

@keyframes searchSkeletonShimmer {
  0%   { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* ── Responsive ── */
@media (max-width: 1024px) {
  .search-page__product-grid,
  .search-page__skeleton-grid {
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: 1.25rem;
  }
}

@media (max-width: 768px) {
  .search-page {
    padding: 1.5rem 1rem 3rem;
  }

  .search-page__product-grid,
  .search-page__skeleton-grid {
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 1rem;
  }

  .search-page__title {
    font-size: 18px;
  }
}

@media (max-width: 480px) {
  .search-page__product-grid,
  .search-page__skeleton-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 0.75rem;
  }
}
```

- [ ] **Step 2: Create SearchPage component**

Create `src/pages/search/SearchPage.tsx`:

```tsx
import React, { useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FiChevronRight } from 'react-icons/fi';
import { useProductSearch } from '@hooks/homepage/use-product-search';
import { useExploreStores } from '@hooks/homepage/use-explore-stores';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { ROUTES } from '@constants/routes';
import './SearchPage.css';

type Tab = 'products' | 'stores';

export const SearchPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const q = searchParams.get('q') ?? '';
  const tab = (searchParams.get('tab') as Tab) ?? 'products';

  // Redirect if query is empty or whitespace
  useEffect(() => {
    if (!q.trim()) {
      navigate(ROUTES.HOME, { replace: true });
    }
  }, [q, navigate]);

  // Both hooks always active — tab switch is instant, no re-fetch
  const { products, isLoading: isLoadingProducts } = useProductSearch({
    searchQuery: q,
    enabled: q.trim().length > 0,
  });

  const { stores, isLoading: isLoadingStores } = useExploreStores({
    search: q,
    limit: 30,
  });

  const handleTabChange = (newTab: Tab) => {
    setSearchParams(
      { q, tab: newTab },
      { replace: false }
    );
  };

  const handleStoreClick = (storeId: string) => {
    navigate(`/store/${storeId}`);
  };

  if (!q.trim()) return null;

  return (
    <>
      <Helmet>
        <title>Resultados para "{q}" | Modify</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <div className="search-page">
        <div className="search-page__header">
          <h1 className="search-page__title">
            Resultados para <em>"{q}"</em>
          </h1>
        </div>

        {/* Tabs */}
        <div className="search-page__tabs" role="tablist">
          <button
            role="tab"
            aria-selected={tab === 'products'}
            className={`search-page__tab${tab === 'products' ? ' search-page__tab--active' : ''}`}
            onClick={() => handleTabChange('products')}
          >
            Produtos{!isLoadingProducts && products.length > 0 ? ` (${products.length})` : ''}
          </button>
          <button
            role="tab"
            aria-selected={tab === 'stores'}
            className={`search-page__tab${tab === 'stores' ? ' search-page__tab--active' : ''}`}
            onClick={() => handleTabChange('stores')}
          >
            Lojas{!isLoadingStores && stores.length > 0 ? ` (${stores.length})` : ''}
          </button>
        </div>

        {/* Products tab */}
        {tab === 'products' && (
          <>
            {isLoadingProducts ? (
              <div className="search-page__skeleton-grid">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} className="search-page__skeleton-card" />
                ))}
              </div>
            ) : products.length > 0 ? (
              <div className="search-page__product-grid">
                {products.map(product => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="search-page__empty">
                <div className="search-page__empty-title">
                  Nenhum produto encontrado para "{q}"
                </div>
                {stores.length > 0 && (
                  <div className="search-page__empty-hint">
                    Mas encontramos{' '}
                    <button
                      style={{ background: 'none', border: 'none', color: '#e6a57e', cursor: 'pointer', fontWeight: 600 }}
                      onClick={() => handleTabChange('stores')}
                    >
                      {stores.length} {stores.length === 1 ? 'loja' : 'lojas'}
                    </button>
                    {' '}— experimente a aba Lojas.
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Stores tab */}
        {tab === 'stores' && (
          <>
            {isLoadingStores ? (
              <div className="search-page__store-list">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="search-page__skeleton-card"
                    style={{ height: 72, borderRadius: 8, marginBottom: 1, aspectRatio: 'auto' }}
                  />
                ))}
              </div>
            ) : stores.length > 0 ? (
              <div className="search-page__store-list">
                {stores.map(store => (
                  <div
                    key={store.id}
                    role="button"
                    tabIndex={0}
                    className="search-page__store-row"
                    onClick={() => handleStoreClick(store.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleStoreClick(store.id); }}
                  >
                    <div className="search-page__store-avatar">
                      {store.profile_image ? (
                        <img src={store.profile_image} alt={store.brand_name ?? ''} />
                      ) : (
                        (store.brand_name?.[0] ?? '?').toUpperCase()
                      )}
                    </div>
                    <div className="search-page__store-info">
                      <div className="search-page__store-name">
                        {store.brand_name}
                      </div>
                      <div className="search-page__store-sub">
                        {store.style_tags?.slice(0, 2).join(' · ')}
                      </div>
                    </div>
                    <FiChevronRight size={18} className="search-page__store-arrow" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="search-page__empty">
                <div className="search-page__empty-title">
                  Nenhuma loja encontrada para "{q}"
                </div>
                {products.length > 0 && (
                  <div className="search-page__empty-hint">
                    Mas encontramos{' '}
                    <button
                      style={{ background: 'none', border: 'none', color: '#e6a57e', cursor: 'pointer', fontWeight: 600 }}
                      onClick={() => handleTabChange('products')}
                    >
                      {products.length} {products.length === 1 ? 'produto' : 'produtos'}
                    </button>
                    {' '}— experimente a aba Produtos.
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
};
```

- [ ] **Step 3: TypeScript check**

```bash
npx tsc --noEmit
```

Expected: **zero errors** — the lazy import from Task 1 should now resolve correctly.

- [ ] **Step 4: Run tests**

```bash
npm run test
```

Expected: all existing tests pass (no regressions).

- [ ] **Step 5: Commit**

```bash
git add src/pages/search/SearchPage.tsx src/pages/search/SearchPage.css
git commit -m "feat(search): add SearchPage with Produtos/Lojas tabs and responsive grid"
```

---

## Task 6: Write tests + final TypeScript check

**Files:**
- Create: `src/pages/__tests__/search/SearchAutocomplete.test.tsx`

- [ ] **Step 1: Write tests**

Create `src/pages/__tests__/search/SearchAutocomplete.test.tsx`:

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SearchAutocomplete } from '@components/search/SearchAutocomplete';

// Mock the autocomplete hook
vi.mock('@hooks/search/use-search-autocomplete', () => ({
  useSearchAutocomplete: vi.fn(() => ({ stores: [], products: [], isLoading: false })),
}));

// Mock navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

function renderComponent() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <SearchAutocomplete />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('SearchAutocomplete', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders search input', () => {
    renderComponent();
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
  });

  it('does not show dropdown with less than 2 chars', () => {
    renderComponent();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'f' } });
    expect(screen.queryByText('Ver todos')).not.toBeInTheDocument();
  });

  it('clears input and closes on ESC', async () => {
    renderComponent();
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'frambo' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    await waitFor(() => {
      expect((input as HTMLInputElement).value).toBe('');
    });
  });

  it('navigates to /search on Enter', async () => {
    renderComponent();
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'vestido' } });
    fireEvent.submit(input.closest('form')!);
    expect(mockNavigate).toHaveBeenCalledWith('/search?q=vestido');
  });

  it('shows store results when hook returns stores', async () => {
    const { useSearchAutocomplete } = await import('@hooks/search/use-search-autocomplete');
    (useSearchAutocomplete as ReturnType<typeof vi.fn>).mockReturnValue({
      stores: [{ id: 'store-1', brand_name: 'Framboesa Studio', first_style_tag: 'Streetwear', product_count: 12 }],
      products: [],
      isLoading: false,
    });
    renderComponent();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'frambo' } });
    await waitFor(() => {
      expect(screen.getByText('Lojas')).toBeInTheDocument();
      expect(screen.getByText(/Framboesa/i)).toBeInTheDocument();
    });
  });

  it('shows empty state when no results', async () => {
    const { useSearchAutocomplete } = await import('@hooks/search/use-search-autocomplete');
    (useSearchAutocomplete as ReturnType<typeof vi.fn>).mockReturnValue({
      stores: [],
      products: [],
      isLoading: false,
    });
    renderComponent();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'xyzabc' } });
    await waitFor(() => {
      expect(screen.getByText(/Nenhum resultado/i)).toBeInTheDocument();
    });
  });
});
```

- [ ] **Step 2: Run tests**

```bash
npx vitest run src/pages/__tests__/search/SearchAutocomplete.test.tsx
```

Expected: 4 tests pass.

- [ ] **Step 3: Run full test suite**

```bash
npm run test
```

Expected: all tests pass.

- [ ] **Step 4: Final TypeScript check**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 5: Commit tests**

```bash
git add src/pages/__tests__/search/SearchAutocomplete.test.tsx
git commit -m "test(search): add SearchAutocomplete unit tests"
```

---

## Manual verification checklist

After all tasks are done, verify in the browser (`npm run dev`):

- [ ] Type 1 char in header search → no dropdown appears
- [ ] Type 2+ chars → dropdown opens (skeleton, then results or empty state)
- [ ] Type a known brand name (e.g. any seller) → store appears in Lojas section with initial avatar
- [ ] Click a store suggestion → navigates to `/store/:id`, input clears
- [ ] Click a product suggestion → navigates to `/product/:slug`, input clears
- [ ] Press ESC → dropdown closes, input clears
- [ ] Click outside dropdown → dropdown closes
- [ ] Press Enter → navigates to `/search?q=X`
- [ ] `/search?q=vestido` → Produtos tab active, product grid renders
- [ ] `/search?q=vestido&tab=stores` → Lojas tab active
- [ ] Tab switch → URL updates, instant (no loading)
- [ ] Empty tab → cross-tab suggestion appears ("Encontramos X lojas")
- [ ] `/search` with no `q` → redirects to `/`
- [ ] Mobile (≤768px): dropdown fills screen width
- [ ] No console errors or TypeScript errors
