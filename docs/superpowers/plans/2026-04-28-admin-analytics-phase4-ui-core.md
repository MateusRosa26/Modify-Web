# Phase 4 — Admin Analytics UI Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the four admin-facing analytics pages (Overview, Acquisition, Behavior, Realtime) backed by the SQL layer from Phase 3, with shared filters, reusable chart components, and a sidebar entry under `/admin/analytics`.

**Architecture:** A new lazy-loaded route tree mounted at `/admin/analytics/*` with four sub-routes. Filters live in URL search params (shareable links). Hooks fan out to (a) direct SELECTs from `analytics_marketplace_daily` for the rollup-shaped pages, and (b) RPC calls (`get_funnel`, `get_acquisition_tree`, `get_realtime_24h`) for the dynamic ones. Charts use `recharts` (already in the bundle as a separate chunk). All reads are gated by `is_admin()` server-side; the admin sidebar nav entry is gated by `AdminProtectedRoute` client-side.

**Tech Stack:** React 19 + TypeScript + Vite, React Query, react-router-dom v6, recharts, CSS Modules, Supabase JS (`supabase.from(...)` and `supabase.rpc(...)`).

**Spec:** `docs/superpowers/specs/2026-04-26-admin-analytics-overhaul-design.md` ("Admin UI" section, lines 314+).

**Branch:** `phase4-admin-ui` (already created off `analytics-overhaul-test`).

---

## Scope

Phase 4 ships exactly these four pages:
- `/admin/analytics` — Overview (KPI cards + time-series + acquisition donut + top pages + bot banner)
- `/admin/analytics/acquisition` — hierarchical UTM table + first/last-touch toggle
- `/admin/analytics/behavior` — top viewed pages + configurable funnel + CTA performance
- `/admin/analytics/realtime` — active sessions + 24h sparkline + recent page_views

**Out of scope (deferred to Phase 5):** SessionsExplorer, VisitorsExplorer, SessionTimeline, drill-downs.

**Out of scope (per spec):** session replay, click heatmaps, A/B testing, CSV export, push notifications, seller-vs-marketplace comparison.

---

## File Structure

**New files:**

Routes & layout:
- `src/pages/admin/analytics/AnalyticsLayout.tsx` — shared shell with tabs + filters bar
- `src/pages/admin/analytics/AnalyticsLayout.module.css`
- `src/pages/admin/analytics/AnalyticsOverviewPage.tsx`
- `src/pages/admin/analytics/AnalyticsOverviewPage.module.css`
- `src/pages/admin/analytics/AcquisitionPage.tsx`
- `src/pages/admin/analytics/AcquisitionPage.module.css`
- `src/pages/admin/analytics/BehaviorPage.tsx`
- `src/pages/admin/analytics/BehaviorPage.module.css`
- `src/pages/admin/analytics/RealtimePage.tsx`
- `src/pages/admin/analytics/RealtimePage.module.css`
- `src/pages/admin/analytics/index.ts` — barrel

Reusable components (`src/components/admin/analytics/`):
- `AnalyticsFilters.tsx` + `.module.css`
- `KpiCard.tsx` + `.module.css`
- `TimelineChart.tsx` + `.module.css`
- `SourceDonut.tsx` + `.module.css`
- `FunnelChart.tsx` + `.module.css`
- `DataTable.tsx` + `.module.css`
- `BotBadge.tsx` + `.module.css`
- `index.ts` — barrel

Hooks (`src/hooks/admin/analytics/`):
- `useAnalyticsFilters.ts` — URL-state read/write
- `useAnalyticsKpis.ts`
- `useAnalyticsTimeseries.ts`
- `useAcquisitionBreakdown.ts`
- `usePageBehavior.ts`
- `useFunnel.ts`
- `useRealtime.ts`
- `types.ts` — shared types
- `index.ts` — barrel

Tests (co-located in `__tests__/`):
- `src/hooks/admin/analytics/__tests__/useAnalyticsFilters.test.ts`
- `src/components/admin/analytics/__tests__/KpiCard.test.tsx`
- `src/components/admin/analytics/__tests__/AnalyticsFilters.test.tsx`
- `src/components/admin/analytics/__tests__/DataTable.test.tsx`

**Modified files:**
- `src/constants/routes.ts` — add `ADMIN_ANALYTICS`, `ADMIN_ANALYTICS_ACQUISITION`, `ADMIN_ANALYTICS_BEHAVIOR`, `ADMIN_ANALYTICS_REALTIME`
- `src/components/layout/AdminLayout/AdminLayout.tsx` — add sidebar `<NavLink>` to `/admin/analytics` with `FiBarChart2` icon
- `src/app/routes/admin.routes.tsx` — add lazy import + `<Route path="analytics/*" />`

---

## Conventions

- Components: `React.FC<Props>` arrow function, named export, props as `interface` local to file.
- Hooks: camelCase `useFoo.ts`. Named exports.
- CSS Modules: kebab-case BEM-lite (e.g., `.an-kpi`, `.an-kpi__value`). Brand peach `#e6a57e`. Inter font.
- All user-facing strings pt-BR.
- React Query keys: `['admin-analytics', <page>, <filterHash>]`. Cache 60s default, 30s `staleTime` for Realtime.
- Numbers: `toLocaleString('pt-BR')` for counts, `toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })` for revenue.
- Dates: `Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })` for axis labels.

---

## Task 1: Routes scaffolding + sidebar nav entry

**Files:**
- Modify: `src/constants/routes.ts`
- Create: `src/pages/admin/analytics/AnalyticsLayout.tsx`
- Create: `src/pages/admin/analytics/AnalyticsLayout.module.css`
- Create: stub pages: `AnalyticsOverviewPage.tsx`, `AcquisitionPage.tsx`, `BehaviorPage.tsx`, `RealtimePage.tsx`
- Create: `src/pages/admin/analytics/index.ts`
- Modify: `src/app/routes/admin.routes.tsx`
- Modify: `src/components/layout/AdminLayout/AdminLayout.tsx`

**Why:** Get the route tree, sidebar entry, and shared layout shell wired before any data work. Each page is a stub returning the page name; later tasks fill them in.

- [ ] **Step 1: Add route constants**

Edit `src/constants/routes.ts`. Find the block of `ADMIN_*` constants (around line 96–105) and append:

```typescript
  ADMIN_ANALYTICS: '/admin/analytics',
  ADMIN_ANALYTICS_ACQUISITION: '/admin/analytics/acquisition',
  ADMIN_ANALYTICS_BEHAVIOR: '/admin/analytics/behavior',
  ADMIN_ANALYTICS_REALTIME: '/admin/analytics/realtime',
```

- [ ] **Step 2: Create `AnalyticsLayout` shared shell**

`src/pages/admin/analytics/AnalyticsLayout.tsx`:

```tsx
import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ROUTES } from '@constants/routes';
import s from './AnalyticsLayout.module.css';

const TABS = [
  { to: ROUTES.ADMIN_ANALYTICS, label: 'Visão Geral', end: true },
  { to: ROUTES.ADMIN_ANALYTICS_ACQUISITION, label: 'Aquisição' },
  { to: ROUTES.ADMIN_ANALYTICS_BEHAVIOR, label: 'Comportamento' },
  { to: ROUTES.ADMIN_ANALYTICS_REALTIME, label: 'Tempo Real' },
] as const;

export const AnalyticsLayout: React.FC = () => {
  return (
    <div className={s['an-layout']}>
      <Helmet>
        <title>Analytics — Modify Admin</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <header className={s['an-header']}>
        <h1 className={s['an-title']}>Analytics</h1>
        <nav className={s['an-tabs']}>
          {TABS.map(t => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `${s['an-tab']}${isActive ? ` ${s['an-tab--active']}` : ''}`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <div className={s['an-content']}>
        <Outlet />
      </div>
    </div>
  );
};
```

`src/pages/admin/analytics/AnalyticsLayout.module.css`:

```css
.an-layout {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 1.5rem;
  max-width: 1280px;
  margin: 0 auto;
}

.an-header {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  border-bottom: 1px solid #e5e5e5;
  padding-bottom: 0.75rem;
}

.an-title {
  font-size: 1.75rem;
  font-weight: 600;
  margin: 0;
  color: #171717;
}

.an-tabs {
  display: flex;
  gap: 0.25rem;
  flex-wrap: wrap;
}

.an-tab {
  padding: 0.5rem 0.875rem;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  color: #525252;
  text-decoration: none;
  transition: background 0.15s ease;
}

.an-tab:hover {
  background: #f5f5f5;
}

.an-tab--active {
  background: #fef3ec;
  color: #c87a4f;
}

.an-content {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

@media (max-width: 768px) {
  .an-layout {
    padding: 1rem;
  }

  .an-tabs {
    overflow-x: auto;
    flex-wrap: nowrap;
  }
}
```

- [ ] **Step 3: Create page stubs**

For each of `AnalyticsOverviewPage.tsx`, `AcquisitionPage.tsx`, `BehaviorPage.tsx`, `RealtimePage.tsx`, create a one-liner stub. Example for Overview:

`src/pages/admin/analytics/AnalyticsOverviewPage.tsx`:

```tsx
import React from 'react';

export const AnalyticsOverviewPage: React.FC = () => {
  return <div>Overview (stub)</div>;
};
```

Repeat for `AcquisitionPage` (`Aquisição (stub)`), `BehaviorPage` (`Comportamento (stub)`), `RealtimePage` (`Tempo Real (stub)`).

- [ ] **Step 4: Barrel export**

`src/pages/admin/analytics/index.ts`:

