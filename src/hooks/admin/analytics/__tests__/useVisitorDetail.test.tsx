import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

let profileResp: any;
let sessionsResp: any;
let pageviewsResp: any;
let ordersResp: any;

vi.mock('@lib/supabase', () => {
  function table(t: string) {
    if (t === 'v_visitor_with_user') {
      return {
        select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve(profileResp) }) }),
      };
    }
    if (t === 'analytics_session') {
      return {
        select: () => ({ eq: () => ({ order: () => ({ limit: () => Promise.resolve(sessionsResp) }) }) }),
      };
    }
    if (t === 'analytics_events') {
      return {
        select: () => ({ in: () => ({ eq: () => ({ order: () => Promise.resolve(pageviewsResp) }) }) }),
      };
    }
    if (t === 'orders') {
      return {
        select: () => ({ eq: () => ({ order: () => ({ limit: () => Promise.resolve(ordersResp) }) }) }),
      };
    }
    return { select: () => ({}) };
  }
  return { supabase: { from: vi.fn(table) } };
});

import { useVisitorDetail } from '../useVisitorDetail';

const wrapper = ({ children }: { children: ReactNode }) => {
  const c = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={c}>{children}</QueryClientProvider>;
};

beforeEach(() => {
  profileResp = { data: {
    visitor_id: 'v1', first_seen_at: '2026-04-01T00:00:00Z', last_seen_at: '2026-05-05T00:00:00Z',
    total_sessions: 5, total_events: 12,
    first_utm_source: 'google', first_utm_medium: 'organic', first_utm_campaign: null, first_referrer: null, first_landing_page: '/',
    last_utm_source: 'instagram', last_utm_medium: 'social', last_utm_campaign: null, last_referrer: null, last_landing_page: '/loja/maria',
    last_device_type: 'mobile', last_browser: 'chrome', last_os: 'android',
    last_country: 'BR', last_region: 'SP', last_city: 'São Paulo',
    user_id: 'u1', user_email: 'maria@example.com', user_name: 'Maria Silva', user_role: 'client', user_avatar: '/a.png',
    first_channel_group: 'Organic', last_channel_group: 'Social',
  }, error: null };
  sessionsResp = { data: [], error: null };
  pageviewsResp = { data: [], error: null };
  ordersResp = { data: [], error: null };
});

describe('useVisitorDetail — uses v_visitor_with_user', () => {
  it('exposes user identity and channel groups', async () => {
    const { result } = renderHook(() => useVisitorDetail('v1'), { wrapper });
    await waitFor(() => expect(result.current.data?.profile).toBeDefined());
    const p = result.current.data!.profile!;
    expect(p.userEmail).toBe('maria@example.com');
    expect(p.userName).toBe('Maria Silva');
    expect(p.userRole).toBe('client');
    expect(p.userAvatar).toBe('/a.png');
    expect(p.firstChannelGroup).toBe('Organic');
    expect(p.lastChannelGroup).toBe('Social');
  });
});
