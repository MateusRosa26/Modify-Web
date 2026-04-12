import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';

// Stub global __DEV__ used in CartContext console.warn
vi.stubGlobal('__DEV__', false);

// vi.mock is hoisted — factories cannot reference outer variables.
// Use vi.hoisted to declare shared mocks that can be used in factories.
const {
  mockUpsertItem,
  mockRemoveItem,
  mockFetchServerItems,
  mockClearServerCart,
  mockAddLocalItemsToServer,
  mockRecoverCart,
  mockMaybeSingle,
  mockEq,
  mockSelect,
  mockFrom,
} = vi.hoisted(() => {
  const mockMaybeSingle = vi.fn();
  const mockEq = vi.fn(() => ({ maybeSingle: mockMaybeSingle }));
  const mockSelect = vi.fn(() => ({ eq: mockEq }));
  const mockFrom = vi.fn(() => ({ select: mockSelect }));

  return {
    mockUpsertItem: vi.fn(),
    mockRemoveItem: vi.fn(),
    mockFetchServerItems: vi.fn(),
    mockClearServerCart: vi.fn(),
    mockAddLocalItemsToServer: vi.fn(),
    mockRecoverCart: vi.fn(),
    mockMaybeSingle,
    mockEq,
    mockSelect,
    mockFrom,
  };
});

// Mock Supabase (CartContext imports via relative '../lib/supabase')
vi.mock('../../lib/supabase', () => ({
  supabase: { from: mockFrom },
}));

// Mock cart sync
vi.mock('@hooks/cart/use-cart-sync', () => ({
  useCartSync: () => ({
    fetchServerItems: mockFetchServerItems,
    syncToServer: vi.fn().mockResolvedValue({ success: true }),
    upsertItem: mockUpsertItem,
    removeItem: mockRemoveItem,
    clearServerCart: mockClearServerCart,
    addLocalItemsToServer: mockAddLocalItemsToServer,
    recoverCart: mockRecoverCart,
  }),
}));

// Mock Auth — use a getter so currentUser changes are reflected
let currentUser: { id: string; email: string } | null = null;

