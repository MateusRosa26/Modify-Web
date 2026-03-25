# Search Autocomplete + Results Page — Design Spec

## Goal

Replace the current dumb search form (Enter → `/marketplace?search=X`, only shows products) with an intelligent autocomplete dropdown that surfaces both lojas and produtos as the user types, plus a dedicated unified search results page at `/search?q=X`.

## Architecture

Two isolated new units + one new page, integrated into the existing Header form. No existing hooks or pages are broken — `MarketplacePage` and its `?search=` behavior remain untouched.

### New files

| File | Responsibility |
|------|---------------|
| `src/hooks/search/use-search-autocomplete.ts` | Debounced hook: fetches stores + products in parallel for the dropdown |
| `src/components/search/SearchAutocomplete.tsx` | Dropdown UI component, fully isolated from Header logic |
| `src/components/search/SearchAutocomplete.css` | Styles for the dropdown |
| `src/pages/search/SearchPage.tsx` | `/search?q=...` page with Produtos/Lojas tabs |
| `src/pages/search/SearchPage.css` | Styles for the search results page |

### Modified files

| File | Change |
|------|--------|
| `src/components/layout/Header/Header.tsx` | Swap `<form>` for `<SearchAutocomplete>` |
| `src/constants/routes.ts` | Add `SEARCH: '/search'` |
| `src/app/routes/public.routes.tsx` | Add `/search` route pointing to `SearchPage` |

---

## Hook: `use-search-autocomplete.ts`

```ts
interface AutocompleteStore {
  id: string;
  brand_name: string;
  first_style_tag: string | null; // first tag label for subtitle, e.g. "Streetwear"
  product_count: number;          // active + in-stock products only
}

interface AutocompleteProduct {
  id: string;
  name: string;
  price: number;
  sale_price?: number | null;
  slug?: string | null;
  image_url?: string | null;      // primary image URL; null if none
  brand_name: string;
}

interface AutocompleteResult {
  stores: AutocompleteStore[];
  products: AutocompleteProduct[];
  isLoading: boolean;
}
```

**Debounce pattern (consistent with codebase React Query style):**

Use two hooks in sequence:
1. A plain `useEffect` + `useState` to produce `debouncedQuery` (delayed 300ms, cancelled on cleanup)
2. A React Query `useQuery` with `queryKey: ['search-autocomplete', debouncedQuery]` and `enabled: debouncedQuery.trim().length >= 2`

```ts
// Inside the hook
const [debouncedQuery, setDebouncedQuery] = useState('');

useEffect(() => {
  const timer = setTimeout(() => setDebouncedQuery(query), 300);
  return () => clearTimeout(timer);
}, [query]);

const { data, isLoading } = useQuery({
  queryKey: ['search-autocomplete', debouncedQuery],
  queryFn: fetchAutocomplete,
  enabled: debouncedQuery.trim().length >= 2,
  staleTime: 30_000,
});
```

**Query function (`fetchAutocomplete`) — all queries run in parallel:**

```
Step 1 — Stores by name: seller_profiles WHERE brand_name ilike %q% AND is_active=true AND is_accepting_orders=true LIMIT 3

Step 2 — Stores by tag: seller_profile_tags WHERE tag_value ilike %q% → get seller_profile_ids → seller_profiles WHERE id IN [...] AND is_active=true AND is_accepting_orders=true LIMIT 3

Step 3 — Merge store results (deduplicate by id), keep up to 3

Step 4 (one batch, not N+1) — For the merged store ids:
  - product_counts: products WHERE seller_id IN [ids] AND status='ACTIVE' AND is_in_stock=true → group by seller_id in JS
  - style tags: seller_profile_tags WHERE seller_profile_id IN [ids] → join to seller_tags for label → group by seller_profile_id in JS → take first label per store

Step 5 — Products: products WHERE name ilike %q% AND status='ACTIVE' AND is_in_stock=true
  LEFT JOIN product_images ON is_primary=true LIMIT 4

Run Steps 1+2+5 in parallel (Promise.all). Steps 3+4 are sequential after 1+2 resolve.
```

