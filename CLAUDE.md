# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Dev server on port 8080
npm run build        # Generates sitemap + tsc + vite build
npm run lint         # ESLint
npm run test         # Vitest (single run)
npm run test:watch   # Vitest watch mode
npm run preview      # Preview production build
```

Run a single test file: `npx vitest run src/pages/__tests__/YourTest.test.tsx`

## Architecture

**Modify** is a two-sided Brazilian fashion marketplace (https://www.modifybr.com.br) built with React 19 + TypeScript + Vite, backed by Supabase (PostgreSQL + Auth + Storage), deployed on Vercel.

### Provider Stack (App.tsx)
`HelmetProvider` → `BrowserRouter` → `QueryClientProvider` → `AuthProvider` → `WishlistProvider` → `CartProvider`. React Query: no retry on 4xx, up to 3 retries on 5xx.

### Path Aliases (tsconfig + vite.config)
`@components`, `@pages`, `@hooks`, `@utils`, `@lib`, `@types`, `@assets`, `@styles`, `@contexts`, `@config`, `@constants`

### Routing (src/app/routes/)
Split into: public, auth, admin, seller, user routes. All routes rewrite to `/index.html` via `vercel.json`.

### State Management
- **Server state:** React Query (`@tanstack/react-query`)
- **Auth:** `AuthContext` — Supabase session with PKCE flow
- **Cart:** `CartContext` — `cartItems` (all items) vs `checkoutItems` (single-seller scope). Checkout scope locks to one vendor; new items from same seller auto-included. Synced to `localStorage` under key `modify_cart`.
- **Checkout:** `CheckoutContext` — `selectedAddressId`, `selectedShippingId`, `shippingCost`, `couponCode`, `discountAmount`
- **Wishlist:** `WishlistContext` — products & stores
- **Analytics Consent:** `AnalyticsConsentContext` — LGPD compliance, anonymous tracking, pending event retry

### Supabase Client (src/lib/supabase.ts)
Custom fetch wrapper: 3 max retries, 30s timeout, exponential backoff. PKCE flow, auto token refresh, session persistence via localStorage.

### Checkout Flow (V2)
Active checkout is `CheckoutPageV2` — a 2-step flow:
1. **Step 1 — Review** (`CheckoutReviewStep`): address selection, shipping calculation (Melhor Envio), coupon application
2. **Step 2 — Payment** (`CheckoutPaymentStepV2`): credit/debit card, Pix, or Boleto via MercadoPago transparent checkout

Key hooks: `useCheckout` (step navigation), `useCheckoutState` (step state), `useCreateOrder` (creates order before payment), `useTransparentPayment` (MercadoPago SDK + payment call), `useShippingCalculation`, `useStockValidation`, `useFreeShippingRule`.

`CheckoutPage.tsx` is the legacy "Pro" version — do not modify unless explicitly asked.

### MercadoPago Integration
- **Frontend (`useTransparentPayment`):** Loads MP SDK v2 via `VITE_MP_PUBLIC_KEY`. Creates card tokens, dispatches to Supabase edge function.
- **Edge function (`supabase/functions/mp-process-payment`):** Authenticates user, fetches seller's encrypted credentials, calculates split payment (`marketplace_fee = shipping + feeRate × productSubtotal - subsidies`), calls MercadoPago API. Supports credit/debit (with tokenization), Pix, and Boleto.
- **3DS (`ThreeDsChallengeModal`):** Triggered when payment returns `status_detail === 'pending_challenge'`. Opens challenge URL in an iframe, listens for `window.postMessage` completion signal (40-min timeout), then polls `payment_status` (max 3 retries, 2s delay).
- **Refunds:** `supabase/functions/mp-refund-payment`

### Supabase Edge Functions
| Function | Purpose |
|---|---|
| `mp-process-payment` | MercadoPago split payment (card/Pix/Boleto) |
| `mp-refund-payment` | Payment refunds |
| `me-shipping-purchase` | Purchase shipping via Melhor Envio |
| `me-shipping-label` | Generate shipping labels |
| `me-content-declaration` | Customs declaration |
| `create-client-user` | Create buyer account |
| `check-buyer-reengagement` | Scheduled buyer re-engagement emails |
| `check-seller-reengagement` | Scheduled seller re-engagement emails |
| `check-review-reminder` | Review request reminders |
| `check-shipping-reminders` | Shipping status notifications |
| `check-nfe-reminder` | Invoice (NF-e) reminders |

### Analytics System
`useAnalyticsUnified` — dual-mode hook that automatically switches between authenticated analytics (`useAnalytics`) and anonymous/consent-based analytics (`useAnalyticsConsent`). Analytics failures never block user flows (async, `console.warn` fallback).

Tracked events include: `product_view`, `store_view`, `cart_add`, `cart_remove`, `wishlist_add`, `wishlist_remove`, `checkout_start`, `checkout_step`, `coupon_applied`, `coupon_removed`, `order_review`, `sale`, `search`, `filter_applied`, `payment_method_selected`.

Advanced hooks: `useAnalyticsRetry` (pending event retry), `useConnectivity` (network status), `useAnalyticsCleanup`, `useDeviceTrackingContext` (cross-device correlation).

### Key Integrations
- **Shipping:** Melhor Envio API — `src/utils/shipping/` + `src/hooks/checkout/useShippingCalculation.ts`
- **Image handling:** Browser-side compression (`browser-image-compression`) + security validation in `src/utils/image-*.ts`
- **SEO:** React Helmet Async + JSON-LD structured data. Config in `src/config/seo.ts`. Sitemap via `generate-sitemap.js`.
- **Sanitization:** DOMPurify for any HTML rendered from external sources
- **Size tables:** Category/subcategory-based size chart system in `src/lib/size-tables/`

### Seller Flow
Product creation: multi-step wizard in `src/components/product-wizard/`. Seller dashboard under `src/pages/seller/` — order management, analytics, Melhor Envio shipping. Quality tier system: Básico / Premium / Luxo (types in `src/types/product/quality-system.types.ts`).

### Testing
Tests in `src/pages/__tests__/`. Vitest + React Testing Library + jsdom.

### Tailwind Design System
Brand palette centered on `#e6a57e` (peach/orange). Font: Inter. Config in `tailwind.config.js`. Color constants in `src/lib/colors.ts`.

### Language
All user-facing strings, labels, error messages, and SEO metadata must be in pt-BR.

## General Rules (Always Apply)

- **Database**: NEVER write, modify, or delete Supabase data without explicit user confirmation in chat. Read-only by default.
- **Code quality**: Alert the user when a suggestion introduces security vulnerabilities, technical debt, or violates best practices. Explain why and propose an alternative.
- **Files**: Prefer editing existing files over creating new ones. Never create files unless strictly necessary.
- **Style**: Keep code DRY, use clear naming conventions, no hardcoded values that should be configurable.
- **Language**: All user-facing strings, labels, error messages, and SEO metadata must be in pt-BR.
- **Complexity**: For complex or multi-file tasks, use the `agente-claude-bradok` subagent (`.claude/agents/Agente-Claude-bradok`) which applies the full development workflow (planning, testing, debt tracking). The subagent requires 100% test success before considering implementation done and always reviews schema via Supabase MCP before implementing DB changes.
