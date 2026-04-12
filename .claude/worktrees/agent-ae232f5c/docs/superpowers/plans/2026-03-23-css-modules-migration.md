# CSS Modules Migration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate all 82 CSS files to CSS Modules, eliminating global scope conflicts between components/pages.

**Architecture:** Rename `.css` → `.module.css`, update imports to `import s from './X.module.css'`, replace all string classNames with `s['class-name']`. Global styles (reset, variables, base typography) stay as plain CSS in `src/styles/`.

**Tech Stack:** CSS Modules (native Vite support), React 19, TypeScript

**Spec:** `docs/superpowers/specs/2026-03-23-css-modules-migration-design.md`

---

## Migration Pattern (applies to every task below)

For each CSS file:

1. **Rename** `X.css` → `X.module.css`
2. **Update import** in the `.tsx` file: `import './X.css'` → `import s from './X.module.css'`
3. **Replace classNames:**
   - `className="foo-bar"` → `className={s['foo-bar']}`
   - `className="foo"` → `className={s.foo}`
   - `` className={`foo ${condition ? 'active' : ''}`} `` → `` className={`${s.foo} ${condition ? s.active : ''}`} ``
   - `className={someVar === 'x' ? 'class-a' : 'class-b'}` → `className={someVar === 'x' ? s['class-a'] : s['class-b']}`
4. **Handle `@keyframes`**: Keep animation names as-is inside the module — CSS Modules scopes them automatically
5. **Verify**: Run `npm run build` after each group to catch errors early
6. **Commit** after each file

### Special Cases

- **Classes with hyphens**: Use bracket notation `s['class-name']`
- **Classes without hyphens**: Use dot notation `s.className`
- **Global selectors** (html, body, *, :root): These should NOT be in modules — they belong in `src/styles/`
- **`:global()` escape hatch**: If a module needs to target a global class (rare), use `:global(.class-name)`
- **Shared animations**: If `@keyframes` is referenced cross-file, extract to `src/styles/animations.css` (global)

---

## Phase 0: Global Styles Foundation

### Task 0: Split App.css into global files

**Why:** App.css (3,644 lines) contains both global styles (reset, variables, typography) and component-specific styles. Global styles must remain global; component styles go into App.module.css.

**Files:**
- Modify: `src/app/App.css` → split into:
  - Create: `src/styles/reset.css` — `*` reset, box-sizing
  - Create: `src/styles/variables.css` — `:root` CSS variables (fonts, weights, line-heights, letter-spacing)
  - Create: `src/styles/base.css` — body, headings (h1-h6), code/pre, generic element styles
  - Modify: `src/styles/index.css` — import the 3 files above
  - Rename: remaining App.css content → `src/app/App.module.css` (component-specific: `.app`, `.container`, `.header`, `.nav-*`, etc.)
- Modify: `src/app/App.tsx` — update import
- Modify: `src/main.tsx` — ensure `@styles/index.css` still loads globals

- [ ] Read full App.css, identify which selectors are global vs component-specific
- [ ] Create `src/styles/reset.css` with `*` reset rules
- [ ] Create `src/styles/variables.css` with `:root` variables
- [ ] Create `src/styles/base.css` with body, heading, code element styles
- [ ] Update `src/styles/index.css` to import reset, variables, base
- [ ] Create `src/app/App.module.css` with remaining component-specific styles
- [ ] Update `src/app/App.tsx`: `import s from './App.module.css'` and update classNames
- [ ] Run `npm run build` — verify no errors
- [ ] Commit: `refactor: split App.css into global styles + App.module.css`

---

## Phase 1: Common Components (small, isolated, low risk)

### Task 1: AlertModal.css
- **Files:** `src/components/common/AlertModal/AlertModal.css` → `.module.css`
- [ ] Rename, update import in AlertModal component, update classNames
- [ ] Commit

