# Phase 2 — Behavior Tracking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire client-side trackers (`page-tracker`, `scroll-tracker`, `cta-tracker`) so the existing event queue + edge function start receiving `page_view`, `page_exit`, `scroll_milestone`, `cta_click` rows. Extend the SQL session upsert to compute `duration_seconds` and `is_bounce`.

**Spec:** `docs/superpowers/specs/2026-04-27-admin-analytics-phase2-behavior-tracking.md`

**Branch:** `phase2-behavior-tracking` (off `phase1-collection-foundation`).

---

## File Structure

**New files:**
- `src/utils/collect/page-tracker.tsx` — `<PageTracker />` React component, side-effect only.
- `src/utils/collect/scroll-tracker.ts` — `installScrollTracker()`, `resetScrollTracker()`.
- `src/utils/collect/cta-tracker.ts` — `installCtaTracker()`.
- `src/utils/collect/__tests__/page-tracker.test.tsx`
- `src/utils/collect/__tests__/scroll-tracker.test.ts`
- `src/utils/collect/__tests__/cta-tracker.test.ts`
- `supabase/migrations/20260427000001_extend_session_upsert.sql` — extends `upsert_analytics_session` with `p_is_page_exit` + `is_bounce` computation.

**Modified files:**
- `src/utils/collect/event-queue.ts` — expose helper `enqueueEventWithEnrichment(partial)` so trackers don't have to repeat the page_url / page_path / utm boilerplate (factored out from `AnalyticsConsentContext`).
- `src/app/App.tsx` — render `<PageTracker />` inside `<BrowserRouter>` next to `<ReferralTracker />`.
- `supabase/functions/ingest-analytics/upsert.ts` — `writeSession` accepts `(db, payload, isPageView, isPageExit)`; passes both to RPC.
- `supabase/functions/ingest-analytics/index.ts` — pass `isPageExit` to `writeSession`.

---

## Task 1: Extract `enqueueEventWithEnrichment` helper (TDD)

**Files:**
- Modify: `src/utils/collect/event-queue.ts`
- Create: `src/utils/collect/__tests__/enqueue-with-enrichment.test.ts`

**Why:** The trackers all need to repeat the same enrichment boilerplate (`page_url`, `page_path`, `page_title`, `referrer`, `utm_*`, `session_id`, `visitor_id`, `occurred_at`). DRY it once before adding three trackers.

- [ ] **Step 1: Write the failing test**

```ts
// src/utils/collect/__tests__/enqueue-with-enrichment.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { enqueueEventWithEnrichment, __clearQueueForTests } from '../event-queue';
import * as init from '../init';

vi.mock('../init', () => ({
  getAnalyticsEnrichment: vi.fn(() => ({
    session_id: 'sess-1',
    visitor_id: 'vis-1',
    referrer: 'https://google.com/',
    utm_source: 'google',
    utm_medium: 'cpc',
  })),
}));

vi.mock('../transport', () => ({
  sendBatch: vi.fn(async () => true),
  sendBatchBeacon: vi.fn(() => true),
}));

describe('enqueueEventWithEnrichment', () => {
  beforeEach(() => {
    __clearQueueForTests();
    Object.defineProperty(window, 'location', { value: { href: 'https://x.com/y', pathname: '/y' }, writable: true });
    document.title = 'Page Y';
  });

  it('attaches session, visitor, page, utm fields', async () => {
    const transport = await import('../transport');
    enqueueEventWithEnrichment({ event_type: 'page_view' });
    // queue is internal; assert by pushing 9 more to trigger flush at 10
    for (let i = 0; i < 9; i++) enqueueEventWithEnrichment({ event_type: 'page_view' });
    await new Promise(r => setTimeout(r, 0));
    const calls = (transport.sendBatch as any).mock.calls[0][0];
    expect(calls[0]).toMatchObject({
      event_type: 'page_view',
      session_id: 'sess-1',
      visitor_id: 'vis-1',
      page_url: 'https://x.com/y',
      page_path: '/y',
      page_title: 'Page Y',
      utm_source: 'google',
      utm_medium: 'cpc',
    });
    expect(calls[0].occurred_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/collect/__tests__/enqueue-with-enrichment.test.ts`
