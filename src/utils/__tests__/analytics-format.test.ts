import { describe, it, expect } from 'vitest';
import { formatPath, formatDurationSeconds } from '../analytics-format';

describe('formatPath', () => {
  it('strips http://host', () => {
    expect(formatPath('http://localhost:8080/produto/abc')).toBe('/produto/abc');
  });

  it('strips https://host', () => {
    expect(formatPath('https://www.modifybr.com.br/cart')).toBe('/cart');
  });

  it('keeps relative path as-is', () => {
    expect(formatPath('/checkout')).toBe('/checkout');
  });

  it('renders dash for null/undefined/empty', () => {
    expect(formatPath(null)).toBe('—');
    expect(formatPath(undefined)).toBe('—');
    expect(formatPath('')).toBe('—');
  });

  it('returns / when only the host was provided', () => {
    expect(formatPath('https://example.com')).toBe('/');
  });

  it('truncates long paths with ellipsis', () => {
    const long = '/a/' + 'x'.repeat(100);
    const out = formatPath(long, 30);
    expect(out.length).toBe(30);
    expect(out.endsWith('…')).toBe(true);
  });
});

describe('formatDurationSeconds', () => {
  it('returns dash for null', () => {
    expect(formatDurationSeconds(null)).toBe('—');
    expect(formatDurationSeconds(undefined)).toBe('—');
  });

  it('formats <60s as Ns', () => {
    expect(formatDurationSeconds(0)).toBe('0s');
    expect(formatDurationSeconds(45)).toBe('45s');
  });

  it('formats <1h as Mm Ss', () => {
    expect(formatDurationSeconds(125)).toBe('2m 5s');
    expect(formatDurationSeconds(3599)).toBe('59m 59s');
  });

  it('formats >=1h as Hh Mm', () => {
    expect(formatDurationSeconds(3600)).toBe('1h 0m');
    expect(formatDurationSeconds(7320)).toBe('2h 2m');
  });
});

import { formatRelativeTime } from '../analytics-format';

describe('formatRelativeTime', () => {
  const now = new Date('2026-05-05T12:00:00Z').getTime();

  it('< 60s returns "agora"', () => {
    expect(formatRelativeTime(now - 30_000, now)).toBe('agora');
  });
  it('minutes', () => {
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('há 5 min');
  });
  it('hours within today', () => {
    expect(formatRelativeTime(now - 3 * 3600_000, now)).toBe('há 3 horas');
  });
  it('yesterday with HH:MM', () => {
    const ts = new Date('2026-05-04T14:22:00Z').getTime();
    const result = formatRelativeTime(ts, now);
    // Allow timezone wiggle: must start with "ontem " and contain a HH:MM token.
    expect(result).toMatch(/^ontem \d{2}:\d{2}$/);
  });
  it('days range', () => {
    const ts = new Date('2026-05-02T10:00:00Z').getTime();
    expect(formatRelativeTime(ts, now)).toBe('há 3 dias');
  });
  it('weeks beyond ~14 days', () => {
    const ts = new Date('2026-04-15T10:00:00Z').getTime();
    expect(formatRelativeTime(ts, now)).toBe('há 2 semanas');
  });
  it('accepts ISO string input', () => {
    expect(formatRelativeTime('2026-05-05T11:55:00Z', now)).toBe('há 5 min');
  });
});