**Returns:** `{ stores, products, isLoading }` where `isLoading` reflects the React Query loading state.

---

## Component: `SearchAutocomplete.tsx`

**Props:**
```ts
interface SearchAutocompleteProps {
  onNavigate?: () => void; // called after any navigation (e.g. close mobile menu)
}
```

**Internal state:**
- `query: string` — controlled input value
- `isOpen: boolean` — dropdown visibility
- `inputRef` — for focus management
- `containerRef` — for click-outside detection

**Behavior:**
- Renders the search pill input (same visual as current `header-search-pill`)
- On input change: updates `query`, calls hook
- Opens dropdown when `query.length >= 2` and hook returns results or `isLoading`
- Closes on: ESC key, click outside, navigation
- On Enter (form submit): navigates to `/search?q=<query>`, closes dropdown, clears input
- On "Ver todos" click: same as Enter
- After any navigation (store click, product click, Enter, "Ver todos"): input is always cleared and dropdown closed

**Dropdown layout (Opção A — vertical categories):**

```
┌─────────────────────────────────────────┐
│ [skeleton or sections]                  │
│                                         │
│  LOJAS                                  │
│  [avatar] Framboesa Studio              │
│           Streetwear · 24 produtos      │
│  ─────────────────────────────────────  │
│  PRODUTOS                               │
│  [img] Top Framboesa Cropped   R$ 89    │
│  [img] Calça Frambo Cargo      R$ 159   │
│  [img] Camiseta Frambo         R$ 69    │
│                                         │
│  > Ver todos os resultados para "frambo" │  ← interpolates query
└─────────────────────────────────────────┘
```

**States:**
1. **Loading** (`isLoading=true`): skeleton rows (2 store rows + 3 product rows)
2. **With results**: Lojas section (up to 3) + divider + Produtos section (up to 4) + "Ver todos"
3. **No results** (`!isLoading && stores.length===0 && products.length===0`): "Nenhum resultado para X"
4. **Only stores / only products**: show whichever section has results, omit the empty one

**Item interactions:**
- Store click → `navigate(/store/:id)` + close
- Product click → `navigate(/produto/:slug)` if slug is non-null, else `navigate(/produto/:id)` — close either way
- "Ver todos" click → `navigate(/search?q=query)` + close

