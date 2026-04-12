# CSS Modules Migration — Fix & Complete Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the CSS Modules migration so all components are properly scoped without visual or functional regressions, and shared classes live in a global design system file.

**Architecture:** The codebase has ~100 components migrated to `.module.css` with scoped class names (`s['class-name']`). Three categories of issues exist: (1) ~50 shared CSS classes (buttons, modals, forms, badges) are duplicated across module files and used as bare strings by 33+ TSX components — these need extraction to a global `shared.css`; (2) 9 marketplace sub-CSS files use `:global { }` block syntax that esbuild silently drops — these need conversion to plain `.css`; (3) ProductDetailsPage.tsx lost 13 features during migration that must be restored from main.

**Tech Stack:** React 19, TypeScript, Vite (esbuild minifier), CSS Modules, Supabase

**Starting commit:** `567ec5d` (branch `cssmodules`)

---

## Critical Context

### Why `:global { }` blocks don't work
Vite uses esbuild for CSS minification. The `:global { ... }` BLOCK syntax (wrapping multiple rules) is silently dropped during minification. The per-selector form `:global(.class-name)` DOES work. Files that need entirely global CSS should use plain `.css` extension (not `.module.css`).

### Why shared classes break with CSS Modules
On `main`, all CSS was global. Classes like `.btn-primary` defined in `MyProducts.css` were available everywhere. After migration to `.module.css`, these classes became scoped (hashed), but 33+ TSX files still reference them as bare `className="btn-primary"` strings — causing mismatches. Additionally, 19 TSX files reference shared classes via module accessor `s['btn-primary']` — these must be converted to bare strings when the class moves to `shared.css`.

### How to identify which CSS approach to use
- **Component has ONLY its own classes** (no external consumers) → `.module.css` with `s['class']`
- **Component's CSS is used by child/sibling components as bare strings** → classes need to go in `shared.css` (global)
- **File is ENTIRELY global** (like marketplace sub-CSS) → plain `.css`, not `.module.css`

---

## File Structure

### New files to create:
- `src/styles/shared.css` — Global design system with all shared classes (~50 classes)

### Files to convert from `.module.css` to `.css`:
- `src/pages/home/MarketplacePage.module.css` → `MarketplacePage.css`
- `src/pages/home/marketplace/Banners.module.css` → `Banners.css`
- `src/pages/home/marketplace/Categories.module.css` → `Categories.css`
- `src/pages/home/marketplace/SearchResults.module.css` → `SearchResults.css`
- `src/pages/home/marketplace/Sections.module.css` → `Sections.css`
- `src/pages/home/marketplace/Stores.module.css` → `Stores.css`

### Orphaned files to delete (never imported by any TSX, confirmed on both main and cssmodules):
- `src/pages/home/marketplace/Explore.module.css`
- `src/pages/home/marketplace/Header.module.css`
- `src/pages/home/marketplace/HeaderWrapper.module.css`
- `src/pages/home/marketplace/Navigation.module.css`

### Already plain CSS (no changes needed):
- `src/pages/home/marketplace/Products.css` — already correct

### Files to restore from main:
- `src/pages/product/ProductDetailsPage.tsx` + `ProductDetailsPage.css`
- `src/components/product/StickyCTABar/StickyCTABar.tsx` + `StickyCTABar.css`
- `middleware.ts`
- `.gitignore`

### Files to modify:
- `src/styles/index.css` — add `@import './shared.css'`
- `src/pages/home/MarketplacePage.tsx` — change imports to `.css`, use bare classNames
- ~20 `.module.css` files — remove shared class definitions that moved to `shared.css`
- ~19 `.tsx` files — convert `s['shared-class']` to bare `className="shared-class"` for extracted classes

---

## Task 1: Create shared.css design system

**Files:**
- Create: `src/styles/shared.css`
- Modify: `src/styles/index.css`

This is the foundation. Extract ALL classes that are used by multiple components as bare strings into a single global file.

