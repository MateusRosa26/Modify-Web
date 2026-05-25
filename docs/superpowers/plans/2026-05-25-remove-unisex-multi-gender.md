# Remove Unisex + Multi-Gender Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove UNISEX as a gender option, allow sellers to select FEMININO and/or MASCULINO simultaneously, using a `text[]` array column (`genders`) and a `primary_gender` field for canonical URL resolution.

**Architecture:** Database migration converts `products.gender` (text) → `products.genders` (text[]) + `products.primary_gender` (text). All queries switch from `.eq('gender', x)` to `.contains('genders', [x])` or `.overlaps('genders', [x])`. UI changes from 3 radio buttons to 2 checkboxes. Size tables and categories stay unchanged (out of scope).

**Tech Stack:** Supabase (PostgreSQL), React 19, TypeScript, Vite, Vercel Edge Middleware

**Spec:** `docs/superpowers/specs/2026-05-25-remove-unisex-multi-gender-design.md`

---

## File Map

### Modified Files

| File | Responsibility |
|------|---------------|
| `src/types/product/product-wizard.types.ts` | Gender type definition + WizardData interface |
| `src/lib/size-tables/types.ts` | Gender type (size tables — keep UNISEX for now, out of scope) |
| `src/utils/url.ts` | Gender↔slug mappings, RESERVED_SLUGS |
| `src/middleware/og-helpers.ts` | OG metadata gender mappings |
| `middleware.ts` | Edge middleware matcher + product URL resolution |
| `scripts/generate-sitemap.js` | Sitemap gender mappings + product URL generation |
| `src/pages/seller/products/wizard/steps/GenderStep.tsx` | Seller gender selection UI |
| `src/components/product/ProductFilters.tsx` | Buyer gender filter UI + types |
| `src/hooks/product/use-products-explore.ts` | Product listing gender filter queries |
| `src/hooks/product/base.ts` | Base product query gender filter |
| `src/hooks/product/recommended-products.ts` | Recommended products gender filter |
| `src/hooks/product/product-form-shared.ts` | Shared product data types |
| `src/hooks/product/product-creation.ts` | Product create — writes gender to DB |
| `src/hooks/product/product-update.ts` | Product update — writes gender to DB |
| `src/hooks/product/useSellerProducts.ts` | Seller product listing + duplication |
| `src/hooks/product/use-recently-viewed.ts` | Recently viewed products select |
| `src/hooks/product/useProductsByIds.ts` | Products by IDs select |
| `src/hooks/product-wizard/useProductWizard.ts` | Wizard state init + step validation |
| `src/components/marketplace/Cards/ProductCard.tsx` | Product card URL building |
| `src/components/search/SearchAutocomplete.tsx` | Search autocomplete product URL |
| `src/components/nuvemshop/NuvemshopImportFlow.tsx` | Nuvemshop import gender selection |
| `src/hooks/use-breadcrumbs.ts` | Breadcrumb gender labels |
| `src/pages/product/ExploreProductsPage.tsx` | Explore page gender parsing + SEO |
| `src/pages/product/ProductDetailsPage.tsx` | PDP gender mismatch validation + canonical |
| `src/pages/store/StorePage.tsx` | Store page gender filter parsing + client filter |
| `src/pages/seller/store/sections/StoreSections.tsx` | Seller store sections gender filter |
| `src/pages/seller/products/list/MyProducts.tsx` | Seller product list gender filter |
| `src/pages/admin/AdminProductsPage.tsx` | Admin product list URL building |
| `src/hooks/search/use-search-autocomplete.ts` | Search autocomplete gender field |
| `src/hooks/store/use-public-section-products.ts` | Public store section product type |
| `src/hooks/homepage/use-explore-stores.ts` | Store explore product type |
| `src/pages/campaign/CampaignPage.tsx` | Campaign page gender filter |

---

## Task 1: Create feature branch

**Files:** None (git only)

- [ ] **Step 1: Create and checkout branch**

```bash
git checkout -b feat/remove-unisex-multi-gender
```

- [ ] **Step 2: Commit**

```bash
git commit --allow-empty -m "chore: start remove-unisex-multi-gender branch"
```

---

## Task 2: Database migration

**Files:**
- Create: `supabase/migrations/20260525000000_remove_unisex_multi_gender.sql`

- [ ] **Step 1: Write the migration SQL**

Create file `supabase/migrations/20260525000000_remove_unisex_multi_gender.sql`:

```sql
-- Migration: Remove UNISEX, switch products.gender (text) → products.genders (text[]) + products.primary_gender (text)

-- Step 1: Add new columns
ALTER TABLE products ADD COLUMN IF NOT EXISTS genders text[] DEFAULT '{}';
ALTER TABLE products ADD COLUMN IF NOT EXISTS primary_gender text;

-- Step 2: Migrate existing data (scalar → array)
UPDATE products
SET genders = CASE
    WHEN gender = 'UNISEX' THEN ARRAY['FEMININO', 'MASCULINO']
    WHEN gender IS NOT NULL THEN ARRAY[gender]
    ELSE '{}'
  END,
  primary_gender = CASE
    WHEN gender = 'UNISEX' THEN 'FEMININO'
    WHEN gender IS NOT NULL THEN gender
    ELSE NULL
  END
WHERE gender IS NOT NULL;

-- Step 3: Add constraints
ALTER TABLE products ADD CONSTRAINT chk_genders
  CHECK (genders <@ ARRAY['FEMININO', 'MASCULINO']::text[]);
ALTER TABLE products ADD CONSTRAINT chk_primary_gender
  CHECK (primary_gender IN ('FEMININO', 'MASCULINO'));
ALTER TABLE products ADD CONSTRAINT chk_primary_in_genders
  CHECK (primary_gender = ANY(genders));

-- Step 4: Create GIN index for array containment queries
CREATE INDEX IF NOT EXISTS idx_products_genders ON products USING GIN (genders);

-- Step 5: Drop old column
ALTER TABLE products DROP COLUMN IF EXISTS gender;
```

- [ ] **Step 2: Deploy migration via Supabase Management API**

Run the migration against the Supabase project using the Management API (no Docker/CLI — per project conventions, use `SUPABASE_ACCESS_TOKEN` from `.env`).

- [ ] **Step 3: Verify migration**

Query to verify:
```sql
SELECT genders, primary_gender, count(*) FROM products GROUP BY genders, primary_gender;
```

Expected: No rows with `UNISEX`, all products have valid `genders` arrays and `primary_gender` values.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260525000000_remove_unisex_multi_gender.sql
git commit -m "feat(db): migrate products.gender to genders array + primary_gender"
```

---

## Task 3: Update TypeScript types

**Files:**
- Modify: `src/types/product/product-wizard.types.ts:6,29-31`
- Modify: `src/utils/url.ts:32`
- Modify: `src/hooks/product/product-form-shared.ts:15`
- Modify: `src/hooks/store/use-public-section-products.ts:15`
- Modify: `src/hooks/homepage/use-explore-stores.ts:208`

Note: `src/lib/size-tables/types.ts` keeps `UNISEX` — size tables are out of scope.

- [ ] **Step 1: Update Gender type in product-wizard.types.ts**

In `src/types/product/product-wizard.types.ts`, change line 6:

```typescript
// Before
export type Gender = 'FEMININO' | 'MASCULINO' | 'UNISEX';

// After
export type Gender = 'FEMININO' | 'MASCULINO';
```

Change lines 30-31 (WizardData):

```typescript
// Before
  // Passo 1: Gênero
  gender: Gender | null;

// After
  // Passo 1: Gênero
  genders: Gender[];
  primaryGender: Gender | null;
```

- [ ] **Step 2: Update Gender type in url.ts**

In `src/utils/url.ts`, change line 32:

```typescript
// Before
type Gender = 'FEMININO' | 'MASCULINO' | 'UNISEX'

// After
type Gender = 'FEMININO' | 'MASCULINO'
```

- [ ] **Step 3: Update ProductData in product-form-shared.ts**

In `src/hooks/product/product-form-shared.ts`, change line 15:

```typescript
// Before
  gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX';

// After
  genders?: ('FEMININO' | 'MASCULINO')[];
  primaryGender?: 'FEMININO' | 'MASCULINO';
```

- [ ] **Step 4: Update ProductFiltersData in ProductFilters.tsx**

In `src/components/product/ProductFilters.tsx`, change line 37:

```typescript
// Before
  gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX' | null;

// After
  gender?: 'FEMININO' | 'MASCULINO' | null;
```

- [ ] **Step 5: Update use-public-section-products.ts**

In `src/hooks/store/use-public-section-products.ts`, change line 15:

```typescript
// Before
  gender: 'FEMININO' | 'MASCULINO' | 'UNISEX' | null;

// After
  genders: ('FEMININO' | 'MASCULINO')[] | null;
  primary_gender: 'FEMININO' | 'MASCULINO' | null;
```

Update all places in the same file that set `gender:` on product objects (lines ~101, ~178, ~307) to set `genders:` and `primary_gender:` instead:

```typescript
// Before
gender: product.gender ?? null,

// After
genders: product.genders ?? null,
primary_gender: product.primary_gender ?? null,
```

- [ ] **Step 6: Update use-explore-stores.ts**

In `src/hooks/homepage/use-explore-stores.ts`, change line 208:

```typescript
// Before
gender: product.gender ?? null,