### Task 2: ConnectionMonitor.css
- **Files:** `src/components/common/ConnectionMonitor/ConnectionMonitor.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 3: ConsentBanner.css
- **Files:** `src/components/common/ConsentBanner/ConsentBanner.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 4: Tooltip.css
- **Files:** `src/components/common/Tooltip/Tooltip.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 2: UI & Small Components

### Task 5: ui-chips.css
- **Files:** `src/components/ui/ui-chips.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 6: BlogCard.css
- **Files:** `src/components/blog/BlogCard.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 7: OrderCard.css
- **Files:** `src/components/orders/OrderCard.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 8: MaterialBadge.css
- **Files:** `src/components/product/MaterialBadge/MaterialBadge.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 9: StickyCTABar.css
- **Files:** `src/components/product/StickyCTABar/StickyCTABar.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 10: ProductReviews.css
- **Files:** `src/components/product/ProductReviews/ProductReviews.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 11: InsightsSection.css
- **Files:** `src/components/analytics/InsightsSection.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 12: QualityDiagnostics.css
- **Files:** `src/components/diagnostics/QualityDiagnostics.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 13: GenderConflictModal.css
- **Files:** `src/components/size-tables/GenderConflictModal/GenderConflictModal.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 14: CreateSizeTableModal.css
- **Files:** `src/components/product-wizard/CreateSizeTableModal/CreateSizeTableModal.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 3: Auth Components

### Task 15: LoginForm.css
- **Files:** `src/components/auth/LoginForm/LoginForm.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 16: LoginModal.css
- **Files:** `src/components/auth/LoginModal/LoginModal.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 17: UserSignupForm.css
- **Files:** `src/components/auth/UserSignupForm/UserSignupForm.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 4: Marketplace & Store Components

### Task 18: ProductCard.css
- **Files:** `src/components/marketplace/Cards/ProductCard.css` → `.module.css`
- [ ] Rename, update import in ProductCard.tsx, update classNames
- [ ] Commit

### Task 19: MarketplaceNavigation.css
- **Files:** `src/components/marketplace/MarketplaceNavigation.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 20: StoreReviewsModal.css
- **Files:** `src/components/store/StoreReviewsModal.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 21: StoreTagFilters.css
- **Files:** `src/components/store/StoreTagFilters.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 5: Cart & Checkout Components

### Task 22: CartDrawer.css
- **Files:** `src/components/cart/CartDrawer/CartDrawer.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 23: CheckoutAddressSection.css
- **Files:** `src/components/checkout/CheckoutAddressSection.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 24: CheckoutCouponSection.css
- **Files:** `src/components/checkout/CheckoutCouponSection.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 25: CheckoutOrderReview.css
- **Files:** `src/components/checkout/CheckoutOrderReview.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 26: CheckoutOrderSummary.css
- **Files:** `src/components/checkout/CheckoutOrderSummary.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 27: CheckoutPaymentStep.css
- **Files:** `src/components/checkout/CheckoutPaymentStep.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 28: CheckoutPaymentStepV2.css
- **Files:** `src/components/checkout/CheckoutPaymentStepV2.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 29: CheckoutReviewStep.css
- **Files:** `src/components/checkout/CheckoutReviewStep.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 30: CheckoutShippingSection.css
- **Files:** `src/components/checkout/CheckoutShippingSection.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 31: CheckoutStepIndicator.css
- **Files:** `src/components/checkout/CheckoutStepIndicator.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 6: Layout Components

### Task 32: Header.css
- **Files:** `src/components/layout/Header/Header.css` → `.module.css`
- [ ] Rename, update import in Header.tsx, update classNames
- [ ] Commit

### Task 33: MarketplaceLayout.css
- **Files:** `src/components/layout/MarketplaceLayout/MarketplaceLayout.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 34: AdminLayout.css
- **Files:** `src/components/layout/AdminLayout/AdminLayout.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 35: SellerLayout.css
- **Files:** `src/components/layout/SellerLayout/SellerLayout.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 36: SellerSidebar.css
- **Files:** `src/components/layout/SellerSidebar/SellerSidebar.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 37: UserLayout.css
- **Files:** `src/components/layout/UserLayout/UserLayout.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 7: Guide & Support Components

### Task 38: SellerGuideSection.css
- **Files:** `src/components/guide/SellerGuideSection.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 39: UserGuideSection.css
- **Files:** `src/components/guide/UserGuideSection.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 40: FAQSection.css
- **Files:** `src/components/support/FAQSection.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 41: SellerFAQSection.css
- **Files:** `src/components/support/SellerFAQSection.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 8: Review Components

### Task 42: OrderReviewItemsModal.css
- **Files:** `src/components/reviews/OrderReviewItemsModal.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 43: ReviewFormModal.css
- **Files:** `src/components/reviews/ReviewFormModal.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 9: Orders Components

### Task 44: OrderDetailsModal.css
- **Files:** `src/components/orders/OrderDetailsModal.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 45: InvoiceUploadModal.css
- **Files:** `src/components/orders/InvoiceUploadModal.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 10: Recommendation Components

