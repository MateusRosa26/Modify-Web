import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';

vi.stubGlobal('__DEV__', false);

// Mock Supabase
vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({ select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) })) })) })),
  },
}));

// Mock cart sync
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

// Mock Auth
vi.mock('../AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

// Mock analytics
vi.mock('../../hooks/analytics/use-analytics-unified', () => ({
  useAnalyticsUnified: () => ({ trackEvent: vi.fn() }),
}));
vi.mock('../../hooks/analytics/use-can-track-meta-pixel', () => ({
  useCanTrackMetaPixel: () => false,
}));
vi.mock('../../utils/meta-pixel', () => ({
  trackMetaPixelEvent: vi.fn(),
}));

import { CartProvider, useCart } from '../CartContext';

describe('CartContext — sku field', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('preserva sku quando incluído no addToCart', () => {
    const { result } = renderHook(() => useCart(), {
      wrapper: ({ children }) => <CartProvider>{children}</CartProvider>,
    });

    act(() => {
      result.current.addToCart({
        productId: 'p1',
        name: 'Camiseta',
        price: 50,
        image: '',
        color: { name: 'Branco', hex: '#fff' },
        size: 'M',
        sellerName: 'X',
        sellerId: 's1',
        sku: 'CAM-001-M-BRANCO',
      });
    });

    expect(result.current.cartItems[0].sku).toBe('CAM-001-M-BRANCO');
  });

  it('aceita addToCart sem sku (campo opcional)', () => {
    const { result } = renderHook(() => useCart(), {
      wrapper: ({ children }) => <CartProvider>{children}</CartProvider>,
    });

    act(() => {
      result.current.addToCart({
        productId: 'p1',
        name: 'Camiseta',
        price: 50,
        image: '',
        color: { name: 'Branco', hex: '#fff' },
        size: 'M',
        sellerName: 'X',
        sellerId: 's1',
      });
    });

    expect(result.current.cartItems[0].sku).toBeUndefined();
  });

  it('deserializa carrinho antigo (sem sku) sem erro', () => {
    const oldCart = [{
      id: 'p1-Branco-M',
      productId: 'p1',
      name: 'Camiseta',
      price: 50,
      image: '',
      color: { name: 'Branco', hex: '#fff' },
      size: 'M',
      quantity: 1,
      sellerName: 'X',
      sellerId: 's1',
    }];
    localStorage.setItem('modify_cart', JSON.stringify(oldCart));

    const { result } = renderHook(() => useCart(), {
      wrapper: ({ children }) => <CartProvider>{children}</CartProvider>,
    });

    expect(result.current.cartItems[0].sku).toBeUndefined();
    expect(result.current.cartItems[0].productId).toBe('p1');
  });
});
