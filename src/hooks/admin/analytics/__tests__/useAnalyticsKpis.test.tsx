import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const rollupCalls: Array<{ from: string; to: string }> = [];
let rollupResponse: any = { data: [], error: null };

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: vi.fn((table: string) => ({
      select: () => ({
        gte: (_col: string, fromDate: string) => ({
          lte: (_col2: string, toDate: string) => {
            rollupCalls.push({ from: fromDate, to: toDate });
            return {
              order: () => Promise.resolve(rollupResponse),
            };
          },
        }),
      }),
    })),
  },
}));

vi.mock('../useAnalyticsFilters', () => ({
  useAnalyticsFilters: () => ({
    filters: { period: '7d', includeBots: false, device: 'all', attribution: 'last' },
    toRange: () => ({ startISO: '2026-04-29T00:00:00Z', endISO: '2026-05-06T00:00:00Z' }),
  }),
}));

import { useAnalyticsKpis } from '../useAnalyticsKpis';

const wrapper = ({ children }: { children: ReactNode }) => {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={c}>{children}</QueryClientProvider>;
};

beforeEach(() => {
  rollupCalls.length = 0;
});

describe('useAnalyticsKpis with previous-period delta', () => {
  it('fetches both current and previous range', async () => {
    rollupResponse = {
      data: [
        { date: '2026-04-29', sessions_total: 30, sessions_human: 30, sessions_bot: 0, unique_visitors_daily: 20, avg_session_duration_seconds: 60, bounce_rate: 40, pages_per_session: 2.0 },
      ],
      error: null,
    };

    const { result } = renderHook(() => useAnalyticsKpis(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());

    // Current range and previous range (same span immediately before).
    expect(rollupCalls.length).toBe(2);
    const currentFrom = '2026-04-29';
    const previousFrom = '2026-04-22';
    expect(rollupCalls.some(c => c.from === currentFrom)).toBe(true);
    expect(rollupCalls.some(c => c.from === previousFrom)).toBe(true);
  });

  it('exposes previous totals and signed delta percent', async () => {
    // Both queries return the same rollup mock — so previous == current → delta = 0.
    rollupResponse = {
      data: [
        { date: '2026-04-29', sessions_total: 30, sessions_human: 30, sessions_bot: 0, unique_visitors_daily: 20, avg_session_duration_seconds: 60, bounce_rate: 40, pages_per_session: 2.0 },
      ],
      error: null,
    };
    const { result } = renderHook(() => useAnalyticsKpis(), { wrapper });
    await waitFor(() => expect(result.current.data?.previous).toBeDefined());
    expect(result.current.data!.previous!.sessions).toBe(30);
    expect(result.current.data!.delta).not.toBeNull();
    expect(result.current.data!.delta!.sessions).toBe(0);
  });
});