```typescript
export { AnalyticsLayout } from './AnalyticsLayout';
export { AnalyticsOverviewPage } from './AnalyticsOverviewPage';
export { AcquisitionPage } from './AcquisitionPage';
export { BehaviorPage } from './BehaviorPage';
export { RealtimePage } from './RealtimePage';
```

- [ ] **Step 5: Wire routes in `admin.routes.tsx`**

Open `src/app/routes/admin.routes.tsx`. After the existing lazy imports near the top, add:

```typescript
const AnalyticsLayout = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.AnalyticsLayout }))
);
const AnalyticsOverviewPage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.AnalyticsOverviewPage }))
);
const AnalyticsAcquisitionPage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.AcquisitionPage }))
);
const AnalyticsBehaviorPage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.BehaviorPage }))
);
const AnalyticsRealtimePage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.RealtimePage }))
);
```

Inside `AdminRoutesComponent` (the relative-route variant at the bottom), add a route group:

```tsx
    <Route
      path="/analytics/*"
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route element={<AnalyticsLayout />}>
                  <Route index element={<AnalyticsOverviewPage />} />
                  <Route path="acquisition" element={<AnalyticsAcquisitionPage />} />
                  <Route path="behavior" element={<AnalyticsBehaviorPage />} />
                  <Route path="realtime" element={<AnalyticsRealtimePage />} />
                </Route>
              </Routes>
            </Suspense>
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
```

Also add the same in the absolute-route export (the top `adminRoutes` JSX) so both code paths work. Use the same wrapping pattern as the other admin routes (`AdminProtectedRoute` + `AdminLayout`).

- [ ] **Step 6: Add sidebar entry**

Open `src/components/layout/AdminLayout/AdminLayout.tsx`. The icon import line currently is:

```typescript
import { FiHome, FiShoppingBag, FiLogOut, FiPackage, FiUsers, FiUser, FiTag, FiShare2 } from 'react-icons/fi';
```

Replace with (add `FiBarChart2`):

```typescript
import { FiHome, FiShoppingBag, FiLogOut, FiPackage, FiUsers, FiUser, FiTag, FiShare2, FiBarChart2 } from 'react-icons/fi';
```

Find the `<NavLink>` block for `ROUTES.ADMIN_AFFILIATES` (around line 95–104) — add a new `<NavLink>` BEFORE it:

```tsx
          <NavLink
            to={ROUTES.ADMIN_ANALYTICS}
            className={({ isActive }) => `${s['admin-sidebar-link']}${isActive ? ` ${s.active}` : ''}`}
          >
            <FiBarChart2 size={20} />
            <span>Analytics</span>
          </NavLink>
```

- [ ] **Step 7: Manual smoke**

```bash
cd /mnt/c/Users/mateu/OneDrive/Desktop/ModifyWeb/Modify-Web
npm run dev
```

Navigate to `http://localhost:8080/admin/analytics` (logged in as admin). You should see:
- Sidebar entry "Analytics" highlighted.
- Header "Analytics" with 4 tabs: Visão Geral / Aquisição / Comportamento / Tempo Real.
- Tab body shows "Overview (stub)" by default; clicking each tab navigates and shows its stub.
- URLs change to `/acquisition`, `/behavior`, `/realtime`.

If routing fails (blank page), most likely cause is the relative `<Route>` paths inside the `<Routes>` aren't matching. Double-check the `path="/analytics/*"` parent has the trailing `*`.

- [ ] **Step 8: Commit**

```bash
git add src/constants/routes.ts src/pages/admin/analytics/ src/app/routes/admin.routes.tsx src/components/layout/AdminLayout/AdminLayout.tsx
git commit -m "feat(admin/analytics): route scaffolding + sidebar entry + page stubs"
```

---

## Task 2: `useAnalyticsFilters` hook (URL state)

**Files:**
- Create: `src/hooks/admin/analytics/useAnalyticsFilters.ts`
- Create: `src/hooks/admin/analytics/types.ts`
- Create: `src/hooks/admin/analytics/__tests__/useAnalyticsFilters.test.ts`

**Why:** Filters are shareable links — period, device, includeBots, etc. live in the URL. This hook is the single source of truth read by every analytics hook below.

- [ ] **Step 1: Define shared types**

`src/hooks/admin/analytics/types.ts`:

```typescript
export type AnalyticsPeriod = 'today' | '7d' | '30d' | '90d' | 'custom';

export type AnalyticsDevice = 'all' | 'mobile' | 'desktop' | 'tablet';

export type AcquisitionAttribution = 'first' | 'last';

export interface AnalyticsFilters {
  period: AnalyticsPeriod;
  /** ISO date 'YYYY-MM-DD'. Used only when period === 'custom'. */
  customStart?: string;
  customEnd?: string;
  device: AnalyticsDevice;
  includeBots: boolean;
  /** For acquisition page only. */
  attribution: AcquisitionAttribution;
}

export interface DateRange {
  startISO: string;
  endISO: string;
}
```

- [ ] **Step 2: Write the failing tests**

`src/hooks/admin/analytics/__tests__/useAnalyticsFilters.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useAnalyticsFilters } from '../useAnalyticsFilters';
import type { ReactNode } from 'react';

const wrapper = (initial: string) => ({ children }: { children: ReactNode }) => (
  <MemoryRouter initialEntries={[initial]}>{children}</MemoryRouter>
);

describe('useAnalyticsFilters', () => {
  it('returns defaults when no params present', () => {
    const { result } = renderHook(() => useAnalyticsFilters(), { wrapper: wrapper('/admin/analytics') });
    expect(result.current.filters.period).toBe('7d');
    expect(result.current.filters.device).toBe('all');
    expect(result.current.filters.includeBots).toBe(false);
    expect(result.current.filters.attribution).toBe('last');
  });

  it('reads period and device from URL', () => {
    const { result } = renderHook(() => useAnalyticsFilters(), {
      wrapper: wrapper('/admin/analytics?period=30d&device=mobile'),
    });
    expect(result.current.filters.period).toBe('30d');
    expect(result.current.filters.device).toBe('mobile');
  });

  it('parses includeBots=1 as true', () => {
    const { result } = renderHook(() => useAnalyticsFilters(), {
      wrapper: wrapper('/admin/analytics?includeBots=1'),
    });
    expect(result.current.filters.includeBots).toBe(true);
  });

  it('updates URL on setFilters', () => {
    const { result } = renderHook(() => useAnalyticsFilters(), { wrapper: wrapper('/admin/analytics') });
    act(() => result.current.setFilters({ period: '30d' }));
    expect(result.current.filters.period).toBe('30d');
  });

  it('toRange returns ISO dates for 7d period', () => {
    const { result } = renderHook(() => useAnalyticsFilters(), { wrapper: wrapper('/admin/analytics') });
    const range = result.current.toRange();
    expect(range.startISO).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(range.endISO).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(new Date(range.endISO).getTime()).toBeGreaterThan(new Date(range.startISO).getTime());
  });

  it('toRange uses custom dates when period=custom', () => {
    const { result } = renderHook(() => useAnalyticsFilters(), {
      wrapper: wrapper('/admin/analytics?period=custom&customStart=2026-04-01&customEnd=2026-04-15'),
    });
    const range = result.current.toRange();
    expect(range.startISO.startsWith('2026-04-01')).toBe(true);
    expect(range.endISO.startsWith('2026-04-15')).toBe(true);
  });
});
```

- [ ] **Step 3: Run tests — they should fail with import error**

```bash
npx vitest run src/hooks/admin/analytics/__tests__/useAnalyticsFilters.test.ts
```

Expected: FAIL `Cannot find module '../useAnalyticsFilters'`.

- [ ] **Step 4: Implement the hook**

`src/hooks/admin/analytics/useAnalyticsFilters.ts`:

