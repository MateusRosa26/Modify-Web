import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useAnalyticsFilters } from '../useAnalyticsFilters';
import type { ReactNode } from 'react';

const wrapper = (initial: string) => ({ children }: { children: ReactNode }) => (
  <MemoryRouter initialEntries={[initial]}>{children}</MemoryRouter>
);

describe('useAnalyticsFilters', () => {
  it('returns defaults when no params present', () => {
    const { result } = renderHook(() => useAnalyticsFilters(), { wrapper: wrapper('/admin/analytics') });
    expect(result.current.filters.period).toBe('7d');
    expect(result.current.filters.device).toBe('all');
    expect(result.current.filters.includeBots).toBe(false);
    expect(result.current.filters.attribution).toBe('last');
  });

  it('reads period and device from URL', () => {
    const { result } = renderHook(() => useAnalyticsFilters(), {
      wrapper: wrapper('/admin/analytics?period=30d&device=mobile'),
    });
    expect(result.current.filters.period).toBe('30d');
    expect(result.current.filters.device).toBe('mobile');
  });

  it('parses includeBots=1 as true', () => {
    const { result } = renderHook(() => useAnalyticsFilters(), {
      wrapper: wrapper('/admin/analytics?includeBots=1'),
    });
    expect(result.current.filters.includeBots).toBe(true);
  });

  it('updates URL on setFilters', () => {
    const { result } = renderHook(() => useAnalyticsFilters(), { wrapper: wrapper('/admin/analytics') });
    act(() => result.current.setFilters({ period: '30d' }));
    expect(result.current.filters.period).toBe('30d');
  });

  it('toRange returns ISO dates for 7d period', () => {
    const { result } = renderHook(() => useAnalyticsFilters(), { wrapper: wrapper('/admin/analytics') });
    const range = result.current.toRange();
    expect(range.startISO).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(range.endISO).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(new Date(range.endISO).getTime()).toBeGreaterThan(new Date(range.startISO).getTime());
  });

  it('toRange uses custom dates when period=custom', () => {
    const { result } = renderHook(() => useAnalyticsFilters(), {
      wrapper: wrapper('/admin/analytics?period=custom&customStart=2026-04-01&customEnd=2026-04-15'),
    });
    const range = result.current.toRange();
    expect(range.startISO.startsWith('2026-04-01')).toBe(true);
    expect(range.endISO.startsWith('2026-04-15')).toBe(true);
  });
});