Expected: FAIL (function does not exist).

- [ ] **Step 3: Implement the helper in event-queue.ts**

Add to `src/utils/collect/event-queue.ts` (above `__clearQueueForTests`):

```ts
import { getAnalyticsEnrichment } from './init';

type PartialEvent = Partial<CollectedEvent> & { event_type: CollectedEvent['event_type'] };

export function enqueueEventWithEnrichment(partial: PartialEvent): void {
  const enrichment = getAnalyticsEnrichment() as Record<string, unknown>;
  const event: CollectedEvent = {
    session_id: enrichment.session_id as string,
    visitor_id: enrichment.visitor_id as string,
    referrer: enrichment.referrer as string | undefined,
    utm_source: enrichment.utm_source as string | undefined,
    utm_medium: enrichment.utm_medium as string | undefined,
    utm_campaign: enrichment.utm_campaign as string | undefined,
    utm_term: enrichment.utm_term as string | undefined,
    utm_content: enrichment.utm_content as string | undefined,
    gclid: enrichment.gclid as string | undefined,
    fbclid: enrichment.fbclid as string | undefined,
    page_url: typeof window !== 'undefined' ? window.location.href : undefined,
    page_path: typeof window !== 'undefined' ? window.location.pathname : undefined,
    page_title: typeof document !== 'undefined' ? document.title : undefined,
    occurred_at: new Date().toISOString(),
    ...partial,
  };
  enqueueEvent(event);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/utils/collect/__tests__/enqueue-with-enrichment.test.ts`
Expected: PASS.

- [ ] **Step 5: Refactor `AnalyticsConsentContext` to use the helper (optional clean-up)**

Replace the duplicated 17-line CollectedEvent build in both branches (`consent === null` and `consent === true`) with `enqueueEventWithEnrichment({ event_type, product_id, seller_id, event_data, user_id: null })`. Verify existing tests still pass.

- [ ] **Step 6: Commit**

```bash
git add src/utils/collect/event-queue.ts src/utils/collect/__tests__/enqueue-with-enrichment.test.ts src/contexts/AnalyticsConsentContext.tsx
git commit -m "refactor(analytics/collect): extract enqueueEventWithEnrichment helper"
```

---

## Task 2: `cta-tracker` (TDD)

**Files:**
- Create: `src/utils/collect/cta-tracker.ts`
- Create: `src/utils/collect/__tests__/cta-tracker.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/utils/collect/__tests__/cta-tracker.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { installCtaTracker, __resetCtaTrackerForTests } from '../cta-tracker';
import * as queue from '../event-queue';

vi.mock('../init', () => ({ getAnalyticsEnrichment: vi.fn(() => ({ session_id: 's', visitor_id: 'v' })) }));

describe('cta-tracker', () => {
  let spy: any;
  beforeEach(() => {
    document.body.innerHTML = '';
    __resetCtaTrackerForTests();
    spy = vi.spyOn(queue, 'enqueueEventWithEnrichment');
  });
  afterEach(() => { spy.mockRestore(); });

  it('emits cta_click when clicking inside a [data-cta-id] ancestor', () => {
    document.body.innerHTML = `<div data-cta-id="hero-cta"><button id="b">Comprar</button></div>`;
    installCtaTracker();
    document.getElementById('b')!.click();
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({
      event_type: 'cta_click',
      cta_id: 'hero-cta',
      event_data: expect.objectContaining({ text: 'Comprar', tag: 'button' }),
    }));
  });

  it('does nothing when clicking outside any [data-cta-id]', () => {
    document.body.innerHTML = `<button id="b">Comprar</button>`;
    installCtaTracker();
    document.getElementById('b')!.click();
    expect(spy).not.toHaveBeenCalled();
  });

  it('is a singleton — calling install twice attaches only one listener', () => {
    document.body.innerHTML = `<div data-cta-id="x"><button id="b">x</button></div>`;
    installCtaTracker();
    installCtaTracker();
    document.getElementById('b')!.click();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/collect/__tests__/cta-tracker.test.ts`
Expected: FAIL (module does not exist).

- [ ] **Step 3: Implement**