// After
genders: product.genders ?? null,
primary_gender: product.primary_gender ?? null,
```

- [ ] **Step 7: Run type check**

```bash
npx tsc --noEmit 2>&1 | head -100
```

This WILL produce errors — that's expected. The errors show us all the remaining files that reference the old `gender` field. We'll fix those in subsequent tasks.

- [ ] **Step 8: Commit**

```bash
git add src/types/product/product-wizard.types.ts src/utils/url.ts src/hooks/product/product-form-shared.ts src/components/product/ProductFilters.tsx src/hooks/store/use-public-section-products.ts src/hooks/homepage/use-explore-stores.ts
git commit -m "feat(types): update Gender type and interfaces for multi-gender array"
```

---

## Task 4: Update URL mappings and slug utilities

**Files:**
- Modify: `src/utils/url.ts:34-44`
- Modify: `src/middleware/og-helpers.ts:10-16`
- Modify: `src/hooks/use-breadcrumbs.ts:5-9`

- [ ] **Step 1: Update GENDER_TO_SLUG and SLUG_TO_GENDER in url.ts**

In `src/utils/url.ts`:

Lines 34-38 — remove UNISEX entry:
```typescript
// Before
const GENDER_TO_SLUG: Record<Gender, string> = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
  UNISEX: 'moda',  // UNISEX usa o slug neutro
}

// After
const GENDER_TO_SLUG: Record<Gender, string> = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
}
```

Lines 40-44 — remove UNISEX backward-compat entry:
```typescript
// Before
const SLUG_TO_GENDER: Record<string, Gender> = {
  'moda-feminina': 'FEMININO',
  'moda-masculina': 'MASCULINO',
  'moda-unisex': 'UNISEX',  // mantém para backward-compat (redirects)
}

// After
const SLUG_TO_GENDER: Record<string, Gender> = {
  'moda-feminina': 'FEMININO',
  'moda-masculina': 'MASCULINO',
}
```

Keep `'moda-unisex'` in `RESERVED_SLUGS` (line 17) — it stays reserved for backward compat redirects.

- [ ] **Step 2: Update og-helpers.ts**

In `src/middleware/og-helpers.ts`:

Lines 10-13 — remove UNISEX:
```typescript
// Before
export const GENDER_TO_SLUG: Record<string, string> = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
  UNISEX: 'moda',
};

// After
export const GENDER_TO_SLUG: Record<string, string> = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
};
```

Line 16 — remove `'moda-unisex'` from GENDER_SLUGS:
```typescript
// Before
export const GENDER_SLUGS = ['moda', 'moda-feminina', 'moda-masculina', 'moda-unisex'];

// After
export const GENDER_SLUGS = ['moda', 'moda-feminina', 'moda-masculina'];
```

- [ ] **Step 3: Update breadcrumbs**

In `src/hooks/use-breadcrumbs.ts`, lines 5-9 — remove unisex label:

```typescript
// Before
const GENDER_LABELS: Record<string, string> = {
  'moda-feminina': 'Moda Feminina',
  'moda-masculina': 'Moda Masculina',
  'moda-unisex': 'Moda Unisex',
};

// After
const GENDER_LABELS: Record<string, string> = {
  'moda-feminina': 'Moda Feminina',
  'moda-masculina': 'Moda Masculina',
};
```

- [ ] **Step 4: Commit**

```bash
git add src/utils/url.ts src/middleware/og-helpers.ts src/hooks/use-breadcrumbs.ts
git commit -m "feat(url): remove UNISEX from slug mappings and breadcrumbs"
```

---

## Task 5: Update middleware and sitemap

**Files:**
- Modify: `middleware.ts:55,62,297-307`
- Modify: `scripts/generate-sitemap.js:27-33,38-55,159,178`

- [ ] **Step 1: Update middleware.ts**

Line 55 — update the select to fetch `genders` and `primary_gender` instead of `gender`:

```typescript
// Before (in the select query string)
...gender,price,...

// After
...genders,primary_gender,price,...
```

Line 62 — use `primary_gender` for slug resolution:

```typescript
// Before
  const genderSlug = GENDER_TO_SLUG[product.gender] || 'moda-feminina';

// After
  const genderSlug = GENDER_TO_SLUG[product.primary_gender] || 'moda-feminina';
```

Lines 297-307 — remove `/moda-unisex/:path*` from matcher:

```typescript
// Before
export const config = {
  matcher: [
    '/store/:path*',
    '/product/:path*',
    '/loja/:path*',
    '/moda/:path*',
    '/moda-feminina/:path*',
    '/moda-masculina/:path*',
    '/moda-unisex/:path*',
  ],
};

// After
export const config = {
  matcher: [
    '/store/:path*',
    '/product/:path*',
    '/loja/:path*',
    '/moda/:path*',
    '/moda-feminina/:path*',
    '/moda-masculina/:path*',
  ],
};
```

- [ ] **Step 2: Update generate-sitemap.js**

Lines 27-33 — update GENDER_TO_SLUG and GENDER_SLUGS:

```javascript
// Before
const GENDER_TO_SLUG = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
  UNISEX: 'moda-unisex',
};
const GENDER_SLUGS = ['moda-feminina', 'moda-masculina', 'moda-unisex'];

// After
const GENDER_TO_SLUG = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
};
const GENDER_SLUGS = ['moda-feminina', 'moda-masculina'];
```

Lines 38-55 — remove the `/moda-unisex` static URL entry:

```javascript
// Remove this line from STATIC_URLS:
  { url: '/moda-unisex', changefreq: 'daily', priority: '0.9', lastmod: BUILD_DATE },
