// UTM + click-id capture for analytics tracking.
// Captures all standard UTM params + gclid (Google Ads) + fbclid (Meta Ads).
// Persists in sessionStorage so refreshes/SPA navigation keep attribution.
// Strips captured params from the URL bar so they don't pollute SEO or share links.

const STORAGE_KEY = 'modify_analytics_utm';
const KEYS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'gclid', 'fbclid',
] as const;

export type UtmKey = typeof KEYS[number];
export type UtmPayload = Partial<Record<UtmKey, string>>;

export function captureUtmParams(): void {
  const existing = sessionStorage.getItem(STORAGE_KEY);
  if (existing) return; // first-touch wins per session

  const params = new URLSearchParams(window.location.search);
  const payload: UtmPayload = {};
  let foundAny = false;

  for (const k of KEYS) {
    const v = params.get(k);
    if (v) {
      payload[k] = v;
      foundAny = true;
    }
  }

  if (!foundAny) return;

  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));

  // Clean known params out of the URL without reload
  const url = new URL(window.location.href);
  for (const k of KEYS) url.searchParams.delete(k);
  window.history.replaceState({}, '', url.toString());
}

export function getUtm(): UtmPayload {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as UtmPayload;
  } catch {
    return {};
  }
}

// Backwards-compat shim — existing call sites of getUtmSource keep working.
export function getUtmSource(): string | undefined {
  return getUtm().utm_source;
}
