# Phase 5 — Admin Analytics Drill-Down Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship two new admin analytics pages — Sessions (paginated table + side drawer with event timeline) and Visitors (paginated table + dedicated detail route) — backed by direct reads from `analytics_session`, `analytics_events`, and `visitor_profile`.

**Architecture:** Two new lazy-loaded routes added to `/admin/analytics/sessions` and `/admin/analytics/visitors[/:visitorId]`. Sessions uses an in-page side drawer (no route change) for the timeline; Visitors navigates to a dedicated detail page. A new reusable `SessionTimeline` component renders the vertical event list with time deltas. Pagination is server-side (`supabase.range(...)`); 50 rows/page. RLS continues to gate everything via `is_admin()` server-side.

**Tech Stack:** Phase 4 stack (React 19 + TS + React Query + react-router-dom + supabase-js + CSS Modules). No new deps.

**Spec:** `docs/superpowers/specs/2026-04-26-admin-analytics-overhaul-design.md` (sections "Page: SessionsExplorer", "Page: VisitorsExplorer", "Phase 5 — Drill-down").

**Branch:** `phase5-drilldown` (already created off `analytics-overhaul-test`).

---

## Scope

Phase 5 ships:
- `/admin/analytics/sessions` — SessionsExplorer (paginated 50/page).
- `/admin/analytics/visitors` — VisitorsExplorer list (paginated 50/page).
- `/admin/analytics/visitors/:visitorId` — VisitorDetailPage.
- `SessionTimeline` reusable component.
- 4 hooks: `useSessionList`, `useSessionDetail`, `useVisitorList`, `useVisitorDetail`.

**Out of scope:**
- Session replay, heatmaps (per master spec).
- CSV export (deferred indefinitely per master spec).
- Bulk actions (delete sessions etc.).
- Real-time updates on the explorer pages (admin re-loads to refresh; the Realtime page covers live signals).

---

## File Structure

**New files:**

Routes & layout:
- Modify `src/constants/routes.ts` — add 3 constants.
- Modify `src/components/layout/AdminLayout/AdminLayout.tsx` — no change (Analytics nav covers all sub-routes).
- Modify `src/pages/admin/analytics/AnalyticsLayout.tsx` — add 2 new tabs.
- Modify `src/app/routes/admin.routes.tsx` — add 3 lazy imports + 3 routes.

New pages:
- `src/pages/admin/analytics/SessionsExplorerPage.tsx` + `.module.css`
- `src/pages/admin/analytics/VisitorsExplorerPage.tsx` + `.module.css`
- `src/pages/admin/analytics/VisitorDetailPage.tsx` + `.module.css`

New components (`src/components/admin/analytics/`):
- `SessionTimeline.tsx` + `.module.css`
- `SessionDrawer.tsx` + `.module.css` (in-page modal that wraps SessionTimeline + session header)
- `Pagination.tsx` + `.module.css` (small Previous/Next + page indicator)

New hooks (`src/hooks/admin/analytics/`):
- `useSessionList.ts`
- `useSessionDetail.ts`
- `useVisitorList.ts`
- `useVisitorDetail.ts`

New tests:
- `src/hooks/admin/analytics/__tests__/useSessionList.test.tsx`
- `src/components/admin/analytics/__tests__/SessionTimeline.test.tsx`
- `src/components/admin/analytics/__tests__/Pagination.test.tsx`

**Modified files:**
- `src/constants/routes.ts` (3 additions)
- `src/pages/admin/analytics/AnalyticsLayout.tsx` (TABS array)
- `src/pages/admin/analytics/index.ts` (3 new page exports)
- `src/components/admin/analytics/index.ts` (3 new component exports)
- `src/hooks/admin/analytics/index.ts` (4 new hook exports + types)
- `src/app/routes/admin.routes.tsx` (3 lazy + 3 routes — add to BOTH adminRoutes and AdminRoutesComponent)

---

## Conventions

Same as Phase 4:
- Components: `React.FC<Props>` arrow, named export, props as local `interface`.
- Hooks: camelCase `useFoo.ts`, named export.
- CSS Modules: BEM-lite kebab with `an-` prefix.
- Brand peach `#e6a57e`. Active state `rgba(230, 165, 126, 0.15)`.
- pt-BR for all UI strings.
- React Query keys: `['admin-analytics', '<resource>', ...filters]`. Cache 60s default.
- Pagination: 50 rows/page server-side via `.range(from, to)`.
- Numbers: `toLocaleString('pt-BR')`. Dates: `Intl.DateTimeFormat('pt-BR', ...)`.
- Tests: vitest + React Testing Library, co-located in `__tests__/`. `.test.tsx` when JSX is present.

### Filtering

The existing `useAnalyticsFilters` hook (period, includeBots, device, attribution) is the source of truth. Sessions and Visitors hooks consume `toRange()` for the date window and `includeBots` to gate the `is_bot=false` filter.

`device` is wired only on the Sessions table (since `analytics_session` has `device_type`). Visitors don't have a device column — they have `last_device_type` which is updated per session, but for the list-level filter we only filter on `last_device_type`.

`attribution` is acquisition-page only; ignore here.

---

## Task 1: Route scaffolding + tabs + page stubs

**Files:**
- Modify: `src/constants/routes.ts`
- Modify: `src/pages/admin/analytics/AnalyticsLayout.tsx`
- Create: `src/pages/admin/analytics/SessionsExplorerPage.tsx`
- Create: `src/pages/admin/analytics/VisitorsExplorerPage.tsx`
- Create: `src/pages/admin/analytics/VisitorDetailPage.tsx`
- Modify: `src/pages/admin/analytics/index.ts`
- Modify: `src/app/routes/admin.routes.tsx`

**Why:** Get the routes, nav tabs, and stub pages wired before touching data. After this task, navigating to `/admin/analytics/sessions` shows "Sessões (stub)".

- [ ] **Step 1: Add route constants**

Edit `src/constants/routes.ts`. Find the existing `ADMIN_ANALYTICS_*` block and append:

```typescript
  ADMIN_ANALYTICS_SESSIONS: '/admin/analytics/sessions',
  ADMIN_ANALYTICS_VISITORS: '/admin/analytics/visitors',
  ADMIN_ANALYTICS_VISITOR_DETAIL: '/admin/analytics/visitors/:visitorId',
```

- [ ] **Step 2: Add tabs to AnalyticsLayout**

Edit `src/pages/admin/analytics/AnalyticsLayout.tsx`. Find the `TABS` array (4 entries). Replace with 6:

```typescript
const TABS: readonly Tab[] = [
  { to: ROUTES.ADMIN_ANALYTICS, label: 'Visão Geral', end: true },
  { to: ROUTES.ADMIN_ANALYTICS_ACQUISITION, label: 'Aquisição' },
  { to: ROUTES.ADMIN_ANALYTICS_BEHAVIOR, label: 'Comportamento' },
  { to: ROUTES.ADMIN_ANALYTICS_REALTIME, label: 'Tempo Real' },
  { to: ROUTES.ADMIN_ANALYTICS_SESSIONS, label: 'Sessões' },
  { to: ROUTES.ADMIN_ANALYTICS_VISITORS, label: 'Visitantes' },
];
```

- [ ] **Step 3: Create page stubs**

`src/pages/admin/analytics/SessionsExplorerPage.tsx`:

```tsx
import React from 'react';

export const SessionsExplorerPage: React.FC = () => {
  return <div>Sessões (stub)</div>;
};
```

`src/pages/admin/analytics/VisitorsExplorerPage.tsx`:

```tsx
import React from 'react';

export const VisitorsExplorerPage: React.FC = () => {
  return <div>Visitantes (stub)</div>;
};
```

`src/pages/admin/analytics/VisitorDetailPage.tsx`:

```tsx
import React from 'react';
import { useParams } from 'react-router-dom';

export const VisitorDetailPage: React.FC = () => {
  const { visitorId } = useParams<{ visitorId: string }>();
  return <div>Visitor Detail (stub) — id: {visitorId}</div>;
};
```

- [ ] **Step 4: Update barrel**

Edit `src/pages/admin/analytics/index.ts`. After existing exports, append:

```typescript
export { SessionsExplorerPage } from './SessionsExplorerPage';
export { VisitorsExplorerPage } from './VisitorsExplorerPage';
export { VisitorDetailPage } from './VisitorDetailPage';
```

- [ ] **Step 5: Wire routes in `admin.routes.tsx`**

