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
interface AutocompleteResult {
  stores: Array<{ id: string; brand_name: string; style_tags: string[]; product_count: number }>;
  products: Array<{ id: string; name: string; price: number; sale_price?: number | null; slug?: string; image_url?: string; brand_name: string }>;
  isLoading: boolean;
}
```

**Behavior:**
- Accepts `query: string`
- Returns empty result (no fetch) when `query.trim().length < 2`
- Debounce: 300ms via `setTimeout` + cleanup on effect — a pending debounce is cancelled if the user types again before it fires (standard cleanup pattern)
- Two parallel Supabase queries on each fetch:
  1. **Stores** — `seller_profiles` where `brand_name ilike %q%` OR `id in (seller_profile_tags where tag_value ilike %q%)`, filtered by `is_active=true` and `is_accepting_orders=true`, limit 3. The `product_count` shown in the dropdown is the count of `products` with `status=ACTIVE` and `is_in_stock=true` for that seller — so it always reflects purchasable products.
  2. **Products** — `products` where `name ilike %q%`, `status=ACTIVE`, `is_in_stock=true`, joined with primary `product_image` (the one where `is_primary=true`), limit 4. If no primary image exists, `image_url` is `undefined`.
- `staleTime: 30s` — autocomplete results don't need to be fresh for long
- Returns `{ stores, products, isLoading }`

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
- Product click → `navigate(/produto/:slug)` → close
- "Ver todos" click → `navigate(/search?q=query)` + close

**Visual details:**
- Store avatar: circular 34px, initial letter, gradient peach background
- Product thumbnail: 34px square, border-radius 7px, `object-fit: cover`, primary image from Supabase. If `image_url` is undefined (no image), render a neutral peach placeholder div with the same dimensions — no broken image icon.
- Matched text highlighted in `#e6a57e` (bold, not italic) — only the exact matched substring is highlighted, not the whole name. Implemented via a simple split on the query string (case-insensitive) and wrapping matches in `<mark>` or `<strong>` with inline color. No regex complexity needed.
- Price right-aligned on product rows
- Section labels: 9px uppercase `#c4824f`
- Dropdown attached flush below the search pill (border-radius `0 0 14px 14px`)
- Border: `1px solid #e6a57e` on left/right/bottom (matches focused pill border)
- Box shadow: `0 14px 36px -8px rgba(0,0,0,0.14)`
- Animation: `dropdownFadeIn` 180ms `cubic-bezier(0.16, 1, 0.3, 1)` (same as navbar dropdowns)
- `z-index: 10010` (above navbar dropdowns at 10005)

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
- Clicking a tab updates URL (`?q=frambo&tab=stores`) without full page reload
- Active tab preserved on back/forward navigation

**Data:**
- Products tab: `useProductSearch({ searchQuery: q })` — existing hook, unchanged
- Stores tab: `useExploreStores({ search: q })` — existing hook, unchanged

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
