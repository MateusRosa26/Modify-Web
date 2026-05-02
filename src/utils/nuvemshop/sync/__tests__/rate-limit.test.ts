import { describe, it, expect } from 'vitest';
import { parseRateLimitHeaders, shouldPause } from '../rate-limit';

describe('parseRateLimitHeaders', () => {
  it('parses standard NS headers', () => {
    const h = new Headers({
      'x-rate-limit-limit': '40',
      'x-rate-limit-remaining': '10',
      'x-rate-limit-reset': '5000',
    });
    expect(parseRateLimitHeaders(h)).toEqual({ limit: 40, remaining: 10, resetMs: 5000 });
  });

  it('returns null when headers missing', () => {
    expect(parseRateLimitHeaders(new Headers())).toBeNull();
  });

  it('returns null when only some headers present', () => {
    const h = new Headers({ 'x-rate-limit-limit': '40' });
    expect(parseRateLimitHeaders(h)).toBeNull();
  });
});

describe('shouldPause', () => {
  it('pauses when remaining below threshold', () => {
    expect(shouldPause({ limit: 40, remaining: 4, resetMs: 1000 }, 5)).toBe(true);
  });

  it('does not pause when remaining at threshold (strict <)', () => {
    expect(shouldPause({ limit: 40, remaining: 5, resetMs: 1000 }, 5)).toBe(false);
  });

  it('does not pause when remaining well above threshold', () => {
    expect(shouldPause({ limit: 40, remaining: 30, resetMs: 1000 }, 5)).toBe(false);
  });

  it('uses default threshold of 5 when not provided', () => {
    expect(shouldPause({ limit: 40, remaining: 4, resetMs: 1000 })).toBe(true);
    expect(shouldPause({ limit: 40, remaining: 5, resetMs: 1000 })).toBe(false);
  });
});
