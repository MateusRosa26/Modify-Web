import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { usePublicCoupons } from '../use-public-coupons';

// ─── Supabase mock ──────────────────────────────────────────────────────────

const fromMock = vi.fn();
vi.mock('@lib/supabase', () => ({
  supabase: { from: (...args: unknown[]) => fromMock(...args) },
}));

// ─── Chain builder ──────────────────────────────────────────────────────────

/**
 * Builds a fluent Supabase query chain that resolves to `resolvedValue`
 * when the chain is awaited.
 */
const buildChain = (resolvedValue: unknown) => {
  const chain: Record<string, unknown> = {};
  const methods = ['select', 'eq', 'is', 'order'] as const;
  for (const m of methods) {
    chain[m] = vi.fn().mockReturnValue(chain);
  }
  // Make chain itself thenable so `await supabase.from(...).select(...).eq(...)` resolves
  const p = Promise.resolve(resolvedValue);
  chain.then = p.then.bind(p);
  chain.catch = p.catch.bind(p);
  chain.finally = p.finally.bind(p);
  return chain;
};

// ─── React Query wrapper ─────────────────────────────────────────────────────

const createWrapper = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
  return wrapper;
};

// ─── Coupon factories ────────────────────────────────────────────────────────

const makeSellerCoupon = (overrides: Record<string, unknown> = {}) => ({
  id: 'sc-1',
  code: 'SELLER10',
  discount_type: 'percentage',
  discount_value: 10,
  max_discount_amount: null,
  min_purchase_amount: null,
  valid_until: null,
  applicable_product_ids: null,
  current_uses: 0,
  max_uses: null,
  seller_id: 'seller-1',
  ...overrides,
});

const makePlatformCoupon = (overrides: Record<string, unknown> = {}) => ({
  id: 'pc-1',
  code: 'PLATFORM20',
  discount_type: 'percentage',
  discount_value: 20,
  max_discount_amount: null,
  min_purchase_amount: null,
  valid_until: null,
  applicable_product_ids: null,
  applicable_seller_ids: null,
  current_uses: 0,
  max_uses: null,
  seller_id: null,
  ...overrides,
});

// ─── Tests ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
});

describe('usePublicCoupons', () => {
  it('retorna array vazio e isLoading=false quando sellerId é null', async () => {
    const { result } = renderHook(() => usePublicCoupons(null), {
      wrapper: createWrapper(),
    });

    // Queries are disabled when sellerId is null — should resolve immediately
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.coupons).toEqual([]);
    expect(result.current.sellerCoupons).toEqual([]);
    expect(result.current.platformCoupons).toEqual([]);
    expect(result.current.count).toBe(0);
    expect(fromMock).not.toHaveBeenCalled();
  });

  it('retorna cupons do vendedor antes dos cupons da plataforma (origin check)', async () => {
    fromMock.mockImplementation(() =>
      buildChain({ data: [], error: null })
    );

    const sellerCoupon = makeSellerCoupon();
    const platformCoupon = makePlatformCoupon();

    // First call = seller query, second call = platform query
    fromMock
      .mockImplementationOnce(() => buildChain({ data: [sellerCoupon], error: null }))
      .mockImplementationOnce(() => buildChain({ data: [platformCoupon], error: null }));

    const { result } = renderHook(() => usePublicCoupons('seller-1'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.coupons).toHaveLength(2);
    expect(result.current.coupons[0].origin).toBe('seller');
    expect(result.current.coupons[0].code).toBe('SELLER10');
    expect(result.current.coupons[1].origin).toBe('platform');
    expect(result.current.coupons[1].code).toBe('PLATFORM20');
  });

  it('filtra cupons com valid_until no passado (expirados)', async () => {
    const expiredCoupon = makeSellerCoupon({
      id: 'sc-expired',
      code: 'EXPIRED',
      valid_until: '2020-01-01T00:00:00Z', // past date
    });
    const validCoupon = makeSellerCoupon({
      id: 'sc-valid',
      code: 'VALID',
      valid_until: null,
    });

    fromMock
      .mockImplementationOnce(() =>
        buildChain({ data: [expiredCoupon, validCoupon], error: null })
      )
      .mockImplementationOnce(() => buildChain({ data: [], error: null }));

    const { result } = renderHook(() => usePublicCoupons('seller-1'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.sellerCoupons).toHaveLength(1);
    expect(result.current.sellerCoupons[0].code).toBe('VALID');
    expect(result.current.coupons.map(c => c.code)).not.toContain('EXPIRED');
  });

  it('filtra por productId quando applicable_product_ids está definido', async () => {
    const matchingCoupon = makeSellerCoupon({
      id: 'sc-match',
      code: 'MATCH',
      applicable_product_ids: ['prod-1', 'prod-2'],
    });
    const nonMatchingCoupon = makeSellerCoupon({
      id: 'sc-no-match',
      code: 'NOMATCH',
      applicable_product_ids: ['prod-3', 'prod-4'],
    });
    const universalCoupon = makeSellerCoupon({
      id: 'sc-universal',
      code: 'UNIVERSAL',
      applicable_product_ids: null, // applies to all products
    });

    fromMock
      .mockImplementationOnce(() =>
        buildChain({ data: [matchingCoupon, nonMatchingCoupon, universalCoupon], error: null })
      )
      .mockImplementationOnce(() => buildChain({ data: [], error: null }));

    const { result } = renderHook(() => usePublicCoupons('seller-1', 'prod-1'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const codes = result.current.sellerCoupons.map(c => c.code);
    expect(codes).toContain('MATCH');
    expect(codes).toContain('UNIVERSAL');
    expect(codes).not.toContain('NOMATCH');
  });

  it('filtra cupons da plataforma por applicable_seller_ids', async () => {
    const matchingPlatform = makePlatformCoupon({
      id: 'pc-match',
      code: 'MODIFY_MATCH',
      applicable_seller_ids: ['seller-1', 'seller-2'],
    });
    const nonMatchingPlatform = makePlatformCoupon({
      id: 'pc-no-match',
      code: 'MODIFY_NOMATCH',
      applicable_seller_ids: ['seller-99'],
    });
    const universalPlatform = makePlatformCoupon({
      id: 'pc-universal',
      code: 'MODIFY_ALL',
      applicable_seller_ids: null,
    });

    fromMock
      .mockImplementationOnce(() => buildChain({ data: [], error: null }))
      .mockImplementationOnce(() =>
        buildChain({ data: [matchingPlatform, nonMatchingPlatform, universalPlatform], error: null })
      );

    const { result } = renderHook(() => usePublicCoupons('seller-1'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const codes = result.current.platformCoupons.map(c => c.code);
    expect(codes).toContain('MODIFY_MATCH');
    expect(codes).toContain('MODIFY_ALL');
    expect(codes).not.toContain('MODIFY_NOMATCH');
  });
});