```ts
// src/utils/collect/cta-tracker.ts
import { enqueueEventWithEnrichment } from './event-queue';

let installed = false;

function onClick(e: MouseEvent): void {
  const target = e.target as Element | null;
  if (!target || !('closest' in target)) return;
  const host = target.closest<HTMLElement>('[data-cta-id]');
  if (!host) return;
  const ctaId = host.dataset.ctaId;
  if (!ctaId) return;
  const text = (host.innerText || host.textContent || '').trim().slice(0, 60);
  enqueueEventWithEnrichment({
    event_type: 'cta_click',
    cta_id: ctaId,
    event_data: { text, tag: host.tagName.toLowerCase() },
  });
}

export function installCtaTracker(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener('click', onClick, { capture: true });
}

export function __resetCtaTrackerForTests(): void {
  if (typeof document !== 'undefined') document.removeEventListener('click', onClick, { capture: true } as any);
  installed = false;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/utils/collect/__tests__/cta-tracker.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/utils/collect/cta-tracker.ts src/utils/collect/__tests__/cta-tracker.test.ts
git commit -m "feat(analytics/collect): cta-tracker emits cta_click via [data-cta-id] delegation"
```

---

## Task 3: `scroll-tracker` (TDD)

**Files:**
- Create: `src/utils/collect/scroll-tracker.ts`
- Create: `src/utils/collect/__tests__/scroll-tracker.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/utils/collect/__tests__/scroll-tracker.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { installScrollTracker, resetScrollTracker, __uninstallScrollTrackerForTests } from '../scroll-tracker';
import * as queue from '../event-queue';

vi.mock('../init', () => ({ getAnalyticsEnrichment: vi.fn(() => ({ session_id: 's', visitor_id: 'v' })) }));

function setMetrics(scrollY: number, innerHeight: number, scrollHeight: number) {
  Object.defineProperty(window, 'scrollY', { value: scrollY, writable: true, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: innerHeight, writable: true, configurable: true });
  Object.defineProperty(document.documentElement, 'scrollHeight', { value: scrollHeight, writable: true, configurable: true });
}

describe('scroll-tracker', () => {
  let spy: any;
  beforeEach(() => {
    spy = vi.spyOn(queue, 'enqueueEventWithEnrichment');
    __uninstallScrollTrackerForTests();
  });
  afterEach(() => {
    spy.mockRestore();
    __uninstallScrollTrackerForTests();
  });

  it('emits scroll_milestone once for each threshold crossed', async () => {
    setMetrics(0, 800, 4000); // depth = 800/4000 = 20% on mount
    installScrollTracker();
    setMetrics(400, 800, 4000); window.dispatchEvent(new Event('scroll')); await new Promise(r => setTimeout(r, 20)); // 30%
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ event_type: 'scroll_milestone', scroll_depth: 25 }));
    setMetrics(1700, 800, 4000); window.dispatchEvent(new Event('scroll')); await new Promise(r => setTimeout(r, 20)); // 62%
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ scroll_depth: 50 }));
    setMetrics(3200, 800, 4000); window.dispatchEvent(new Event('scroll')); await new Promise(r => setTimeout(r, 20)); // 100%
    const depths = spy.mock.calls.map((c: any) => c[0].scroll_depth).sort((a: number, b: number) => a - b);
    expect(depths).toEqual([25, 50, 75, 100]);
  });

  it('emits 100 immediately when document is shorter than viewport', () => {
    setMetrics(0, 800, 800);
    installScrollTracker();
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ event_type: 'scroll_milestone', scroll_depth: 100 }));
  });

  it('resetScrollTracker clears fired set', async () => {
    setMetrics(0, 800, 4000);
    installScrollTracker();
    setMetrics(1000, 800, 4000); window.dispatchEvent(new Event('scroll')); await new Promise(r => setTimeout(r, 20));
    spy.mockClear();
    resetScrollTracker();
    setMetrics(1100, 800, 4000); window.dispatchEvent(new Event('scroll')); await new Promise(r => setTimeout(r, 20));
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ scroll_depth: 25 }));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/collect/__tests__/scroll-tracker.test.ts`
Expected: FAIL (module missing).

- [ ] **Step 3: Implement**

