# CSS Modules Migration Fix Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all CSS Modules migration bugs that cause broken layouts, missing styles, and responsiveness regressions across the app.

**Architecture:** The migration moved plain `.css` to `.module.css` files but left many `className="..."` bare strings that no longer match hashed selectors. Fixes fall into three patterns: (A) wrapping global class references in module CSS with `:global()`, (B) converting bare `className="x"` to `className={s['x']}`, and (C) adding missing class definitions. Each task group has a dedicated test file that renders the component and asserts the correct classes are present in the DOM.

**Tech Stack:** React 19, Vitest, React Testing Library, CSS Modules (Vite)

**Testing strategy:** Vite's default CSS Modules behavior in test mode (jsdom) returns an object where `styles['my-class']` resolves to the string `_my-class_hash`. In tests we use `container.querySelector` and `element.className` checks to verify that module classes are applied (they'll contain the class name substring) vs bare global classes. We also verify elements render at all (no crashes from the fixes).

**Important:** `src/styles/shared.css` is loaded globally and defines: `btn-back`, `header-content`, `header-title-group`, `header-actions`, `loading-state`, `loading-spinner`, `empty-state`, `section-title`, `form-group`, `form-label`, `form-input`, `form-actions`, `error-message`, `status-badge`, `modal-overlay`, `modal-content`, `modal-header`, `modal-body`, `modal-close`, `modal-footer`, `step-description`, `btn-primary`, `btn-secondary`, `btn-outline`, `btn-danger`, `review-form-modal-overlay`, `review-form-modal-content`, `review-form-btn`. These are intentionally global and bare `className="x"` for these is **correct**. The bugs are in `.module.css` selectors that reference these global classes WITHOUT `:global()`.

---

## Task 1: AdminLayout — Fix bare className on NavLinks

**Files:**
- Modify: `src/components/layout/AdminLayout/AdminLayout.tsx:78,85,92`
- Test: `src/pages/__tests__/admin/AdminLayout.cssmodules.test.tsx` (create)

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@hooks/admin', () => ({
  useAdminSiteAccess: () => ({
    checkAccess: vi.fn().mockResolvedValue(true),
    loading: false,
  }),
}));

vi.mock('@contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', email: 'admin@test.com' },
    profile: { role: 'admin' },
    loading: false,
  }),
}));

vi.mock('react-icons/fi', () => ({
  FiHome: () => <span data-testid="icon-home" />,
  FiBox: () => <span data-testid="icon-box" />,
  FiDollarSign: () => <span data-testid="icon-dollar" />,
  FiUsers: () => <span data-testid="icon-users" />,
  FiUser: () => <span data-testid="icon-user" />,
  FiTag: () => <span data-testid="icon-tag" />,
}));