- [ ] **Step 1: Create `src/styles/shared.css` with all shared classes**

For each class, take the canonical definition from the MOST COMPLETE `.module.css` source (typically from `main` branch via `git show main:path/to/file.css`). The categories are:

**Buttons** (canonical source: MyProducts.module.css, ProductWizard.module.css):
`.btn-primary`, `.btn-primary:hover`, `.btn-primary:disabled`,
`.btn-secondary`, `.btn-secondary:hover`, `.btn-secondary:disabled`,
`.btn-outline`, `.btn-outline:hover`,
`.btn-danger`, `.btn-danger:hover`,
`.btn-sm`,
`.btn-link`, `.btn-link:hover`,
`.btn-back`, `.btn-back:hover`

**Modals** (canonical source: OrdersManagement.module.css, MyProducts.module.css):
`.modal-overlay`,
`.modal-content`,
`.modal-header`, `.modal-header h2`,
`.modal-body`,
`.modal-footer`,
`.modal-close`, `.modal-close:hover`,
`.modal-actions`

**Forms** (canonical source: ProductWizard.module.css, SellerSignup styles):
`.form-group`, `.form-group label`,
`.form-label`,
`.form-input`, `.form-input:focus`,
`.form-textarea`, `.form-textarea:focus`,
`.form-error`,
`.form-grid`,
`.form-actions`,
`.error-message`,
`.validation-message`,
`.required`

**Status/Badges** (canonical source: various seller page modules):
`.badge`,
`.status-badge`,
`.spinner` + `@keyframes spin`,
`.loading-spinner`,
`.loading-state`, `.loading-state p`,
`.empty-state`, `.empty-state p`, `.empty-state .empty-icon`

**Layout** (canonical source: App.css, StorePage.module.css):
`.container`,
`.section-title`,
`.section-header`, `.section-header h2`, `.section-header span`

**Wizard Steps** (canonical source: ProductWizard.module.css):
`.step-header`, `.step-header h2`,
`.step-tip`, `.tip-icon`, `.tip-content`,
`.step-description`

**Seller Page Common** (defined identically in 11-20 module files):
`.header-content`,
`.header-title-group`, `.header-title-group h1`, `.header-title-group p`,
`.header-actions`,
`.page-title`,
`.page-subtitle`

**Pricing** (canonical source: MyProducts.module.css):
`.original-price`,
`.sale-price`,
`.regular-price`

NOTE: Use only ONE `@keyframes spin` definition. Both `.spinner` and `.loading-spinner` share the same animation.

- [ ] **Step 2: Import shared.css in `src/styles/index.css`**

Add after existing imports:
```css
@import './shared.css';
```

- [ ] **Step 3: Build and verify shared.css loads**

Run: `npm run build`
Verify: `grep -c "btn-primary" dist/assets/*.css` — should find matches.

- [ ] **Step 4: Commit**

```bash
git add src/styles/shared.css src/styles/index.css
git commit -m "feat(css-modules): create shared design system CSS with global utility classes"
```

---

## Task 2: Convert `s['shared-class']` to bare classNames in TSX files

**Files:**
- Modify: ~19 TSX files that use `s['shared-class']` accessor for classes now in `shared.css`

**CRITICAL:** This must happen BEFORE removing classes from module files (Task 3). Otherwise `s['btn-primary']` returns `undefined` and elements lose all styling.

The shared classes to convert are all classes from Task 1. For each TSX file, change patterns like:
- `className={s['btn-primary']}` → `className="btn-primary"`
- `className={\`${s['modal-overlay']}\`}` → `className="modal-overlay"`
- `className={\`${s['some-specific-class']} ${s['btn-primary']}\`}` → `className={\`${s['some-specific-class']} btn-primary\`}`

The COMPONENT-SPECIFIC classes stay as `s['class-name']` — only the shared classes change.

- [ ] **Step 1: Create a conversion helper script**

