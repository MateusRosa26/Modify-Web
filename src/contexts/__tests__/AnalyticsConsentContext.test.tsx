import React from 'react';
import { render, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AnalyticsConsentProvider, useAnalyticsConsentContext } from '../AnalyticsConsentContext';
import { setCurrentUserId } from '@utils/collect/user-context';

const enqueueSpy = vi.fn();
vi.mock('@utils/collect/event-queue', async () => {
  const actual = await vi.importActual<typeof import('@utils/collect/event-queue')>('@utils/collect/event-queue');
  return {
    ...actual,
    enqueueEventWithEnrichment: (...args: any[]) => enqueueSpy(...args),
  };
});

vi.mock('@lib/supabase', () => ({
  supabase: { auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) } },
}));

let captured: any = null;
const Probe: React.FC = () => {
  captured = useAnalyticsConsentContext();
  return null;
};

describe('AnalyticsConsentContext.trackEvent + user_id', () => {
  beforeEach(() => {
    enqueueSpy.mockReset();
    setCurrentUserId(null);
    localStorage.clear();
    localStorage.setItem('analytics_consent', 'true');
  });

  it('does NOT force user_id to null in the enqueued payload (enrichment will inject it)', async () => {
    render(<AnalyticsConsentProvider><Probe /></AnalyticsConsentProvider>);
    await act(async () => {
      await captured.trackEvent({ event_type: 'page_view' });
    });
    expect(enqueueSpy).toHaveBeenCalledTimes(1);
    const payload = enqueueSpy.mock.calls[0][0];
    expect('user_id' in payload && payload.user_id === null).toBe(false);
  });

  it('does not bail when a user is logged in (no longer routes to legacy)', async () => {
    setCurrentUserId('user-1');
    render(<AnalyticsConsentProvider><Probe /></AnalyticsConsentProvider>);
    await act(async () => {
      await captured.trackEvent({ event_type: 'product_view', product_id: 'p1', seller_id: 's1' });
    });
    expect(enqueueSpy).toHaveBeenCalledTimes(1);
  });

  it('is a no-op when consent is false', async () => {
    localStorage.setItem('analytics_consent', 'false');
    render(<AnalyticsConsentProvider><Probe /></AnalyticsConsentProvider>);
    await act(async () => {
      await captured.trackEvent({ event_type: 'page_view' });
    });
    expect(enqueueSpy).not.toHaveBeenCalled();
  });
});