vi.mock('react-helmet-async', () => ({
  Helmet: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { AdminLayout } from '@components/layout/AdminLayout/AdminLayout';

describe('AdminLayout CSS Modules', () => {
  it('all sidebar NavLinks use module class names (not bare strings)', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/admin']}>
        <AdminLayout />
      </MemoryRouter>
    );

    const links = container.querySelectorAll('a[href]');
    const sidebarLinks = Array.from(links).filter(
      (a) => a.closest('aside') || a.closest('nav')
    );

    // Every sidebar link should have a hashed className (contains 'admin-sidebar-link')
    // CSS Modules in Vite test mode produce class names like '_admin-sidebar-link_xxxxx'
    sidebarLinks.forEach((link) => {
      expect(link.className).toContain('admin-sidebar-link');
      // Should NOT be the exact bare string (must have module hash prefix/suffix)
      expect(link.className).not.toBe('admin-sidebar-link');
      expect(link.className).not.toBe('admin-sidebar-link active');
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/pages/__tests__/admin/AdminLayout.cssmodules.test.tsx`
Expected: FAIL — the 3 NavLinks at lines 78, 85, 92 use bare `"admin-sidebar-link"` strings.

- [ ] **Step 3: Fix AdminLayout.tsx — convert bare classNames to module accessors**

In `src/components/layout/AdminLayout/AdminLayout.tsx`, change lines 78, 85, 92 from:

```tsx
className={({ isActive }) => `admin-sidebar-link${isActive ? ' active' : ''}`}
```

to:

```tsx
className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
```

Apply this change to all three NavLinks (Vendedores line 78, Usuarios line 85, Cupons line 92).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/pages/__tests__/admin/AdminLayout.cssmodules.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/layout/AdminLayout/AdminLayout.tsx src/pages/__tests__/admin/AdminLayout.cssmodules.test.tsx
git commit -m "fix(admin): convert bare className to module accessor on sidebar NavLinks"
```

---

## Task 2: Module CSS — Add `:global()` wrappers for shared.css classes

This is the most widespread issue. Module CSS files reference global classes (from `shared.css`) without `:global()`, making those selectors dead code.

**Files:**
- Modify: Listed per subtask below
- Test: `src/pages/__tests__/css-modules-global-selectors.test.ts` (create)

- [ ] **Step 1: Write the test that validates `:global()` usage**

This test reads `.module.css` files and checks that known global class names are wrapped in `:global()` when used inside selectors.

```ts
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

// Classes defined in shared.css that MUST use :global() inside .module.css
const GLOBAL_CLASSES = [
  'btn-primary', 'btn-secondary', 'btn-danger', 'btn-outline', 'btn-back', 'btn-sm', 'btn-link',
  'form-group', 'form-label', 'form-input', 'form-textarea', 'form-actions', 'form-error',
  'error-message', 'validation-message', 'required',
  'modal-overlay', 'modal-content', 'modal-header', 'modal-body', 'modal-footer', 'modal-close',
  'loading-state', 'loading-spinner', 'empty-state', 'spinner',
  'status-badge', 'badge',
  'section-header', 'section-title', 'page-title', 'page-subtitle',
  'header-content', 'header-title-group', 'header-actions',
  'step-description',
  'review-form-modal-overlay', 'review-form-modal-content', 'review-form-btn',
  'analytics-section',
  'terms-checkbox-group',
];

// Build regex: match .class-name NOT inside :global()
// Looks for selectors like `.loading-spinner` that aren't preceded by `:global(`
function findBareGlobalRefs(cssContent: string, globalClasses: string[]): string[] {
  const issues: string[] = [];
  const lines = cssContent.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Skip comments
    if (line.trim().startsWith('/*') || line.trim().startsWith('*') || line.trim().startsWith('//')) continue;
    // Skip lines that are inside @keyframes
    if (line.trim().startsWith('@keyframes')) continue;

    for (const cls of globalClasses) {
      // Match .class-name that is NOT inside :global(...)
      const escapedCls = cls.replace(/-/g, '\\-');
      const barePattern = new RegExp(`(?<!:global\\()\\.(${escapedCls})(?=[\\s.,:{)\\[>~+])`, 'g');
      const globalPattern = new RegExp(`:global\\(\\.${escapedCls}\\)`, 'g');

      const bareMatches = line.match(barePattern);
      const globalMatches = line.match(globalPattern);

      if (bareMatches && !globalMatches) {
        // Double check it's not in the left side of a class definition (standalone rule)
        // Only flag if there's a parent selector (descendant/compound)
        const trimmed = line.trim();
        if (trimmed.startsWith(`.${cls}`) && !trimmed.includes(' .') && !trimmed.includes('.')) {
          // This is a standalone rule for a local class that happens to share a name — skip
          continue;
        }
        issues.push(`Line ${i + 1}: bare .${cls} — needs :global(.${cls})`);
      }
    }
  }
  return issues;
}

describe('CSS Modules :global() compliance', () => {
  const moduleCssFiles = glob.sync('src/**/*.module.css');

  moduleCssFiles.forEach((filePath) => {
    it(`${filePath} wraps shared.css classes in :global()`, () => {
      const content = fs.readFileSync(path.resolve(filePath), 'utf-8');
      const issues = findBareGlobalRefs(content, GLOBAL_CLASSES);

      if (issues.length > 0) {
        const message = `Found bare global class references in ${filePath}:\n${issues.join('\n')}`;
        expect(issues, message).toHaveLength(0);
      }
    });
  });
});
```

- [ ] **Step 2: Run test to see which files fail**

Run: `npx vitest run src/pages/__tests__/css-modules-global-selectors.test.ts`
Expected: FAIL on multiple files. Note the exact files and line numbers.

- [ ] **Step 3: Fix — Add `:global()` to all module CSS files**

For each failing file, wrap the global class reference in `:global()`. The pattern is always the same:

**Before:** `.parent-module-class .loading-spinner { ... }`
**After:** `.parent-module-class :global(.loading-spinner) { ... }`

**Before:** `.parent-module-class .btn-primary { ... }`
**After:** `.parent-module-class :global(.btn-primary) { ... }`

**Before:** `.parent-module-class .form-group input.error { ... }`
**After:** `.parent-module-class :global(.form-group) input.error { ... }`

Files to fix (from audit):

| File | Classes needing `:global()` |
|---|---|
| `src/components/layout/SellerLayout/SellerLayout.module.css:104` | `.loading-spinner` |
| `src/components/store/StoreReviewsModal.module.css:108` | `.loading-spinner` |
| `src/components/auth/LoginForm/LoginForm.module.css:5-51` | `.form-group`, `.error-message`, `.general-error` (within `.login-form` descendants) |
| `src/components/auth/SellerSignupForm/SellerSignupForm.module.css:57-100` | `.form-group`, `.error-message`, `.error` (within `.seller-signup-form` descendants) |
| `src/components/auth/UserSignupForm/UserSignupForm.module.css:41-81` | `.form-group`, `.error-message`, `.error` (within `.user-signup-form` descendants) |
| `src/pages/auth/login/LoginPage.module.css:71-82` | `.login-form`, `.login-button` (cross-component — use `:global()`) |
| `src/components/auth/LoginModal/LoginModal.module.css:73-84` | `.login-form`, `.login-button` (cross-component — use `:global()`) |
| `src/pages/auth/seller/signup/styles/SellerSignup.module.css:206,283-289` | `.form-group`, `.btn-secondary` |
| `src/pages/seller/products/wizard/PreviewStep.module.css:237-254` | `.btn-secondary`, `.btn-primary` |
| `src/pages/seller/products/wizard/steps/ImageUploadStep.module.css:311-316` | `.btn-secondary` |
| `src/pages/seller/inventory/InventoryManagement.module.css:468-480` | `.status-badge` |
| `src/pages/seller/products/list/MyProducts.module.css:1354-1606` | `.status-badge`, `.btn-secondary`, `.btn-outline` |
| `src/pages/store/StorePage.module.css:1903` | `.section-header` |
| `src/pages/user/support/UserSupport.module.css:533-598` | `.empty-state`, `.btn-primary`, `.loading-spinner`, `.section-title` |
| `src/pages/user/support/UserSupportTickets.module.css:34,403-475` | `.btn-back`, `.empty-state`, `.btn-primary`, `.loading-spinner` |
| `src/pages/user/support/UserNewTicket.module.css` | `.form-group`, `.error-message`, `.form-actions` |
| `src/pages/seller/support/SellerSupport.module.css` | `.empty-state`, `.btn-primary`, `.loading-spinner` (if these exist as descendant selectors) |
| `src/pages/seller/support/SellerSupportTickets.module.css` | `.empty-state`, `.btn-primary`, `.loading-spinner` (if these exist as descendant selectors) |
| `src/pages/seller/store/sections/StoreSections.module.css:1078-1595` | `.modal-content`, `.btn-primary` |

- [ ] **Step 4: Run test again to verify all pass**

Run: `npx vitest run src/pages/__tests__/css-modules-global-selectors.test.ts`
Expected: PASS on all `.module.css` files.

- [ ] **Step 5: Run full test suite to check nothing is broken**

Run: `npx vitest run`
Expected: All existing tests still pass.

- [ ] **Step 6: Commit**

```bash
git add src/**/*.module.css src/pages/__tests__/css-modules-global-selectors.test.ts
git commit -m "fix(css-modules): add :global() wrappers for shared.css class refs in all module CSS"
```

---

## Task 3: ProductReviews — Add missing `.star` and `.filled` class definitions

**Files:**
- Modify: `src/components/product/ProductReviews/ProductReviews.module.css`
- Modify: `src/components/product/ProductReviews/ProductReviews.tsx`
- Modify: `src/components/product/ProductReviews/ReviewCard.tsx`
- Modify: `src/pages/seller/reviews/ProductReviews.tsx`
- Test: `src/components/product/ProductReviews/__tests__/star-rating.test.tsx` (create)

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect } from 'vitest';
import s from '../ProductReviews.module.css';

describe('ProductReviews star rating CSS classes', () => {
  it('exports a .star class from module CSS', () => {
    expect(s.star).toBeDefined();
    expect(s.star).not.toBe('');
  });

  it('exports a .filled class from module CSS', () => {
    expect(s.filled).toBeDefined();
    expect(s.filled).not.toBe('');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/product/ProductReviews/__tests__/star-rating.test.tsx`
Expected: FAIL — `.star` and `.filled` not exported from the module CSS.

- [ ] **Step 3: Add `.star` and `.filled` to ProductReviews.module.css**

Add at the end of `src/components/product/ProductReviews/ProductReviews.module.css`:

```css
/* Star rating */
.star {
  font-size: 1.25rem;
  color: #d1d5db;
  cursor: default;
  transition: color 0.15s ease;
}

.star.filled {
  color: #f59e0b;
}
```

- [ ] **Step 4: Fix TSX files to use module accessor for star classes**

In `src/components/product/ProductReviews/ProductReviews.tsx`, find any bare `className="star"` or `className="star filled"` and replace with `className={s.star}` / `className={\`${s.star} ${s.filled}\`}`.

In `src/components/product/ProductReviews/ReviewCard.tsx`, same fix.

In `src/pages/seller/reviews/ProductReviews.tsx` line 137, change:
```tsx
className={i < rating ? 'star filled' : 'star'}
```
to:
```tsx
className={i < rating ? `${s.star} ${s.filled}` : s.star}
```
(This file imports `s` from its own module CSS — the `.star` and `.filled` classes need to be added there too, OR this component should import from the shared ProductReviews module. Check which approach is cleaner.)

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/components/product/ProductReviews/__tests__/star-rating.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/product/ProductReviews/ src/pages/seller/reviews/ProductReviews.tsx
git commit -m "fix(reviews): add star/filled CSS classes and use module accessors"
```

---

## Task 4: ExploreProductsPage — Fix sidebar bare className

**Files:**
- Modify: `src/pages/product/ExploreProductsPage.tsx` (around line 271)
- Test: `src/pages/__tests__/ExploreProductsPage.sidebar.test.tsx` (create)

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect } from 'vitest';
import s from '@pages/product/ExploreProductsPage.module.css';

describe('ExploreProductsPage CSS module exports', () => {
  it('exports explore-filters-sidebar class', () => {
    expect(s['explore-filters-sidebar']).toBeDefined();
  });
});
```

Separately, check the TSX to confirm which line uses the bare string.

- [ ] **Step 2: Fix ExploreProductsPage.tsx — use module accessor for sidebar class**

In `src/pages/product/ExploreProductsPage.tsx`, find the bare `className` containing `explore-filters-sidebar` and replace with the module accessor:

**Before:**
```tsx
className={`explore-filters-sidebar${isCollapsed ? ' explore-filters-sidebar--collapsed' : ''}`}
```

**After:**
```tsx
className={`${s['explore-filters-sidebar']}${isCollapsed ? ' explore-filters-sidebar--collapsed' : ''}`}
```

Note: `explore-filters-sidebar--collapsed` is defined as `:global(.explore-filters-sidebar--collapsed)` in the module CSS, so it remains a bare string. Only the base class needs the module accessor.

- [ ] **Step 3: Run test and full suite**

Run: `npx vitest run src/pages/__tests__/ExploreProductsPage.sidebar.test.tsx`
Expected: PASS

Run: `npx vitest run`
Expected: All tests pass

- [ ] **Step 4: Commit**

```bash
git add src/pages/product/ExploreProductsPage.tsx src/pages/__tests__/ExploreProductsPage.sidebar.test.tsx
git commit -m "fix(explore): use module accessor for filters sidebar className"
```

---

## Task 5: Missing `@keyframes spin` in module CSS files

**Files:**
- Modify: `src/pages/store/ExploreStoresPage.module.css`
- Modify: `src/components/store/StoreReviewsModal.module.css`
- Test: `src/pages/__tests__/css-modules-keyframes.test.ts` (create)

- [ ] **Step 1: Write the test**

```ts
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

describe('CSS Modules @keyframes consistency', () => {
  const moduleCssFiles = glob.sync('src/**/*.module.css');

  moduleCssFiles.forEach((filePath) => {
    it(`${filePath} defines @keyframes for every animation used`, () => {
      const content = fs.readFileSync(path.resolve(filePath), 'utf-8');

      // Find all animation references
      const animationRefs = content.match(/animation:\s*([a-zA-Z_-]+)/g) || [];
      const animationNames = animationRefs.map((m) => m.replace(/animation:\s*/, ''));

      // Find all @keyframes definitions
      const keyframeDefs = content.match(/@keyframes\s+([a-zA-Z_-]+)/g) || [];
      const definedNames = keyframeDefs.map((m) => m.replace(/@keyframes\s+/, ''));

      for (const name of animationNames) {
        // CSS Modules scopes @keyframes locally, so it must be defined in the same file
        // unless it's wrapped in :global()
        const isGlobalAnimation = content.includes(`:global(${name})`);
        if (!isGlobalAnimation) {
          expect(definedNames, `Missing @keyframes ${name} in ${filePath}`).toContain(name);
        }
      }
    });
  });
});
```

- [ ] **Step 2: Run test to verify failures**

Run: `npx vitest run src/pages/__tests__/css-modules-keyframes.test.ts`
Expected: FAIL on ExploreStoresPage.module.css and StoreReviewsModal.module.css

- [ ] **Step 3: Add `@keyframes spin` to each failing file**

Add to the end of each failing `.module.css` file:

```css
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
```

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run src/pages/__tests__/css-modules-keyframes.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/pages/store/ExploreStoresPage.module.css src/components/store/StoreReviewsModal.module.css src/pages/__tests__/css-modules-keyframes.test.ts
git commit -m "fix(css-modules): add missing @keyframes spin to module CSS files"
```

---

## Task 6: UserSupport.module.css — Fix broken mobile responsive media queries

**Files:**
- Modify: `src/pages/user/support/UserSupport.module.css` (lines 970-1008)
- Test: `src/pages/__tests__/css-modules-responsive-selectors.test.ts` (create)

- [ ] **Step 1: Write the test**

```ts
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

/**
 * In CSS Modules, a class used inside a @media query is hashed independently.
 * If the base style uses `.parent .child` but the @media override uses just `.child`,
 * the override references a DIFFERENT hash and won't apply.
 *
 * This test checks that @media overrides use the same selector structure as the base rules.
 */
describe('UserSupport.module.css responsive selectors', () => {
  const filePath = 'src/pages/user/support/UserSupport.module.css';
  const content = fs.readFileSync(path.resolve(filePath), 'utf-8');

  // Classes that are defined as `.user-support .child` in base but bare `.child` in @media
  const childClasses = [
    'ticket-detail-header',
    'ticket-detail-content',
    'ticket-header-info',
    'ticket-actions',
    'btn-resolved',
    'btn-delete',
    'user-message',
    'support-message',
    'new-message-form',
    'btn-send',
  ];

  childClasses.forEach((cls) => {
    it(`@media override for .${cls} uses .user-support parent or :global()`, () => {
      // Find the class in @media blocks
      const mediaBlockRegex = /@media[^{]*\{([\s\S]*?\})\s*\}/g;
      let match;
      let foundBareInMedia = false;

      while ((match = mediaBlockRegex.exec(content)) !== null) {
        const mediaContent = match[1];
        const escapedCls = cls.replace(/-/g, '\\-');
        // Check for bare .child without .user-support parent
        const bareRegex = new RegExp(`^\\s*\\.${escapedCls}\\s*[{,]`, 'm');
        const parentRegex = new RegExp(`\\.user-support.*\\.${escapedCls}`, 'm');

        if (bareRegex.test(mediaContent) && !parentRegex.test(mediaContent)) {
          foundBareInMedia = true;
        }
      }

      expect(foundBareInMedia, `.${cls} used bare in @media — hash won't match base style`).toBe(false);
    });
  });
});
```

- [ ] **Step 2: Run test to verify failures**

Run: `npx vitest run src/pages/__tests__/css-modules-responsive-selectors.test.ts`
Expected: FAIL on multiple child classes.

- [ ] **Step 3: Fix UserSupport.module.css — add `.user-support` parent to media query selectors**

In `src/pages/user/support/UserSupport.module.css`, inside the `@media (max-width: 768px)` block around lines 970-1008, prefix each bare selector with `.user-support`:

**Before:**
```css
@media (max-width: 768px) {
  .ticket-detail-header { ... }
  .ticket-detail-content { ... }
  .user-message { ... }
}
```

**After:**
```css
@media (max-width: 768px) {
  .user-support .ticket-detail-header { ... }
  .user-support .ticket-detail-content { ... }
  .user-support .user-message { ... }
}
```

Apply to ALL bare selectors in that media block.

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run src/pages/__tests__/css-modules-responsive-selectors.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/pages/user/support/UserSupport.module.css src/pages/__tests__/css-modules-responsive-selectors.test.ts
git commit -m "fix(css-modules): add parent selector to mobile media queries in UserSupport"
```

---

## Task 7: StoreSettings.module.css — Scope bare `section` element selector

**Files:**
- Modify: `src/pages/seller/store/settings/StoreSettings.module.css:104-124`
- Test: `src/pages/__tests__/css-modules-element-selectors.test.ts` (create)

- [ ] **Step 1: Write the test**

```ts
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

describe('CSS Modules: no bare element selectors leaking globally', () => {
  const moduleCssFiles = glob.sync('src/**/*.module.css');

  // Element selectors that should always be scoped under a module class
  const dangerousSelectors = /^\s*(section|div|span|p|h[1-6]|a|button|input|textarea|select|table|tr|td|th|ul|ol|li|img|form|nav|header|footer|main|aside)\s*[{,]/m;

  moduleCssFiles.forEach((filePath) => {
    it(`${filePath} does not have bare element selectors at root level`, () => {
      const content = fs.readFileSync(path.resolve(filePath), 'utf-8');
      const lines = content.split('\n');
      const issues: string[] = [];
      let braceDepth = 0;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // Track brace depth to know if we're at root level
        braceDepth += (line.match(/{/g) || []).length;
        braceDepth -= (line.match(/}/g) || []).length;

        // Only check at root level (braceDepth <= 1 means top-level rule)
        if (braceDepth <= 1 && dangerousSelectors.test(line)) {
          issues.push(`Line ${i + 1}: bare element selector "${line.trim()}" — leaks globally from CSS Module`);
        }
      }

      expect(issues, issues.join('\n')).toHaveLength(0);
    });
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run: `npx vitest run src/pages/__tests__/css-modules-element-selectors.test.ts`
Expected: FAIL on StoreSettings.module.css

- [ ] **Step 3: Fix StoreSettings.module.css — scope `section` under parent class**

In `src/pages/seller/store/settings/StoreSettings.module.css`, change:

**Before:**
```css
section {
  background: ...;
}
section:hover {
  ...
}
section h2 {
  ...
}
```

**After:**
```css
.store-settings section {
  background: ...;
}
.store-settings section:hover {
  ...
}
.store-settings section h2 {
  ...
}
```

Confirm `.store-settings` is the root class used in StoreSettings.tsx via `s['store-settings']`.

- [ ] **Step 4: Run test to verify pass**

Run: `npx vitest run src/pages/__tests__/css-modules-element-selectors.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/pages/seller/store/settings/StoreSettings.module.css src/pages/__tests__/css-modules-element-selectors.test.ts
git commit -m "fix(css-modules): scope bare section selector under parent class in StoreSettings"
```

---

## Task 8: MarketplaceLayout — Remove orphan module CSS or connect it

**Files:**
- Modify: `src/components/layout/MarketplaceLayout/MarketplaceLayout.tsx`
- Modify: `src/components/layout/MarketplaceLayout/MarketplaceLayout.module.css`
- Test: Manual visual verification (this is a layout wrapper)

- [ ] **Step 1: Read both files and decide approach**

Read `MarketplaceLayout.tsx` and `MarketplaceLayout.module.css`. The module CSS defines `.marketplace-header-wrapper` with `overflow-x: clip` for tablet. Either:

a) Import the module CSS and apply the wrapper class in the TSX, OR
b) Delete the orphan module CSS if the overflow protection isn't needed

- [ ] **Step 2: Implement the chosen approach**

If (a): Add `import s from './MarketplaceLayout.module.css'` and wrap the Header+Navigation in `<div className={s['marketplace-header-wrapper']}>`.

If (b): Delete `MarketplaceLayout.module.css`.

- [ ] **Step 3: Run full test suite**

Run: `npx vitest run`
Expected: All tests pass.

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/MarketplaceLayout/
git commit -m "fix(css-modules): connect MarketplaceLayout module CSS to component"
```

---

## Task 9: Final validation — TypeScript check + full test suite

- [ ] **Step 1: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: Zero errors.

- [ ] **Step 2: Run full test suite**

Run: `npx vitest run`
Expected: All tests pass, including the 4 new test files.

- [ ] **Step 3: Run the dev server and spot-check visually**

Run: `npm run dev`
Manually check these pages in the browser:
1. `/admin` — sidebar links should have peach/orange active highlight
2. Login page — button should be brand-colored (#e6a57e), not blue
3. `/explore/products` — sidebar should be sticky when scrolling
4. Any product page with reviews — stars should be yellow (filled) / gray (empty)
5. `/seller/orders` — loading spinner should animate
6. `/user/support` — ticket detail should be properly laid out on mobile (375px viewport)
7. `/seller/store/settings` — only the StoreSettings sections should have the card styling

- [ ] **Step 4: Commit all test files if not already committed**

```bash
git add .
git commit -m "test(css-modules): add regression tests for CSS Modules migration fixes"
```

---

## Execution Order

Tasks can be run in parallel groups:

| Group | Tasks | Reason |
|---|---|---|
| 1 (parallel) | Task 1, Task 3, Task 4, Task 5 | Independent component fixes |
| 2 (serial) | Task 2 | Largest task — affects many files, must run alone |
| 3 (parallel) | Task 6, Task 7, Task 8 | Independent fixes |
| 4 (serial) | Task 9 | Final validation — must be last |
