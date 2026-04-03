// UTM source capture for analytics tracking
// Only captures utm_source — other UTM params are not used in the dashboard

const UTM_KEY = 'modify_analytics_utm_source';

export function captureUtmParams(): void {
  if (sessionStorage.getItem(UTM_KEY)) return;

  const source = new URLSearchParams(window.location.search).get('utm_source');
  if (source) {
    sessionStorage.setItem(UTM_KEY, source);

    // Clean utm_source from URL without page reload
    const url = new URL(window.location.href);
    url.searchParams.delete('utm_source');
    window.history.replaceState({}, '', url.toString());
  }
}

export function getUtmSource(): string | undefined {
  return sessionStorage.getItem(UTM_KEY) || undefined;
}
