import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createFetchWithRetry } from '../supabase';

// Reproduz o bug onde o wrapper de fetch sobrescrevia o Content-Type
// em uploads do Supabase Storage (que enviam FormData/Blob).

describe('createFetchWithRetry', () => {
  const originalFetch = globalThis.fetch;
  let fetchMock: ReturnType<typeof vi.fn>;
  let lastInit: RequestInit | undefined;

  beforeEach(() => {
    lastInit = undefined;
    fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      lastInit = init;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  function headersToObject(h: HeadersInit | undefined): Record<string, string> {
    const out: Record<string, string> = {};
    if (!h) return out;
    if (h instanceof Headers) {
      h.forEach((v, k) => {
        out[k.toLowerCase()] = v;
      });
    } else if (Array.isArray(h)) {
      h.forEach(([k, v]) => {
        out[k.toLowerCase()] = v;
      });
    } else {
      Object.entries(h as Record<string, string>).forEach(([k, v]) => {
        out[k.toLowerCase()] = v;
      });
    }
    return out;
  }

  it('does NOT set Content-Type: application/json when body is FormData (storage upload case)', async () => {
    const wrappedFetch = createFetchWithRetry();
    const body = new FormData();
    body.append('cacheControl', '31536000');
    const file = new File(['fake-webp-bytes'], 'photo.webp', { type: 'image/webp' });
    body.append('', file);

    await wrappedFetch('https://example.supabase.co/storage/v1/object/review-media/foo.webp', {
      method: 'POST',
      body,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const headers = headersToObject(lastInit?.headers);
    expect(headers['content-type']).toBeUndefined();
    expect(lastInit?.body).toBe(body);
  });

  it('does NOT set Content-Type: application/json when body is Blob/File', async () => {
    const wrappedFetch = createFetchWithRetry();
    const blob = new Blob(['raw'], { type: 'image/webp' });

    await wrappedFetch('https://example.supabase.co/storage/v1/object/foo.webp', {
      method: 'POST',
      body: blob,
    });

    const headers = headersToObject(lastInit?.headers);
    expect(headers['content-type']).toBeUndefined();
  });

  it('still sets Content-Type: application/json for POST/PUT/PATCH with non-binary body', async () => {
    const wrappedFetch = createFetchWithRetry();
    await wrappedFetch('https://example.supabase.co/rest/v1/foo', {
      method: 'POST',
      body: JSON.stringify({ a: 1 }),
    });

    const headers = headersToObject(lastInit?.headers);
    expect(headers['content-type']).toBe('application/json');
  });

  it('respects an explicit Content-Type passed by caller', async () => {
    const wrappedFetch = createFetchWithRetry();
    await wrappedFetch('https://example.supabase.co/rest/v1/foo', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'hello',
    });

    const headers = headersToObject(lastInit?.headers);
    expect(headers['content-type']).toBe('text/plain');
  });

  it('always sets Accept: application/json', async () => {
    const wrappedFetch = createFetchWithRetry();
    await wrappedFetch('https://example.supabase.co/rest/v1/foo', { method: 'GET' });
    const headers = headersToObject(lastInit?.headers);
    expect(headers['accept']).toBe('application/json');
  });
});