**Visual details:**
- Store avatar: circular 34px, initial letter (first char of brand_name), gradient peach background (`#f0ddd0` → `#c4824f`)
- Store subtitle: `"{first_style_tag} · {product_count} produtos"` — if no style tag, just `"{product_count} produtos"`
- Product thumbnail: 34px square, border-radius 7px, `object-fit: cover`, primary image from Supabase. If `image_url` is null/undefined, render a `<div>` placeholder with `background: #f3ede8` and same dimensions — no `<img>` element, no broken icon.
- Matched text highlighted in `#e6a57e` (bold, not italic) — only the exact matched substring is highlighted. Use a helper `highlightMatch(text, query)` that splits by the query substring (case-insensitive) and returns a React element wrapping matches in `<strong style={{ color: '#e6a57e' }}>`. No regex complexity.
- Price right-aligned on product rows (`margin-left: auto`)
- Section labels: 9px uppercase `#c4824f`, letter-spacing 0.8px
- Dropdown attached flush below the search pill — same left/right border as the pill when focused: `1px solid #e6a57e`, top border none, `border-radius: 0 0 14px 14px`
- Box shadow: `0 14px 36px -8px rgba(0,0,0,0.14)`
- Animation: `dropdownFadeIn` 180ms `cubic-bezier(0.16, 1, 0.3, 1)` (reuse keyframe already defined in `MarketplaceNavigation.css` — copy into `SearchAutocomplete.css`, don't share)
- `z-index: 10010` (above navbar dropdowns at 10005)

**CSS ownership:** `SearchAutocomplete.css` owns ALL styles for this component — including the search pill input styles. Do NOT import from or depend on `Header.css`. The pill styles should be self-contained in `SearchAutocomplete.css` so the component is portable.

**Mobile dropdown behavior (≤768px):** The dropdown switches to `position: fixed` with `left: 0; right: 0; width: 100%` so it is never clipped by the header's overflow. Top is calculated from the container's bottom edge (same `getBoundingClientRect` pattern used in `MarketplaceNavigation`). `border-radius: 0 0 14px 14px` maintained.

---

## Page: `SearchPage.tsx` — `/search?q=...`

**URL params:**
- `q` — search query. Redirect to `/` on initial load if `q` is missing, an empty string, or whitespace-only (`q.trim().length === 0`). Tab changes do not re-validate `q`.
- `tab` — `"products"` (default) | `"stores"`

**Layout:**
```
┌─────────────────────────────────────────────────────┐
│  Resultados para "frambo"                           │
│  [Produtos (12)]  [Lojas (1)]                       │
├─────────────────────────────────────────────────────┤
│                                                     │
│  [product card grid — 6 col desktop]                │
│  OR                                                 │
│  [store cards — same as ExploreStoresPage]          │
│                                                     │
└─────────────────────────────────────────────────────┘
```

**Tab behavior:**
- Clicking a tab updates URL (`?q=frambo&tab=stores`) via `navigate` with `replace: false` — so back/forward navigation preserves the selected tab
- Tab label shows count of results returned by the hook: `products.length` and `stores.length` — these reflect the hook's limit, not a total database count. Display as `"Produtos (12)"` while loading or `"Produtos"` until data arrives.

**Data:**
- Products tab: `useProductSearch({ searchQuery: q })` — existing hook, unchanged
- Stores tab: `useExploreStores({ search: q })` — existing hook, unchanged
- Both hooks are always active (not just when tab is active) so switching tabs is instant — no re-fetch on tab change

**Product grid CSS:**
```css
.search-results-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 1.5rem;
}
/* ≤1024px */ grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
/* ≤768px  */ grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
/* ≤480px  */ grid-template-columns: repeat(2, 1fr);
```

Uses `<ProductCard>` from `src/components/marketplace/Cards/ProductCard.tsx` — identical to `ExploreProductsPage`.

**Empty state (no results in active tab):**
- Message: "Nenhum resultado para '{q}'" + suggestion to try the other tab if it has results

**Loading state:** skeleton grid (same pattern as existing pages)

**SEO:** `<title>Resultados para "{q}" | Modify</title>`

---

## Header integration

In `Header.tsx`, replace:
```tsx
<form className="header-search-pill" onSubmit={handleSearch} role="search">
  ...
</form>
```

With:
```tsx
<SearchAutocomplete onNavigate={() => setIsMobileMenuOpen(false)} />
```

Remove: `searchQuery` state, `handleSearch` function.

The `SearchAutocomplete` component owns its own input state and navigation logic.

---

## Routes

```ts
// src/constants/routes.ts
SEARCH: '/search',

// src/app/routes/public.routes.tsx
{ path: '/search', element: <SearchPage /> }
```

---

## What is NOT changed

- `MarketplacePage` — keeps its `?search=` handling (won't break existing links)
- `useProductSearch` — reused as-is by both `SearchPage` and (currently) `MarketplacePage`
- `useExploreStores` — reused as-is by `SearchPage`
- All existing navbar, header layout, and CSS — untouched
- Mobile drawer search — if present, reuses `SearchAutocomplete` or navigates to `/search`

---

## Testing

- Type 1 char → no dropdown
- Type 2 chars → dropdown opens with skeleton, then results
- Type known brand name → store appears in Lojas section
- Type known style (e.g. "streetwear") → stores with that tag appear
- Click store result → navigates to `/store/:id`, dropdown closes
- Click product result → navigates to `/produto/:slug`, dropdown closes
- Press ESC → dropdown closes, input cleared
- Click outside → dropdown closes
- Press Enter → navigates to `/search?q=X`, dropdown closes
- `/search?q=frambo` → Produtos tab active, shows product grid
- `/search?q=frambo&tab=stores` → Lojas tab active
- Empty `q` at `/search` → redirects to `/`
- No results for either tab → empty state message shown
