import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

let sessionResp: any;
let eventsResp: any;
let identityResp: any;
const eqCalls: Array<{ col: string; val: unknown }> = [];

vi.mock('@lib/supabase', () => {
  // A thenable chain: awaiting it resolves to `rows`, but it also has
  // builder methods so callers can chain further before awaiting.
  function chain(rows: any): any {
    const obj: any = {
      // Make it awaitable (Promise-like)
      then: (resolve: (v: any) => any, reject?: (e: any) => any) =>
        Promise.resolve(rows).then(resolve, reject),
      // Builder methods — each returns another chain over the same rows
      gte: () => chain(rows),
      lte: () => chain(rows),
      lt:  () => chain(rows),
      eq: (col: string, val: unknown) => { eqCalls.push({ col, val }); return chain(rows); },
      in: () => chain(rows),
      order: () => chain(rows),
      range: () => Promise.resolve(rows),
    };
    return obj;
  }
  return {
    supabase: {
      from: vi.fn((tbl: string) => {
        if (tbl === 'analytics_session')  return { select: () => chain(sessionResp) };
        if (tbl === 'analytics_events')   return { select: () => chain(eventsResp) };
        if (tbl === 'v_visitor_with_user') return { select: () => chain(identityResp) };
        return { select: () => chain({ data: [], error: null, count: 0 }) };
      }),
    },
  };
});

vi.mock('../useAnalyticsFilters', () => ({
  useAnalyticsFilters: () => ({
    filters: { period: '7d', includeBots: false, device: 'all', attribution: 'last' },
    toRange: () => ({ startISO: '2026-04-29T00:00:00Z', endISO: '2026-05-06T00:00:00Z' }),
  }),
}));

import { useSessionList } from '../useSessionList';

const wrapper = ({ children }: { children: ReactNode }) => {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={c}>{children}</QueryClientProvider>;
};

beforeEach(() => {
  eqCalls.length = 0;
  sessionResp = {
    data: [{
      session_id: 's1', visitor_id: 'v1', started_at: '2026-05-01T10:00:00Z',
      duration_seconds: 240, landing_page: '/loja/maria', exit_page: '/checkout',
      pages_viewed: 4, events_count: 8, utm_source: 'instagram', channel_group: 'Social',
      device_type: 'mobile', country: 'BR', is_bounce: false, user_id: 'u1',
    }],
    error: null,
    count: 1,
  };
  eventsResp = {
    data: [
      { session_id: 's1', event_type: 'page_view', page_path: '/loja/maria',     created_at: '2026-05-01T10:00:00Z' },
      { session_id: 's1', event_type: 'page_view', page_path: '/loja/maria',     created_at: '2026-05-01T10:00:30Z' }, // dedup
      { session_id: 's1', event_type: 'page_view', page_path: '/produto/calca',  created_at: '2026-05-01T10:01:00Z' },
      { session_id: 's1', event_type: 'cart_add',  page_path: '/produto/calca',  created_at: '2026-05-01T10:02:00Z' },
      { session_id: 's1', event_type: 'page_view', page_path: '/carrinho',       created_at: '2026-05-01T10:03:00Z' },
      { session_id: 's1', event_type: 'page_view', page_path: '/checkout',       created_at: '2026-05-01T10:04:00Z' },
      { session_id: 's1', event_type: 'sale',      page_path: null,              created_at: '2026-05-01T10:05:00Z' },
    ],
    error: null,
  };
  identityResp = {
    data: [{ visitor_id: 'v1', user_id: 'u1', user_email: 'maria@example.com', user_name: 'Maria' }],
    error: null,
  };
});

