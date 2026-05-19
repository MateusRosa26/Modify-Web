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
  useAuthSupabase: () => ({ user: { id: 'u1', email: 't@t' }, loading: false }),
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

// removeItem always rejects to simulate server failure
const mockRemoveItem = vi.fn().mockRejectedValue(new Error('server error'));
const mockFetchServerItems = vi.fn().mockResolvedValue([]);

vi.mock('@hooks/cart/use-cart-sync', () => ({
  useCartSync: () => ({
    fetchServerItems: mockFetchServerItems,
    upsertItem: vi.fn().mockResolvedValue({ success: true }),
    removeItem: mockRemoveItem,
    clearServerCart: vi.fn().mockResolvedValue({ success: true }),
    addLocalItemsToServer: vi.fn().mockResolvedValue({ merged: [], success: true }),
    recoverCart: vi.fn().mockResolvedValue({ items: [], userId: null }),
  }),
}));

vi.mock('@contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 't@t' } }),
}));

import { CartProvider, useCart } from '@contexts/CartContext';

const wrapper = ({ children }: { children: ReactNode }) => <CartProvider>{children}</CartProvider>;

describe('CartContext.clearCheckoutItems (logged-in, server fails)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
    // Reset to rejected to simulate server failure
    mockRemoveItem.mockRejectedValue(new Error('server error'));
    mockFetchServerItems.mockResolvedValue([]);
  });

  it('removes scope items locally even when user is logged in and server sync fails (no rollback)', async () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    // Wait for initial server fetch to settle (user is logged in, fetchServerItems runs)
    await act(async () => {
      await new Promise(r => setTimeout(r, 0));
    });

    // Add 2 items (upsertItem mocked to succeed)
    act(() => {
      result.current.addToCart({ productId: 'p1', name: 'P1', price: 10, image: '', color: { name: 'Preto', hex: '#000' }, size: 'M', sellerName: 'A', sellerId: 's1' });
      result.current.addToCart({ productId: 'p2', name: 'P2', price: 20, image: '', color: { name: 'Branco', hex: '#fff' }, size: 'G', sellerName: 'B', sellerId: 's2' });
    });

    // Wait for upsertItem server syncs to settle
    await act(async () => {
      await new Promise(r => setTimeout(r, 0));
    });

    const idP1 = result.current.cartItems.find(i => i.productId === 'p1')!.id;
    expect(idP1).toBeDefined();

    act(() => {
      result.current.setCheckoutScope([idP1]);
    });

    expect(result.current.cartItems).toHaveLength(2);

    act(() => {
      result.current.clearCheckoutItems();
    });

    // Local state must be updated immediately — p1 removed, p2 remains
    expect(result.current.cartItems).toHaveLength(1);
    expect(result.current.cartItems[0].productId).toBe('p2');
    expect(result.current.checkoutItems).toHaveLength(1); // scope null → all items

    // Wait for background server sync (which fails) to complete
    await act(async () => {
      await new Promise(r => setTimeout(r, 20));
    });

    // After server failure, cart must NOT roll back — item is still removed
    expect(result.current.cartItems).toHaveLength(1);
    expect(result.current.cartItems[0].productId).toBe('p2');
  });
});