Write a bash script that, for a given shared class name, finds all TSX files using `s['class-name']` and converts to bare string. Use carefully crafted `sed` patterns. Test on one file before running on all.

The list of shared class names to convert (exhaustive):
`btn-primary`, `btn-secondary`, `btn-outline`, `btn-danger`, `btn-sm`, `btn-link`, `btn-back`,
`modal-overlay`, `modal-content`, `modal-header`, `modal-body`, `modal-footer`, `modal-close`, `modal-actions`,
`form-group`, `form-label`, `form-input`, `form-textarea`, `form-error`, `form-grid`, `form-actions`, `error-message`, `validation-message`, `required`,
`badge`, `status-badge`, `spinner`, `loading-spinner`, `loading-state`, `empty-state`,
`container`, `section-title`, `section-header`,
`step-header`, `step-tip`, `tip-icon`, `tip-content`, `step-description`,
`header-content`, `header-title-group`, `header-actions`, `page-title`, `page-subtitle`,
`original-price`, `sale-price`, `regular-price`

- [ ] **Step 2: Apply conversion to all 19 affected TSX files**

Known affected files (verify each):
- `src/pages/seller/products/list/MyProducts.tsx` (21 occurrences)
- `src/pages/seller/store/sections/StoreSections.tsx` (25 occurrences)
- `src/pages/seller/size-tables/SizeTablesManagement.tsx` (14 occurrences)
- `src/pages/auth/seller/signup/SignupPage.tsx`
- `src/components/auth/UserSignupForm/UserSignupForm.tsx`
- `src/components/auth/LoginForm/LoginForm.tsx`
- `src/pages/auth/user/VerifyEmailPage.tsx`
- `src/pages/store/StorePage.tsx`
- `src/pages/user/support/UserSupportTickets.tsx`
- `src/pages/user/support/UserSupport.tsx`
- `src/pages/seller/orders/OrdersManagement.tsx`
- `src/pages/seller/reviews/ProductReviews.tsx`
- `src/pages/seller/support/SellerSupportTickets.tsx`
- `src/components/layout/SellerLayout/SellerLayout.tsx`
- `src/components/store/StoreReviewsModal.tsx`
- `src/components/checkout/CheckoutPaymentStep.tsx`
- `src/pages/user/addresses/UserAddresses.tsx`
- `src/pages/user/orders/UserOrderStatus.tsx`
- `src/pages/seller/dashboard/SellerDashboard.tsx`

- [ ] **Step 3: Check if any TSX file now has an unused `s` import**

After converting shared classes, some TSX files may no longer use the `s` module import at all (if they ONLY had shared classes). Remove unused imports to avoid lint errors:
```bash
npm run lint 2>&1 | grep "is defined but never used"
```

- [ ] **Step 4: Build and verify**

Run: `npm run build`
Expected: Clean build, no errors. No TypeScript errors about unused imports.

- [ ] **Step 5: Commit**

```bash
git add src/pages/seller src/pages/auth src/pages/user src/pages/store src/components/auth src/components/layout src/components/store src/components/checkout
git commit -m "refactor(css-modules): convert shared class module accessors to bare classNames"
```

---

## Task 3: Remove shared class duplicates from module files

**Files:**
- Modify: ~20+ `.module.css` files (remove class definitions that now live in `shared.css`)

Now that TSX files use bare strings for shared classes (Task 2), the scoped definitions in module files are either unused or causing specificity conflicts. Remove them.

- [ ] **Step 1: Remove shared button classes from module files**

Remove `.btn-primary`, `.btn-secondary`, `.btn-outline`, `.btn-danger`, `.btn-sm`, `.btn-link`, `.btn-back` (and their `:hover`/`:disabled` states) from ALL `.module.css` files where they are defined.

Files to clean (buttons): MyProducts.module.css, ProductWizard.module.css, SellerSignup.module.css, StoreSections.module.css, CheckoutPaymentStep.module.css, SizeTablesManagement.module.css, SellerSupportTickets.module.css, UserAddresses.module.css, UserOrderStatus.module.css, ImageUploadStep.module.css, StorePage.module.css

