import { describe, it, expect, beforeEach } from 'vitest';
import { setCurrentUserId } from '../user-context';

// Stub localStorage / sessionStorage browser APIs so init.ts works under jsdom.
beforeEach(() => {
  setCurrentUserId(null);
  localStorage.clear();
  sessionStorage.clear();
});

describe('getAnalyticsEnrichment + user_id', () => {
  it('includes user_id when user-context is set', async () => {
    setCurrentUserId('user-xyz');
    const { getAnalyticsEnrichment, initAnalytics } = await import('../init');
    initAnalytics();
    expect(getAnalyticsEnrichment().user_id).toBe('user-xyz');
  });

  it('returns null user_id when user-context is empty', async () => {
    const { getAnalyticsEnrichment, initAnalytics } = await import('../init');
    initAnalytics();
    expect(getAnalyticsEnrichment().user_id).toBeNull();
  });
});
