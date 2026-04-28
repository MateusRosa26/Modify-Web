import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { captureUtmParams, getUtm } from '../utm';

describe('captureUtmParams', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState({}, '', '/');
  });
  afterEach(() => {
    sessionStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('captures all UTM params + gclid + fbclid from URL', () => {
    window.history.replaceState({}, '', '/?utm_source=google&utm_medium=cpc&utm_campaign=spring&utm_term=tenis&utm_content=ad1&gclid=abc&fbclid=xyz');
    captureUtmParams();
    const u = getUtm();
    expect(u.utm_source).toBe('google');
    expect(u.utm_medium).toBe('cpc');
    expect(u.utm_campaign).toBe('spring');
    expect(u.utm_term).toBe('tenis');
    expect(u.utm_content).toBe('ad1');
    expect(u.gclid).toBe('abc');
    expect(u.fbclid).toBe('xyz');
  });

  it('strips known params from URL after capture', () => {
    window.history.replaceState({}, '', '/?utm_source=google&utm_medium=cpc&keep=1');
    captureUtmParams();
    expect(window.location.search).toBe('?keep=1');
  });

  it('does not overwrite previously captured UTMs', () => {
    sessionStorage.setItem('modify_analytics_utm', JSON.stringify({ utm_source: 'instagram' }));
    window.history.replaceState({}, '', '/?utm_source=google');
    captureUtmParams();
    expect(getUtm().utm_source).toBe('instagram');
  });

  it('returns empty object when no UTM seen', () => {
    expect(getUtm()).toEqual({});
  });
});
