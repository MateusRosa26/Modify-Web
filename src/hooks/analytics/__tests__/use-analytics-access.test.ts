import { renderHook } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { useAnalyticsAccess } from '../use-analytics-access';

vi.mock('@hooks/profile/use-profile', () => ({
  useProfile: () => ({ profile: { user_type: 'SELLER', subscription_plan: 'FREE' }, isLoading: false }),
}));

describe('useAnalyticsAccess', () => {
  it('retorna canAccessAnalyticsPro: true para vendedor com plano FREE', () => {
    const { result } = renderHook(() => useAnalyticsAccess());
    expect(result.current.canAccessAnalyticsPro).toBe(true);
  });

  it('retorna hasProAccess: true independente do plano', () => {
    const { result } = renderHook(() => useAnalyticsAccess());
    expect(result.current.hasProAccess).toBe(true);
  });
});
