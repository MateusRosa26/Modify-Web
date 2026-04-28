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
