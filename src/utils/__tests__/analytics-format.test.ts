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