### Task 46: FreeShippingProgressBar.css
- **Files:** `src/components/recommendations/FreeShippingProgressBar/FreeShippingProgressBar.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 47: CheckoutUpsellBanner.css
- **Files:** `src/components/recommendations/CheckoutUpsellBanner/CheckoutUpsellBanner.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 48: PostPurchaseRecommendations.css
- **Files:** `src/components/recommendations/PostPurchaseRecommendations/PostPurchaseRecommendations.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 49: ProductRecommendationStrip.css
- **Files:** `src/components/recommendations/ProductRecommendationStrip/ProductRecommendationStrip.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 11: Product Filter/Sort Components

### Task 50: ProductFilters.css
- **Files:** `src/components/product/ProductFilters.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 51: ProductSort.css
- **Files:** `src/components/product/ProductSort.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 52: ImageGallery.css
- **Files:** `src/components/product/ImageGallery/ImageGallery.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 12: Auth Pages

### Task 53: LoginPage.css
- **Files:** `src/pages/auth/login/LoginPage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 54: SignupPage.css (user)
- **Files:** `src/pages/auth/user/SignupPage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 55: VerifyEmailPage.css
- **Files:** `src/pages/auth/user/VerifyEmailPage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 56: Seller Signup Styles (special — `@import` bundle)

**Why special:** `src/pages/auth/seller/signup/styles/index.css` uses `@import` to combine 12 CSS files. It's imported by 3 different pages (SignupPage, SignupCallbackPage, VerifyEmailPage).

**Approach:** Merge all 12 partials into a single `SellerSignup.module.css`, update all 3 consuming pages.

- **Files:**
  - Merge: `Container.css`, `Header.css`, `Progress.css`, `Steps.css`, `Form.css`, `Inputs.css`, `Radio.css`, `InfoBox.css`, `Buttons.css`, `Footer.css`, `Checkbox.css`, `Animations.css`
  - Create: `src/pages/auth/seller/signup/styles/SellerSignup.module.css`
  - Delete: all 12 partial files + `index.css`
  - Modify: `src/pages/auth/seller/signup/SignupPage.tsx`
  - Modify: `src/pages/auth/seller/signup-callback/SignupCallbackPage.tsx`
  - Modify: `src/pages/auth/seller/verify-email/VerifyEmailPage.tsx`

- [ ] Read all 12 partial CSS files
- [ ] Create `SellerSignup.module.css` with all styles merged
- [ ] Update imports in all 3 consuming pages
- [ ] Update all classNames in consuming components
- [ ] Delete old partial files and index.css
- [ ] Commit

---

## Phase 13: Blog Pages

### Task 57: BlogListPage.css
- **Files:** `src/pages/blog/BlogListPage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 58: BlogPostPage.css
- **Files:** `src/pages/blog/BlogPostPage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 14: Home / Marketplace Pages

### Task 59: MarketplacePage.css
- **Files:** `src/pages/home/MarketplacePage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 60: Banners.css
- **Files:** `src/pages/home/marketplace/Banners.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 61: Explore.css
- **Files:** `src/pages/home/marketplace/Explore.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 62: marketplace/Header.css
- **Files:** `src/pages/home/marketplace/Header.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 63: HeaderWrapper.css
- **Files:** `src/pages/home/marketplace/HeaderWrapper.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 64: Navigation.css
- **Files:** `src/pages/home/marketplace/Navigation.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 65: Categories.css
- **Files:** `src/pages/home/marketplace/Categories.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 66: SearchResults.css
- **Files:** `src/pages/home/marketplace/SearchResults.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 67: Sections.css
- **Files:** `src/pages/home/marketplace/Sections.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 68: Stores.css
- **Files:** `src/pages/home/marketplace/Stores.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 15: Product & Store Pages

### Task 69: ExploreProductsPage.css
- **Files:** `src/pages/product/ExploreProductsPage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 70: StorePage.css (largest file — 41KB)
- **Files:** `src/pages/store/StorePage.css` → `.module.css`
- [ ] Rename, update import in StorePage.tsx, update ALL classNames (many)
- [ ] Commit

### Task 71: ExploreStoresPage.css
- **Files:** `src/pages/store/ExploreStoresPage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 16: Checkout Page

