import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';

vi.stubGlobal('__DEV__', false);

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) }) }),
    }),
    auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }) },
  },
}));

vi.mock('@hooks/auth/use-auth-supabase', () => ({
  useAuthSupabase: () => ({ user: null, loading: false }),
}));

vi.mock('@hooks/analytics/use-analytics-unified', () => ({
  useAnalyticsUnified: () => ({ trackEvent: vi.fn() }),
}));

vi.mock('@hooks/analytics/use-can-track-meta-pixel', () => ({
  useCanTrackMetaPixel: () => false,
}));

vi.mock('@utils/meta-pixel', () => ({
  trackMetaPixelEvent: vi.fn(),
}));

vi.mock('@hooks/cart/use-cart-sync', () => ({
  useCartSync: () => ({
    fetchServerItems: vi.fn().mockResolvedValue([]),
    upsertItem: vi.fn().mockResolvedValue({ success: true }),
    removeItem: vi.fn().mockResolvedValue({ success: true }),
    clearServerCart: vi.fn().mockResolvedValue({ success: true }),
    addLocalItemsToServer: vi.fn().mockResolvedValue({ merged: [], success: true }),
    recoverCart: vi.fn().mockResolvedValue({ items: [], userId: null }),
  }),
}));

vi.mock('@contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

import { CartProvider, useCart } from '@contexts/CartContext';

const wrapper = ({ children }: { children: ReactNode }) => <CartProvider>{children}</CartProvider>;

describe('CartContext.clearCheckoutItems', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('removes only items in checkoutScope and clears the scope', () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    act(() => {
      result.current.addToCart({ productId: 'p1', name: 'P1', price: 10, image: '', color: { name: 'Preto', hex: '#000' }, size: 'M', sellerName: 'A', sellerId: 's1' });
      result.current.addToCart({ productId: 'p2', name: 'P2', price: 20, image: '', color: { name: 'Branco', hex: '#fff' }, size: 'G', sellerName: 'B', sellerId: 's2' });
    });

    const idP1 = result.current.cartItems.find(i => i.productId === 'p1')!.id;
    act(() => {
      result.current.setCheckoutScope([idP1]);
    });

    expect(result.current.cartItems).toHaveLength(2);

    act(() => {
      result.current.clearCheckoutItems();
    });

    expect(result.current.cartItems).toHaveLength(1);
    expect(result.current.cartItems[0].productId).toBe('p2');
    expect(result.current.checkoutItems).toHaveLength(1); // scope null → all items
  });

  it('is a no-op when checkoutScope is null', () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    act(() => {
      result.current.addToCart({ productId: 'p1', name: 'P1', price: 10, image: '', color: { name: 'Preto', hex: '#000' }, size: 'M', sellerName: 'A', sellerId: 's1' });
    });

    expect(result.current.cartItems).toHaveLength(1);

    act(() => {
      result.current.clearCheckoutItems();
    });

    expect(result.current.cartItems).toHaveLength(1);
  });

  it('is a no-op when checkoutScope is empty array', () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    act(() => {
      result.current.addToCart({ productId: 'p1', name: 'P1', price: 10, image: '', color: { name: 'Preto', hex: '#000' }, size: 'M', sellerName: 'A', sellerId: 's1' });
      result.current.setCheckoutScope([]);
    });

    expect(result.current.cartItems).toHaveLength(1);

    act(() => {
      result.current.clearCheckoutItems();
    });

    expect(result.current.cartItems).toHaveLength(1);
  });
});
