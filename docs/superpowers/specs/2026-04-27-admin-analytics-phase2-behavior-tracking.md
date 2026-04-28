# Phase 2 — Behavior Tracking Spec

**Date:** 2026-04-27
**Branch:** `phase2-behavior-tracking` (off `phase1-collection-foundation`)
**Parent spec:** `2026-04-26-admin-analytics-overhaul-design.md` § Phase 2
**Estimated effort:** 3–4 days

## Goal

Start collecting four behavioral event types that Phase 1 reserved but never emitted:

- `page_view` — fires once per react-router navigation (per `pathname` change).
- `page_exit` — fires when the user leaves a `pathname`, with `duration_ms`.
- `scroll_milestone` — fires once per page when the user crosses 25 / 50 / 75 / 100 % of document height.
- `cta_click` — fires when the user clicks any element whose ancestor chain contains a `data-cta-id` attribute.

Phase 1 built the queue, transport, edge function, and DB tables. Phase 2 only adds **client-side trackers** plus a small **edge-function/SQL extension** to make `analytics_session` accumulate `pages_viewed`, `duration_seconds`, `exit_page`, and `is_bounce` correctly.

No UI, no admin pages — that work is Phase 4.

## Architecture

### New trackers

All trackers live in `src/utils/collect/`. Each exports a single React component placed inside `<BrowserRouter>`, side-effect only (returns `null`). Pattern matches `ReferralTracker` already in `App.tsx`.

```
src/utils/collect/
  page-tracker.tsx      // <PageTracker /> — emits page_view + page_exit
  scroll-tracker.ts     // installScrollTracker() — singleton, called from PageTracker on path change
  cta-tracker.ts        // installCtaTracker() — singleton, called once on mount
```

`PageTracker` is the orchestrator: on path change it (a) emits `page_exit` for the previous path with `duration_ms`, (b) emits `page_view` for the new path, (c) resets the scroll-tracker, (d) starts a fresh duration timer.

### page_view / page_exit

- React effect listens to `useLocation().pathname`. Hash and query-string changes do **not** trigger.
- On first mount: emit only `page_view` for current path. No prior path.
- On every subsequent path change: emit `page_exit` (prev path, `duration_ms = now - viewStart`), then `page_view` (new path), then `viewStart = now`.
- On `visibilitychange→hidden` and `pagehide`: emit `page_exit` for current path with `duration_ms`. Queue's `flushBeacon()` already handles unload transport.
- On `visibilitychange→visible` after a hidden period: do **not** emit a new `page_view`; just resume the timer. (Reasoning: returning to tab is not a new view.)
- Strict-mode double-mount guard via `useRef`.

### scroll_milestone

- Single global `scroll` listener on `window`, throttled with `requestAnimationFrame`.
- Computes depth = `(scrollY + innerHeight) / scrollHeight`. Crossing 25 / 50 / 75 / 100 emits once each per path.
- `IntersectionObserver` rejected because lazy-loaded sections change body height after sentinel insertion, leading to false positives.
- State: `Set<25|50|75|100>` of milestones already fired for current path. Cleared on path change (called from `PageTracker`).
- `passive: true` listener for performance.
- Skipped when document height ≤ viewport (no scroll possible) — emit 100 immediately on mount.

### cta_click

- Single delegated `click` listener on `document`, installed once on first `PageTracker` mount.
- Handler: `event.target.closest('[data-cta-id]')`. If null, ignore. If found, emit `cta_click` with `cta_id = element.dataset.ctaId`.
- `event_data` includes `text` (truncated trimmed innerText, max 60 chars) and `tag` (button|a|span).

### Initial 15 CTAs