```typescript
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { AnalyticsFilters, AnalyticsPeriod, AnalyticsDevice, AcquisitionAttribution, DateRange } from './types';

const DEFAULT_FILTERS: AnalyticsFilters = {
  period: '7d',
  device: 'all',
  includeBots: false,
  attribution: 'last',
};

const VALID_PERIODS: AnalyticsPeriod[] = ['today', '7d', '30d', '90d', 'custom'];
const VALID_DEVICES: AnalyticsDevice[] = ['all', 'mobile', 'desktop', 'tablet'];
const VALID_ATTRIBUTIONS: AcquisitionAttribution[] = ['first', 'last'];

function parseFilters(params: URLSearchParams): AnalyticsFilters {
  const period = params.get('period');
  const device = params.get('device');
  const attribution = params.get('attribution');
  const includeBots = params.get('includeBots') === '1';

  return {
    period: period && VALID_PERIODS.includes(period as AnalyticsPeriod)
      ? (period as AnalyticsPeriod)
      : DEFAULT_FILTERS.period,
    customStart: params.get('customStart') ?? undefined,
    customEnd: params.get('customEnd') ?? undefined,
    device: device && VALID_DEVICES.includes(device as AnalyticsDevice)
      ? (device as AnalyticsDevice)
      : DEFAULT_FILTERS.device,
    includeBots,
    attribution: attribution && VALID_ATTRIBUTIONS.includes(attribution as AcquisitionAttribution)
      ? (attribution as AcquisitionAttribution)
      : DEFAULT_FILTERS.attribution,
  };
}

function toRangeFromPeriod(filters: AnalyticsFilters): DateRange {
  if (filters.period === 'custom' && filters.customStart && filters.customEnd) {
    return {
      startISO: new Date(`${filters.customStart}T00:00:00.000Z`).toISOString(),
      endISO: new Date(`${filters.customEnd}T23:59:59.999Z`).toISOString(),
    };
  }

  const now = new Date();
  const end = new Date(now);
  const start = new Date(now);

  switch (filters.period) {
    case 'today':
      start.setUTCHours(0, 0, 0, 0);
      break;
    case '7d':
      start.setUTCDate(start.getUTCDate() - 7);
      break;
    case '30d':
      start.setUTCDate(start.getUTCDate() - 30);
      break;
    case '90d':
      start.setUTCDate(start.getUTCDate() - 90);
      break;
    default:
      start.setUTCDate(start.getUTCDate() - 7);
  }

  return { startISO: start.toISOString(), endISO: end.toISOString() };
}

export interface UseAnalyticsFiltersReturn {
  filters: AnalyticsFilters;
  setFilters: (patch: Partial<AnalyticsFilters>) => void;
  toRange: () => DateRange;
}

export function useAnalyticsFilters(): UseAnalyticsFiltersReturn {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);

  const setFilters = useCallback(
    (patch: Partial<AnalyticsFilters>) => {
      const next = new URLSearchParams(params);
      const merged = { ...filters, ...patch };

      if (merged.period === DEFAULT_FILTERS.period) next.delete('period');
      else next.set('period', merged.period);

      if (merged.period === 'custom') {
        if (merged.customStart) next.set('customStart', merged.customStart);
        else next.delete('customStart');
        if (merged.customEnd) next.set('customEnd', merged.customEnd);
        else next.delete('customEnd');
      } else {
        next.delete('customStart');
        next.delete('customEnd');
      }

      if (merged.device === DEFAULT_FILTERS.device) next.delete('device');
      else next.set('device', merged.device);

      if (merged.includeBots) next.set('includeBots', '1');
      else next.delete('includeBots');

      if (merged.attribution === DEFAULT_FILTERS.attribution) next.delete('attribution');
      else next.set('attribution', merged.attribution);

      setParams(next, { replace: true });
    },
    [filters, params, setParams]
  );

  const toRange = useCallback(() => toRangeFromPeriod(filters), [filters]);

  return { filters, setFilters, toRange };
}
```

- [ ] **Step 5: Run tests — should pass**

```bash
npx vitest run src/hooks/admin/analytics/__tests__/useAnalyticsFilters.test.ts
```

Expected: 6/6 pass.

- [ ] **Step 6: Commit**

```bash
git add src/hooks/admin/analytics/useAnalyticsFilters.ts src/hooks/admin/analytics/types.ts src/hooks/admin/analytics/__tests__/useAnalyticsFilters.test.ts
git commit -m "feat(admin/analytics): useAnalyticsFilters URL-state hook"
```

---

## Task 3: `AnalyticsFilters` component

**Files:**
- Create: `src/components/admin/analytics/AnalyticsFilters.tsx`
- Create: `src/components/admin/analytics/AnalyticsFilters.module.css`
- Create: `src/components/admin/analytics/__tests__/AnalyticsFilters.test.tsx`

**Why:** A small toolbar shown on every analytics page. Wraps `useAnalyticsFilters` into a UI: period dropdown, device dropdown, includeBots checkbox.

- [ ] **Step 1: Write the failing test**

`src/components/admin/analytics/__tests__/AnalyticsFilters.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AnalyticsFilters } from '../AnalyticsFilters';

describe('AnalyticsFilters', () => {
  it('renders period select with default 7d', () => {
    render(
      <MemoryRouter initialEntries={['/admin/analytics']}>
        <AnalyticsFilters />
      </MemoryRouter>
    );
    const periodSelect = screen.getByLabelText(/período/i) as HTMLSelectElement;
    expect(periodSelect.value).toBe('7d');
  });

  it('changes period when user picks 30d', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/admin/analytics']}>
        <AnalyticsFilters />
      </MemoryRouter>
    );
    const periodSelect = screen.getByLabelText(/período/i);
    await user.selectOptions(periodSelect, '30d');
    expect((periodSelect as HTMLSelectElement).value).toBe('30d');
  });

  it('toggles includeBots checkbox', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/admin/analytics']}>
        <AnalyticsFilters />
      </MemoryRouter>
    );
    const cb = screen.getByLabelText(/incluir bots/i) as HTMLInputElement;
    expect(cb.checked).toBe(false);
    await user.click(cb);
    expect(cb.checked).toBe(true);
  });
});
```

- [ ] **Step 2: Implement the component**

`src/components/admin/analytics/AnalyticsFilters.tsx`:

```tsx
import React from 'react';
import { useAnalyticsFilters } from '@hooks/admin/analytics/useAnalyticsFilters';
import type { AnalyticsPeriod, AnalyticsDevice } from '@hooks/admin/analytics/types';
import s from './AnalyticsFilters.module.css';

const PERIOD_OPTIONS: Array<{ value: AnalyticsPeriod; label: string }> = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: 'Últimos 7 dias' },
  { value: '30d', label: 'Últimos 30 dias' },
  { value: '90d', label: 'Últimos 90 dias' },
  { value: 'custom', label: 'Personalizado' },
];

const DEVICE_OPTIONS: Array<{ value: AnalyticsDevice; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'mobile', label: 'Mobile' },
  { value: 'desktop', label: 'Desktop' },
  { value: 'tablet', label: 'Tablet' },
];

export const AnalyticsFilters: React.FC = () => {
  const { filters, setFilters } = useAnalyticsFilters();

  return (
    <div className={s['an-filters']}>
      <label className={s['an-filters__field']}>
        <span className={s['an-filters__label']}>Período</span>
        <select
          className={s['an-filters__select']}
          value={filters.period}
          onChange={e => setFilters({ period: e.target.value as AnalyticsPeriod })}
        >
          {PERIOD_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>

      {filters.period === 'custom' && (
        <>
          <label className={s['an-filters__field']}>
            <span className={s['an-filters__label']}>Início</span>
            <input
              type="date"
              className={s['an-filters__select']}
              value={filters.customStart ?? ''}
              onChange={e => setFilters({ customStart: e.target.value })}
            />
          </label>
          <label className={s['an-filters__field']}>
            <span className={s['an-filters__label']}>Fim</span>
            <input
              type="date"
              className={s['an-filters__select']}
              value={filters.customEnd ?? ''}
              onChange={e => setFilters({ customEnd: e.target.value })}
            />
          </label>
        </>
      )}

      <label className={s['an-filters__field']}>
        <span className={s['an-filters__label']}>Dispositivo</span>
        <select
          className={s['an-filters__select']}
          value={filters.device}
          onChange={e => setFilters({ device: e.target.value as AnalyticsDevice })}
        >
          {DEVICE_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>

      <label className={s['an-filters__checkbox']}>
        <input
          type="checkbox"
          checked={filters.includeBots}
          onChange={e => setFilters({ includeBots: e.target.checked })}
        />
        <span>Incluir bots</span>
      </label>
    </div>
  );
};
```

- [ ] **Step 3: Add CSS**

`src/components/admin/analytics/AnalyticsFilters.module.css`:

```css
.an-filters {
  display: flex;
  gap: 0.75rem;
  align-items: end;
  flex-wrap: wrap;
  padding: 0.875rem;
  background: #fafafa;
  border: 1px solid #e5e5e5;
  border-radius: 8px;
}

.an-filters__field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 140px;
}

.an-filters__label {
  font-size: 0.75rem;
  font-weight: 500;
  color: #737373;
  text-transform: uppercase;
  letter-spacing: 0.025em;
}

.an-filters__select {
  padding: 0.5rem 0.625rem;
  font-size: 0.875rem;
  border: 1px solid #d4d4d4;
  border-radius: 6px;
  background: white;
  color: #171717;
  font-family: inherit;
}

.an-filters__select:focus {
  outline: 2px solid #e6a57e;
  outline-offset: -1px;
  border-color: transparent;
}

.an-filters__checkbox {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.875rem;
  color: #525252;
  cursor: pointer;
  margin-bottom: 0.375rem;
}

.an-filters__checkbox input {
  cursor: pointer;
}

@media (max-width: 640px) {
  .an-filters {
    flex-direction: column;
    align-items: stretch;
  }

  .an-filters__field {
    min-width: 0;
  }
}
```

- [ ] **Step 4: Run tests**

```bash
npx vitest run src/components/admin/analytics/__tests__/AnalyticsFilters.test.tsx
```

Expected: 3/3 pass.

- [ ] **Step 5: Wire into `AnalyticsLayout`**

Edit `src/pages/admin/analytics/AnalyticsLayout.tsx`. Import the component:

```tsx
import { AnalyticsFilters } from '@components/admin/analytics/AnalyticsFilters';
```

Add inside `<header>`, after `<nav>`:

```tsx
        <AnalyticsFilters />
```

- [ ] **Step 6: Commit**

```bash
git add src/components/admin/analytics/AnalyticsFilters.tsx src/components/admin/analytics/AnalyticsFilters.module.css src/components/admin/analytics/__tests__/AnalyticsFilters.test.tsx src/pages/admin/analytics/AnalyticsLayout.tsx
git commit -m "feat(admin/analytics): AnalyticsFilters component + wired into layout"
```

---

## Task 4: `KpiCard` + `BotBadge` components

**Files:**
- Create: `src/components/admin/analytics/KpiCard.tsx`
- Create: `src/components/admin/analytics/KpiCard.module.css`
- Create: `src/components/admin/analytics/BotBadge.tsx`
- Create: `src/components/admin/analytics/BotBadge.module.css`
- Create: `src/components/admin/analytics/__tests__/KpiCard.test.tsx`

**Why:** Two small presentational atoms used by Overview and Realtime. KpiCard shows a metric with optional Δ% vs previous; BotBadge is the small "Bots filtered" pill.