### Task 72: CheckoutPage.css
- **Files:** `src/pages/checkout/CheckoutPage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 17: Admin Pages

### Task 73: AdminDashboard.css
- **Files:** `src/pages/admin/AdminDashboard.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 74: AdminSalesPage.css
- **Files:** `src/pages/admin/AdminSalesPage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 75: AdminProductsPage.css
- **Files:** `src/pages/admin/AdminProductsPage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 18: Seller Pages

### Task 76: SellerDashboard.css
- **Files:** `src/pages/seller/dashboard/SellerDashboard.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 77: SellerAnalyticsPro.css
- **Files:** `src/pages/seller/analytics/SellerAnalyticsPro.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 78: CouponsManagement.css
- **Files:** `src/pages/seller/coupons/CouponsManagement.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 79: InventoryManagement.css
- **Files:** `src/pages/seller/inventory/InventoryManagement.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 80: ProductFormSinglePage.css
- **Files:** `src/pages/seller/products/wizard/ProductFormSinglePage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 81: ProductWizard.css
- **Files:** `src/pages/seller/products/wizard/ProductWizard.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 82: PreviewStep.css
- **Files:** `src/pages/seller/products/wizard/PreviewStep.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 83: QualityStep.css
- **Files:** `src/pages/seller/products/wizard/QualityStep.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 84: ShippingStep.css
- **Files:** `src/pages/seller/products/wizard/ShippingStep.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 85: ImageUploadStep.css
- **Files:** `src/pages/seller/products/wizard/steps/ImageUploadStep.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 86: seller/ProductReviews.css
- **Files:** `src/pages/seller/reviews/ProductReviews.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 87: PersonalDataSettings.css
- **Files:** `src/pages/seller/settings/PersonalDataSettings.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 88: ShippingSettings.css
- **Files:** `src/pages/seller/settings/ShippingSettings.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 89: SizeTablesManagement.css
- **Files:** `src/pages/seller/size-tables/SizeTablesManagement.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 90: StoreSettings.css
- **Files:** `src/pages/seller/store/settings/StoreSettings.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 91: StoreSections.css
- **Files:** `src/pages/seller/store/sections/StoreSections.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 92: SellerGuide.css
- **Files:** `src/pages/seller/guide/SellerGuide.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 93: SellerSupport.css
- **Files:** `src/pages/seller/support/SellerSupport.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 94: SellerSupportTickets.css
- **Files:** `src/pages/seller/support/SellerSupportTickets.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 95: OrdersManagement.css
- **Files:** `src/pages/seller/orders/OrdersManagement.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 96: MyProducts.css
- **Files:** `src/pages/seller/products/list/MyProducts.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 19: User Pages

### Task 97: WishlistPage.css
- **Files:** `src/pages/user/WishlistPage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 98: UserAddressForm.css
- **Files:** `src/pages/user/addresses/UserAddressForm.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 99: UserAddresses.css
- **Files:** `src/pages/user/addresses/UserAddresses.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 100: UserGuide.css
- **Files:** `src/pages/user/guide/UserGuide.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 101: UserOrders.css
- **Files:** `src/pages/user/orders/UserOrders.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 102: UserOrderStatus.css
- **Files:** `src/pages/user/orders/UserOrderStatus.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 103: UserOrderDetail.css
- **Files:** `src/pages/user/orders/UserOrderDetail.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 104: UserPersonalData.css
- **Files:** `src/pages/user/personal-data/UserPersonalData.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 105: UserNewTicket.css
- **Files:** `src/pages/user/support/UserNewTicket.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 106: UserSupport.css
- **Files:** `src/pages/user/support/UserSupport.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 107: UserSupportTickets.css
- **Files:** `src/pages/user/support/UserSupportTickets.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

---

## Phase 20: Contact & Legal Pages

### Task 108: ContactPage.css
- **Files:** `src/pages/contact/ContactPage.css` → `.module.css`
- [ ] Rename, update import, update classNames
- [ ] Commit

### Task 109: FAQPage.css (if has CSS)
- **Files:** Check if FAQPage has associated CSS
- [ ] If yes, rename, update import, update classNames
- [ ] Commit

---

## Phase 21: Final Verification

### Task 110: Full build + visual check
- [ ] Run `npm run build` — must pass with zero errors
- [ ] Run `npm run dev` — spot-check key pages: home, product, store, checkout, seller dashboard
- [ ] Run `npm run test` — all tests must pass
- [ ] Commit any final fixes