Open `src/app/routes/admin.routes.tsx`. After the existing analytics lazy imports (`AnalyticsRealtimePage`), add:

```typescript
const SessionsExplorerPage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.SessionsExplorerPage }))
);
const VisitorsExplorerPage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.VisitorsExplorerPage }))
);
const VisitorDetailPage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.VisitorDetailPage }))
);
```

In the existing analytics route group (BOTH the `adminRoutes` and `AdminRoutesComponent` variants), find the inner `<Routes>` block:

```tsx
<Route element={<AnalyticsLayout />}>
  <Route index element={<AnalyticsOverviewPage />} />
  <Route path="acquisition" element={<AnalyticsAcquisitionPage />} />
  <Route path="behavior" element={<AnalyticsBehaviorPage />} />
  <Route path="realtime" element={<AnalyticsRealtimePage />} />
</Route>
```

Replace with:

```tsx
<Route element={<AnalyticsLayout />}>
  <Route index element={<AnalyticsOverviewPage />} />
  <Route path="acquisition" element={<AnalyticsAcquisitionPage />} />
  <Route path="behavior" element={<AnalyticsBehaviorPage />} />
  <Route path="realtime" element={<AnalyticsRealtimePage />} />
  <Route path="sessions" element={<SessionsExplorerPage />} />
  <Route path="visitors" element={<VisitorsExplorerPage />} />
  <Route path="visitors/:visitorId" element={<VisitorDetailPage />} />
</Route>
```

Apply this in BOTH places (one inside `adminRoutes` JSX export, one inside `AdminRoutesComponent`).

- [ ] **Step 6: Build verification**

```bash
cd /mnt/c/Users/mateu/OneDrive/Desktop/ModifyWeb/Modify-Web
npx tsc --noEmit 2>&1 | tail -5
```

Expected: clean.

```bash
npm run build 2>&1 | tail -5
```

Expected: succeeds.

- [ ] **Step 7: Commit**

```bash
git add src/constants/routes.ts src/pages/admin/analytics/SessionsExplorerPage.tsx src/pages/admin/analytics/VisitorsExplorerPage.tsx src/pages/admin/analytics/VisitorDetailPage.tsx src/pages/admin/analytics/AnalyticsLayout.tsx src/pages/admin/analytics/index.ts src/app/routes/admin.routes.tsx
git commit -m "feat(admin/analytics): Phase 5 route scaffolding + sessions/visitors tabs + stubs"
```

---

## Task 2: `Pagination` component

**Files:**
- Create: `src/components/admin/analytics/Pagination.tsx`
- Create: `src/components/admin/analytics/Pagination.module.css`
- Create: `src/components/admin/analytics/__tests__/Pagination.test.tsx`
- Modify: `src/components/admin/analytics/index.ts`

**Why:** Both list pages need Previous/Next + page indicator. Single component, used twice.

- [ ] **Step 1: Write the failing test**

`src/components/admin/analytics/__tests__/Pagination.test.tsx`:

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pagination } from '../Pagination';