- [ ] **Step 1: Write the failing test**

`src/components/admin/analytics/__tests__/KpiCard.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { KpiCard } from '../KpiCard';

describe('KpiCard', () => {
  it('renders label, value, and unit', () => {
    render(<KpiCard label="Sessões" value={1234} />);
    expect(screen.getByText('Sessões')).toBeInTheDocument();
    expect(screen.getByText('1.234')).toBeInTheDocument();
  });

  it('renders positive delta as green up arrow', () => {
    render(<KpiCard label="X" value={100} deltaPercent={12.5} />);
    const delta = screen.getByText(/12,5%/);
    expect(delta).toBeInTheDocument();
    expect(delta.closest('[data-direction]')?.getAttribute('data-direction')).toBe('up');
  });

  it('renders negative delta as red down arrow', () => {
    render(<KpiCard label="X" value={100} deltaPercent={-8.3} />);
    expect(screen.getByText(/8,3%/)).toBeInTheDocument();
  });

  it('formats currency when format=currency', () => {
    render(<KpiCard label="Receita" value={1234.5} format="currency" />);
    expect(screen.getByText(/R\$\s*1\.234,50/)).toBeInTheDocument();
  });

  it('shows skeleton when loading', () => {
    render(<KpiCard label="X" value={null} loading />);
    expect(screen.getByTestId('kpi-skeleton')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Implement `KpiCard`**

`src/components/admin/analytics/KpiCard.tsx`:

```tsx
import React from 'react';
import s from './KpiCard.module.css';

export type KpiFormat = 'integer' | 'decimal' | 'currency' | 'percent' | 'duration';

interface KpiCardProps {
  label: string;
  value: number | null;
  format?: KpiFormat;
  deltaPercent?: number;
  loading?: boolean;
}

function formatValue(v: number | null, fmt: KpiFormat): string {
  if (v === null || Number.isNaN(v)) return '—';
  switch (fmt) {
    case 'currency':
      return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    case 'percent':
      return `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
    case 'duration':
      return v < 60
        ? `${Math.round(v)}s`
        : `${Math.floor(v / 60)}m ${Math.round(v % 60)}s`;
    case 'decimal':
      return v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
    case 'integer':
    default:
      return Math.round(v).toLocaleString('pt-BR');
  }
}

export const KpiCard: React.FC<KpiCardProps> = ({ label, value, format = 'integer', deltaPercent, loading }) => {
  const direction = deltaPercent === undefined ? null : deltaPercent >= 0 ? 'up' : 'down';
  return (
    <div className={s['an-kpi']}>
      <div className={s['an-kpi__label']}>{label}</div>
      {loading ? (
        <div className={s['an-kpi__skeleton']} data-testid="kpi-skeleton" />
      ) : (
        <>
          <div className={s['an-kpi__value']}>{formatValue(value, format)}</div>
          {deltaPercent !== undefined && (
            <div
              className={`${s['an-kpi__delta']} ${direction === 'up' ? s['an-kpi__delta--up'] : s['an-kpi__delta--down']}`}
              data-direction={direction ?? undefined}
            >
              <span aria-hidden>{direction === 'up' ? '↑' : '↓'}</span>
              <span>{Math.abs(deltaPercent).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%</span>
            </div>
          )}
        </>
      )}
    </div>
  );
};
```

- [ ] **Step 3: CSS**

`src/components/admin/analytics/KpiCard.module.css`:

```css
.an-kpi {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1rem 1.125rem;
  background: white;
  border: 1px solid #e5e5e5;
  border-radius: 10px;
  min-width: 0;
}

.an-kpi__label {
  font-size: 0.75rem;
  font-weight: 500;
  color: #737373;
  text-transform: uppercase;
  letter-spacing: 0.025em;
}

.an-kpi__value {
  font-size: 1.625rem;
  font-weight: 600;
  color: #171717;
  line-height: 1.1;
  letter-spacing: -0.01em;
}

.an-kpi__delta {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.8125rem;
  font-weight: 500;
}

.an-kpi__delta--up {
  color: #16a34a;
}

.an-kpi__delta--down {
  color: #dc2626;
}

.an-kpi__skeleton {
  width: 80%;
  height: 1.625rem;
  background: linear-gradient(90deg, #f0f0f0 25%, #e5e5e5 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  border-radius: 4px;
  animation: an-kpi-shimmer 1.4s ease-in-out infinite;
}

@keyframes an-kpi-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

- [ ] **Step 4: Implement `BotBadge`**

`src/components/admin/analytics/BotBadge.tsx`:

```tsx
import React from 'react';
import s from './BotBadge.module.css';

interface BotBadgeProps {
  botSessions: number;
  humanSessions: number;
}

export const BotBadge: React.FC<BotBadgeProps> = ({ botSessions, humanSessions }) => {
  const total = botSessions + humanSessions;
  if (total === 0) return null;
  const pct = (100 * botSessions) / total;

  return (
    <div className={s['an-bot']} role="status">
      <span aria-hidden>🤖</span>
      <span>
        {pct.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 1 })}% das sessões foram identificadas como bots e filtradas (
        {botSessions.toLocaleString('pt-BR')} de {total.toLocaleString('pt-BR')}).
      </span>
    </div>
  );
};
```

`src/components/admin/analytics/BotBadge.module.css`:

```css
.an-bot {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.625rem 0.875rem;
  background: #f5f5f5;
  border-left: 3px solid #d4d4d4;
  border-radius: 6px;
  font-size: 0.8125rem;
  color: #525252;
}
```

- [ ] **Step 5: Run tests**

```bash
npx vitest run src/components/admin/analytics/__tests__/KpiCard.test.tsx
```

Expected: 5/5 pass.

- [ ] **Step 6: Commit**

```bash
git add src/components/admin/analytics/KpiCard.tsx src/components/admin/analytics/KpiCard.module.css src/components/admin/analytics/BotBadge.tsx src/components/admin/analytics/BotBadge.module.css src/components/admin/analytics/__tests__/KpiCard.test.tsx
git commit -m "feat(admin/analytics): KpiCard + BotBadge components"
```

---

## Task 5: `DataTable` + chart components (Timeline, SourceDonut, FunnelChart)

**Files:**
- Create: `src/components/admin/analytics/DataTable.tsx` + `.module.css`
- Create: `src/components/admin/analytics/TimelineChart.tsx` + `.module.css`
- Create: `src/components/admin/analytics/SourceDonut.tsx` + `.module.css`
- Create: `src/components/admin/analytics/FunnelChart.tsx` + `.module.css`
- Create: `src/components/admin/analytics/__tests__/DataTable.test.tsx`
- Create: `src/components/admin/analytics/index.ts` (barrel)

**Why:** The remaining presentational atoms used across pages. Group together so the Phase 4 component library lands in one commit.

- [ ] **Step 1: Implement `DataTable`**

`src/components/admin/analytics/DataTable.tsx`:

```tsx
import React from 'react';
import s from './DataTable.module.css';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  align?: 'left' | 'right' | 'center';
  width?: string;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  emptyMessage?: string;
  loading?: boolean;
}

