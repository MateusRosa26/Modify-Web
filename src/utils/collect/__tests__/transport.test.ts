import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendBatch, sendBatchBeacon } from '../transport';
import type { CollectedEvent } from '../types';

const URL_RE = /\/functions\/v1\/ingest-analytics$/;

const ev: CollectedEvent = {
  event_type: 'page_view',
  session_id: 'aaaa', visitor_id: 'bbbb',
  page_url: 'https://x/', page_path: '/',
  occurred_at: '2026-04-26T12:00:00.000Z',
};

describe('sendBatch (fetch path)', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true, accepted: 1, skipped: [] }), { status: 200 })
    );
  });
  afterEach(() => fetchSpy.mockRestore());

  it('POSTs JSON to ingest-analytics', async () => {
    await sendBatch([ev]);
    expect(fetchSpy).toHaveBeenCalledOnce();
    const [url, init] = fetchSpy.mock.calls[0];
    expect(URL_RE.test(String(url))).toBe(true);
    expect((init as RequestInit).method).toBe('POST');
    expect(JSON.parse((init as RequestInit).body as string).events.length).toBe(1);
  });

  it('returns false on 5xx', async () => {
    fetchSpy.mockResolvedValue(new Response('boom', { status: 500 }));
    expect(await sendBatch([ev])).toBe(false);
  });

  it('returns true on 2xx', async () => {
    expect(await sendBatch([ev])).toBe(true);
  });
});

describe('sendBatchBeacon (unload path)', () => {
  it('uses navigator.sendBeacon when available', () => {
    const beacon = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: beacon });
    const ok = sendBatchBeacon([ev]);
    expect(beacon).toHaveBeenCalledOnce();
    const [url, body] = beacon.mock.calls[0];
    expect(URL_RE.test(String(url))).toBe(true);
    expect(body instanceof Blob).toBe(true);
    expect(ok).toBe(true);
  });

  it('returns false when sendBeacon is missing', () => {
    Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: undefined });
    expect(sendBatchBeacon([ev])).toBe(false);
  });
});
