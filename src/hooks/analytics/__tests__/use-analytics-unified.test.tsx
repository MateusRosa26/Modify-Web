import React from 'react';
import { render } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useAnalyticsUnified } from '../use-analytics-unified';

const consentTrack = vi.fn();
const legacyTrack = vi.fn();

vi.mock('../../auth/use-auth-supabase', () => ({
  useAuthSupabase: () => ({ user: { id: 'user-1' } }),
}));

vi.mock('../use-analytics-consent', () => ({
  useAnalyticsConsent: () => ({
    consent: true, sessionId: 'sess-1', isLoading: false, error: null,
    trackEvent: consentTrack,
    requestConsent: vi.fn(), clearConsent: vi.fn(), retryPendingEvents: vi.fn(),
  }),
}));

vi.mock('../use-analytics', () => ({
  useAnalytics: () => ({
    isTracking: false, trackingError: null,
    trackProductView: vi.fn(), trackStoreView: vi.fn(), trackCartAdd: vi.fn(),
    trackOrderReview: vi.fn(), trackSale: vi.fn(),
    trackEvent: legacyTrack, resetError: vi.fn(),
  }),
}));

let captured: ReturnType<typeof useAnalyticsUnified> | null = null;
const Probe: React.FC = () => {
  captured = useAnalyticsUnified();
  return null;
};

describe('useAnalyticsUnified routing', () => {
  beforeEach(() => {
    consentTrack.mockReset();
    legacyTrack.mockReset();
    captured = null;
    (import.meta.env as any).VITE_ANALYTICS_LEGACY_DUAL_WRITE = 'false';
  });

  it('logged-in user goes through consent pipeline only (single source of truth)', () => {
    render(<Probe />);
    captured!.trackEvent({ event_type: 'page_view' });
    expect(consentTrack).toHaveBeenCalledTimes(1);
    expect(legacyTrack).not.toHaveBeenCalled();
  });

  it('dual-writes when VITE_ANALYTICS_LEGACY_DUAL_WRITE=true (rollback path)', () => {
    (import.meta.env as any).VITE_ANALYTICS_LEGACY_DUAL_WRITE = 'true';
    render(<Probe />);
    captured!.trackEvent({ event_type: 'page_view' });
    expect(consentTrack).toHaveBeenCalledTimes(1);
    expect(legacyTrack).toHaveBeenCalledTimes(1);
  });

  it('routes the typed helpers (trackProductView etc.) through the consent pipeline', () => {
    render(<Probe />);
    captured!.trackProductView('p1', 's1', { foo: 'bar' });
    expect(consentTrack).toHaveBeenCalledWith(expect.objectContaining({
      event_type: 'product_view', product_id: 'p1', seller_id: 's1', event_data: { foo: 'bar' },
    }));
  });
});