```

Line 159 — update product select to use `genders` and `primary_gender`:

```javascript
// Before
      id, slug, short_id, gender, updated_at, published_at, status,

// After
      id, slug, short_id, primary_gender, updated_at, published_at, status,
```

Line 178 — use `primary_gender`:

```javascript
// Before
    const genderSlug = GENDER_TO_SLUG[product.gender] || 'moda-feminina';

// After
    const genderSlug = GENDER_TO_SLUG[product.primary_gender] || 'moda-feminina';
```

- [ ] **Step 3: Commit**

```bash
git add middleware.ts scripts/generate-sitemap.js
git commit -m "feat(infra): update middleware and sitemap for multi-gender"
```

---

## Task 6: Update product queries (read path)

**Files:**
- Modify: `src/hooks/product/use-products-explore.ts:64,121-125,477-479`
- Modify: `src/hooks/product/base.ts:396-398`
- Modify: `src/hooks/product/recommended-products.ts:142-144`
- Modify: `src/hooks/product/useSellerProducts.ts:92,173-175,852,1288`
- Modify: `src/hooks/product/use-recently-viewed.ts:43-44`
- Modify: `src/hooks/product/useProductsByIds.ts:13,24`
- Modify: `src/hooks/search/use-search-autocomplete.ts:183`

- [ ] **Step 1: Update use-products-explore.ts**

Line 64 — update select to include `genders` and `primary_gender` instead of `gender`:

```typescript
// Before
          gender,

// After
          genders,
          primary_gender,
```

Lines 121-125 — update gender filter to use `contains`:

```typescript
// Before
      // Filtro de gênero estrito: FEMININO mostra só FEMININO, MASCULINO só MASCULINO, UNISEX só UNISEX
      if (filters.gender) {
        countQuery = countQuery.eq('gender', filters.gender);
        productsQuery = productsQuery.eq('gender', filters.gender);
      }

// After
      if (filters.gender) {
        countQuery = countQuery.contains('genders', [filters.gender]);
        productsQuery = productsQuery.contains('genders', [filters.gender]);
      }
```

Lines 477-479 — same pattern for count query:

```typescript
// Before
        if (filters.gender) {
          countQueryWithFilters = countQueryWithFilters.eq('gender', filters.gender);
        }

// After
        if (filters.gender) {
          countQueryWithFilters = countQueryWithFilters.contains('genders', [filters.gender]);
        }
```

- [ ] **Step 2: Update base.ts**

Lines 396-398:

```typescript
// Before
      if (config.filter.gender) {
        query = query.eq('gender', config.filter.gender);
      }

// After
      if (config.filter.gender) {
        query = query.contains('genders', [config.filter.gender]);
      }
```

- [ ] **Step 3: Update recommended-products.ts**

Lines 142-144:

```typescript
// Before
        if (gender) {
          query = query.eq('gender', gender);
        }

// After
        if (gender) {
          query = query.contains('genders', [gender]);
        }
```

- [ ] **Step 4: Update useSellerProducts.ts**

Line 92 — update select:
```typescript
// Before
          gender,

// After
          genders,
          primary_gender,
```

Lines 173-175 — update seller filter:
```typescript
// Before
      // Filtro de múltiplos gêneros (estrito: cada gênero mostra só ele mesmo)
      if (filters.genders && filters.genders.length > 0) {
        query = query.in('gender', filters.genders);
      }

// After
      if (filters.genders && filters.genders.length > 0) {
        query = query.overlaps('genders', filters.genders);
      }
```

Lines 852 and 1288 — update duplication code:
```typescript
// Before
        gender: originalProduct.gender,

// After
        genders: originalProduct.genders,
        primaryGender: originalProduct.primary_gender,
```

- [ ] **Step 5: Update use-recently-viewed.ts**

Lines 43-44 — update select:
```typescript
// Before
          id, name, price, sale_price, slug, short_id, gender, discount_value, color_data, total_stock,
          categories:category_id(slug, gender),

// After
          id, name, price, sale_price, slug, short_id, genders, primary_gender, discount_value, color_data, total_stock,
          categories:category_id(slug, gender),
```

Note: `categories:category_id(slug, gender)` keeps `gender` — that's the category's gender field (out of scope).

- [ ] **Step 6: Update useProductsByIds.ts**

Line 13 — update select:
```typescript
// Before
  gender,

// After
  genders,
  primary_gender,
```

Line 24 — keep `categories:category_id(slug, gender)` unchanged (category's gender field).

- [ ] **Step 7: Update use-search-autocomplete.ts**

Line 183:
```typescript
// Before
      gender: p.gender ?? null,

// After
      genders: p.genders ?? null,
      primary_gender: p.primary_gender ?? null,