- [ ] **Step 2: Remove shared modal classes from module files**

Remove `.modal-overlay`, `.modal-content`, `.modal-header`, `.modal-body`, `.modal-footer`, `.modal-close`, `.modal-actions` from ALL `.module.css` files.

- [ ] **Step 3: Remove shared form/status/layout/wizard/seller-header/pricing classes from module files**

Remove all remaining shared classes listed in Task 1 from their duplicate module definitions.

- [ ] **Step 4: Verify zero overlap between shared.css and module files**

Run a verification script:
```bash
# Extract class names from shared.css
grep -oP '^\.\K[a-zA-Z_-]+' src/styles/shared.css | sort -u > /tmp/shared-classes.txt

# Check each module file for overlap
for f in $(find src -name "*.module.css"); do
  for cls in $(cat /tmp/shared-classes.txt); do
    if grep -q "^\.$cls\b" "$f" 2>/dev/null; then
      echo "OVERLAP: $cls still in $f"
    fi
  done
done
```
Expected: No output (zero overlaps).

- [ ] **Step 5: Build and verify**

Run: `npm run build`
Expected: Clean build, no errors.

- [ ] **Step 6: Commit**

```bash
git add src/**/*.module.css
git commit -m "refactor(css-modules): remove shared class duplicates from component modules"
```

---

## Task 4: Fix marketplace sub-CSS files (`:global { }` block issue)

**Files:**
- Convert 6 files from `.module.css` to `.css` (remove `:global { }` wrapper)
- Delete 4 orphaned files
- Convert `MarketplacePage.module.css` to `MarketplacePage.css`
- Modify: `src/pages/home/MarketplacePage.tsx`

- [ ] **Step 1: Convert 6 active marketplace sub-CSS files**

For each file, remove the `:global {` line at the top and the matching `}` at the bottom, then rename from `.module.css` to `.css`:
- `Banners.module.css` → `Banners.css`
- `Categories.module.css` → `Categories.css`
- `SearchResults.module.css` → `SearchResults.css`
- `Sections.module.css` → `Sections.css`
- `Stores.module.css` → `Stores.css`

NOTE: `Products.css` is already plain CSS — no change needed.

- [ ] **Step 2: Delete 4 orphaned marketplace sub-CSS files**

These files are never imported by any TSX file (confirmed on both main and cssmodules):
```bash
rm src/pages/home/marketplace/Explore.module.css
rm src/pages/home/marketplace/Header.module.css
rm src/pages/home/marketplace/HeaderWrapper.module.css
rm src/pages/home/marketplace/Navigation.module.css
```

- [ ] **Step 3: Convert MarketplacePage.module.css to plain CSS**

Restore from main (original global CSS without `:global` wrappers):
```bash
git show main:src/pages/home/MarketplacePage.css > src/pages/home/MarketplacePage.css
rm src/pages/home/MarketplacePage.module.css
```

- [ ] **Step 4: Update MarketplacePage.tsx imports and classNames**

Change imports:
```tsx
// Before
import s from './MarketplacePage.module.css';
import './marketplace/Banners.module.css';
import './marketplace/Sections.module.css';
import './marketplace/Stores.module.css';
import './marketplace/SearchResults.module.css';
import './marketplace/Categories.module.css';

// After
import './MarketplacePage.css';
import './marketplace/Banners.css';
import './marketplace/Sections.css';
import './marketplace/Products.css';
import './marketplace/Stores.css';
import './marketplace/SearchResults.css';
import './marketplace/Categories.css';
```

Change classNames:
```tsx
// Before
<div className={s['marketplace-page']}>
<main className={s['marketplace-main']}>

// After
<div className="marketplace-page">
<main className="marketplace-main">
```

- [ ] **Step 5: Build and verify marketplace styles render**