Mark in source with `data-cta-id="<kebab-id>"`. Stable IDs (don't change with copy edits):

| Area | Component | `data-cta-id` |
|---|---|---|
| Header | `Header.tsx` cart icon | `header-cart-open` |
| Header | search submit button | `header-search-submit` |
| Header | Login/Entrar | `header-login-open` |
| Home | hero CTA | `home-hero-cta` |
| Product | "Adicionar ao carrinho" | `product-add-to-cart` |
| Product | "Comprar agora" | `product-buy-now` |
| Product | wishlist heart | `product-wishlist-add` |
| Product | share button | `product-share` |
| Store | "Seguir loja" | `store-follow` |
| Cart | "Finalizar compra" | `cart-checkout-start` |
| Checkout | "Confirmar pedido" | `checkout-confirm` |
| Checkout | "Aplicar cupom" | `checkout-coupon-apply` |
| Auth | login submit | `auth-login-submit` |
| Auth | signup submit | `auth-signup-submit` |
| Filter | apply filters | `category-filter-apply` |

### Edge function & SQL extension

**Decision (2026-04-27):** the `upsert_analytics_session` function shipped in
Phase 1 already recomputes `duration_seconds = ended_at - started_at` and
`is_bounce = (pages_viewed = 1 AND duration < 10s)` on every upsert. Because
`page_exit.occurred_at` is always greater than `started_at`, the existing
function naturally accumulates duration when a `page_exit` arrives. **No new
parameter or migration is needed.**

The bounce formula intentionally diverges from the original draft
(`pages_viewed <= 1 AND events_count <= 1`) because a single `page_view`
typically also fires automatic `scroll_milestone:25` immediately, which
would defeat the `events_count <= 1` rule. The GA-style "one page seen
briefly == bounce" matches user intuition better. Phase 4 dashboards should
display this definition next to the metric.

Filter-related CTA (`category-filter-apply`): on this codebase, filters
apply on-the-fly via `handleFiltersChange`, so there is no explicit "Aplicar"
button. The closest discrete commitment signal is closing the filters sheet
on mobile, which we instrument with `category-filter-apply` (`StorePage` and
`ExploreProductsPage` sheet close button). The "Limpar filtros" button is
also instrumented as `category-filter-clear` for completeness.

No new DB columns. The columns already exist from Phase 1 (`pages_viewed`, `duration_seconds`, `is_bounce`, `exit_page`).

### Consent integration

No change to `AnalyticsConsentContext`. `enqueueEvent` already respects the disabled flag set on rejection. New trackers all funnel through `enqueueEvent` directly — they don't need to be wrapped in the consent context because they emit anonymous behavioral signals (no PII, IP truncated server-side).

**Open question (low risk):** should `cta_click` be suppressed pre-consent? The spec § Consent says "Pre-consent: queue still runs (anonymous, IP hashed server-side, no `user_id` link)." So we keep firing — same as `product_view` already does.

## Tests

### Vitest (client)

`src/utils/collect/__tests__/`:
- `page-tracker.test.tsx` — renders `<PageTracker />` inside a `MemoryRouter`, asserts `enqueueEvent` called with the right shape on mount, on path change, on unmount/pagehide.
- `scroll-tracker.test.ts` — installs tracker, mocks `scrollY`/`innerHeight`/`scrollHeight`, fires `scroll` events, asserts milestones fired exactly once each in order.
- `cta-tracker.test.ts` — installs tracker, dispatches click on a button nested inside `<div data-cta-id="x">`, asserts `enqueueEvent` called with `cta_id: 'x'`.

### Edge function (Deno)

`supabase/functions/ingest-analytics/tests/upsert.test.ts` — extend existing test:
- `page_view` increments `pages_viewed`.
- `page_exit` accumulates `duration_seconds` correctly.
- `is_bounce = true` after 1 `page_view`, `false` after 2.

### Smoke E2E

Re-use the playwright smoke flow from Phase 1's T24:
- Browse 3 pages → expect 3 `page_view` rows + 2 `page_exit` rows + 1 `analytics_session` row with `pages_viewed = 3`.
- Click a CTA → expect 1 `cta_click` row.

## Out of scope

- New columns or tables.
- Admin UI (Phase 4).
- Aggregation / materialized views (Phase 3).
- Heatmaps, recordings, or per-element click tracking beyond `data-cta-id`.
- A/B testing hooks.

## Done When

1. Browsing 3 pages produces 3 `page_view` + 2 `page_exit` + scroll milestones + 1 `analytics_session` row with `pages_viewed=3`, `duration_seconds>0`, `is_bounce=false`.
2. Clicking any of the 15 marked CTAs produces a `cta_click` row with the right `cta_id`.
3. All new Vitest + Deno tests green.
4. Phase 1 tests still green.
5. No regression in the existing 1009 passing tests.