describe('useSessionList — extended', () => {
  it('joins page_journey, hasSale, hasCartAdd, and identity', async () => {
    const { result } = renderHook(() => useSessionList(1, 50), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    const row = result.current.data!.rows[0];
    expect(row.pageJourney).toEqual(['/loja/maria', '/produto/calca', '/carrinho', '/checkout']);
    expect(row.hasSale).toBe(true);
    expect(row.hasCartAdd).toBe(true);
    expect(row.userEmail).toBe('maria@example.com');
    expect(row.userName).toBe('Maria');
    expect(row.channelGroup).toBe('Social');
  });

  it('truncates page_journey at JOURNEY_MAX=4', async () => {
    eventsResp.data = [
      { session_id: 's1', event_type: 'page_view', page_path: '/a', created_at: '2026-05-01T10:00:00Z' },
      { session_id: 's1', event_type: 'page_view', page_path: '/b', created_at: '2026-05-01T10:01:00Z' },
      { session_id: 's1', event_type: 'page_view', page_path: '/c', created_at: '2026-05-01T10:02:00Z' },
      { session_id: 's1', event_type: 'page_view', page_path: '/d', created_at: '2026-05-01T10:03:00Z' },
      { session_id: 's1', event_type: 'page_view', page_path: '/e', created_at: '2026-05-01T10:04:00Z' },
    ];
    const { result } = renderHook(() => useSessionList(1, 50), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data!.rows[0].pageJourney).toEqual(['/a', '/b', '/c', '/d']);
  });

  it('forwards channelGroup filter via .eq', async () => {
    renderHook(() => useSessionList(1, 50, 'started', 'desc', { channelGroup: 'Social' }), { wrapper });
    await waitFor(() => expect(eqCalls.some(c => c.col === 'channel_group' && c.val === 'Social')).toBe(true));
  });

  it('applies outcome filter client-side', async () => {
    // Force two sessions where one has sale, one is bounce.
    sessionResp = {
      data: [
        { session_id: 's1', visitor_id: 'v1', started_at: '2026-05-01T10:00:00Z',
          duration_seconds: 240, landing_page: '/a', exit_page: '/checkout',
          pages_viewed: 4, events_count: 8, utm_source: 'instagram', channel_group: 'Social',
          device_type: 'mobile', country: 'BR', is_bounce: false, user_id: null },
        { session_id: 's2', visitor_id: 'v2', started_at: '2026-05-01T11:00:00Z',
          duration_seconds: 5, landing_page: '/x', exit_page: '/x',
          pages_viewed: 1, events_count: 1, utm_source: null, channel_group: 'Direct',
          device_type: 'desktop', country: 'BR', is_bounce: true, user_id: null },
      ],
      error: null, count: 2,
    };
    eventsResp = {
      data: [
        { session_id: 's1', event_type: 'sale', page_path: null, created_at: '2026-05-01T10:05:00Z' },
        { session_id: 's1', event_type: 'page_view', page_path: '/a', created_at: '2026-05-01T10:00:00Z' },
        { session_id: 's2', event_type: 'page_view', page_path: '/x', created_at: '2026-05-01T11:00:00Z' },
      ],
      error: null,
    };
    identityResp = { data: [], error: null };

    const { result } = renderHook(() => useSessionList(1, 50, 'started', 'desc', { outcome: 'compra' }), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data!.rows.length).toBe(1);
    expect(result.current.data!.rows[0].sessionId).toBe('s1');
    // Total count is the unfiltered total (so pagination still makes sense),
    // but rows are post-filtered. This is documented behavior.
    expect(result.current.data!.total).toBe(2);
  });

  it('skips journey/identity round-trip when pageSize > 100 (guardrail)', async () => {
    sessionResp = { data: [], error: null, count: 0 };
    eventsResp = { data: [], error: null };
    identityResp = { data: [], error: null };
    const fromMock = vi.mocked((await import('@lib/supabase')).supabase.from);
    fromMock.mockClear();
    renderHook(() => useSessionList(1, 200), { wrapper });
    await waitFor(() => expect(fromMock.mock.calls.length).toBeGreaterThan(0));
    // Only the analytics_session table is queried — events + view skipped.
    const tables = fromMock.mock.calls.map(c => c[0]);
    expect(tables).toContain('analytics_session');
    expect(tables).not.toContain('analytics_events');
    expect(tables).not.toContain('v_visitor_with_user');
  });
});