Run: `npm run build`
Verify: `grep -c "marketplace-page" dist/assets/*.css` — must find matches (> 0).

- [ ] **Step 6: Commit**

```bash
git add src/pages/home/MarketplacePage.tsx src/pages/home/MarketplacePage.css src/pages/home/marketplace/
git commit -m "fix(css-modules): convert marketplace CSS from broken :global blocks to plain .css"
```

---

## Task 5: Restore ProductDetailsPage features from main

**Files:**
- Restore: `src/pages/product/ProductDetailsPage.tsx` + `ProductDetailsPage.css`
- Restore: `src/components/product/StickyCTABar/StickyCTABar.tsx`
- Convert: `StickyCTABar.module.css` → `StickyCTABar.css`

13 features were removed from ProductDetailsPage.tsx during migration. Since this component uses plain `.css` (not module), the safest fix is to restore TSX and CSS from main.

- [ ] **Step 1: Restore ProductDetailsPage from main**

```bash
git checkout main -- src/pages/product/ProductDetailsPage.tsx
git checkout main -- src/pages/product/ProductDetailsPage.css
```

Restores: share button, low stock badge, size validation, cart toast, buy flow, filled stars, free shipping badge, skeleton loader, out-of-stock tooltip, StickyCTABar props.

- [ ] **Step 2: Restore StickyCTABar from main**

```bash
git checkout main -- src/components/product/StickyCTABar/StickyCTABar.tsx
git checkout main -- src/components/product/StickyCTABar/StickyCTABar.css
rm src/components/product/StickyCTABar/StickyCTABar.module.css 2>/dev/null
```

- [ ] **Step 3: Build and verify**

Run: `npm run build`
Verify: `grep -c "low-stock-badge\|product-share-menu\|cart-toast\|shipping-free-badge" dist/assets/*.css` — all should appear.

- [ ] **Step 4: Commit**

```bash
git add src/pages/product/ProductDetailsPage.tsx src/pages/product/ProductDetailsPage.css src/components/product/StickyCTABar/
git commit -m "fix(css-modules): restore ProductDetailsPage features from main (share, low-stock, toast, etc.)"
```

---

## Task 6: Fix middleware, .gitignore, and other review issues

**Files:**
- Restore: `middleware.ts`, `.gitignore`
- Untrack: `.vercel/`
- Restore: `src/pages/__tests__/ExploreProductsPage.isFilterActive.test.ts`
- Fix: emojis in `src/utils/email/EmailService.ts`

- [ ] **Step 1: Restore middleware and .gitignore from main**

```bash
git checkout main -- middleware.ts .gitignore
```

- [ ] **Step 2: Untrack .vercel directory**

```bash
git rm -r --cached .vercel 2>/dev/null
```

- [ ] **Step 3: Restore deleted test file**

```bash
git checkout main -- src/pages/__tests__/ExploreProductsPage.isFilterActive.test.ts
```

- [ ] **Step 4: Remove emojis from EmailService.ts**

Replace emoji prefixes with plain text:
- `📧 [EmailService]` → `[EmailService]`
- `❌ [EmailService]` → `[EmailService] ERROR:`
- `⚠️ [EmailService]` → `[EmailService] WARN:`

- [ ] **Step 5: Build, lint, test**

```bash
npm run build
npm run lint 2>&1 | head -20
npm run test
```
Expected: All pass.

- [ ] **Step 6: Commit**

```bash
git add middleware.ts .gitignore src/pages/__tests__/ExploreProductsPage.isFilterActive.test.ts src/utils/email/EmailService.ts
git commit -m "fix: restore middleware OG tags, gitignore, test file, remove emojis from logs"
```

---

## Task 7: Verify CSS values match main (systematic)

**Files:** All `.module.css` and `.css` files

During the original migration, some CSS property VALUES were altered. This task systematically verifies and restores all values.

- [ ] **Step 1: Run systematic diff for ALL CSS files**