vi.mock('../AuthContext', () => ({
  useAuth: () => ({ user: currentUser }),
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

// Import after mocks are set up
import { useCart, CartProvider } from '../CartContext';
import type { CartItem } from '../CartContext';

const mockUser = { id: 'user-1', email: 'test@test.com' };

const makeItem = (): Omit<CartItem, 'quantity' | 'id'> => ({
  productId: 'prod-1',
  name: 'Test Product',
  price: 99.90,
  image: '/img.jpg',
  color: { name: 'Preto', hex: '#000' },
  size: 'M',
  sellerName: 'Test Store',
  sellerId: 'seller-1',
});

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <CartProvider>{children}</CartProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  currentUser = null;
  mockUpsertItem.mockResolvedValue({ success: true });
  mockRemoveItem.mockResolvedValue({ success: true });
  mockClearServerCart.mockResolvedValue({ success: true });
  mockFetchServerItems.mockResolvedValue([]);
  mockAddLocalItemsToServer.mockResolvedValue({ merged: [], success: true });
  mockRecoverCart.mockResolvedValue({ items: [], userId: null });
  // Restore supabase chain mocks
  mockMaybeSingle.mockResolvedValue({ data: { seller_id: 'seller-1' }, error: null });
  mockEq.mockReturnValue({ maybeSingle: mockMaybeSingle });
  mockSelect.mockReturnValue({ eq: mockEq });
  mockFrom.mockReturnValue({ select: mockSelect });
});

describe('CartContext — Server Authoritative', () => {
  it('adds item optimistically and calls server', async () => {
    currentUser = mockUser;
    mockFetchServerItems.mockResolvedValue([]);

    const { result } = renderHook(() => useCart(), { wrapper });

    // Wait for initial server fetch to complete before adding items
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      result.current.addToCart(makeItem());
    });

    // Optimistic: item appears immediately
    expect(result.current.cartItems).toHaveLength(1);
    expect(result.current.cartItems[0].name).toBe('Test Product');

    // Server was called
    await waitFor(() => {
      expect(mockUpsertItem).toHaveBeenCalledTimes(1);
    });
  });

  it('rolls back addToCart on server failure', async () => {
    currentUser = mockUser;
    // Use a deferred promise so we control when the server responds
    let resolveServer!: (value: { success: boolean; error?: string }) => void;
    const serverPromise = new Promise<{ success: boolean; error?: string }>(resolve => {
      resolveServer = resolve;
    });
    mockUpsertItem.mockReturnValue(serverPromise);
    mockFetchServerItems.mockResolvedValue([]);

    const { result } = renderHook(() => useCart(), { wrapper });

    // Wait for initial server fetch to complete
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // Call addToCart — optimistic update happens synchronously
    act(() => {
      result.current.addToCart(makeItem());
    });

    // Optimistic: item appears before server responds
    expect(result.current.cartItems).toHaveLength(1);

    // Now resolve the server call with failure — this should trigger rollback
    await act(async () => {
      resolveServer({ success: false, error: 'DB error' });
      await serverPromise;
    });

    // After server rejects, item should be rolled back
    await waitFor(() => {
      expect(result.current.cartItems).toHaveLength(0);
    });
  });

  it('rolls back removeFromCart on server failure', async () => {
    currentUser = mockUser;
    // Use a deferred promise so we control when the server responds
    let resolveServer!: (value: { success: boolean; error?: string }) => void;
    const serverPromise = new Promise<{ success: boolean; error?: string }>(resolve => {
      resolveServer = resolve;
    });
    mockRemoveItem.mockReturnValue(serverPromise);

    const serverItem: CartItem = {
      id: 'prod-1-Preto-M',
      quantity: 1,
      ...makeItem(),
    };
    mockFetchServerItems.mockResolvedValue([serverItem]);

    const { result } = renderHook(() => useCart(), { wrapper });

    // Wait for initial server fetch
    await waitFor(() => {
      expect(result.current.cartItems).toHaveLength(1);
    });

    // Call removeFromCart — optimistic removal happens synchronously
    act(() => {
      result.current.removeFromCart('prod-1-Preto-M');
    });

    // Optimistic: item removed before server responds
    expect(result.current.cartItems).toHaveLength(0);

    // Now resolve the server call with failure — this should trigger rollback
    await act(async () => {
      resolveServer({ success: false, error: 'DB error' });
      await serverPromise;
    });

    // After server rejects, item should be rolled back
    await waitFor(() => {
      expect(result.current.cartItems).toHaveLength(1);
    });
  });

  it('clears cart and localStorage on logout', async () => {
    currentUser = mockUser;

    const { result, rerender } = renderHook(() => useCart(), { wrapper });

    // Wait for initial load to complete so localStorage is stable
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // Set cart state in localStorage to verify it gets cleared
    localStorage.setItem('modify_cart', JSON.stringify([{ id: 'x' }]));
    localStorage.setItem('modify:shipping-selection', JSON.stringify([{ sellerId: 's1' }]));

    // Simulate logout
    currentUser = null;
    rerender();

    await waitFor(() => {
      expect(result.current.cartItems).toHaveLength(0);
    });

    expect(localStorage.getItem('modify_cart')).toBeNull();
    expect(localStorage.getItem('modify:shipping-selection')).toBeNull();
  });

  it('anonymous cart does not call server', async () => {
    currentUser = null; // anonymous

    const { result } = renderHook(() => useCart(), { wrapper });

    await act(async () => {
      result.current.addToCart(makeItem());
    });

    expect(result.current.cartItems).toHaveLength(1);
    expect(mockUpsertItem).not.toHaveBeenCalled();
  });
});
