import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

let sessionRows: any[] = [];

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: () => ({
        gte: () => ({
          lt: () => Promise.resolve({ data: sessionRows, error: null }),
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

import { useAnalyticsTimeseries } from '../useAnalyticsTimeseries';

const wrapper = ({ children }: { children: ReactNode }) => {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={c}>{children}</QueryClientProvider>;
};

beforeEach(() => { sessionRows = []; });

describe('useAnalyticsTimeseries with byChannel', () => {
  it('groups sessions by date and channel_group', async () => {
    sessionRows = [
      { started_at: '2026-04-29T08:00:00Z', visitor_id: 'v1', is_bot: false, channel_group: 'Organic', device_type: 'mobile' },
      { started_at: '2026-04-29T09:00:00Z', visitor_id: 'v2', is_bot: false, channel_group: 'Social',  device_type: 'mobile' },
      { started_at: '2026-04-30T11:00:00Z', visitor_id: 'v1', is_bot: false, channel_group: 'Direct',  device_type: 'desktop' },
    ];
    const { result } = renderHook(() => useAnalyticsTimeseries(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    const series = result.current.data!;
    expect(series.length).toBe(2);
    const apr29 = series.find(r => r.date === '2026-04-29')!;
    expect(apr29.sessions).toBe(2);
    expect(apr29.byChannel.Organic).toBe(1);
    expect(apr29.byChannel.Social).toBe(1);
    expect(apr29.byChannel.Direct).toBe(0);
    const apr30 = series.find(r => r.date === '2026-04-30')!;
    expect(apr30.byChannel.Direct).toBe(1);
  });

  it('treats null channel_group as Direct', async () => {
    sessionRows = [
      { started_at: '2026-04-29T08:00:00Z', visitor_id: 'v1', is_bot: false, channel_group: null, device_type: 'mobile' },
    ];
    const { result } = renderHook(() => useAnalyticsTimeseries(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data![0].byChannel.Direct).toBe(1);
  });

  it('excludes bots when includeBots is false', async () => {
    sessionRows = [
      { started_at: '2026-04-29T08:00:00Z', visitor_id: 'v1', is_bot: true,  channel_group: 'Organic', device_type: 'mobile' },
      { started_at: '2026-04-29T09:00:00Z', visitor_id: 'v2', is_bot: false, channel_group: 'Organic', device_type: 'mobile' },
    ];
    const { result } = renderHook(() => useAnalyticsTimeseries(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data![0].sessions).toBe(1);
    expect(result.current.data![0].byChannel.Organic).toBe(1);
  });
});