```bash
for f in $(find src -name "*.module.css" -o -name "*.css" | grep -v node_modules | grep -v styles/); do
  main_path=$(echo "$f" | sed 's/\.module\.css$/.css/')
  main_path_alt=$(echo "$f")

  # Try original .css path on main
  diff_count=$(diff <(git show "main:$main_path" 2>/dev/null | tr -d '\r') <(tr -d '\r' < "$f") 2>/dev/null | grep "^[<>]" | wc -l)

  if [ "$diff_count" -gt 2 ]; then
    echo "DIFF ($diff_count lines): $f vs main:$main_path"
  fi
done
```

- [ ] **Step 2: For each file with value differences, compare and fix**

Known files with altered values (from previous analysis):
- `MarketplaceNavigation.module.css` — padding, height, font-size, font-weight, colors changed
- `ExploreProductsPage.module.css` — margins, grid-template-columns, banner heights changed
- `Banners.css` — aspect-ratios changed, skeleton animation removed

For each: restore exact property values from main. Only change values, not class names or scoping.

- [ ] **Step 3: Build and commit**

```bash
npm run build
git add src/**/*.module.css src/**/*.css
git commit -m "fix(css-modules): restore CSS property values to match main exactly"
```

---

## Task 8: Final verification and cleanup

- [ ] **Step 1: Full build**

```bash
npm run build
```
Expected: Clean build, zero errors, zero CSS syntax warnings.

- [ ] **Step 2: Run tests**

```bash
npm run test
```
Expected: All tests pass.

- [ ] **Step 3: Verify key CSS classes in build output**

```bash
for cls in "marketplace-page" "marketplace-section" "products-scroll" "product-details-page" \
  "low-stock-badge" "product-share-menu" "cart-toast" "shipping-free-badge" \
  "sticky-cta-bar" "explore-filters-sidebar" "admin-breadcrumb" "ct-payment" \
  "btn-primary" "modal-overlay" "form-group" "loading-spinner" "empty-state" "badge"; do
  count=0
  for f in dist/assets/*.css; do c=$(grep -c "$cls" "$f" 2>/dev/null); count=$((count+c)); done
  echo "  $cls: $count"
done
```
Expected: ALL classes have count >= 1.

- [ ] **Step 4: Check no orphaned files exist**

```bash
find src -name "*.global.css"
# Expected: No results

find src -name "*.module.css" | wc -l
# Expected: ~90-100 files (legitimate CSS Modules)

# Verify no .module.css files still have :global { } blocks
grep -rl "^:global {" src --include="*.module.css"
# Expected: No results
```

- [ ] **Step 5: Verify zero overlap between shared.css and module files**

```bash
grep -oP '^\.\K[a-zA-Z_-]+' src/styles/shared.css | sort -u | while read cls; do
  matches=$(grep -rl "^\.$cls\b" src --include="*.module.css" 2>/dev/null | wc -l)
  if [ "$matches" -gt 0 ]; then echo "OVERLAP: .$cls in $matches module files"; fi
done
```
Expected: No output.

- [ ] **Step 6: Visual check in browser**

Open dev server (`npm run dev`) and verify:
1. **Homepage** — banner carousel, product grid, store cards, categories, section titles
2. **Product page** — image gallery, share button, low stock badge, size validation, cart toast, buy flow, accordion, skeleton loading
3. **Explore products** — sidebar filters, search field, product grid
4. **Cart drawer** — empty state button styled, "Vistos Recentemente"
5. **Checkout** — all steps render correctly
6. **Seller dashboard** — analytics, orders, products list, coupons
7. **Seller product wizard** — all steps (category, gender, basic info, size, color, stock, quality, shipping, preview)
8. **User area** — orders, addresses, personal data, support

- [ ] **Step 7: Final diff review**

```bash
git diff main --stat
```
Verify only expected changes: CSS organization + email templates + supabase functions + config changes. No unexpected TSX/CSS modifications.

- [ ] **Step 8: Commit any remaining fixes**