describe('Pagination', () => {
  it('renders page indicator', () => {
    render(<Pagination page={2} pageSize={50} total={234} onPageChange={() => {}} />);
    expect(screen.getByText(/51–100 de 234/)).toBeInTheDocument();
  });

  it('disables Previous on first page', () => {
    render(<Pagination page={1} pageSize={50} total={100} onPageChange={() => {}} />);
    const prev = screen.getByRole('button', { name: /anterior/i });
    expect(prev).toBeDisabled();
  });

  it('disables Next on last page', () => {
    render(<Pagination page={2} pageSize={50} total={100} onPageChange={() => {}} />);
    const next = screen.getByRole('button', { name: /próxima/i });
    expect(next).toBeDisabled();
  });

  it('calls onPageChange with next page on click', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination page={1} pageSize={50} total={234} onPageChange={onPageChange} />);
    const next = screen.getByRole('button', { name: /próxima/i });
    await user.click(next);
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('handles total=0 gracefully', () => {
    render(<Pagination page={1} pageSize={50} total={0} onPageChange={() => {}} />);
    expect(screen.getByText(/0 de 0/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test — verify failure**

```bash
npx vitest run src/components/admin/analytics/__tests__/Pagination.test.tsx
```

Expected: FAIL `Cannot find module '../Pagination'`.

- [ ] **Step 3: Implement**

`src/components/admin/analytics/Pagination.tsx`:

```tsx
import React from 'react';
import s from './Pagination.module.css';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({ page, pageSize, total, onPageChange }) => {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className={s['an-pag']}>
      <span className={s['an-pag__info']}>
        {from}–{to} de {total.toLocaleString('pt-BR')}
      </span>
      <div className={s['an-pag__buttons']}>
        <button
          type="button"
          className={s['an-pag__btn']}
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          ← Anterior
        </button>
        <span className={s['an-pag__current']}>
          {page} / {totalPages}
        </span>
        <button
          type="button"
          className={s['an-pag__btn']}
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
        >
          Próxima →
        </button>
      </div>
    </div>
  );
};
```

`src/components/admin/analytics/Pagination.module.css`:

```css
.an-pag {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  padding: 0.625rem 0.875rem;
  background: white;
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  flex-wrap: wrap;
}

.an-pag__info {
  font-size: 0.8125rem;
  color: #525252;
}

.an-pag__buttons {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.an-pag__current {
  font-size: 0.8125rem;
  color: #525252;
  min-width: 60px;
  text-align: center;
}

.an-pag__btn {
  padding: 0.4rem 0.75rem;
  border: 1px solid #d4d4d4;
  background: white;
  font-size: 0.8125rem;
  border-radius: 6px;
  cursor: pointer;
  color: #525252;
  transition: all 0.15s ease;
}

.an-pag__btn:hover:not(:disabled) {
  background: #fafafa;
  border-color: #e6a57e;
}

.an-pag__btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
```

- [ ] **Step 4: Run tests — verify pass**

```bash
npx vitest run src/components/admin/analytics/__tests__/Pagination.test.tsx
```

Expected: 5/5 pass.

- [ ] **Step 5: Update barrel**

Append to `src/components/admin/analytics/index.ts`:

```typescript
export { Pagination } from './Pagination';
```

- [ ] **Step 6: Commit**

```bash
git add src/components/admin/analytics/Pagination.tsx src/components/admin/analytics/Pagination.module.css src/components/admin/analytics/__tests__/Pagination.test.tsx src/components/admin/analytics/index.ts
git commit -m "feat(admin/analytics): Pagination component"
```

---

## Task 3: `useSessionList` hook (paginated)

**Files:**
- Create: `src/hooks/admin/analytics/useSessionList.ts`
- Create: `src/hooks/admin/analytics/__tests__/useSessionList.test.tsx`
- Modify: `src/hooks/admin/analytics/index.ts`

**Why:** Server-paginated list of sessions in window, with filter wiring (period, includeBots, device).

- [ ] **Step 1: Write the failing test**

`src/hooks/admin/analytics/__tests__/useSessionList.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useSessionList } from '../useSessionList';

const mockRange = vi.fn();
const mockOrder = vi.fn(() => ({ range: mockRange }));
const mockEqDevice = vi.fn(() => ({ order: mockOrder }));
const mockEqBot = vi.fn(() => ({ eq: mockEqDevice, order: mockOrder }));
const mockLte = vi.fn(() => ({ eq: mockEqBot, order: mockOrder }));
const mockGte = vi.fn(() => ({ lte: mockLte }));
const mockSelect = vi.fn(() => ({ gte: mockGte }));

vi.mock('@lib/supabase', () => ({
  supabase: { from: vi.fn(() => ({ select: mockSelect })) },
}));

const wrapper = (initial: string) => ({ children }: { children: ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <MemoryRouter initialEntries={[initial]}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </MemoryRouter>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  mockRange.mockResolvedValue({
    data: [
      { session_id: 's1', visitor_id: 'v1', started_at: '2026-04-28T10:00:00Z', duration_seconds: 120, landing_page: '/home', exit_page: '/cart', pages_viewed: 5, events_count: 10, utm_source: 'google', device_type: 'mobile', country: 'BR' },
    ],
    count: 1,
    error: null,
  });
});

describe('useSessionList', () => {
  it('returns paginated sessions', async () => {
    const { result } = renderHook(() => useSessionList(1), { wrapper: wrapper('/admin/analytics/sessions') });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.rows).toHaveLength(1);
    expect(result.current.data?.rows[0].sessionId).toBe('s1');
    expect(result.current.data?.total).toBe(1);
  });

  it('passes range with correct from/to', async () => {
    const { result } = renderHook(() => useSessionList(2, 50), { wrapper: wrapper('/admin/analytics/sessions') });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockRange).toHaveBeenCalledWith(50, 99);
  });
});
```

- [ ] **Step 2: Run — verify failure**

```bash
npx vitest run src/hooks/admin/analytics/__tests__/useSessionList.test.tsx
```

Expected: FAIL `Cannot find module '../useSessionList'`.

- [ ] **Step 3: Implement**

`src/hooks/admin/analytics/useSessionList.ts`:

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';

export interface SessionRow {
  sessionId: string;
  visitorId: string;
  startedAt: string;
  durationSeconds: number | null;
  landingPage: string | null;
  exitPage: string | null;
  pagesViewed: number;
  eventsCount: number;
  utmSource: string | null;
  deviceType: string | null;
  country: string | null;
}

interface RawRow {
  session_id: string;
  visitor_id: string;
  started_at: string;
  duration_seconds: number | null;
  landing_page: string | null;
  exit_page: string | null;
  pages_viewed: number;
  events_count: number;
  utm_source: string | null;
  device_type: string | null;
  country: string | null;
}

export interface SessionListResult {
  rows: SessionRow[];
  total: number;
}

export function useSessionList(page = 1, pageSize = 50) {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  return useQuery({
    queryKey: ['admin-analytics', 'session-list', range.startISO, range.endISO, filters.includeBots, filters.device, page, pageSize],
    staleTime: 60_000,
    queryFn: async (): Promise<SessionListResult> => {
      let query = supabase
        .from('analytics_session')
        .select(
          'session_id, visitor_id, started_at, duration_seconds, landing_page, exit_page, pages_viewed, events_count, utm_source, device_type, country',
          { count: 'exact' }
        )
        .gte('started_at', range.startISO)
        .lte('started_at', range.endISO);

      if (!filters.includeBots) {
        query = query.eq('is_bot', false);
      }
      if (filters.device !== 'all') {
        query = query.eq('device_type', filters.device);
      }

      const { data, count, error } = await query
        .order('started_at', { ascending: false })
        .range(from, to);

      if (error) throw error;

      const rows: SessionRow[] = ((data as RawRow[]) ?? []).map(r => ({
        sessionId: r.session_id,
        visitorId: r.visitor_id,
        startedAt: r.started_at,
        durationSeconds: r.duration_seconds,
        landingPage: r.landing_page,
        exitPage: r.exit_page,
        pagesViewed: r.pages_viewed,
        eventsCount: r.events_count,
        utmSource: r.utm_source,
        deviceType: r.device_type,
        country: r.country,
      }));

      return { rows, total: count ?? 0 };
    },
  });
}
```

- [ ] **Step 4: Run tests — verify pass**

```bash
npx vitest run src/hooks/admin/analytics/__tests__/useSessionList.test.tsx
```

Expected: 2/2 pass.

If the mock chain in the test fails because the supabase-js builder shape differs, simplify by checking only the call shape (e.g., assert `mockRange` was called and `mockGte` received the right ISO strings). Don't bend the implementation to match a flaky mock.

- [ ] **Step 5: Update barrel**

Append to `src/hooks/admin/analytics/index.ts`:

```typescript
export { useSessionList } from './useSessionList';
export type { SessionRow, SessionListResult } from './useSessionList';
```

- [ ] **Step 6: Commit**

```bash
git add src/hooks/admin/analytics/useSessionList.ts src/hooks/admin/analytics/__tests__/useSessionList.test.tsx src/hooks/admin/analytics/index.ts
git commit -m "feat(admin/analytics): useSessionList paginated hook"
```

---

## Task 4: `SessionTimeline` component

**Files:**
- Create: `src/components/admin/analytics/SessionTimeline.tsx`
- Create: `src/components/admin/analytics/SessionTimeline.module.css`
- Create: `src/components/admin/analytics/__tests__/SessionTimeline.test.tsx`
- Modify: `src/components/admin/analytics/index.ts`

**Why:** Vertical event list with time deltas. Used by both Sessions drawer and Visitor detail.

- [ ] **Step 1: Write the failing test**

`src/components/admin/analytics/__tests__/SessionTimeline.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SessionTimeline, type TimelineEvent } from '../SessionTimeline';

const events: TimelineEvent[] = [
  { id: '1', eventType: 'page_view', createdAt: '2026-04-28T10:00:00Z', pagePath: '/home' },
  { id: '2', eventType: 'cta_click', createdAt: '2026-04-28T10:00:05Z', ctaId: 'home-hero-cta' },
  { id: '3', eventType: 'page_view', createdAt: '2026-04-28T10:00:17Z', pagePath: '/products' },
];

describe('SessionTimeline', () => {
  it('renders all events', () => {
    render(<SessionTimeline events={events} />);
    expect(screen.getByText('page_view')).toBeInTheDocument();
    expect(screen.getByText(/home-hero-cta/)).toBeInTheDocument();
  });

  it('shows time deltas between events', () => {
    render(<SessionTimeline events={events} />);
    expect(screen.getByText(/\+5s/)).toBeInTheDocument();
    expect(screen.getByText(/\+12s/)).toBeInTheDocument();
  });

  it('handles empty list', () => {
    render(<SessionTimeline events={[]} />);
    expect(screen.getByText(/sem eventos/i)).toBeInTheDocument();
  });

  it('shows page path for page_view events', () => {
    render(<SessionTimeline events={events} />);
    expect(screen.getByText('/home')).toBeInTheDocument();
    expect(screen.getByText('/products')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Implement**

`src/components/admin/analytics/SessionTimeline.tsx`:

```tsx
import React from 'react';
import s from './SessionTimeline.module.css';

export interface TimelineEvent {
  id: string;
  eventType: string;
  createdAt: string;
  pagePath?: string | null;
  ctaId?: string | null;
  durationMs?: number | null;
  scrollDepth?: number | null;
}

interface SessionTimelineProps {
  events: TimelineEvent[];
  loading?: boolean;
}

const formatTime = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(iso));

const formatDelta = (currentMs: number, previousMs: number): string => {
  const diff = Math.max(0, Math.round((currentMs - previousMs) / 1000));
  if (diff < 60) return `+${diff}s`;
  if (diff < 3600) return `+${Math.floor(diff / 60)}m ${diff % 60}s`;
  return `+${Math.floor(diff / 3600)}h ${Math.floor((diff % 3600) / 60)}m`;
};

const eventDetail = (e: TimelineEvent): string => {
  if (e.eventType === 'page_view' || e.eventType === 'page_exit') return e.pagePath ?? '';
  if (e.eventType === 'cta_click') return e.ctaId ?? '';
  if (e.eventType === 'scroll_milestone') return e.scrollDepth ? `${e.scrollDepth}%` : '';
  return '';
};

export const SessionTimeline: React.FC<SessionTimelineProps> = ({ events, loading }) => {
  if (loading) return <div className={s['an-tl__empty']}>Carregando timeline...</div>;
  if (events.length === 0) return <div className={s['an-tl__empty']}>Sem eventos nessa sessão.</div>;

  return (
    <ol className={s['an-tl']}>
      {events.map((e, i) => {
        const currentMs = new Date(e.createdAt).getTime();
        const previousMs = i > 0 ? new Date(events[i - 1].createdAt).getTime() : currentMs;
        const delta = i === 0 ? null : formatDelta(currentMs, previousMs);
        return (
          <li key={e.id} className={s['an-tl__item']}>
            <div className={s['an-tl__marker']} aria-hidden />
            <div className={s['an-tl__body']}>
              <div className={s['an-tl__head']}>
                <span className={s['an-tl__time']}>{formatTime(e.createdAt)}</span>
                {delta && <span className={s['an-tl__delta']}>{delta}</span>}
              </div>
              <div className={s['an-tl__type']}>{e.eventType}</div>
              {eventDetail(e) && <div className={s['an-tl__detail']}>{eventDetail(e)}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
};
```

- [ ] **Step 3: CSS**

`src/components/admin/analytics/SessionTimeline.module.css`:

```css
.an-tl {
  list-style: none;
  margin: 0;
  padding: 0 0 0 0.75rem;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}

.an-tl::before {
  content: '';
  position: absolute;
  top: 6px;
  bottom: 6px;
  left: 4px;
  width: 2px;
  background: #e5e5e5;
}

.an-tl__item {
  position: relative;
  padding-left: 1rem;
}

.an-tl__marker {
  position: absolute;
  top: 6px;
  left: -3px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #e6a57e;
  border: 2px solid white;
  box-shadow: 0 0 0 1px #e5e5e5;
}

.an-tl__body {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.an-tl__head {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}

.an-tl__time {
  font-size: 0.75rem;
  color: #737373;
  font-variant-numeric: tabular-nums;
}

.an-tl__delta {
  font-size: 0.6875rem;
  color: #a3a3a3;
  font-style: italic;
}

.an-tl__type {
  font-size: 0.875rem;
  font-weight: 500;
  color: #171717;
}

.an-tl__detail {
  font-size: 0.8125rem;
  color: #525252;
  word-break: break-word;
}

.an-tl__empty {
  padding: 1.5rem;
  text-align: center;
  color: #737373;
  font-size: 0.875rem;
  border: 1px dashed #e5e5e5;
  border-radius: 10px;
}
```

- [ ] **Step 4: Run tests**

```bash
npx vitest run src/components/admin/analytics/__tests__/SessionTimeline.test.tsx
```

Expected: 4/4 pass.

- [ ] **Step 5: Update barrel**

Append to `src/components/admin/analytics/index.ts`:

```typescript
export { SessionTimeline } from './SessionTimeline';
export type { TimelineEvent } from './SessionTimeline';
```

- [ ] **Step 6: Commit**

```bash
git add src/components/admin/analytics/SessionTimeline.tsx src/components/admin/analytics/SessionTimeline.module.css src/components/admin/analytics/__tests__/SessionTimeline.test.tsx src/components/admin/analytics/index.ts
git commit -m "feat(admin/analytics): SessionTimeline component with time deltas"
```

---

## Task 5: `useSessionDetail` hook + `SessionDrawer` component

**Files:**
- Create: `src/hooks/admin/analytics/useSessionDetail.ts`
- Create: `src/components/admin/analytics/SessionDrawer.tsx`
- Create: `src/components/admin/analytics/SessionDrawer.module.css`
- Modify: `src/hooks/admin/analytics/index.ts`
- Modify: `src/components/admin/analytics/index.ts`

**Why:** Hook fetches the session header (already in list) + the full event list for that session. Drawer is the side modal that wraps the timeline + a summary header. The drawer is opened by clicking a row in SessionsExplorer.

- [ ] **Step 1: Implement `useSessionDetail`**

`src/hooks/admin/analytics/useSessionDetail.ts`:

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { TimelineEvent } from '@components/admin/analytics';

export function useSessionDetail(sessionId: string | null) {
  return useQuery({
    queryKey: ['admin-analytics', 'session-detail', sessionId],
    enabled: sessionId !== null,
    staleTime: 60_000,
    queryFn: async (): Promise<TimelineEvent[]> => {
      if (sessionId === null) return [];
      const { data, error } = await supabase
        .from('analytics_events')
        .select('id, event_type, created_at, page_path, cta_id, duration_ms, scroll_depth')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return ((data as Array<{ id: string; event_type: string; created_at: string; page_path: string | null; cta_id: string | null; duration_ms: number | null; scroll_depth: number | null }>) ?? []).map(r => ({
        id: r.id,
        eventType: r.event_type,
        createdAt: r.created_at,
        pagePath: r.page_path,
        ctaId: r.cta_id,
        durationMs: r.duration_ms,
        scrollDepth: r.scroll_depth,
      }));
    },
  });
}
```

- [ ] **Step 2: Implement `SessionDrawer`**

`src/components/admin/analytics/SessionDrawer.tsx`:

```tsx
import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { SessionTimeline, type TimelineEvent } from './SessionTimeline';
import s from './SessionDrawer.module.css';

interface SessionDrawerProps {
  open: boolean;
  onClose: () => void;
  sessionId: string | null;
  visitorId: string | null;
  startedAt?: string;
  durationSeconds?: number | null;
  landingPage?: string | null;
  exitPage?: string | null;
  utmSource?: string | null;
  device?: string | null;
  country?: string | null;
  events: TimelineEvent[];
  loading?: boolean;
}

const formatDuration = (s: number | null | undefined): string => {
  if (s === null || s === undefined) return '—';
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
};

export const SessionDrawer: React.FC<SessionDrawerProps> = (props) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && props.open) props.onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [props]);

  if (!props.open || !props.sessionId) return null;

  const visitorHref = props.visitorId
    ? ROUTES.ADMIN_ANALYTICS_VISITOR_DETAIL.replace(':visitorId', props.visitorId)
    : '#';

  return (
    <>
      <div className={s['an-drawer__backdrop']} onClick={props.onClose} aria-hidden />
      <aside className={s['an-drawer']} role="dialog" aria-label="Detalhes da sessão">
        <header className={s['an-drawer__header']}>
          <h3 className={s['an-drawer__title']}>Sessão {props.sessionId.slice(0, 8)}…</h3>
          <button type="button" onClick={props.onClose} className={s['an-drawer__close']} aria-label="Fechar">×</button>
        </header>
        <dl className={s['an-drawer__meta']}>
          <div><dt>Iniciada</dt><dd>{props.startedAt ? new Date(props.startedAt).toLocaleString('pt-BR') : '—'}</dd></div>
          <div><dt>Duração</dt><dd>{formatDuration(props.durationSeconds ?? null)}</dd></div>
          <div><dt>Entrada</dt><dd>{props.landingPage ?? '—'}</dd></div>
          <div><dt>Saída</dt><dd>{props.exitPage ?? '—'}</dd></div>
          <div><dt>Fonte</dt><dd>{props.utmSource ?? '(direct)'}</dd></div>
          <div><dt>Dispositivo</dt><dd>{props.device ?? '—'}</dd></div>
          <div><dt>País</dt><dd>{props.country ?? '—'}</dd></div>
          <div><dt>Visitante</dt><dd>
            {props.visitorId ? (
              <Link to={visitorHref} className={s['an-drawer__link']}>{props.visitorId.slice(0, 8)}… ↗</Link>
            ) : '—'}
          </dd></div>
        </dl>
        <section className={s['an-drawer__timeline']}>
          <h4 className={s['an-drawer__h4']}>Linha do tempo</h4>
          <SessionTimeline events={props.events} loading={props.loading} />
        </section>
      </aside>
    </>
  );
};
```

- [ ] **Step 3: CSS**

`src/components/admin/analytics/SessionDrawer.module.css`:

```css
.an-drawer__backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.32);
  z-index: 50;
}

.an-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(520px, 95vw);
  background: white;
  z-index: 51;
  display: flex;
  flex-direction: column;
  box-shadow: -8px 0 24px rgba(0, 0, 0, 0.12);
  overflow-y: auto;
}

.an-drawer__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid #e5e5e5;
  position: sticky;
  top: 0;
  background: white;
  z-index: 1;
}

.an-drawer__title {
  font-size: 1rem;
  font-weight: 600;
  color: #171717;
  margin: 0;
}

.an-drawer__close {
  border: none;
  background: transparent;
  font-size: 1.5rem;
  line-height: 1;
  color: #737373;
  cursor: pointer;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
}

.an-drawer__close:hover {
  background: #f5f5f5;
  color: #171717;
}

.an-drawer__meta {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.625rem 1rem;
  margin: 0;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid #e5e5e5;
  font-size: 0.8125rem;
}

.an-drawer__meta > div {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  min-width: 0;
}

.an-drawer__meta dt {
  font-size: 0.6875rem;
  color: #737373;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  font-weight: 500;
}

.an-drawer__meta dd {
  margin: 0;
  color: #171717;
  word-break: break-word;
}

.an-drawer__link {
  color: #e6a57e;
  text-decoration: none;
}

.an-drawer__link:hover {
  text-decoration: underline;
}

.an-drawer__timeline {
  padding: 1rem 1.25rem;
  flex: 1;
}

.an-drawer__h4 {
  font-size: 0.875rem;
  font-weight: 600;
  color: #171717;
  margin: 0 0 0.75rem;
}

@media (max-width: 480px) {
  .an-drawer__meta {
    grid-template-columns: 1fr;
  }
}
```

- [ ] **Step 4: Update barrels**

Append to `src/hooks/admin/analytics/index.ts`:

```typescript
export { useSessionDetail } from './useSessionDetail';
```

Append to `src/components/admin/analytics/index.ts`:

```typescript
export { SessionDrawer } from './SessionDrawer';
```

- [ ] **Step 5: Verify**

```bash
npx tsc --noEmit 2>&1 | tail -5
```

- [ ] **Step 6: Commit**

```bash
git add src/hooks/admin/analytics/useSessionDetail.ts src/hooks/admin/analytics/index.ts src/components/admin/analytics/SessionDrawer.tsx src/components/admin/analytics/SessionDrawer.module.css src/components/admin/analytics/index.ts
git commit -m "feat(admin/analytics): useSessionDetail hook + SessionDrawer component"
```

---

## Task 6: `SessionsExplorerPage`

**Files:**
- Modify: `src/pages/admin/analytics/SessionsExplorerPage.tsx`
- Create: `src/pages/admin/analytics/SessionsExplorerPage.module.css`

**Why:** Assembles useSessionList + DataTable + Pagination + SessionDrawer + useSessionDetail.

- [ ] **Step 1: Implement page**

`src/pages/admin/analytics/SessionsExplorerPage.tsx`:

```tsx
import React, { useState } from 'react';
import { DataTable, type DataTableColumn, Pagination, SessionDrawer } from '@components/admin/analytics';
import { useSessionList, useSessionDetail, type SessionRow } from '@hooks/admin/analytics';
import s from './SessionsExplorerPage.module.css';

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

const formatDuration = (sec: number | null): string => {
  if (sec === null) return '—';
  if (sec < 60) return `${sec}s`;
  return `${Math.floor(sec / 60)}m ${sec % 60}s`;
};

export const SessionsExplorerPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [openSession, setOpenSession] = useState<SessionRow | null>(null);
  const list = useSessionList(page, 50);
  const detail = useSessionDetail(openSession?.sessionId ?? null);

  const columns: DataTableColumn<SessionRow>[] = [
    { key: 'started', header: 'Iniciada', render: r => formatDateTime(r.startedAt) },
    { key: 'dur', header: 'Duração', render: r => formatDuration(r.durationSeconds), align: 'right' },
    { key: 'visitor', header: 'Visitante', render: r => <code className={s['code']}>{r.visitorId.slice(0, 8)}…</code> },
    { key: 'flow', header: 'Entrada → Saída', render: r => `${r.landingPage ?? '—'} → ${r.exitPage ?? '—'}` },
    { key: 'pages', header: 'Páginas', render: r => r.pagesViewed.toLocaleString('pt-BR'), align: 'right' },
    { key: 'events', header: 'Eventos', render: r => r.eventsCount.toLocaleString('pt-BR'), align: 'right' },
    { key: 'src', header: 'Fonte', render: r => r.utmSource ?? '(direct)' },
    { key: 'device', header: 'Dispositivo', render: r => r.deviceType ?? '—' },
    { key: 'country', header: 'País', render: r => r.country ?? '—' },
  ];

  return (
    <div className={s['sessions']}>
      <div className={s['sessions__table-wrap']}>
        <table className={s['sessions__hint']} aria-hidden>
          <caption>Clique em uma linha para ver a linha do tempo da sessão.</caption>
        </table>
        <div onClick={(e) => {
          const row = (e.target as HTMLElement).closest('tr[data-session-id]');
          if (row) {
            const id = row.getAttribute('data-session-id');
            const found = list.data?.rows.find(r => r.sessionId === id) ?? null;
            setOpenSession(found);
          }
        }}>
          <DataTable
            rows={(list.data?.rows ?? []).map(r => ({ ...r, id: r.sessionId } as SessionRow & { id: string }))}
            columns={columns}
            loading={list.isLoading}
            emptyMessage="Sem sessões no período."
          />
        </div>
      </div>
      <Pagination
        page={page}
        pageSize={50}
        total={list.data?.total ?? 0}
        onPageChange={setPage}
      />
      <SessionDrawer
        open={openSession !== null}
        onClose={() => setOpenSession(null)}
        sessionId={openSession?.sessionId ?? null}
        visitorId={openSession?.visitorId ?? null}
        startedAt={openSession?.startedAt}
        durationSeconds={openSession?.durationSeconds ?? null}
        landingPage={openSession?.landingPage}
        exitPage={openSession?.exitPage}
        utmSource={openSession?.utmSource}
        device={openSession?.deviceType}
        country={openSession?.country}
        events={detail.data ?? []}
        loading={detail.isLoading}
      />
    </div>
  );
};
```

**Note about row clicks:** The above uses event delegation on the parent div. The `DataTable` from Phase 4 doesn't take an `onRowClick` prop. We pass extra `data-session-id` attributes by adapting the DataTable internally — but DataTable as written doesn't support that.

**Cleaner alternative — extend DataTable to accept `onRowClick`.** Modify `src/components/admin/analytics/DataTable.tsx` to add an optional `onRowClick?: (row: T) => void` prop and wire it onto `<tr onClick={...}>`. This is the proper fix.

Replace Step 1 above with the following two-substep flow:

- [ ] **Step 1a: Extend `DataTable` with `onRowClick`**

Edit `src/components/admin/analytics/DataTable.tsx`. Find the `DataTableProps<T>` interface and add:

```typescript
  onRowClick?: (row: T) => void;
```

Then in the `<tr>` rendering, change:

```tsx
            <tr key={row.id ?? i} className={s['an-dt__tr']}>
```

to:

```tsx
            <tr
              key={row.id ?? i}
              className={`${s['an-dt__tr']}${onRowClick ? ` ${s['an-dt__tr--clickable']}` : ''}`}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
```

Destructure `onRowClick` in the function signature alongside the existing props.

Add to `DataTable.module.css` (under existing `.an-dt__tr`):

```css
.an-dt__tr--clickable {
  cursor: pointer;
}

.an-dt__tr--clickable:hover .an-dt__td {
  background: #fafafa;
}
```

- [ ] **Step 1b: Implement page using `onRowClick`**

`src/pages/admin/analytics/SessionsExplorerPage.tsx` (replace the previous version):

```tsx
import React, { useState } from 'react';
import { DataTable, type DataTableColumn, Pagination, SessionDrawer } from '@components/admin/analytics';
import { useSessionList, useSessionDetail, type SessionRow } from '@hooks/admin/analytics';
import s from './SessionsExplorerPage.module.css';

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

const formatDuration = (sec: number | null): string => {
  if (sec === null) return '—';
  if (sec < 60) return `${sec}s`;
  return `${Math.floor(sec / 60)}m ${sec % 60}s`;
};

export const SessionsExplorerPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [openSession, setOpenSession] = useState<SessionRow | null>(null);
  const list = useSessionList(page, 50);
  const detail = useSessionDetail(openSession?.sessionId ?? null);

  const columns: DataTableColumn<SessionRow>[] = [
    { key: 'started', header: 'Iniciada', render: r => formatDateTime(r.startedAt) },
    { key: 'dur', header: 'Duração', render: r => formatDuration(r.durationSeconds), align: 'right' },
    { key: 'visitor', header: 'Visitante', render: r => <code className={s['code']}>{r.visitorId.slice(0, 8)}…</code> },
    { key: 'flow', header: 'Entrada → Saída', render: r => `${r.landingPage ?? '—'} → ${r.exitPage ?? '—'}` },
    { key: 'pages', header: 'Páginas', render: r => r.pagesViewed.toLocaleString('pt-BR'), align: 'right' },
    { key: 'events', header: 'Eventos', render: r => r.eventsCount.toLocaleString('pt-BR'), align: 'right' },
    { key: 'src', header: 'Fonte', render: r => r.utmSource ?? '(direct)' },
    { key: 'device', header: 'Dispositivo', render: r => r.deviceType ?? '—' },
    { key: 'country', header: 'País', render: r => r.country ?? '—' },
  ];

  return (
    <div className={s['sessions']}>
      <p className={s['sessions__hint']}>Clique em uma linha para ver a linha do tempo da sessão.</p>
      <DataTable
        rows={list.data?.rows ?? []}
        columns={columns}
        loading={list.isLoading}
        emptyMessage="Sem sessões no período."
        onRowClick={setOpenSession}
      />
      <Pagination
        page={page}
        pageSize={50}
        total={list.data?.total ?? 0}
        onPageChange={setPage}
      />
      <SessionDrawer
        open={openSession !== null}
        onClose={() => setOpenSession(null)}
        sessionId={openSession?.sessionId ?? null}
        visitorId={openSession?.visitorId ?? null}
        startedAt={openSession?.startedAt}
        durationSeconds={openSession?.durationSeconds ?? null}
        landingPage={openSession?.landingPage}
        exitPage={openSession?.exitPage}
        utmSource={openSession?.utmSource}
        device={openSession?.deviceType}
        country={openSession?.country}
        events={detail.data ?? []}
        loading={detail.isLoading}
      />
    </div>
  );
};
```

- [ ] **Step 2: CSS**

`src/pages/admin/analytics/SessionsExplorerPage.module.css`:

```css
.sessions {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.sessions__hint {
  font-size: 0.8125rem;
  color: #737373;
  margin: 0;
}

.code {
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  font-size: 0.8125rem;
  color: #525252;
  background: #f5f5f5;
  padding: 0.125rem 0.375rem;
  border-radius: 4px;
}
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit 2>&1 | tail -5
npm run build 2>&1 | tail -3
```

- [ ] **Step 4: Commit**

```bash
git add src/components/admin/analytics/DataTable.tsx src/components/admin/analytics/DataTable.module.css src/pages/admin/analytics/SessionsExplorerPage.tsx src/pages/admin/analytics/SessionsExplorerPage.module.css
git commit -m "feat(admin/analytics): SessionsExplorerPage with paginated table + drawer"
```

---

## Task 7: `useVisitorList` hook

**Files:**
- Create: `src/hooks/admin/analytics/useVisitorList.ts`
- Modify: `src/hooks/admin/analytics/index.ts`

**Why:** Paginated visitor list. Reads from `visitor_profile` directly.

- [ ] **Step 1: Implement**

`src/hooks/admin/analytics/useVisitorList.ts`:

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';

export interface VisitorRow {
  visitorId: string;
  firstSeenAt: string;
  lastSeenAt: string;
  totalSessions: number;
  totalEvents: number;
  firstUtmSource: string | null;
  lastUtmSource: string | null;
  lastCountry: string | null;
  lastDeviceType: string | null;
  userId: string | null;
}

interface RawRow {
  visitor_id: string;
  first_seen_at: string;
  last_seen_at: string;
  total_sessions: number;
  total_events: number;
  first_utm_source: string | null;
  last_utm_source: string | null;
  last_country: string | null;
  last_device_type: string | null;
  user_id: string | null;
}

export interface VisitorListResult {
  rows: VisitorRow[];
  total: number;
}

export function useVisitorList(page = 1, pageSize = 50) {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  return useQuery({
    queryKey: ['admin-analytics', 'visitor-list', range.startISO, range.endISO, filters.includeBots, filters.device, page, pageSize],
    staleTime: 60_000,
    queryFn: async (): Promise<VisitorListResult> => {
      let query = supabase
        .from('visitor_profile')
        .select(
          'visitor_id, first_seen_at, last_seen_at, total_sessions, total_events, first_utm_source, last_utm_source, last_country, last_device_type, user_id',
          { count: 'exact' }
        )
        .gte('last_seen_at', range.startISO)
        .lte('last_seen_at', range.endISO);

      if (!filters.includeBots) query = query.eq('is_bot', false);
      if (filters.device !== 'all') query = query.eq('last_device_type', filters.device);

      const { data, count, error } = await query
        .order('last_seen_at', { ascending: false })
        .range(from, to);

      if (error) throw error;

      const rows: VisitorRow[] = ((data as RawRow[]) ?? []).map(r => ({
        visitorId: r.visitor_id,
        firstSeenAt: r.first_seen_at,
        lastSeenAt: r.last_seen_at,
        totalSessions: r.total_sessions,
        totalEvents: r.total_events,
        firstUtmSource: r.first_utm_source,
        lastUtmSource: r.last_utm_source,
        lastCountry: r.last_country,
        lastDeviceType: r.last_device_type,
        userId: r.user_id,
      }));

      return { rows, total: count ?? 0 };
    },
  });
}
```

- [ ] **Step 2: Update barrel**

Append to `src/hooks/admin/analytics/index.ts`:

```typescript
export { useVisitorList } from './useVisitorList';
export type { VisitorRow, VisitorListResult } from './useVisitorList';
```

- [ ] **Step 3: tsc + commit**

```bash
npx tsc --noEmit 2>&1 | tail -3
git add src/hooks/admin/analytics/useVisitorList.ts src/hooks/admin/analytics/index.ts
git commit -m "feat(admin/analytics): useVisitorList paginated hook"
```

---

## Task 8: `VisitorsExplorerPage`

**Files:**
- Modify: `src/pages/admin/analytics/VisitorsExplorerPage.tsx`
- Create: `src/pages/admin/analytics/VisitorsExplorerPage.module.css`

**Why:** Visitors list page. Click row → navigate to `/admin/analytics/visitors/:visitorId`.

- [ ] **Step 1: Implement**

`src/pages/admin/analytics/VisitorsExplorerPage.tsx`:

```tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DataTable, type DataTableColumn, Pagination } from '@components/admin/analytics';
import { useVisitorList, type VisitorRow } from '@hooks/admin/analytics';
import { ROUTES } from '@constants/routes';
import s from './VisitorsExplorerPage.module.css';

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

export const VisitorsExplorerPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const list = useVisitorList(page, 50);

  const columns: DataTableColumn<VisitorRow>[] = [
    { key: 'visitor', header: 'Visitante', render: r => <code className={s['code']}>{r.visitorId.slice(0, 8)}…</code> },
    { key: 'first', header: 'Primeira visita', render: r => formatDateTime(r.firstSeenAt) },
    { key: 'last', header: 'Última visita', render: r => formatDateTime(r.lastSeenAt) },
    { key: 'sessions', header: 'Sessões', render: r => r.totalSessions.toLocaleString('pt-BR'), align: 'right' },
    { key: 'events', header: 'Eventos', render: r => r.totalEvents.toLocaleString('pt-BR'), align: 'right' },
    { key: 'firstSrc', header: 'Primeira fonte', render: r => r.firstUtmSource ?? '(direct)' },
    { key: 'lastSrc', header: 'Última fonte', render: r => r.lastUtmSource ?? '(direct)' },
    { key: 'country', header: 'País', render: r => r.lastCountry ?? '—' },
    { key: 'user', header: 'Usuário', render: r => r.userId ? <code className={s['code']}>{r.userId.slice(0, 8)}…</code> : <span className={s['anon']}>anônimo</span> },
  ];

  return (
    <div className={s['visitors']}>
      <p className={s['visitors__hint']}>Clique em um visitante para ver detalhes e suas sessões.</p>
      <DataTable
        rows={list.data?.rows ?? []}
        columns={columns}
        loading={list.isLoading}
        emptyMessage="Sem visitantes no período."
        onRowClick={(row) => navigate(ROUTES.ADMIN_ANALYTICS_VISITOR_DETAIL.replace(':visitorId', row.visitorId))}
      />
      <Pagination page={page} pageSize={50} total={list.data?.total ?? 0} onPageChange={setPage} />
    </div>
  );
};
```

- [ ] **Step 2: CSS**

`src/pages/admin/analytics/VisitorsExplorerPage.module.css`:

```css
.visitors {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.visitors__hint {
  font-size: 0.8125rem;
  color: #737373;
  margin: 0;
}

.code {
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  font-size: 0.8125rem;
  color: #525252;
  background: #f5f5f5;
  padding: 0.125rem 0.375rem;
  border-radius: 4px;
}

.anon {
  color: #a3a3a3;
  font-style: italic;
  font-size: 0.8125rem;
}
```

- [ ] **Step 3: Verify + commit**

```bash
npx tsc --noEmit 2>&1 | tail -3
git add src/pages/admin/analytics/VisitorsExplorerPage.tsx src/pages/admin/analytics/VisitorsExplorerPage.module.css
git commit -m "feat(admin/analytics): VisitorsExplorerPage with paginated table"
```

---

## Task 9: `useVisitorDetail` hook + `VisitorDetailPage`

**Files:**
- Create: `src/hooks/admin/analytics/useVisitorDetail.ts`
- Modify: `src/hooks/admin/analytics/index.ts`
- Modify: `src/pages/admin/analytics/VisitorDetailPage.tsx`
- Create: `src/pages/admin/analytics/VisitorDetailPage.module.css`

**Why:** Hook fetches the visitor row + every session for that visitor + linked orders (when `user_id` is set). Page renders the attribution panel + sessions list.

- [ ] **Step 1: Implement hook**

`src/hooks/admin/analytics/useVisitorDetail.ts`:

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface VisitorProfileFull {
  visitorId: string;
  firstSeenAt: string;
  lastSeenAt: string;
  totalSessions: number;
  totalEvents: number;
  firstUtmSource: string | null;
  firstUtmMedium: string | null;
  firstUtmCampaign: string | null;
  firstReferrer: string | null;
  firstLandingPage: string | null;
  lastUtmSource: string | null;
  lastUtmMedium: string | null;
  lastUtmCampaign: string | null;
  lastReferrer: string | null;
  lastLandingPage: string | null;
  lastDeviceType: string | null;
  lastBrowser: string | null;
  lastOs: string | null;
  lastCountry: string | null;
  lastRegion: string | null;
  lastCity: string | null;
  userId: string | null;
}

export interface VisitorSession {
  sessionId: string;
  startedAt: string;
  durationSeconds: number | null;
  landingPage: string | null;
  exitPage: string | null;
  pagesViewed: number;
  eventsCount: number;
  utmSource: string | null;
  deviceType: string | null;
  country: string | null;
  isBounce: boolean | null;
}

export interface VisitorOrder {
  id: string;
  createdAt: string;
  totalAmount: number;
  status: string;
}

export interface VisitorDetail {
  profile: VisitorProfileFull | null;
  sessions: VisitorSession[];
  orders: VisitorOrder[];
}

export function useVisitorDetail(visitorId: string | undefined) {
  return useQuery({
    queryKey: ['admin-analytics', 'visitor-detail', visitorId],
    enabled: typeof visitorId === 'string' && visitorId.length > 0,
    staleTime: 60_000,
    queryFn: async (): Promise<VisitorDetail> => {
      if (!visitorId) return { profile: null, sessions: [], orders: [] };

      const profilePromise = supabase
        .from('visitor_profile')
        .select('visitor_id, first_seen_at, last_seen_at, total_sessions, total_events, first_utm_source, first_utm_medium, first_utm_campaign, first_referrer, first_landing_page, last_utm_source, last_utm_medium, last_utm_campaign, last_referrer, last_landing_page, last_device_type, last_browser, last_os, last_country, last_region, last_city, user_id')
        .eq('visitor_id', visitorId)
        .maybeSingle();

      const sessionsPromise = supabase
        .from('analytics_session')
        .select('session_id, started_at, duration_seconds, landing_page, exit_page, pages_viewed, events_count, utm_source, device_type, country, is_bounce')
        .eq('visitor_id', visitorId)
        .order('started_at', { ascending: false })
        .limit(200);

      const [{ data: profileRow, error: e1 }, { data: sessionRows, error: e2 }] = await Promise.all([profilePromise, sessionsPromise]);
      if (e1) throw e1;
      if (e2) throw e2;

      const profile: VisitorProfileFull | null = profileRow ? {
        visitorId: profileRow.visitor_id,
        firstSeenAt: profileRow.first_seen_at,
        lastSeenAt: profileRow.last_seen_at,
        totalSessions: profileRow.total_sessions,
        totalEvents: profileRow.total_events,
        firstUtmSource: profileRow.first_utm_source,
        firstUtmMedium: profileRow.first_utm_medium,
        firstUtmCampaign: profileRow.first_utm_campaign,
        firstReferrer: profileRow.first_referrer,
        firstLandingPage: profileRow.first_landing_page,
        lastUtmSource: profileRow.last_utm_source,
        lastUtmMedium: profileRow.last_utm_medium,
        lastUtmCampaign: profileRow.last_utm_campaign,
        lastReferrer: profileRow.last_referrer,
        lastLandingPage: profileRow.last_landing_page,
        lastDeviceType: profileRow.last_device_type,
        lastBrowser: profileRow.last_browser,
        lastOs: profileRow.last_os,
        lastCountry: profileRow.last_country,
        lastRegion: profileRow.last_region,
        lastCity: profileRow.last_city,
        userId: profileRow.user_id,
      } : null;

      const sessions: VisitorSession[] = (sessionRows as Array<{
        session_id: string; started_at: string; duration_seconds: number | null; landing_page: string | null; exit_page: string | null; pages_viewed: number; events_count: number; utm_source: string | null; device_type: string | null; country: string | null; is_bounce: boolean | null;
      }> ?? []).map(r => ({
        sessionId: r.session_id,
        startedAt: r.started_at,
        durationSeconds: r.duration_seconds,
        landingPage: r.landing_page,
        exitPage: r.exit_page,
        pagesViewed: r.pages_viewed,
        eventsCount: r.events_count,
        utmSource: r.utm_source,
        deviceType: r.device_type,
        country: r.country,
        isBounce: r.is_bounce,
      }));

      let orders: VisitorOrder[] = [];
      if (profile?.userId) {
        const { data: orderRows, error: e3 } = await supabase
          .from('orders')
          .select('id, created_at, total_amount, status')
          .eq('user_id', profile.userId)
          .order('created_at', { ascending: false })
          .limit(50);
        if (e3) throw e3;
        orders = (orderRows as Array<{ id: string; created_at: string; total_amount: number; status: string }> ?? []).map(o => ({
          id: o.id,
          createdAt: o.created_at,
          totalAmount: Number(o.total_amount),
          status: o.status,
        }));
      }

      return { profile, sessions, orders };
    },
  });
}
```

- [ ] **Step 2: Update barrel**

Append to `src/hooks/admin/analytics/index.ts`:

```typescript
export { useVisitorDetail } from './useVisitorDetail';
export type { VisitorDetail, VisitorProfileFull, VisitorSession, VisitorOrder } from './useVisitorDetail';
```

- [ ] **Step 3: Implement page**

`src/pages/admin/analytics/VisitorDetailPage.tsx`:

```tsx
import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { SessionDrawer, SessionTimeline, KpiCard, type TimelineEvent } from '@components/admin/analytics';
import { useVisitorDetail, useSessionDetail, type VisitorSession } from '@hooks/admin/analytics';
import s from './VisitorDetailPage.module.css';

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

export const VisitorDetailPage: React.FC = () => {
  const { visitorId } = useParams<{ visitorId: string }>();
  const detail = useVisitorDetail(visitorId);
  const [openSession, setOpenSession] = useState<VisitorSession | null>(null);
  const sessionEvents = useSessionDetail(openSession?.sessionId ?? null);

  if (detail.isLoading) return <div className={s['vd__loading']}>Carregando visitante...</div>;
  if (!detail.data?.profile) return <div className={s['vd__empty']}>Visitante não encontrado.</div>;

  const profile = detail.data.profile;
  const totalRevenue = detail.data.orders.reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className={s['vd']}>
      <header className={s['vd__header']}>
        <Link to={ROUTES.ADMIN_ANALYTICS_VISITORS} className={s['vd__back']}>← Visitantes</Link>
        <h1 className={s['vd__title']}>Visitante <code className={s['vd__code']}>{profile.visitorId.slice(0, 8)}…</code></h1>
      </header>

      <section className={s['vd__kpis']}>
        <KpiCard label="Sessões" value={profile.totalSessions} />
        <KpiCard label="Eventos" value={profile.totalEvents} />
        <KpiCard label="Pedidos" value={detail.data.orders.length} />
        <KpiCard label="Receita" value={totalRevenue} format="currency" />
      </section>

      <section className={s['vd__panel']}>
        <h2 className={s['vd__h2']}>Atribuição</h2>
        <dl className={s['vd__attr']}>
          <div><dt>Primeira visita</dt><dd>{formatDateTime(profile.firstSeenAt)}</dd></div>
          <div><dt>Última visita</dt><dd>{formatDateTime(profile.lastSeenAt)}</dd></div>
          <div><dt>Primeira fonte</dt><dd>{profile.firstUtmSource ?? '(direct)'} / {profile.firstUtmMedium ?? '(none)'}</dd></div>
          <div><dt>Última fonte</dt><dd>{profile.lastUtmSource ?? '(direct)'} / {profile.lastUtmMedium ?? '(none)'}</dd></div>
          <div><dt>Primeira campanha</dt><dd>{profile.firstUtmCampaign ?? '—'}</dd></div>
          <div><dt>Última campanha</dt><dd>{profile.lastUtmCampaign ?? '—'}</dd></div>
          <div><dt>Primeira landing</dt><dd>{profile.firstLandingPage ?? '—'}</dd></div>
          <div><dt>Último país</dt><dd>{profile.lastCountry ?? '—'}{profile.lastRegion ? `, ${profile.lastRegion}` : ''}{profile.lastCity ? `, ${profile.lastCity}` : ''}</dd></div>
          <div><dt>Último dispositivo</dt><dd>{profile.lastDeviceType ?? '—'}</dd></div>
          <div><dt>Browser/OS</dt><dd>{profile.lastBrowser ?? '—'} / {profile.lastOs ?? '—'}</dd></div>
          <div><dt>Usuário</dt><dd>{profile.userId ? <code className={s['vd__code']}>{profile.userId.slice(0, 8)}…</code> : <span className={s['vd__anon']}>anônimo</span>}</dd></div>
        </dl>
      </section>

      {detail.data.orders.length > 0 && (
        <section className={s['vd__panel']}>
          <h2 className={s['vd__h2']}>Pedidos ({detail.data.orders.length})</h2>
          <ul className={s['vd__orders']}>
            {detail.data.orders.map(o => (
              <li key={o.id} className={s['vd__order']}>
                <span className={s['vd__order-date']}>{formatDateTime(o.createdAt)}</span>
                <span className={s['vd__order-status']}>{o.status}</span>
                <span className={s['vd__order-amount']}>{o.totalAmount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={s['vd__panel']}>
        <h2 className={s['vd__h2']}>Sessões ({detail.data.sessions.length})</h2>
        <ul className={s['vd__sessions']}>
          {detail.data.sessions.map(sess => (
            <li key={sess.sessionId} className={s['vd__session']}>
              <button type="button" className={s['vd__session-btn']} onClick={() => setOpenSession(sess)}>
                <span className={s['vd__session-date']}>{formatDateTime(sess.startedAt)}</span>
                <span className={s['vd__session-meta']}>
                  {sess.pagesViewed} páginas · {sess.eventsCount} eventos · {sess.utmSource ?? '(direct)'}
                </span>
                <span className={s['vd__session-flow']}>{sess.landingPage ?? '—'} → {sess.exitPage ?? '—'}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <SessionDrawer
        open={openSession !== null}
        onClose={() => setOpenSession(null)}
        sessionId={openSession?.sessionId ?? null}
        visitorId={profile.visitorId}
        startedAt={openSession?.startedAt}
        durationSeconds={openSession?.durationSeconds ?? null}
        landingPage={openSession?.landingPage}
        exitPage={openSession?.exitPage}
        utmSource={openSession?.utmSource}
        device={openSession?.deviceType}
        country={openSession?.country}
        events={(sessionEvents.data ?? []) as TimelineEvent[]}
        loading={sessionEvents.isLoading}
      />
    </div>
  );
};
```

- [ ] **Step 4: CSS**

`src/pages/admin/analytics/VisitorDetailPage.module.css`:

```css
.vd {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.vd__header {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.vd__back {
  font-size: 0.8125rem;
  color: #737373;
  text-decoration: none;
}

.vd__back:hover {
  color: #e6a57e;
}

.vd__title {
  font-size: 1.25rem;
  font-weight: 600;
  margin: 0;
  color: #171717;
}

.vd__code {
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  font-size: 0.875rem;
  color: #525252;
  background: #f5f5f5;
  padding: 0.125rem 0.375rem;
  border-radius: 4px;
}

.vd__anon {
  color: #a3a3a3;
  font-style: italic;
}

.vd__kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.875rem;
}

.vd__panel {
  background: white;
  border: 1px solid #e5e5e5;
  border-radius: 10px;
  padding: 1rem 1.125rem;
}

.vd__h2 {
  font-size: 0.9375rem;
  font-weight: 600;
  color: #171717;
  margin: 0 0 0.75rem;
}

.vd__attr {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0.625rem 1rem;
  margin: 0;
  font-size: 0.8125rem;
}

.vd__attr > div {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.vd__attr dt {
  font-size: 0.6875rem;
  color: #737373;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  font-weight: 500;
}

.vd__attr dd {
  margin: 0;
  color: #171717;
  word-break: break-word;
}

.vd__orders {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.vd__order {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.75rem;
  background: #fafafa;
  border-radius: 6px;
  font-size: 0.8125rem;
}

.vd__order-status {
  color: #525252;
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.vd__order-amount {
  font-weight: 500;
  color: #171717;
}

.vd__sessions {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.vd__session-btn {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 0.75rem;
  padding: 0.625rem 0.75rem;
  background: #fafafa;
  border: 1px solid transparent;
  border-radius: 6px;
  font-size: 0.8125rem;
  cursor: pointer;
  width: 100%;
  text-align: left;
  font-family: inherit;
}

.vd__session-btn:hover {
  border-color: #e6a57e;
  background: white;
}

.vd__session-date {
  color: #171717;
  font-weight: 500;
}

.vd__session-meta {
  color: #737373;
  font-size: 0.75rem;
}

.vd__session-flow {
  color: #525252;
  font-size: 0.75rem;
  word-break: break-word;
}

.vd__loading,
.vd__empty {
  padding: 2rem;
  text-align: center;
  color: #737373;
  font-size: 0.875rem;
}

@media (max-width: 600px) {
  .vd__order {
    grid-template-columns: 1fr;
  }
  .vd__session-btn {
    grid-template-columns: 1fr;
  }
}
```

- [ ] **Step 5: Verify + commit**

```bash
npx tsc --noEmit 2>&1 | tail -3
npm run build 2>&1 | tail -3
git add src/hooks/admin/analytics/useVisitorDetail.ts src/hooks/admin/analytics/index.ts src/pages/admin/analytics/VisitorDetailPage.tsx src/pages/admin/analytics/VisitorDetailPage.module.css
git commit -m "feat(admin/analytics): VisitorDetailPage + useVisitorDetail hook"
```

---

## Task 10: End-to-end smoke + tests + lint

**Files:** none (verification only).

- [ ] **Step 1: Run vitest on the new test files**

```bash
cd /mnt/c/Users/mateu/OneDrive/Desktop/ModifyWeb/Modify-Web
npx vitest run src/hooks/admin/analytics src/components/admin/analytics 2>&1 | tail -10
```

Expected: 22+ pass (Phase 4's 18 + Phase 5's Pagination 5, useSessionList 2, SessionTimeline 4 = 11 new = 29 total). Actual count depends on test environment differences.

- [ ] **Step 2: Run full test suite**

```bash
npm run test 2>&1 | tail -5
```

Expected: 1090+ passing (was 1079 in Phase 4), 29 pre-existing failures unchanged.

- [ ] **Step 3: tsc + build**

```bash
npx tsc --noEmit 2>&1 | tail -5
npm run build 2>&1 | tail -5
```

Expected: tsc clean. Build succeeds.

- [ ] **Step 4: Lint**

```bash
npm run lint 2>&1 | tail -3
```

Expected: 3985 problems (baseline unchanged).

- [ ] **Step 5: Manual smoke (browser, optional)**

```bash
npm run dev
```

As an admin:
- `/admin/analytics/sessions` → table with 50 rows of sessions, pagination at bottom.
- Click a row → drawer opens on the right with session header + event timeline.
- Click visitor link in drawer → navigates to `/admin/analytics/visitors/<id>`.
- `/admin/analytics/visitors` → table with visitors, pagination.
- Click a visitor row → navigates to detail page.
- Detail page shows: 4 KPIs, attribution panel (first vs last), orders list (if user_id linked), sessions list.
- Click any session in the list → drawer opens with that session's timeline.
- ESC key or backdrop click closes the drawer.

- [ ] **Step 6: No commit needed** (verification only).

---

## Done When

- [ ] 3 new analytics tabs visible (Sessões / Visitantes), routes work.
- [ ] SessionsExplorerPage paginates 50/page, click opens drawer with timeline.
- [ ] VisitorsExplorerPage paginates 50/page, click navigates to detail.
- [ ] VisitorDetailPage shows KPIs, attribution, orders (if linked), sessions list, drawer.
- [ ] SessionTimeline renders events with time deltas.
- [ ] Pagination component works (prev/next/disabled states).
- [ ] No regressions in `npm run test` or `npm run lint`.
- [ ] `npm run build` succeeds.

---

## What this Phase does NOT do

- **No filter persistence** beyond what `useAnalyticsFilters` already provides (period, includeBots, device).
- **No bulk actions** (delete, export, mark).
- **No real-time updates** on the explorer pages.
- **No search-by-visitor-email** or similar (would need `auth.users` join with admin role).
- **No sortable columns** beyond the default `started_at desc` / `last_seen_at desc`.
- **No CSV export.**

These are deferrable polish; flag if needed.

---

## Rollback

Pure additive code change. Rollback = revert the Phase 5 commits.

```bash
git checkout phase5-drilldown
git reset --hard <last commit before Phase 5>
```

The four Phase 4 pages continue to work; only the Sessões/Visitantes tabs disappear.
