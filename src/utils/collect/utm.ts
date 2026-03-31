// UTM parameter capture for analytics tracking
// Captures from URL on first page load, persists in sessionStorage

const UTM_KEY = 'modify_analytics_utm';

export interface UtmData {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
}

export function captureUtmParams(): void {
  // Only capture if not already captured this session
  if (sessionStorage.getItem(UTM_KEY)) return;

  const params = new URLSearchParams(window.location.search);
  const utm: UtmData = {};
  let hasUtm = false;

  (['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const).forEach((key) => {
    const value = params.get(key);
    if (value) {
      utm[key] = value;
      hasUtm = true;
    }
  });

  if (hasUtm) {
    sessionStorage.setItem(UTM_KEY, JSON.stringify(utm));

    // Clean UTM params from URL without page reload
    const url = new URL(window.location.href);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach((key) => {
      url.searchParams.delete(key);
    });
    window.history.replaceState({}, '', url.toString());
  }
}

export function getUtmData(): UtmData {
  const stored = sessionStorage.getItem(UTM_KEY);
  if (!stored) return {};
  try {
    return JSON.parse(stored);
  } catch {
    return {};
  }
}
