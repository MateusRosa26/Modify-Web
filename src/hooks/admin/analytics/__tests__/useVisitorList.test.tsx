import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const calls: any = { ilike: [], eq: [], notIs: [] };
const mockResp = { data: [
  { visitor_id: 'v1', first_seen_at: '2026-04-29T08:00:00Z', last_seen_at: '2026-05-01T08:00:00Z',
    total_sessions: 3, total_events: 7,
    first_utm_source: 'google', last_utm_source: 'instagram',
    last_country: 'BR', last_region: 'SP', last_city: 'São Paulo', last_device_type: 'mobile', last_channel_group: 'Social',
    user_id: 'u1', user_email: 'maria@example.com', user_name: 'Maria', user_role: 'client', user_avatar: null },
], count: 1, error: null };

vi.mock('@lib/supabase', () => {
  function chain(): any {
    return {
      gte:   () => chain(),
      lte:   () => chain(),
      eq:    (col: string, val: unknown) => { calls.eq.push({ col, val }); return chain(); },
      ilike: (col: string, val: unknown) => { calls.ilike.push({ col, val }); return chain(); },
      not:   (col: string, op: string, val: unknown) => { calls.notIs.push({ col, op, val }); return chain(); },
      order: () => chain(),
      range: () => Promise.resolve(mockResp),
    };
  }
  return {
    supabase: {
      from: vi.fn((tbl: string) => {
        calls.from = tbl;
        return { select: () => chain() };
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

import { useVisitorList } from '../useVisitorList';

const wrapper = ({ children }: { children: ReactNode }) => {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={c}>{children}</QueryClientProvider>;
};

beforeEach(() => { calls.eq.length = 0; calls.ilike.length = 0; calls.notIs.length = 0; calls.from = undefined; });

describe('useVisitorList — view + filters + identity', () => {
  it('queries the v_visitor_with_user view', async () => {
    const { result } = renderHook(() => useVisitorList(1, 50, 'last', 'desc'), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(calls.from).toBe('v_visitor_with_user');
  });

  it('returns user identity fields in row', async () => {
    const { result } = renderHook(() => useVisitorList(1, 50, 'last', 'desc'), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    const row = result.current.data!.rows[0];
    expect(row.userEmail).toBe('maria@example.com');
    expect(row.userName).toBe('Maria');
    expect(row.userRole).toBe('client');
    expect(row.lastChannelGroup).toBe('Social');
  });

  it('applies onlyLoggedIn filter', async () => {
    renderHook(() => useVisitorList(1, 50, 'last', 'desc', { onlyLoggedIn: true }), { wrapper });
    await waitFor(() => expect(calls.notIs.some((c: any) => c.col === 'user_id' && c.op === 'is')).toBe(true));
  });

  it('applies channelGroup filter via eq', async () => {
    renderHook(() => useVisitorList(1, 50, 'last', 'desc', { channelGroup: 'Social' }), { wrapper });
    await waitFor(() => expect(calls.eq.some((c: any) => c.col === 'last_channel_group' && c.val === 'Social')).toBe(true));
  });

  it('escapes % _ \\\\ in emailQuery before ILIKE', async () => {
    renderHook(() => useVisitorList(1, 50, 'last', 'desc', { emailQuery: '50%_off\\\\test' }), { wrapper });
    await waitFor(() => expect(calls.ilike.length).toBeGreaterThan(0));
    const ilike = calls.ilike[0];
    expect(ilike.col).toBe('user_email');
    // raw % should be escaped to \%, _ to \_, and \\ stays
    expect(ilike.val).toBe('%50\\%\\_off\\\\test%');
  });

  it('skips emailQuery when empty/whitespace', async () => {
    renderHook(() => useVisitorList(1, 50, 'last', 'desc', { emailQuery: '   ' }), { wrapper });
    await waitFor(() => expect(calls.from).toBe('v_visitor_with_user'));
    expect(calls.ilike.length).toBe(0);
  });
});
