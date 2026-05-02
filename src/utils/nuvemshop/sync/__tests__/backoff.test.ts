import { describe, it, expect } from 'vitest';
import { calculateBackoffMs } from '../backoff';

describe('calculateBackoffMs', () => {
  it('returns 1min for attempt 0', () => {
    expect(calculateBackoffMs(0)).toBe(60_000);
  });

  it('returns 5min for attempt 1', () => {
    expect(calculateBackoffMs(1)).toBe(5 * 60_000);
  });

  it('returns 15min for attempt 2', () => {
    expect(calculateBackoffMs(2)).toBe(15 * 60_000);
  });

  it('returns 1h for attempt 3', () => {
    expect(calculateBackoffMs(3)).toBe(60 * 60_000);
  });

  it('returns 6h for attempt 4', () => {
    expect(calculateBackoffMs(4)).toBe(6 * 60 * 60_000);
  });

  it('caps at 6h for attempts beyond', () => {
    expect(calculateBackoffMs(10)).toBe(6 * 60 * 60_000);
  });

  it('returns 1min for negative attempts (defensive)', () => {
    expect(calculateBackoffMs(-1)).toBe(60_000);
  });
});
