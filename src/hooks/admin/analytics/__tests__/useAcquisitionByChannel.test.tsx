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

import { useAcquisitionByChannel } from '../useAcquisitionByChannel';

const wrapper = ({ children }: { children: ReactNode }) => {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={c}>{children}</QueryClientProvider>;
};

beforeEach(() => { sessionRows = []; });

describe('useAcquisitionByChannel', () => {
  it('groups by channel_group and utm_source, sorted desc', async () => {
    sessionRows = [
      { channel_group: 'Social',  utm_source: 'instagram', is_bot: false, device_type: 'mobile' },
      { channel_group: 'Social',  utm_source: 'instagram', is_bot: false, device_type: 'mobile' },
      { channel_group: 'Social',  utm_source: 'tiktok',    is_bot: false, device_type: 'mobile' },
      { channel_group: 'Organic', utm_source: 'google',    is_bot: false, device_type: 'desktop' },
      { channel_group: 'Direct',  utm_source: null,        is_bot: false, device_type: 'desktop' },
    ];
    const { result } = renderHook(() => useAcquisitionByChannel(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    const data = result.current.data!;
    expect(data.map(r => r.channel)).toEqual(['Social', 'Organic', 'Direct']);

    const social = data.find(r => r.channel === 'Social')!;
    expect(social.count).toBe(3);
    expect(social.sources.map(s => s.source)).toEqual(['instagram', 'tiktok']);
    expect(social.sources[0].count).toBe(2);

    const direct = data.find(r => r.channel === 'Direct')!;
    expect(direct.sources[0].source).toBe('(direct)');
  });

  it('filters out bots when includeBots is false', async () => {
    sessionRows = [
      { channel_group: 'Organic', utm_source: 'google', is_bot: true,  device_type: 'mobile' },
      { channel_group: 'Organic', utm_source: 'google', is_bot: false, device_type: 'mobile' },
    ];
    const { result } = renderHook(() => useAcquisitionByChannel(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data!.find(r => r.channel === 'Organic')!.count).toBe(1);
  });

  it('caps sources at top 5 per channel', async () => {
    sessionRows = Array.from({ length: 10 }, (_, i) => ({
      channel_group: 'Referral', utm_source: `site${i}`, is_bot: false, device_type: 'desktop',
    }));
    const { result } = renderHook(() => useAcquisitionByChannel(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data!.find(r => r.channel === 'Referral')!.sources.length).toBe(5);
  });
});
