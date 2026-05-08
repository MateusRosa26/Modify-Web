import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useConversionKpi } from '../useConversionKpi';

const eqMock = vi.fn();
vi.mock('@lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        gte: vi.fn(() => ({
          lt: vi.fn(() => ({
            eq: (...args: any[]) => {
              eqMock(...args);
              return Promise.resolve({
                data: [{ session_id: 's1' }, { session_id: 's1' }, { session_id: 's2' }],
                error: null,
              });
            },
          })),
        })),
      })),
    })),
  },
}));

vi.mock('../useAnalyticsFilters', () => ({
  useAnalyticsFilters: () => ({
    filters: { period: '7d', includeBots: false, device: 'all', attribution: 'last' },
    toRange: () => ({ startISO: '2026-04-28T00:00:00Z', endISO: '2026-05-05T00:00:00Z' }),
  }),
}));

const wrapper = ({ children }: { children: ReactNode }) => {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={c}>{children}</QueryClientProvider>;
};

describe('useConversionKpi', () => {
  beforeEach(() => eqMock.mockClear());

  it('returns distinct session count and rate', async () => {
    const { result } = renderHook(() => useConversionKpi(100), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data?.conversions).toBe(2); // s1 deduped
    expect(result.current.data?.rate).toBeCloseTo(2.0);
  });

  it('rate is 0 when totalSessions is 0', async () => {
    const { result } = renderHook(() => useConversionKpi(0), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data?.rate).toBe(0);
  });

  it('is disabled (no fetch) when totalSessions is null', () => {
    const { result } = renderHook(() => useConversionKpi(null), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