```ts
// src/utils/collect/scroll-tracker.ts
import { enqueueEventWithEnrichment } from './event-queue';

const THRESHOLDS = [25, 50, 75, 100] as const;
type Threshold = typeof THRESHOLDS[number];

let fired = new Set<Threshold>();
let installed = false;
let rafScheduled = false;

function depthPercent(): number {
  const sh = document.documentElement.scrollHeight || 1;
  const ih = window.innerHeight || 0;
  const sy = window.scrollY || 0;
  if (sh <= ih) return 100;
  return ((sy + ih) / sh) * 100;
}

function emit(t: Threshold): void {
  if (fired.has(t)) return;
  fired.add(t);
  enqueueEventWithEnrichment({ event_type: 'scroll_milestone', scroll_depth: t });
}

function checkAndEmit(): void {
  const d = depthPercent();
  for (const t of THRESHOLDS) if (d >= t) emit(t);
}

function onScroll(): void {
  if (rafScheduled) return;
  rafScheduled = true;
  requestAnimationFrame(() => {
    rafScheduled = false;
    checkAndEmit();
  });
}

export function installScrollTracker(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('scroll', onScroll, { passive: true });
  // Initial check (handles short pages and pages already scrolled past thresholds)
  checkAndEmit();
}

export function resetScrollTracker(): void {
  fired = new Set();
}

export function __uninstallScrollTrackerForTests(): void {
  if (typeof window !== 'undefined') window.removeEventListener('scroll', onScroll);
  installed = false;
  fired = new Set();
  rafScheduled = false;
}
```

Note: tests dispatch synthetic `scroll` events; jsdom's `requestAnimationFrame` runs on next macrotask, hence the `setTimeout(r, 20)` waits.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/utils/collect/__tests__/scroll-tracker.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/utils/collect/scroll-tracker.ts src/utils/collect/__tests__/scroll-tracker.test.ts
git commit -m "feat(analytics/collect): scroll-tracker emits scroll_milestone at 25/50/75/100"
```

---

## Task 4: `page-tracker` (TDD)

**Files:**
- Create: `src/utils/collect/page-tracker.tsx`
- Create: `src/utils/collect/__tests__/page-tracker.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// src/utils/collect/__tests__/page-tracker.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { PageTracker } from '../page-tracker';
import * as queue from '../event-queue';

vi.mock('../init', () => ({ getAnalyticsEnrichment: vi.fn(() => ({ session_id: 's', visitor_id: 'v' })) }));

function Nav({ to }: { to: string }) {
  const nav = useNavigate();
  return <button onClick={() => nav(to)}>go</button>;
}

describe('PageTracker', () => {
  beforeEach(() => { vi.useFakeTimers(); });

  it('emits page_view on first mount, then page_exit + page_view on path change', () => {
    const spy = vi.spyOn(queue, 'enqueueEventWithEnrichment');
    const { getByText } = render(
      <MemoryRouter initialEntries={['/a']}>
        <PageTracker />
        <Routes>
          <Route path="/a" element={<Nav to="/b" />} />
          <Route path="/b" element={<div>b</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ event_type: 'page_view', page_path: '/a' }));
    spy.mockClear();
    act(() => { vi.advanceTimersByTime(2000); });
    act(() => { getByText('go').click(); });
    const types = spy.mock.calls.map(c => c[0].event_type);
    expect(types).toEqual(['page_exit', 'page_view']);
    expect(spy.mock.calls[0][0]).toMatchObject({ event_type: 'page_exit', page_path: '/a' });
    expect(spy.mock.calls[0][0].duration_ms).toBeGreaterThan(0);
    expect(spy.mock.calls[1][0]).toMatchObject({ event_type: 'page_view', page_path: '/b' });
  });

  it('emits page_exit on pagehide', () => {
    const spy = vi.spyOn(queue, 'enqueueEventWithEnrichment');
    render(<MemoryRouter initialEntries={['/x']}><PageTracker /></MemoryRouter>);
    spy.mockClear();
    act(() => { vi.advanceTimersByTime(1000); });
    act(() => { window.dispatchEvent(new Event('pagehide')); });
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ event_type: 'page_exit', page_path: '/x' }));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/collect/__tests__/page-tracker.test.tsx`
Expected: FAIL (module missing).

- [ ] **Step 3: Implement**

```tsx
// src/utils/collect/page-tracker.tsx
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { enqueueEventWithEnrichment } from './event-queue';
import { installScrollTracker, resetScrollTracker } from './scroll-tracker';
import { installCtaTracker } from './cta-tracker';

