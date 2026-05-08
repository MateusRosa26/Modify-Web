import { describe, it, expect, vi, beforeEach } from 'vitest';
import { enqueueEventWithEnrichment, __clearQueueForTests } from '../event-queue';
import { getAnalyticsEnrichment } from '../init';

vi.mock('../init', () => ({
  getAnalyticsEnrichment: vi.fn(() => ({
    session_id: 'sess-1',
    visitor_id: 'vis-1',
    referrer: 'https://google.com/',
    utm_source: 'google',
    utm_medium: 'cpc',
  })),
}));

vi.mock('../transport', () => ({
  sendBatch: vi.fn(async () => true),
  sendBatchBeacon: vi.fn(() => true),
}));

describe('enqueueEventWithEnrichment', () => {
  beforeEach(() => {
    __clearQueueForTests();
    Object.defineProperty(window, 'location', {
      value: { href: 'https://x.com/y', pathname: '/y' },
      writable: true,
      configurable: true,
    });
    document.title = 'Page Y';
  });

  it('attaches session, visitor, page, utm fields and triggers flush at 10 events', async () => {
    const transport = await import('../transport');
    for (let i = 0; i < 10; i++) {
      enqueueEventWithEnrichment({ event_type: 'page_view' });
    }
    await new Promise((r) => setTimeout(r, 0));
    const calls = (transport.sendBatch as unknown as { mock: { calls: unknown[][] } }).mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const batch = calls[0][0] as Array<Record<string, unknown>>;
    expect(batch[0]).toMatchObject({
      event_type: 'page_view',
      session_id: 'sess-1',
      visitor_id: 'vis-1',
      page_url: 'https://x.com/y',
      page_path: '/y',
      page_title: 'Page Y',
      utm_source: 'google',
      utm_medium: 'cpc',
      referrer: 'https://google.com/',
    });
    expect(batch[0].occurred_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('lets the partial event override page_path (e.g. for page_exit on prev path)', async () => {
    const transport = await import('../transport');
    for (let i = 0; i < 10; i++) {
      enqueueEventWithEnrichment({ event_type: 'page_exit', page_path: '/prev', duration_ms: 1234 });
    }
    await new Promise((r) => setTimeout(r, 0));
    const calls = (transport.sendBatch as unknown as { mock: { calls: unknown[][] } }).mock.calls;
    const batch = calls[calls.length - 1][0] as Array<Record<string, unknown>>;
    expect(batch[0]).toMatchObject({
      event_type: 'page_exit',
      page_path: '/prev',
      duration_ms: 1234,
    });
  });
});

describe('enqueueEventWithEnrichment — user_id forwarding', () => {
  beforeEach(() => {
    __clearQueueForTests();
    Object.defineProperty(window, 'location', {
      value: { href: 'https://x.com/y', pathname: '/y' },
      writable: true,
      configurable: true,
    });
    document.title = 'Page Y';
  });

  it('forwards user_id from enrichment into the event', async () => {
    vi.mocked(getAnalyticsEnrichment).mockReturnValueOnce({
      session_id: 'sess-2',
      visitor_id: 'vis-2',
      user_id: 'user-abc',
      referrer: undefined,
      utm_source: undefined,
      utm_medium: undefined,
    });
    const transport = await import('../transport');
    for (let i = 0; i < 10; i++) {
      enqueueEventWithEnrichment({ event_type: 'page_view' });
    }
    await new Promise((r) => setTimeout(r, 0));
    const calls = (transport.sendBatch as unknown as { mock: { calls: unknown[][] } }).mock.calls;
    const batch = calls[calls.length - 1][0] as Array<Record<string, unknown>>;
    expect(batch[0].user_id).toBe('user-abc');
  });

  it('forwards user_id as null when enrichment returns null', async () => {
    vi.mocked(getAnalyticsEnrichment).mockReturnValueOnce({
      session_id: 'sess-3',
      visitor_id: 'vis-3',
      user_id: null,
      referrer: undefined,
      utm_source: undefined,
      utm_medium: undefined,
    });
    const transport = await import('../transport');
    for (let i = 0; i < 10; i++) {
      enqueueEventWithEnrichment({ event_type: 'page_view' });
    }
    await new Promise((r) => setTimeout(r, 0));
    const calls = (transport.sendBatch as unknown as { mock: { calls: unknown[][] } }).mock.calls;
    const batch = calls[calls.length - 1][0] as Array<Record<string, unknown>>;
    expect(batch[0].user_id).toBeNull();
  });
});