export function DataTable<T extends { id?: string | number }>({
  columns,
  rows,
  emptyMessage = 'Sem dados.',
  loading,
}: DataTableProps<T>): React.ReactElement {
  if (loading) {
    return (
      <div className={s['an-dt__loading']} data-testid="datatable-loading">
        Carregando...
      </div>
    );
  }
  if (rows.length === 0) {
    return <div className={s['an-dt__empty']}>{emptyMessage}</div>;
  }

  return (
    <div className={s['an-dt']}>
      <table className={s['an-dt__table']}>
        <thead>
          <tr>
            {columns.map(c => (
              <th
                key={c.key}
                className={s['an-dt__th']}
                style={{ textAlign: c.align ?? 'left', width: c.width }}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id ?? i} className={s['an-dt__tr']}>
              {columns.map(c => (
                <td
                  key={c.key}
                  className={s['an-dt__td']}
                  style={{ textAlign: c.align ?? 'left' }}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

`src/components/admin/analytics/DataTable.module.css`:

```css
.an-dt {
  width: 100%;
  overflow-x: auto;
  background: white;
  border: 1px solid #e5e5e5;
  border-radius: 10px;
}

.an-dt__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.an-dt__th {
  padding: 0.75rem 0.875rem;
  font-weight: 600;
  color: #737373;
  text-transform: uppercase;
  font-size: 0.6875rem;
  letter-spacing: 0.04em;
  border-bottom: 1px solid #e5e5e5;
  background: #fafafa;
}

.an-dt__tr:not(:last-child) .an-dt__td {
  border-bottom: 1px solid #f5f5f5;
}

.an-dt__td {
  padding: 0.75rem 0.875rem;
  color: #171717;
}

.an-dt__empty,
.an-dt__loading {
  padding: 1.5rem;
  text-align: center;
  color: #737373;
  font-size: 0.875rem;
  background: white;
  border: 1px dashed #e5e5e5;
  border-radius: 10px;
}
```

- [ ] **Step 2: Test `DataTable`**

`src/components/admin/analytics/__tests__/DataTable.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DataTable, type DataTableColumn } from '../DataTable';

interface Row { id: number; name: string; views: number; }
const cols: DataTableColumn<Row>[] = [
  { key: 'name', header: 'Página', render: r => r.name },
  { key: 'views', header: 'Views', render: r => r.views.toLocaleString('pt-BR'), align: 'right' },
];

describe('DataTable', () => {
  it('renders headers and rows', () => {
    render(<DataTable rows={[{ id: 1, name: '/home', views: 1234 }]} columns={cols} />);
    expect(screen.getByText('Página')).toBeInTheDocument();
    expect(screen.getByText('/home')).toBeInTheDocument();
    expect(screen.getByText('1.234')).toBeInTheDocument();
  });

  it('shows empty state', () => {
    render(<DataTable rows={[]} columns={cols} emptyMessage="Nada aqui." />);
    expect(screen.getByText('Nada aqui.')).toBeInTheDocument();
  });

  it('shows loading state', () => {
    render(<DataTable rows={[]} columns={cols} loading />);
    expect(screen.getByTestId('datatable-loading')).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Implement `TimelineChart`**

`src/components/admin/analytics/TimelineChart.tsx`:

```tsx
import React from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import s from './TimelineChart.module.css';

export interface TimelinePoint {
  date: string; // ISO 'YYYY-MM-DD'
  sessions: number;
  uniqueVisitors: number;
}

interface TimelineChartProps {
  data: TimelinePoint[];
  height?: number;
}

const formatXAxis = (iso: string) => {
  const d = new Date(iso);
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(d);
};

export const TimelineChart: React.FC<TimelineChartProps> = ({ data, height = 280 }) => {
  if (data.length === 0) {
    return <div className={s['an-tl__empty']}>Sem dados no período.</div>;
  }
  return (
    <div className={s['an-tl']} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="an-tl-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e6a57e" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#e6a57e" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="date" tickFormatter={formatXAxis} tick={{ fontSize: 11, fill: '#737373' }} />
          <YAxis tick={{ fontSize: 11, fill: '#737373' }} allowDecimals={false} />
          <Tooltip
            labelFormatter={formatXAxis}
            formatter={(v: number) => [v.toLocaleString('pt-BR'), 'Sessões']}
            contentStyle={{ fontSize: '0.8125rem', borderRadius: 6 }}
          />
          <Area type="monotone" dataKey="sessions" stroke="#e6a57e" strokeWidth={2} fill="url(#an-tl-grad)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};
```

`src/components/admin/analytics/TimelineChart.module.css`:

```css
.an-tl {
  width: 100%;
  background: white;
  border: 1px solid #e5e5e5;
  border-radius: 10px;
  padding: 0.75rem;
}
.an-tl__empty {
  padding: 2rem;
  text-align: center;
  color: #737373;
  font-size: 0.875rem;
  border: 1px dashed #e5e5e5;
  border-radius: 10px;
}
```

- [ ] **Step 4: Implement `SourceDonut`**

`src/components/admin/analytics/SourceDonut.tsx`:

```tsx
import React from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import s from './SourceDonut.module.css';

export interface SourceSlice {
  source: string;
  sessions: number;
}

interface SourceDonutProps {
  data: SourceSlice[];
  /** Show top N + "Outros" rollup. Default 5. */
  topN?: number;
  height?: number;
}

const COLORS = ['#e6a57e', '#c87a4f', '#a3582f', '#7a3f1f', '#525252', '#a3a3a3'];

export const SourceDonut: React.FC<SourceDonutProps> = ({ data, topN = 5, height = 240 }) => {
  if (data.length === 0) {
    return <div className={s['an-donut__empty']}>Sem fontes no período.</div>;
  }
  const sorted = [...data].sort((a, b) => b.sessions - a.sessions);
  const top = sorted.slice(0, topN);
  const restTotal = sorted.slice(topN).reduce((acc, x) => acc + x.sessions, 0);
  const slices = restTotal > 0 ? [...top, { source: 'Outros', sessions: restTotal }] : top;

  return (
    <div className={s['an-donut']} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={slices} dataKey="sessions" nameKey="source" cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={2}>
            {slices.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Pie>
          <Tooltip formatter={(v: number) => v.toLocaleString('pt-BR')} contentStyle={{ fontSize: '0.8125rem', borderRadius: 6 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};
```

`src/components/admin/analytics/SourceDonut.module.css`:

```css
.an-donut {
  width: 100%;
  background: white;
  border: 1px solid #e5e5e5;
  border-radius: 10px;
  padding: 0.75rem;
}
.an-donut__empty {
  padding: 2rem;
  text-align: center;
  color: #737373;
  font-size: 0.875rem;
  border: 1px dashed #e5e5e5;
  border-radius: 10px;
}
```

- [ ] **Step 5: Implement `FunnelChart`**

`src/components/admin/analytics/FunnelChart.tsx`:

```tsx
import React from 'react';
import s from './FunnelChart.module.css';

export interface FunnelStep {
  stepIndex: number;
  eventType: string;
  uniqueSessionsReached: number;
  conversionFromPrevious: number;
}

interface FunnelChartProps {
  steps: FunnelStep[];
  loading?: boolean;
}

export const FunnelChart: React.FC<FunnelChartProps> = ({ steps, loading }) => {
  if (loading) return <div className={s['an-funnel__empty']}>Carregando...</div>;
  if (steps.length === 0) return <div className={s['an-funnel__empty']}>Sem dados.</div>;

  const max = steps[0]?.uniqueSessionsReached || 1;

  return (
    <ol className={s['an-funnel']}>
      {steps.map(step => {
        const pct = (step.uniqueSessionsReached / max) * 100;
        return (
          <li key={step.stepIndex} className={s['an-funnel__step']}>
            <div className={s['an-funnel__head']}>
              <span className={s['an-funnel__label']}>{step.stepIndex}. {step.eventType}</span>
              <span className={s['an-funnel__count']}>
                {step.uniqueSessionsReached.toLocaleString('pt-BR')}
                {step.stepIndex > 1 && (
                  <span className={s['an-funnel__cvr']}> · {step.conversionFromPrevious.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%</span>
                )}
              </span>
            </div>
            <div className={s['an-funnel__bar']}>
              <div className={s['an-funnel__fill']} style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
};
```

`src/components/admin/analytics/FunnelChart.module.css`:

```css
.an-funnel {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}
.an-funnel__step {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.an-funnel__head {
  display: flex;
  justify-content: space-between;
  font-size: 0.875rem;
}
.an-funnel__label {
  font-weight: 500;
  color: #171717;
}
.an-funnel__count {
  color: #525252;
}
.an-funnel__cvr {
  color: #16a34a;
  margin-left: 0.25rem;
}
.an-funnel__bar {
  height: 28px;
  background: #f5f5f5;
  border-radius: 4px;
  overflow: hidden;
}
.an-funnel__fill {
  height: 100%;
  background: linear-gradient(90deg, #e6a57e 0%, #c87a4f 100%);
  transition: width 0.3s ease;
}
.an-funnel__empty {
  padding: 2rem;
  text-align: center;
  color: #737373;
  font-size: 0.875rem;
  border: 1px dashed #e5e5e5;
  border-radius: 10px;
}
```

- [ ] **Step 6: Barrel export**

`src/components/admin/analytics/index.ts`:

```typescript
export { AnalyticsFilters } from './AnalyticsFilters';
export { KpiCard } from './KpiCard';
export type { KpiFormat } from './KpiCard';
export { BotBadge } from './BotBadge';
export { DataTable } from './DataTable';
export type { DataTableColumn } from './DataTable';
export { TimelineChart } from './TimelineChart';
export type { TimelinePoint } from './TimelineChart';
export { SourceDonut } from './SourceDonut';
export type { SourceSlice } from './SourceDonut';
export { FunnelChart } from './FunnelChart';
export type { FunnelStep } from './FunnelChart';
```

- [ ] **Step 7: Run tests**

```bash
npx vitest run src/components/admin/analytics
```

Expected: 11+ tests pass (3 from AnalyticsFilters Task 3 + 5 from KpiCard Task 4 + 3 from DataTable here).

- [ ] **Step 8: Commit**

```bash
git add src/components/admin/analytics/
git commit -m "feat(admin/analytics): DataTable + Timeline/Source/Funnel chart components"
```

---

## Task 6: KPI + timeseries hooks (read from `analytics_marketplace_daily`)

**Files:**
- Create: `src/hooks/admin/analytics/useAnalyticsKpis.ts`
- Create: `src/hooks/admin/analytics/useAnalyticsTimeseries.ts`
- Create: `src/hooks/admin/analytics/index.ts` (barrel)

**Why:** Both Overview-page hooks read directly from the rollup table. Single round-trip per hook; React Query handles cache + dedupe.

- [ ] **Step 1: Implement `useAnalyticsKpis`**

`src/hooks/admin/analytics/useAnalyticsKpis.ts`:

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';

export interface AnalyticsKpis {
  sessions: number;
  uniqueVisitors: number;
  avgSessionDurationSeconds: number;
  bounceRate: number;
  pagesPerSession: number;
  botSessions: number;
  humanSessions: number;
}

interface MarketplaceDailyRow {
  date: string;
  sessions_total: number;
  sessions_human: number;
  sessions_bot: number;
  unique_visitors_daily: number;
  avg_session_duration_seconds: number;
  bounce_rate: number;
  pages_per_session: number;
}

function reduceRows(rows: MarketplaceDailyRow[], includeBots: boolean): AnalyticsKpis {
  if (rows.length === 0) {
    return { sessions: 0, uniqueVisitors: 0, avgSessionDurationSeconds: 0, bounceRate: 0, pagesPerSession: 0, botSessions: 0, humanSessions: 0 };
  }
  const totalSessions = rows.reduce((acc, r) => acc + (includeBots ? r.sessions_total : r.sessions_human), 0);
  const uniqueVisitors = rows.reduce((acc, r) => acc + r.unique_visitors_daily, 0);
  const weightedDur = rows.reduce((acc, r) => acc + r.avg_session_duration_seconds * r.sessions_human, 0);
  const totalForAvg = rows.reduce((acc, r) => acc + r.sessions_human, 0);
  const weightedBounce = rows.reduce((acc, r) => acc + r.bounce_rate * r.sessions_human, 0);
  const weightedPps = rows.reduce((acc, r) => acc + Number(r.pages_per_session) * r.sessions_human, 0);

  return {
    sessions: totalSessions,
    uniqueVisitors,
    avgSessionDurationSeconds: totalForAvg > 0 ? weightedDur / totalForAvg : 0,
    bounceRate: totalForAvg > 0 ? weightedBounce / totalForAvg : 0,
    pagesPerSession: totalForAvg > 0 ? weightedPps / totalForAvg : 0,
    botSessions: rows.reduce((acc, r) => acc + r.sessions_bot, 0),
    humanSessions: rows.reduce((acc, r) => acc + r.sessions_human, 0),
  };
}

export function useAnalyticsKpis() {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();
  const startDate = range.startISO.slice(0, 10);
  const endDate = range.endISO.slice(0, 10);

  return useQuery({
    queryKey: ['admin-analytics', 'kpis', startDate, endDate, filters.includeBots],
    staleTime: 60_000,
    queryFn: async (): Promise<AnalyticsKpis> => {
      const { data, error } = await supabase
        .from('analytics_marketplace_daily')
        .select('date, sessions_total, sessions_human, sessions_bot, unique_visitors_daily, avg_session_duration_seconds, bounce_rate, pages_per_session')
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: true });
      if (error) throw error;
      return reduceRows((data as MarketplaceDailyRow[]) ?? [], filters.includeBots);
    },
  });
}
```

- [ ] **Step 2: Implement `useAnalyticsTimeseries`**

`src/hooks/admin/analytics/useAnalyticsTimeseries.ts`:

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { TimelinePoint } from '@components/admin/analytics';
import { useAnalyticsFilters } from './useAnalyticsFilters';

export function useAnalyticsTimeseries() {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();
  const startDate = range.startISO.slice(0, 10);
  const endDate = range.endISO.slice(0, 10);

  return useQuery({
    queryKey: ['admin-analytics', 'timeseries', startDate, endDate, filters.includeBots],
    staleTime: 60_000,
    queryFn: async (): Promise<TimelinePoint[]> => {
      const { data, error } = await supabase
        .from('analytics_marketplace_daily')
        .select('date, sessions_total, sessions_human, unique_visitors_daily')
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: true });
      if (error) throw error;
      return ((data as Array<{ date: string; sessions_total: number; sessions_human: number; unique_visitors_daily: number }>) ?? []).map(r => ({
        date: r.date,
        sessions: filters.includeBots ? r.sessions_total : r.sessions_human,
        uniqueVisitors: r.unique_visitors_daily,
      }));
    },
  });
}
```

- [ ] **Step 3: Barrel**

`src/hooks/admin/analytics/index.ts`:

```typescript
export { useAnalyticsFilters } from './useAnalyticsFilters';
export { useAnalyticsKpis } from './useAnalyticsKpis';
export type { AnalyticsKpis } from './useAnalyticsKpis';
export { useAnalyticsTimeseries } from './useAnalyticsTimeseries';
export type { AnalyticsFilters as AnalyticsFiltersType, AnalyticsPeriod, AnalyticsDevice, AcquisitionAttribution, DateRange } from './types';
```

- [ ] **Step 4: tsc check**

```bash
npx tsc --noEmit 2>&1 | tail -10
```

Expected: no new errors.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/admin/analytics/useAnalyticsKpis.ts src/hooks/admin/analytics/useAnalyticsTimeseries.ts src/hooks/admin/analytics/index.ts
git commit -m "feat(admin/analytics): KPI + timeseries hooks reading marketplace_daily"
```

---

## Task 7: Acquisition + Behavior + Funnel hooks (RPC calls)

**Files:**
- Create: `src/hooks/admin/analytics/useAcquisitionBreakdown.ts`
- Create: `src/hooks/admin/analytics/useFunnel.ts`
- Create: `src/hooks/admin/analytics/usePageBehavior.ts`
- Modify: `src/hooks/admin/analytics/index.ts` (re-export)

**Why:** Three RPC-backed hooks. Each calls one of the Phase 3 functions and returns typed rows.

- [ ] **Step 1: Implement `useAcquisitionBreakdown`**

`src/hooks/admin/analytics/useAcquisitionBreakdown.ts`:

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';

export interface AcquisitionRow {
  source: string;
  medium: string;
  campaign: string;
  sessions: number;
  uniqueVisitors: number;
  bounceRate: number;
  avgDurationSeconds: number;
  conversions: number;
  revenue: number;
  cvr: number;
}

interface RpcRow {
  source: string;
  medium: string;
  campaign: string;
  sessions: number;
  unique_visitors: number;
  bounce_rate: number;
  avg_duration_seconds: number;
  conversions: number;
  revenue: number;
  cvr: number;
}

export function useAcquisitionBreakdown() {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();

  return useQuery({
    queryKey: ['admin-analytics', 'acquisition', range.startISO, range.endISO, filters.attribution],
    staleTime: 60_000,
    queryFn: async (): Promise<AcquisitionRow[]> => {
      const { data, error } = await supabase.rpc('get_acquisition_tree', {
        p_attribution: filters.attribution,
        p_start: range.startISO,
        p_end: range.endISO,
      });
      if (error) throw error;
      return ((data as RpcRow[]) ?? []).map(r => ({
        source: r.source,
        medium: r.medium,
        campaign: r.campaign,
        sessions: Number(r.sessions),
        uniqueVisitors: Number(r.unique_visitors),
        bounceRate: Number(r.bounce_rate),
        avgDurationSeconds: Number(r.avg_duration_seconds),
        conversions: Number(r.conversions),
        revenue: Number(r.revenue),
        cvr: Number(r.cvr),
      }));
    },
  });
}
```

- [ ] **Step 2: Implement `useFunnel`**

`src/hooks/admin/analytics/useFunnel.ts`:

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { FunnelStep } from '@components/admin/analytics';
import { useAnalyticsFilters } from './useAnalyticsFilters';

const DEFAULT_STEPS: string[] = ['page_view', 'product_view', 'cart_add', 'checkout_start', 'sale'];

interface RpcRow {
  step_index: number;
  event_type: string;
  unique_sessions_reached: number;
  conversion_from_previous: number;
}

export function useFunnel(steps: string[] = DEFAULT_STEPS) {
  const { toRange } = useAnalyticsFilters();
  const range = toRange();

  return useQuery({
    queryKey: ['admin-analytics', 'funnel', range.startISO, range.endISO, steps.join(',')],
    staleTime: 60_000,
    queryFn: async (): Promise<FunnelStep[]> => {
      const { data, error } = await supabase.rpc('get_funnel', {
        p_steps: steps,
        p_start: range.startISO,
        p_end: range.endISO,
      });
      if (error) throw error;
      return ((data as RpcRow[]) ?? []).map(r => ({
        stepIndex: Number(r.step_index),
        eventType: r.event_type,
        uniqueSessionsReached: Number(r.unique_sessions_reached),
        conversionFromPrevious: Number(r.conversion_from_previous),
      }));
    },
  });
}
```

- [ ] **Step 3: Implement `usePageBehavior`**

`src/hooks/admin/analytics/usePageBehavior.ts`:

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';

export interface TopPage {
  pagePath: string;
  views: number;
  uniqueSessions: number;
}

interface ViewsAgg {
  page_path: string | null;
  views: number;
  unique_sessions: number;
}

export function usePageBehavior(limit = 10) {
  const { toRange, filters } = useAnalyticsFilters();
  const range = toRange();

  return useQuery({
    queryKey: ['admin-analytics', 'page-behavior', range.startISO, range.endISO, filters.includeBots, limit],
    staleTime: 60_000,
    queryFn: async (): Promise<TopPage[]> => {
      const query = supabase
        .from('analytics_events')
        .select('page_path, session_id', { count: undefined })
        .eq('event_type', 'page_view')
        .gte('created_at', range.startISO)
        .lte('created_at', range.endISO);
      if (!filters.includeBots) query.eq('is_bot', false);

      const { data, error } = await query.limit(50000);
      if (error) throw error;

      const acc = new Map<string, { views: number; sessions: Set<string> }>();
      for (const row of (data as Array<{ page_path: string | null; session_id: string | null }>) ?? []) {
        const path = row.page_path ?? '(unknown)';
        const entry = acc.get(path) ?? { views: 0, sessions: new Set() };
        entry.views += 1;
        if (row.session_id) entry.sessions.add(row.session_id);
        acc.set(path, entry);
      }
      const list: ViewsAgg[] = [...acc.entries()].map(([page_path, v]) => ({
        page_path,
        views: v.views,
        unique_sessions: v.sessions.size,
      }));
      list.sort((a, b) => b.views - a.views);

      return list.slice(0, limit).map(r => ({
        pagePath: r.page_path ?? '(unknown)',
        views: r.views,
        uniqueSessions: r.unique_sessions,
      }));
    },
  });
}
```

- [ ] **Step 4: Update barrel**

Edit `src/hooks/admin/analytics/index.ts`. Append:

```typescript
export { useAcquisitionBreakdown } from './useAcquisitionBreakdown';
export type { AcquisitionRow } from './useAcquisitionBreakdown';
export { useFunnel } from './useFunnel';
export { usePageBehavior } from './usePageBehavior';
export type { TopPage } from './usePageBehavior';
```

- [ ] **Step 5: tsc check + commit**

```bash
npx tsc --noEmit 2>&1 | tail -5
git add src/hooks/admin/analytics/
git commit -m "feat(admin/analytics): acquisition + funnel + page-behavior hooks"
```

---

## Task 8: `useRealtime` hook with 30s polling

**Files:**
- Create: `src/hooks/admin/analytics/useRealtime.ts`
- Modify: `src/hooks/admin/analytics/index.ts`

**Why:** Realtime page polls every 30s. Backed by `get_realtime_24h()` RPC.

- [ ] **Step 1: Implement**

`src/hooks/admin/analytics/useRealtime.ts`:

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface RealtimeBucket {
  hourBucket: string;
  sessionsTotal: number;
  sessionsHuman: number;
  uniqueVisitors: number;
  pageViews: number;
  eventsTotal: number;
}

interface RpcRow {
  hour_bucket: string;
  sessions_total: number;
  sessions_human: number;
  unique_visitors: number;
  page_views: number;
  events_total: number;
}

export function useRealtime() {
  return useQuery({
    queryKey: ['admin-analytics', 'realtime-24h'],
    refetchInterval: 30_000,
    staleTime: 25_000,
    queryFn: async (): Promise<RealtimeBucket[]> => {
      const { data, error } = await supabase.rpc('get_realtime_24h');
      if (error) throw error;
      return ((data as RpcRow[]) ?? []).map(r => ({
        hourBucket: r.hour_bucket,
        sessionsTotal: Number(r.sessions_total),
        sessionsHuman: Number(r.sessions_human),
        uniqueVisitors: Number(r.unique_visitors),
        pageViews: Number(r.page_views),
        eventsTotal: Number(r.events_total),
      }));
    },
  });
}
```

- [ ] **Step 2: Update barrel**

Append to `src/hooks/admin/analytics/index.ts`:

```typescript
export { useRealtime } from './useRealtime';
export type { RealtimeBucket } from './useRealtime';
```

- [ ] **Step 3: Commit**

```bash
git add src/hooks/admin/analytics/useRealtime.ts src/hooks/admin/analytics/index.ts
git commit -m "feat(admin/analytics): useRealtime hook with 30s polling"
```

---

## Task 9: `AnalyticsOverviewPage`

**Files:**
- Modify: `src/pages/admin/analytics/AnalyticsOverviewPage.tsx`
- Modify: `src/pages/admin/analytics/AnalyticsOverviewPage.module.css`

**Why:** First real page. KPIs + time-series chart + top pages table + bot banner.

- [ ] **Step 1: Implement**

`src/pages/admin/analytics/AnalyticsOverviewPage.tsx`:

```tsx
import React from 'react';
import { KpiCard, BotBadge, TimelineChart, DataTable, type DataTableColumn } from '@components/admin/analytics';
import { useAnalyticsKpis, useAnalyticsTimeseries, usePageBehavior, type TopPage } from '@hooks/admin/analytics';
import s from './AnalyticsOverviewPage.module.css';

const topPagesColumns: DataTableColumn<TopPage>[] = [
  { key: 'path', header: 'Página', render: r => r.pagePath },
  { key: 'views', header: 'Visualizações', render: r => r.views.toLocaleString('pt-BR'), align: 'right' },
  { key: 'sessions', header: 'Sessões únicas', render: r => r.uniqueSessions.toLocaleString('pt-BR'), align: 'right' },
];

export const AnalyticsOverviewPage: React.FC = () => {
  const kpis = useAnalyticsKpis();
  const series = useAnalyticsTimeseries();
  const pages = usePageBehavior(5);

  return (
    <div className={s['overview']}>
      {kpis.data && kpis.data.botSessions > 0 && (
        <BotBadge botSessions={kpis.data.botSessions} humanSessions={kpis.data.humanSessions} />
      )}

      <section className={s['overview__kpis']}>
        <KpiCard label="Sessões" value={kpis.data?.sessions ?? null} loading={kpis.isLoading} />
        <KpiCard label="Visitantes únicos" value={kpis.data?.uniqueVisitors ?? null} loading={kpis.isLoading} />
        <KpiCard label="Duração média" value={kpis.data?.avgSessionDurationSeconds ?? null} format="duration" loading={kpis.isLoading} />
        <KpiCard label="Taxa de rejeição" value={kpis.data?.bounceRate ?? null} format="percent" loading={kpis.isLoading} />
        <KpiCard label="Páginas / sessão" value={kpis.data?.pagesPerSession ?? null} format="decimal" loading={kpis.isLoading} />
      </section>

      <section className={s['overview__chart']}>
        <h2 className={s['overview__h2']}>Sessões por dia</h2>
        {series.isLoading ? (
          <div className={s['overview__loading']}>Carregando...</div>
        ) : (
          <TimelineChart data={series.data ?? []} />
        )}
      </section>

      <section className={s['overview__table']}>
        <h2 className={s['overview__h2']}>Top 5 páginas</h2>
        <DataTable rows={pages.data ?? []} columns={topPagesColumns} loading={pages.isLoading} emptyMessage="Sem visualizações no período." />
      </section>
    </div>
  );
};
```

- [ ] **Step 2: CSS**

`src/pages/admin/analytics/AnalyticsOverviewPage.module.css`:

```css
.overview {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.overview__kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.875rem;
}
.overview__chart,
.overview__table {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}
.overview__h2 {
  font-size: 1rem;
  font-weight: 600;
  color: #171717;
  margin: 0;
}
.overview__loading {
  padding: 2rem;
  text-align: center;
  color: #737373;
  font-size: 0.875rem;
  border: 1px dashed #e5e5e5;
  border-radius: 10px;
}
```

- [ ] **Step 3: Manual smoke**

```bash
npm run dev
```

Visit `/admin/analytics`. Should show:
- KPI cards with values (or zeros if no data).
- Bot banner if there are bot sessions.
- Time-series chart.
- Top 5 pages table.

If hooks throw, check the browser console. The most common error is RLS blocking the read; verify that `is_admin()` returns true for your user (`select is_admin();` in Supabase Studio).

- [ ] **Step 4: Commit**

```bash
git add src/pages/admin/analytics/AnalyticsOverviewPage.tsx src/pages/admin/analytics/AnalyticsOverviewPage.module.css
git commit -m "feat(admin/analytics): AnalyticsOverviewPage"
```

---

## Task 10: `AcquisitionPage`

**Files:**
- Modify: `src/pages/admin/analytics/AcquisitionPage.tsx`
- Modify: `src/pages/admin/analytics/AcquisitionPage.module.css`

**Why:** Hierarchical sources table + first/last touch toggle + acquisition donut.

- [ ] **Step 1: Implement**

`src/pages/admin/analytics/AcquisitionPage.tsx`:

```tsx
import React from 'react';
import { DataTable, SourceDonut, type DataTableColumn, type SourceSlice } from '@components/admin/analytics';
import { useAcquisitionBreakdown, useAnalyticsFilters, type AcquisitionRow } from '@hooks/admin/analytics';
import s from './AcquisitionPage.module.css';

const columns: DataTableColumn<AcquisitionRow>[] = [
  { key: 'source', header: 'Fonte', render: r => r.source },
  { key: 'medium', header: 'Mídia', render: r => r.medium },
  { key: 'campaign', header: 'Campanha', render: r => r.campaign },
  { key: 'sessions', header: 'Sessões', render: r => r.sessions.toLocaleString('pt-BR'), align: 'right' },
  { key: 'uniqueVisitors', header: 'Visitantes', render: r => r.uniqueVisitors.toLocaleString('pt-BR'), align: 'right' },
  { key: 'bounceRate', header: 'Rejeição', render: r => `${r.bounceRate.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`, align: 'right' },
  { key: 'conversions', header: 'Conversões', render: r => r.conversions.toLocaleString('pt-BR'), align: 'right' },
  { key: 'revenue', header: 'Receita', render: r => r.revenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), align: 'right' },
  { key: 'cvr', header: 'CVR', render: r => `${r.cvr.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`, align: 'right' },
];

export const AcquisitionPage: React.FC = () => {
  const { filters, setFilters } = useAnalyticsFilters();
  const breakdown = useAcquisitionBreakdown();

  const slices: SourceSlice[] = (breakdown.data ?? []).map(r => ({ source: r.source, sessions: r.sessions }));

  return (
    <div className={s['acq']}>
      <div className={s['acq__toggle']}>
        <span className={s['acq__toggle-label']}>Atribuição:</span>
        <button
          type="button"
          onClick={() => setFilters({ attribution: 'first' })}
          className={`${s['acq__btn']}${filters.attribution === 'first' ? ` ${s['acq__btn--active']}` : ''}`}
        >
          Primeira interação
        </button>
        <button
          type="button"
          onClick={() => setFilters({ attribution: 'last' })}
          className={`${s['acq__btn']}${filters.attribution === 'last' ? ` ${s['acq__btn--active']}` : ''}`}
        >
          Última interação
        </button>
      </div>

      <section>
        <h2 className={s['acq__h2']}>Distribuição de fontes</h2>
        <SourceDonut data={slices} />
      </section>

      <section>
        <h2 className={s['acq__h2']}>Detalhamento por canal</h2>
        <DataTable rows={breakdown.data ?? []} columns={columns} loading={breakdown.isLoading} emptyMessage="Sem dados de aquisição." />
      </section>
    </div>
  );
};
```

- [ ] **Step 2: CSS**

`src/pages/admin/analytics/AcquisitionPage.module.css`:

```css
.acq {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.acq__toggle {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.acq__toggle-label {
  font-size: 0.875rem;
  color: #737373;
  font-weight: 500;
}
.acq__btn {
  padding: 0.4rem 0.75rem;
  border: 1px solid #d4d4d4;
  background: white;
  font-size: 0.8125rem;
  border-radius: 6px;
  cursor: pointer;
  color: #525252;
  transition: all 0.15s ease;
}
.acq__btn:hover {
  background: #fafafa;
}
.acq__btn--active {
  background: #fef3ec;
  border-color: #e6a57e;
  color: #c87a4f;
  font-weight: 500;
}
.acq__h2 {
  font-size: 1rem;
  font-weight: 600;
  color: #171717;
  margin: 0 0 0.625rem;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/admin/analytics/AcquisitionPage.tsx src/pages/admin/analytics/AcquisitionPage.module.css
git commit -m "feat(admin/analytics): AcquisitionPage with first/last attribution toggle"
```

---

## Task 11: `BehaviorPage`

**Files:**
- Modify: `src/pages/admin/analytics/BehaviorPage.tsx`
- Modify: `src/pages/admin/analytics/BehaviorPage.module.css`

**Why:** Top pages + funnel chart side-by-side.

- [ ] **Step 1: Implement**

`src/pages/admin/analytics/BehaviorPage.tsx`:

```tsx
import React from 'react';
import { DataTable, FunnelChart, type DataTableColumn } from '@components/admin/analytics';
import { usePageBehavior, useFunnel, type TopPage } from '@hooks/admin/analytics';
import s from './BehaviorPage.module.css';

const columns: DataTableColumn<TopPage>[] = [
  { key: 'path', header: 'Página', render: r => r.pagePath },
  { key: 'views', header: 'Visualizações', render: r => r.views.toLocaleString('pt-BR'), align: 'right' },
  { key: 'sessions', header: 'Sessões únicas', render: r => r.uniqueSessions.toLocaleString('pt-BR'), align: 'right' },
];

export const BehaviorPage: React.FC = () => {
  const pages = usePageBehavior(20);
  const funnel = useFunnel();

  return (
    <div className={s['beh']}>
      <section>
        <h2 className={s['beh__h2']}>Funil de conversão</h2>
        <p className={s['beh__sub']}>page_view → product_view → cart_add → checkout_start → sale</p>
        <FunnelChart steps={funnel.data ?? []} loading={funnel.isLoading} />
      </section>

      <section>
        <h2 className={s['beh__h2']}>Top 20 páginas</h2>
        <DataTable rows={pages.data ?? []} columns={columns} loading={pages.isLoading} emptyMessage="Sem dados de comportamento." />
      </section>
    </div>
  );
};
```

- [ ] **Step 2: CSS**

`src/pages/admin/analytics/BehaviorPage.module.css`:

```css
.beh {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
.beh__h2 {
  font-size: 1rem;
  font-weight: 600;
  color: #171717;
  margin: 0;
}
.beh__sub {
  font-size: 0.8125rem;
  color: #737373;
  margin: 0.25rem 0 0.875rem;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/admin/analytics/BehaviorPage.tsx src/pages/admin/analytics/BehaviorPage.module.css
git commit -m "feat(admin/analytics): BehaviorPage with funnel + top pages"
```

---

## Task 12: `RealtimePage`

**Files:**
- Modify: `src/pages/admin/analytics/RealtimePage.tsx`
- Modify: `src/pages/admin/analytics/RealtimePage.module.css`

**Why:** Active sessions big number + 24h sparkline. Polls every 30s.

- [ ] **Step 1: Implement**

`src/pages/admin/analytics/RealtimePage.tsx`:

```tsx
import React from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { KpiCard } from '@components/admin/analytics';
import { useRealtime, type RealtimeBucket } from '@hooks/admin/analytics';
import s from './RealtimePage.module.css';

const formatHour = (iso: string) => {
  const d = new Date(iso);
  return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(d);
};

export const RealtimePage: React.FC = () => {
  const rt = useRealtime();
  const buckets: RealtimeBucket[] = rt.data ?? [];
  const last = buckets[buckets.length - 1];
  const totalLast24h = buckets.reduce((acc, b) => acc + b.sessionsHuman, 0);
  const totalUniques = buckets.reduce((acc, b) => acc + b.uniqueVisitors, 0);
  const totalPageViews = buckets.reduce((acc, b) => acc + b.pageViews, 0);

  return (
    <div className={s['rt']}>
      <section className={s['rt__kpis']}>
        <KpiCard label="Sessões última hora" value={last?.sessionsHuman ?? null} loading={rt.isLoading} />
        <KpiCard label="Sessões últimas 24h" value={totalLast24h} loading={rt.isLoading} />
        <KpiCard label="Visitantes únicos 24h" value={totalUniques} loading={rt.isLoading} />
        <KpiCard label="Page views 24h" value={totalPageViews} loading={rt.isLoading} />
      </section>

      <section>
        <h2 className={s['rt__h2']}>Sparkline 24h (atualiza a cada 30s)</h2>
        <div className={s['rt__chart']}>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={buckets} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="rt-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e6a57e" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#e6a57e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="hourBucket" tickFormatter={formatHour} tick={{ fontSize: 11, fill: '#737373' }} />
              <YAxis tick={{ fontSize: 11, fill: '#737373' }} allowDecimals={false} />
              <Tooltip
                labelFormatter={formatHour}
                formatter={(v: number) => [v.toLocaleString('pt-BR'), 'Sessões humanas']}
                contentStyle={{ fontSize: '0.8125rem', borderRadius: 6 }}
              />
              <Area type="monotone" dataKey="sessionsHuman" stroke="#e6a57e" strokeWidth={2} fill="url(#rt-grad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
};
```

- [ ] **Step 2: CSS**

`src/pages/admin/analytics/RealtimePage.module.css`:

```css
.rt {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
.rt__kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.875rem;
}
.rt__h2 {
  font-size: 1rem;
  font-weight: 600;
  color: #171717;
  margin: 0 0 0.625rem;
}
.rt__chart {
  background: white;
  border: 1px solid #e5e5e5;
  border-radius: 10px;
  padding: 0.75rem;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/admin/analytics/RealtimePage.tsx src/pages/admin/analytics/RealtimePage.module.css
git commit -m "feat(admin/analytics): RealtimePage with 30s polling sparkline"
```

---

## Task 13: End-to-end smoke + tests + lint

**Files:** none (verification only).

**Why:** Confirm Phase 4 works end-to-end and didn't regress anything.

- [ ] **Step 1: Run vitest on the new test files**

```bash
npx vitest run src/hooks/admin/analytics src/components/admin/analytics
```

Expected: all pass (filter hook 6, AnalyticsFilters 3, KpiCard 5, DataTable 3 = 17+).

- [ ] **Step 2: Run full test suite**

```bash
npm run test 2>&1 | tail -8
```

Expected: 1025+ passing (Phase 4 added new tests), 29 pre-existing failures unchanged.

- [ ] **Step 3: tsc + build**

```bash
npx tsc --noEmit 2>&1 | tail -5
npm run build 2>&1 | tail -10
```

Expected: tsc clean. Build succeeds; the new chunk `admin-analytics-*.js` should appear in the output.

- [ ] **Step 4: Manual smoke (browser)**

```bash
npm run dev
```

As an admin:
- `/admin/analytics` → KPIs + chart + top pages render. Bot banner only if bots exist.
- `/admin/analytics?period=30d` → URL change reflected; KPIs update.
- `/admin/analytics?includeBots=1` → bot count rolls into sessions.
- `/admin/analytics/acquisition` → hierarchy table + donut + first/last toggle. Toggle changes URL.
- `/admin/analytics/behavior` → funnel + top 20 pages.
- `/admin/analytics/realtime` → 4 KPIs + sparkline. Wait 30s, sparkline auto-refreshes (network tab shows new RPC call).

As a non-admin: `/admin/analytics` redirects via `AdminProtectedRoute`.

- [ ] **Step 5: Commit any small fixes from manual smoke (if needed)**

Otherwise no commit.

---

## Done When

- [ ] Sidebar shows "Analytics" entry; clicking lands on `/admin/analytics`.
- [ ] All 4 sub-routes render and tabs highlight active route.
- [ ] Filters bar updates URL on change; reload preserves state.
- [ ] Overview shows KPIs, chart, top pages, bot banner.
- [ ] Acquisition shows donut + table; first/last toggle re-fetches.
- [ ] Behavior shows funnel + top pages.
- [ ] Realtime shows 4 KPIs + sparkline auto-refreshing.
- [ ] No new regressions in `npm run test` or `npm run lint`.
- [ ] `npm run build` succeeds; new `admin-analytics` code splits via lazy.

---

## What this Phase does NOT do

- **No SessionsExplorer or VisitorsExplorer.** Phase 5.
- **No CSV/PDF export.** Per spec, deferred indefinitely.
- **No "Edit funnel" UI.** Funnel uses the hardcoded default `[page_view, product_view, cart_add, checkout_start, sale]`. Configurable funnels are a Phase 5 enhancement.
- **No Lighthouse pass.** Quick visual smoke only.
- **No realtime alert badges** ("bounce > 80% in last 30min", "0 sessions during business hours"). Spec mentions them; punt to Phase 5 unless the team explicitly wants them now.

---

## Rollback

Rollback is a single revert of all Phase 4 commits. No DB writes, no destructive client state.

```bash
git checkout phase4-admin-ui
git reset --hard <last commit before Phase 4>
```

The admin sidebar will lose the "Analytics" entry; `/admin/analytics/*` routes will 404 (handled by the existing not-found fallback). All Phase 1+2+3 functionality continues unchanged.