export function PageTracker(): null {
  const { pathname } = useLocation();
  const prevPath = useRef<string | null>(null);
  const viewStart = useRef<number>(Date.now());
  const installedSideTrackers = useRef(false);

  useEffect(() => {
    if (!installedSideTrackers.current) {
      installCtaTracker();
      installScrollTracker();
      installedSideTrackers.current = true;
    }

    if (prevPath.current !== null && prevPath.current !== pathname) {
      enqueueEventWithEnrichment({
        event_type: 'page_exit',
        page_path: prevPath.current,
        duration_ms: Date.now() - viewStart.current,
      });
    }

    if (prevPath.current !== pathname) {
      enqueueEventWithEnrichment({ event_type: 'page_view' });
      resetScrollTracker();
      viewStart.current = Date.now();
      prevPath.current = pathname;
    }
  }, [pathname]);

  useEffect(() => {
    function fireExit() {
      if (prevPath.current === null) return;
      enqueueEventWithEnrichment({
        event_type: 'page_exit',
        page_path: prevPath.current,
        duration_ms: Date.now() - viewStart.current,
      });
    }
    function onVisibility() { if (document.visibilityState === 'hidden') fireExit(); }
    window.addEventListener('pagehide', fireExit);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', fireExit);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return null;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/utils/collect/__tests__/page-tracker.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/utils/collect/page-tracker.tsx src/utils/collect/__tests__/page-tracker.test.tsx
git commit -m "feat(analytics/collect): page-tracker emits page_view + page_exit on route changes"
```

---

## Task 5: Wire `<PageTracker />` into App

**Files:**
- Modify: `src/app/App.tsx`

- [ ] **Step 1: Render PageTracker inside `<BrowserRouter>` next to ReferralTracker**

Edit `src/app/App.tsx`. Add import and render `<PageTracker />` alongside `<ReferralTracker />`. Both must live inside `<BrowserRouter>` because they use `useLocation`.

- [ ] **Step 2: Manual sanity check**

Run `npm run dev`. Navigate two pages. Open DevTools → Network → filter `ingest-analytics`. Expect 1 batch with at least one `page_view` and one `page_exit`.

- [ ] **Step 3: Commit**

```bash
git add src/app/App.tsx
git commit -m "feat(analytics): mount PageTracker in App to start emitting page_view/page_exit"
```

---

## Task 6: SQL — extend `upsert_analytics_session` ~~(SKIPPED)~~

**Result:** Skipped during execution. The `upsert_analytics_session` function already shipped in Phase 1 computes `duration_seconds = ended_at - started_at` on every upsert and `is_bounce = (pages_viewed == 1) AND (duration < 10s)`. Because `page_exit.occurred_at` will always be greater than `started_at`, the existing function naturally recomputes both correctly when a `page_exit` arrives. No new migration or RPC parameter needed.

---

## Task 6 (original): SQL — extend `upsert_analytics_session`

**Files:**
- Create: `supabase/migrations/20260427000001_extend_session_upsert.sql`

- [ ] **Step 1: Write the migration**

```sql
-- Extend upsert_analytics_session to:
--  (a) accept p_is_page_exit and accumulate duration_seconds based on the gap
--      between this exit's occurred_at and the previously stored ended_at.
--  (b) recompute is_bounce on every upsert.

create or replace function public.upsert_analytics_session(
  p jsonb,
  p_is_page_view boolean,
  p_is_page_exit boolean default false
) returns void
language plpgsql security definer set search_path = public as $$
declare
  prev_ended timestamptz;
  delta_sec int;
begin
  select ended_at into prev_ended
    from public.analytics_session
    where session_id = (p->>'session_id')::uuid;

  insert into public.analytics_session (
    session_id, visitor_id, user_id, started_at, ended_at,
    ip_hash, ip_truncated, country, region, city,
    device_type, browser, os,
    landing_page, exit_page, pages_viewed, events_count, duration_seconds, is_bounce,
    utm_source, utm_medium, utm_campaign, utm_term, utm_content,
    gclid, fbclid, referrer, is_bot, bot_reason
  ) values (
    (p->>'session_id')::uuid,
    (p->>'visitor_id')::uuid,
    nullif(p->>'user_id','')::uuid,
    (p->>'started_at')::timestamptz,
    (p->>'ended_at')::timestamptz,
    p->>'ip_hash', p->>'ip_truncated',
    p->>'country', p->>'region', p->>'city',
    p->>'device_type', p->>'browser', p->>'os',
    p->>'landing_page', p->>'exit_page',
    coalesce((p->>'pages_viewed')::int, 0),
    coalesce((p->>'events_count')::int, 1),
    0,
    case when p_is_page_view then false else null end,
    p->>'utm_source', p->>'utm_medium', p->>'utm_campaign', p->>'utm_term', p->>'utm_content',
    p->>'gclid', p->>'fbclid', p->>'referrer',
    coalesce((p->>'is_bot')::boolean, false), p->>'bot_reason'
  )
  on conflict (session_id) do update set
    ended_at      = greatest(analytics_session.ended_at, excluded.ended_at),
    events_count  = analytics_session.events_count + 1,
    pages_viewed  = analytics_session.pages_viewed + (case when p_is_page_view then 1 else 0 end),
    exit_page     = coalesce(excluded.exit_page, analytics_session.exit_page),
    duration_seconds = analytics_session.duration_seconds
                      + (case when p_is_page_exit and prev_ended is not null
                              then greatest(0, extract(epoch from (excluded.ended_at - prev_ended))::int)
                              else 0 end),
    is_bounce     = ((analytics_session.pages_viewed + (case when p_is_page_view then 1 else 0 end)) <= 1
                     and (analytics_session.events_count + 1) <= 1),
    user_id       = coalesce(excluded.user_id, analytics_session.user_id);
end;
$$;
```

- [ ] **Step 2: Apply locally and via management API**

```bash
TOKEN=$(grep -m1 '^SUPABASE_ACCESS_TOKEN=' .env | cut -d= -f2-)
SQL=$(cat supabase/migrations/20260427000001_extend_session_upsert.sql)
curl -s -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "$(jq -n --arg q "$SQL" '{query:$q}')"
```
Expected: `[]` (no error).

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260427000001_extend_session_upsert.sql
git commit -m "feat(analytics): extend upsert_analytics_session with page_exit duration + bounce"
```

---

## Task 7: Edge function — pass `isPageExit` ~~(SKIPPED)~~

**Result:** Skipped — depends on T6 which was skipped. The current edge function already passes `isPageView` to the RPC, which is sufficient because the function uses `ended_at - started_at` (not a delta) for duration.

---

## Task 7 (original): Edge function — pass `isPageExit`

**Files:**
- Modify: `supabase/functions/ingest-analytics/upsert.ts`
- Modify: `supabase/functions/ingest-analytics/index.ts`

- [ ] **Step 1: Update writeSession signature**

In `upsert.ts`:

```ts
export async function writeSession(
  db: SupabaseClient,
  payload: ReturnType<typeof buildSessionUpsert>,
  isPageView: boolean,
  isPageExit: boolean,
) {
  const { error } = await db.rpc("upsert_analytics_session", {
    p: payload, p_is_page_view: isPageView, p_is_page_exit: isPageExit,
  });
  if (error) throw new Error(`upsert_analytics_session failed: ${error.message}`);
}
```

- [ ] **Step 2: Update caller in index.ts**

```ts
await writeSession(db, buildSessionUpsert(ev, ctx),
  ev.event_type === "page_view",
  ev.event_type === "page_exit",
);
```

- [ ] **Step 3: Deploy**

Use the Supabase management API or `supabase functions deploy`. Verify version increments.

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/ingest-analytics/index.ts supabase/functions/ingest-analytics/upsert.ts
git commit -m "feat(ingest-analytics): pass isPageExit to session upsert RPC"
```

---

## Task 8: Mark first 5 CTAs (header + product)

**Files:**
- Modify (existing): `src/components/Header.tsx` or equivalent — `header-cart-open`, `header-search-submit`, `header-login-open`.
- Modify (existing): `src/pages/products/ProductDetailsPage.tsx` (or current product page) — `product-add-to-cart`, `product-buy-now`.

- [ ] **Step 1: Add `data-cta-id` attributes** (no logic change).

- [ ] **Step 2: Smoke check** — click each in dev, watch network for `cta_click` rows with the right `cta_id`.

- [ ] **Step 3: Commit**

```bash
git commit -am "feat(analytics): mark 5 CTAs (header + product) with data-cta-id"
```

---

## Task 9: Mark next 5 CTAs (cart, checkout, store)

**Files:**
- `cart-checkout-start` in cart page checkout button.
- `checkout-confirm`, `checkout-coupon-apply` in checkout flow.
- `store-follow` in store page.
- `product-share`, `product-wishlist-add` in product details (if not done in Task 8).

- [ ] **Step 1-3:** same pattern as Task 8.

```bash
git commit -am "feat(analytics): mark 5 CTAs (cart + checkout + store) with data-cta-id"
```

---

## Task 10: Mark final 5 CTAs (auth + filter + home)

**Files:**
- `auth-login-submit`, `auth-signup-submit` in auth forms.
- `category-filter-apply` in filter sidebar/modal.
- `home-hero-cta` in homepage hero banner CTA.

- [ ] **Step 1-3:** same pattern.

```bash
git commit -am "feat(analytics): mark 5 CTAs (auth + filter + home) with data-cta-id"
```

---

## Task 11: End-to-end smoke verification

**Files:** none (verification step).

- [ ] **Step 1: Start dev server**

`npm run dev`

- [ ] **Step 2: Navigate three pages with Playwright (or manually)**

Visit `/` → `/loja/<slug>` → product page.

- [ ] **Step 3: Click 1-2 marked CTAs**

E.g. "Adicionar ao carrinho", "Header cart open".

- [ ] **Step 4: Wait 7s for queue flush + verify in DB**

```bash
TOKEN=$(grep -m1 '^SUPABASE_ACCESS_TOKEN=' .env | cut -d= -f2-)
curl -s -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"select event_type, page_path, cta_id, scroll_depth, duration_ms, created_at from public.analytics_events where created_at > now() - interval '\''10 minutes'\'' order by created_at desc limit 30;"}'
```

Expected: rows for `page_view`, `page_exit` (with duration_ms), `scroll_milestone` (with scroll_depth), `cta_click` (with cta_id).

- [ ] **Step 5: Verify session counters**

```bash
curl -s -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"select pages_viewed, events_count, duration_seconds, is_bounce, exit_page from public.analytics_session order by started_at desc limit 1;"}'
```

Expected: `pages_viewed >= 3`, `duration_seconds > 0`, `is_bounce = false`.

- [ ] **Step 6: Run full test suite**

`npx vitest run` — confirm Phase 2 tests + all Phase 1 tests still green.

(No commit — verification only.)

---

## Task 12: Merge into temporary branch

**Files:** none (git operations).

- [ ] **Step 1: Create the consolidation branch from main**

```bash
git fetch origin
git checkout main
git pull
git checkout -b admin-analytics-phase1-2-merged
```

- [ ] **Step 2: Merge Phase 1**

```bash
git merge phase1-collection-foundation --no-ff -m "merge: Phase 1 — collection foundation"
```

- [ ] **Step 3: Merge Phase 2**

```bash
git merge phase2-behavior-tracking --no-ff -m "merge: Phase 2 — behavior tracking"
```

- [ ] **Step 4: Run build + tests**

```bash
npm run build
npx vitest run
```

- [ ] **Step 5: Push the consolidation branch**

```bash
git push -u origin admin-analytics-phase1-2-merged
```

(No commit on top — the merge commits are the deliverable.)

---

## Done When

- All 12 tasks completed.
- New trackers fire from the SPA: 3 navigations produce 3 `page_view` + 2 `page_exit` rows.
- 1+ CTA click produces a `cta_click` row.
- `analytics_session` accumulates `pages_viewed`, `duration_seconds`, `is_bounce`.
- All new + Phase 1 Vitest tests green.
- The 1009 pre-existing tests remain green (29 unrelated debt failures unchanged).
- `admin-analytics-phase1-2-merged` branch pushed for review/deploy.
