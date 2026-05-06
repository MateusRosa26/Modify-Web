import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useSessionList } from '../useSessionList';

const mockSessionData = {
  data: [
    { session_id: 's1', visitor_id: 'v1', started_at: '2026-04-28T10:00:00Z', duration_seconds: 120, landing_page: '/home', exit_page: '/cart', pages_viewed: 5, events_count: 10, utm_source: 'google', channel_group: null, device_type: 'mobile', country: 'BR', is_bounce: false, user_id: null },
  ],
  count: 1,
  error: null,
};

const emptyResp = { data: [], error: null };

// Tracks .range() calls so we can assert pagination offsets
const rangeCalls: Array<[number, number]> = [];

vi.mock('@lib/supabase', () => {
  function sessionChain(): any {
    const obj: any = {
      then: (resolve: (v: any) => any, reject?: (e: any) => any) =>
        Promise.resolve(mockSessionData).then(resolve, reject),
      gte: () => sessionChain(),
      lte: () => sessionChain(),
      eq: () => sessionChain(),
      in: () => sessionChain(),
      order: () => sessionChain(),
      range: (from: number, to: number) => {
        rangeCalls.push([from, to]);
        return Promise.resolve(mockSessionData);
      },
    };
    return obj;
  }

  function emptyChain(): any {
    const obj: any = {
      then: (resolve: (v: any) => any, reject?: (e: any) => any) =>
        Promise.resolve(emptyResp).then(resolve, reject),
      select: () => emptyChain(),
      in: () => emptyChain(),
      order: () => emptyChain(),
    };
    return obj;
  }

  return {
    supabase: {
      from: vi.fn((tbl: string) => {
        if (tbl === 'analytics_session') return { select: () => sessionChain() };
        return emptyChain();
      }),
    },
  };
});

const wrapper = (initial: string) => ({ children }: { children: ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <MemoryRouter initialEntries={[initial]}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </MemoryRouter>
  );
};

beforeEach(() => {
  rangeCalls.length = 0;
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
    expect(rangeCalls).toContainEqual([50, 99]);
  });
});