```

- [ ] **Step 8: Commit**

```bash
git add src/hooks/product/use-products-explore.ts src/hooks/product/base.ts src/hooks/product/recommended-products.ts src/hooks/product/useSellerProducts.ts src/hooks/product/use-recently-viewed.ts src/hooks/product/useProductsByIds.ts src/hooks/search/use-search-autocomplete.ts
git commit -m "feat(queries): update all product queries from gender to genders array"
```

---

## Task 7: Update product write path (creation + update)

**Files:**
- Modify: `src/hooks/product/product-creation.ts:71,191`
- Modify: `src/hooks/product/product-update.ts:62`
- Modify: `src/hooks/product-wizard/useProductWizard.ts:13,185`

- [ ] **Step 1: Update product-creation.ts**

Line 71:
```typescript
// Before
          gender: productData.gender,

// After
          genders: productData.genders,
          primary_gender: productData.primaryGender,
```

Line 191:
```typescript
// Before
        gender: productData.gender,

// After
        genders: productData.genders,
        primary_gender: productData.primaryGender,
```

- [ ] **Step 2: Update product-update.ts**

Line 62:
```typescript
// Before
        gender: productData.gender,

// After
        genders: productData.genders,
        primary_gender: productData.primaryGender,
```

- [ ] **Step 3: Update useProductWizard.ts**

Line 13 — update initial state:
```typescript
// Before
  gender: null,

// After
  genders: [],
  primaryGender: null,
```

Line 185 — update step validation:
```typescript
// Before
        return state.data.gender !== null;

// After
        return state.data.genders.length > 0;
```

- [ ] **Step 4: Commit**

```bash
git add src/hooks/product/product-creation.ts src/hooks/product/product-update.ts src/hooks/product-wizard/useProductWizard.ts
git commit -m "feat(product): update create/update/wizard to use genders array"
```

---

## Task 8: Update GenderStep UI (seller wizard)

**Files:**
- Modify: `src/pages/seller/products/wizard/steps/GenderStep.tsx`

- [ ] **Step 1: Rewrite GenderStep component**

Replace entire file content:

```tsx
import React from 'react';
import GeneroFemininoIcon from '@assets/Icons/Cadastro de Produto/Genero Feminino.svg?url';
import GeneroMasculinoIcon from '@assets/Icons/Cadastro de Produto/Genero Masculino.svg?url';
import DicaIcon from '@assets/Icons/Cadastro de Produto/Dica.svg?url';
import type { Gender } from '@types/product/product-wizard.types';

interface StepProps {
  data: any;
  onUpdate: (updates: any) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: any;
  isLoading: boolean;
}

export const GenderStep: React.FC<StepProps> = ({
  data,
  onUpdate,
  errors
}) => {
  const selectedGenders: Gender[] = data.genders || [];
  const primaryGender: Gender | null = data.primaryGender || null;

  const handleGenderToggle = (gender: Gender) => {
    const isSelected = selectedGenders.includes(gender);

    if (isSelected) {
      if (selectedGenders.length === 1) return;
      const newGenders = selectedGenders.filter(g => g !== gender);
      const newPrimary = primaryGender === gender ? newGenders[0] : primaryGender;
      onUpdate({ genders: newGenders, primaryGender: newPrimary });
    } else {
      const newGenders = [...selectedGenders, gender];
      const newPrimary = primaryGender || gender;
      onUpdate({ genders: newGenders, primaryGender: newPrimary });
    }
  };

  return (
    <div className="gender-step">
      <div className="step-header">
        <h3>Gênero</h3>
        <p>Para quem foi pensado este produto?</p>
        <p className="step-description">
          Selecione um ou ambos. Isso melhora os filtros, recomendações e a busca no app.
        </p>
      </div>

      <div className="gender-options">
        <div
          className={`gender-option ${selectedGenders.includes('FEMININO') ? 'selected' : ''}`}
          onClick={() => handleGenderToggle('FEMININO')}
        >
          <div className="gender-icon">
            <img src={GeneroFemininoIcon} alt="Gênero Feminino" />
          </div>
          <div className="gender-info">
            <h4>Feminino</h4>
            <p>Vestidos, blusas, saias, etc.</p>
          </div>
        </div>

        <div
          className={`gender-option ${selectedGenders.includes('MASCULINO') ? 'selected' : ''}`}
          onClick={() => handleGenderToggle('MASCULINO')}
        >
          <div className="gender-icon">
            <img src={GeneroMasculinoIcon} alt="Gênero Masculino" />
          </div>
          <div className="gender-info">
            <h4>Masculino</h4>
            <p>Camisas, calças, bermudas, etc.</p>
          </div>
        </div>
      </div>

      <div className="step-tip">
        <div className="tip-icon">
          <img src={DicaIcon} alt="Dica" />
        </div>
        <div className="tip-content">
          <strong>Dica:</strong> Selecione ambos para produtos que servem para todos, como acessórios e calçados.
        </div>
      </div>

      {errors.genders && (
        <div className="error-message">
          {errors.genders.map((error: string, index: number) => (
            <p key={index}>{error}</p>
          ))}
        </div>
      )}
    </div>
  );
};
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/seller/products/wizard/steps/GenderStep.tsx
git commit -m "feat(wizard): replace gender radios with multi-select checkboxes"
```

---

## Task 9: Update ProductFilters UI (buyer-facing)

**Files:**
- Modify: `src/components/product/ProductFilters.tsx:733,1025-1031,1949-1958`

- [ ] **Step 1: Update handleGenderChange type**

Line 733:
```typescript
// Before
  const handleGenderChange = (gender: 'FEMININO' | 'MASCULINO' | 'UNISEX' | null) => {

// After
  const handleGenderChange = (gender: 'FEMININO' | 'MASCULINO' | null) => {
```

- [ ] **Step 2: Update getFilterLabel gender labels**

Lines 1025-1031:
```typescript
// Before
      case 'gender': {
        const genderLabels: Record<string, string> = {
          FEMININO: 'Feminino',
          MASCULINO: 'Masculino',
          UNISEX: 'Unissex',
        };
        return genderLabels[filterValue] || filterValue;
      }

// After
      case 'gender': {
        const genderLabels: Record<string, string> = {
          FEMININO: 'Feminino',
          MASCULINO: 'Masculino',
        };
        return genderLabels[filterValue] || filterValue;
      }
```

- [ ] **Step 3: Remove Unissex radio button from render**

Find and remove the Unissex radio button block (around lines 1949-1958). Remove the entire conditional block:

```tsx
// REMOVE this entire block:
              {(!availableGenders || availableGenders.includes('UNISEX')) && (
                <label className="filter-radio-item">
                  <input type="radio" ... checked={localFilters.gender === 'UNISEX'} onChange={() => handleGenderChange('UNISEX')} />
                  <span>Unissex</span>
                </label>
              )}
```

- [ ] **Step 4: Commit**

```bash
git add src/components/product/ProductFilters.tsx
git commit -m "feat(filters): remove Unissex option from buyer gender filter"
```

---

## Task 10: Update product display components (cards, search, admin, pages)

**Files:**
- Modify: `src/components/marketplace/Cards/ProductCard.tsx:93-100`
- Modify: `src/components/search/SearchAutocomplete.tsx:108`
- Modify: `src/pages/admin/AdminProductsPage.tsx:263,298`
- Modify: `src/pages/product/ExploreProductsPage.tsx:124-125,178-179,205-207`
- Modify: `src/pages/product/ProductDetailsPage.tsx:147-155`
- Modify: `src/pages/store/StorePage.tsx:44-45,929-934`
- Modify: `src/pages/campaign/CampaignPage.tsx:30`

- [ ] **Step 1: Update ProductCard.tsx**

Lines 93-100 — use `primary_gender` for URL:
```typescript
// Before
  const productGender = (product as any).gender || (product as any).categories?.gender || 'FEMININO';
  const productUrl = buildProductUrl(
    genderToSlug(productGender),

// After
  const productGender = (product as any).primary_gender || (product as any).categories?.gender || 'FEMININO';
  const productUrl = buildProductUrl(
    genderToSlug(productGender),
```

- [ ] **Step 2: Update SearchAutocomplete.tsx**

Line 108:
```typescript
// Before
      genderToSlug((product.gender || product.categories?.gender || 'FEMININO') as any),

// After
      genderToSlug((product.primary_gender || product.categories?.gender || 'FEMININO') as any),
```

- [ ] **Step 3: Update AdminProductsPage.tsx**

Lines 263 and 298 (two identical links):
```typescript
// Before
                              product.gender ? genderToSlug(product.gender as any) : 'moda-feminina',

// After
                              product.primary_gender ? genderToSlug(product.primary_gender as any) : 'moda-feminina',
```

- [ ] **Step 4: Update ExploreProductsPage.tsx**

Lines 124-125 — remove UNISEX from valid gender params:
```typescript
// Before
  if (genderParam && ['FEMININO', 'MASCULINO', 'UNISEX'].includes(genderParam)) {
    filters.gender = genderParam as 'FEMININO' | 'MASCULINO' | 'UNISEX';
  }

// After
  if (genderParam && ['FEMININO', 'MASCULINO'].includes(genderParam)) {
    filters.gender = genderParam as 'FEMININO' | 'MASCULINO';
  }
```

Lines 178-179 — category query (categories still have gender field, keep UNISEX logic for categories):
```typescript
// No change needed — this queries product_categories.gender which is out of scope
```

Lines 205-207 — remove unisex label:
```typescript
// Before
  const genderLabel = genderSlug === 'moda-feminina' ? 'Feminina'
    : genderSlug === 'moda-masculina' ? 'Masculina'
    : genderSlug === 'moda-unisex' ? 'Unisex' : '';

// After
  const genderLabel = genderSlug === 'moda-feminina' ? 'Feminina'
    : genderSlug === 'moda-masculina' ? 'Masculina' : '';
```

- [ ] **Step 5: Update ProductDetailsPage.tsx**

Lines 147-155 — update gender mismatch and canonical:
```typescript
// Before
  // UNISEX é compatível com qualquer gênero na URL; "moda" (neutro) aceita tudo
  const genderMismatch = product && urlGender && product.gender
    ? product.gender !== urlGender && product.gender !== 'UNISEX'
    : false;

// After
  const genderMismatch = product && urlGender && product.genders
    ? !product.genders.includes(urlGender)
    : false;
```

Lines 153-155 — update canonical URL:
```typescript
// Before
        product.gender ? genderToSlug(product.gender as any) : 'moda-feminina',

// After
        product.primary_gender ? genderToSlug(product.primary_gender as any) : 'moda-feminina',
```

- [ ] **Step 6: Update StorePage.tsx**

Lines 44-45 — remove UNISEX:
```typescript
// Before
  if (genderParam && ['FEMININO', 'MASCULINO', 'UNISEX'].includes(genderParam)) {
    filters.gender = genderParam as 'FEMININO' | 'MASCULINO' | 'UNISEX';
  }

// After
  if (genderParam && ['FEMININO', 'MASCULINO'].includes(genderParam)) {
    filters.gender = genderParam as 'FEMININO' | 'MASCULINO';
  }
```

Lines 929-934 — update client-side gender filter:
```typescript
// Before
    if (filters.gender) {
      if (filters.gender === 'UNISEX') {
        result = result.filter(p => p.gender === 'UNISEX');
      } else {
        result = result.filter(p => p.gender === filters.gender || p.gender === 'UNISEX');
      }
    }

// After
    if (filters.gender) {
      result = result.filter(p => p.genders && p.genders.includes(filters.gender!));
    }
```

- [ ] **Step 7: Update CampaignPage.tsx**

Line 30:
```typescript
// Before
    gender: filters.gender ?? undefined,

// After
    gender: filters.gender ?? undefined,
```

No change needed — this passes the filter value which is already `'FEMININO' | 'MASCULINO' | null`.

- [ ] **Step 8: Commit**

```bash
git add src/components/marketplace/Cards/ProductCard.tsx src/components/search/SearchAutocomplete.tsx src/pages/admin/AdminProductsPage.tsx src/pages/product/ExploreProductsPage.tsx src/pages/product/ProductDetailsPage.tsx src/pages/store/StorePage.tsx
git commit -m "feat(pages): update all product display components for multi-gender"
```

---

## Task 11: Update seller pages (MyProducts, StoreSections)

**Files:**
- Modify: `src/pages/seller/products/list/MyProducts.tsx:25-29`
- Modify: `src/pages/seller/store/sections/StoreSections.tsx:1795-1803,2369-2373`

- [ ] **Step 1: Update MyProducts.tsx gender filter**

Lines 25-29:
```typescript
// Before
const GENDERS = [
  { value: 'UNISEX', label: 'Unissex' },
  { value: 'FEMININO', label: 'Feminino' },
  { value: 'MASCULINO', label: 'Masculino' }
];

// After
const GENDERS = [
  { value: 'FEMININO', label: 'Feminino' },
  { value: 'MASCULINO', label: 'Masculino' }
];
```

- [ ] **Step 2: Update StoreSections.tsx gender filter query**

Lines 1795-1803 — update gender filter to use `contains`:
```typescript
// Before
      // Filtro por gênero (Unissex aparece em Fem e Masc)
      if (genderFilter) {
        if (genderFilter === 'FEMININO') {
          query = query.or('gender.eq.FEMININO,gender.eq.UNISEX');
        } else if (genderFilter === 'MASCULINO') {
          query = query.or('gender.eq.MASCULINO,gender.eq.UNISEX');
        } else {
          query = query.eq('gender', 'UNISEX');
        }
      }

// After
      if (genderFilter) {
        query = query.contains('genders', [genderFilter]);
      }
```

Lines 2369-2373 — remove Unissex option from dropdown:
```typescript
// Before
                    <option value="">Todos os gêneros</option>
                    <option value="FEMININO">Feminino</option>
                    <option value="MASCULINO">Masculino</option>
                    <option value="UNISEX">Unissex</option>

// After
                    <option value="">Todos os gêneros</option>
                    <option value="FEMININO">Feminino</option>
                    <option value="MASCULINO">Masculino</option>
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/seller/products/list/MyProducts.tsx src/pages/seller/store/sections/StoreSections.tsx
git commit -m "feat(seller): remove Unissex from seller product list and store sections"
```

---

## Task 12: Update Nuvemshop import flow

**Files:**
- Modify: `src/components/nuvemshop/NuvemshopImportFlow.tsx:75,367-375`

- [ ] **Step 1: Update gender state and UI**

Line 75 — update state to array:
```typescript
// Before
  const [gender, setGender] = useState<string>('');

// After
  const [selectedGenders, setSelectedGenders] = useState<string[]>([]);
  const [primaryGender, setPrimaryGender] = useState<string>('');
```

Lines 367-375 — replace radio buttons with checkboxes:
```tsx
// Before
            <div className="ns-import-field">
              <label>Genero</label>
              <div className="ns-import-radio-group">
                {['FEMININO', 'MASCULINO', 'UNISEX'].map((g) => (
                  <label key={g} className={`ns-import-radio ${gender === g ? 'ns-import-radio--active' : ''}`}>
                    <input type="radio" name="gender" value={g} checked={gender === g} onChange={() => setGender(g)} />
                    {g === 'FEMININO' ? 'Feminino' : g === 'MASCULINO' ? 'Masculino' : 'Unisex'}
                  </label>
                ))}
              </div>
            </div>

// After
            <div className="ns-import-field">
              <label>Gênero</label>
              <div className="ns-import-radio-group">
                {(['FEMININO', 'MASCULINO'] as const).map((g) => (
                  <label key={g} className={`ns-import-radio ${selectedGenders.includes(g) ? 'ns-import-radio--active' : ''}`}>
                    <input
                      type="checkbox"
                      value={g}
                      checked={selectedGenders.includes(g)}
                      onChange={() => {
                        const isSelected = selectedGenders.includes(g);
                        if (isSelected && selectedGenders.length === 1) return;
                        const newGenders = isSelected
                          ? selectedGenders.filter(x => x !== g)
                          : [...selectedGenders, g];
                        setSelectedGenders(newGenders);
                        if (!primaryGender || !newGenders.includes(primaryGender)) {
                          setPrimaryGender(newGenders[0]);
                        }
                      }}
                    />
                    {g === 'FEMININO' ? 'Feminino' : 'Masculino'}
                  </label>
                ))}
              </div>
            </div>
```

Also update any place in the same file that reads `gender` for the category hook or product data to use `selectedGenders` and `primaryGender`. The `useProductCategories` call (line 92) should use `selectedGenders[0] || null` (categories still use single gender).

- [ ] **Step 2: Commit**

```bash
git add src/components/nuvemshop/NuvemshopImportFlow.tsx
git commit -m "feat(nuvemshop): replace gender radio with multi-select for import flow"
```

---

## Task 13: Update size table modal (keep UNISEX for now)

**Files:**
- Modify: `src/components/product-wizard/CreateSizeTableModal/CreateSizeTableModal.tsx:41`
- Modify: `src/pages/seller/size-tables/SizeTablesManagement.tsx:125,706,870`

Size tables remain with UNISEX support in the database (out of scope). But the wizard passes `gender` to the modal from the product's selected gender. We need to pass a single gender value since size tables still use scalar gender.

- [ ] **Step 1: Update CreateSizeTableModal gender prop**

The prop type at line 41 stays the same (`'FEMININO' | 'MASCULINO' | 'UNISEX'`) because size tables still use the old gender system. When the wizard calls this modal, it should pass `data.primaryGender || 'FEMININO'` instead of `data.gender`.

Find where CreateSizeTableModal is called in the wizard and update the `gender` prop:
```typescript
// Before
gender={data.gender || 'FEMININO'}

// After
gender={data.primaryGender || 'FEMININO'}
```

- [ ] **Step 2: Update SizeTablesManagement.tsx**

Line 125 — keep the UNISEX filter option (size tables still use it):
No change needed.

Line 706 — keep the Unissex option:
No change needed.

Line 870 — keep as is:
No change needed.

Size table management is out of scope for this task.

- [ ] **Step 3: Commit**

```bash
git add src/components/product-wizard/CreateSizeTableModal/CreateSizeTableModal.tsx
git commit -m "feat(wizard): pass primaryGender to size table modal"
```

---

## Task 14: Type check and fix remaining errors

**Files:** Various (any remaining type errors)

- [ ] **Step 1: Run full type check**

```bash
npx tsc --noEmit 2>&1 | head -200
```

- [ ] **Step 2: Fix all remaining type errors**

For each error, update the reference from `gender` to `genders`/`primary_gender` following the patterns established in previous tasks.

- [ ] **Step 3: Run lint**

```bash
npm run lint 2>&1 | head -100
```

- [ ] **Step 4: Fix any lint errors**

- [ ] **Step 5: Build**

```bash
npm run build 2>&1 | tail -30
```

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "fix: resolve all type and lint errors from multi-gender migration"
```

---

## Task 15: Run tests and verify

**Files:** None (verification only)

- [ ] **Step 1: Run existing tests**

```bash
npm run test 2>&1 | tail -50
```

- [ ] **Step 2: Fix any broken tests**

Update test files that reference `gender` field to use `genders`/`primary_gender`.

- [ ] **Step 3: Start dev server and verify**

```bash
npm run dev
```

Verify in browser:
- `/moda-feminina` — shows products with FEMININO in their genders array
- `/moda-masculina` — shows products with MASCULINO in their genders array
- `/moda` — shows all products
- Product creation wizard — shows two checkboxes (Feminino, Masculino)
- Product card links — use primary_gender for URL slug

- [ ] **Step 4: Commit any test fixes**

```bash
git add -A
git commit -m "fix: update tests for multi-gender migration"
```
