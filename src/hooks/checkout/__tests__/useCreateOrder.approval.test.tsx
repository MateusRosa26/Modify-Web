import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCreateOrder } from '../useCreateOrder';
import type { CartItem } from '@contexts/CartContext';

const productMaybeSingle = vi.fn();
const sellerMaybeSingle = vi.fn();

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'products') {
        return {
          select: () => ({
            eq: () => ({ maybeSingle: productMaybeSingle }),
          }),
        };
      }
      if (table === 'seller_profiles') {
        return {
          select: () => ({
            eq: () => ({ maybeSingle: sellerMaybeSingle }),
          }),
        };
      }
      return {} as never;
    },
    auth: { getUser: vi.fn() },
  },
}));

vi.mock('@hooks/auth/use-auth-supabase', () => ({
  useAuthSupabase: () => ({ user: { id: 'u1' } }),
}));

const baseCart: CartItem[] = [
  {
    productId: 'p1',
    quantity: 1,
    productName: 'X',
    productImage: '',
    unitPrice: 10,
    sellerName: 's',
    sellerId: 's1',
  } as unknown as CartItem,
];

const baseData = {
  cartItems: baseCart,
  subtotal: 10,
  shippingAddressId: 'a1',
  shippingCost: 0,
  shippingOptionId: 'o1',
  discountAmount: 0,
};

describe('useCreateOrder — seller approval gate', () => {
  beforeEach(() => {
    productMaybeSingle.mockReset();
    sellerMaybeSingle.mockReset();
  });

  it('bloqueia pedido quando seller está pending', async () => {
    productMaybeSingle.mockResolvedValueOnce({ data: { seller_id: 's1' }, error: null });
    sellerMaybeSingle.mockResolvedValueOnce({
      data: { id: 's1', approval_status: 'pending' },
      error: null,
    });

    const { result } = renderHook(() => useCreateOrder());

    await expect(
      act(async () => {
        await result.current.createOrder(baseData);
      }),
    ).rejects.toThrow(/não está disponível/i);
  });

  it('bloqueia pedido quando seller está rejected', async () => {
    productMaybeSingle.mockResolvedValueOnce({ data: { seller_id: 's1' }, error: null });
    sellerMaybeSingle.mockResolvedValueOnce({
      data: { id: 's1', approval_status: 'rejected' },
      error: null,
    });

    const { result } = renderHook(() => useCreateOrder());

    await expect(
      act(async () => {
        await result.current.createOrder(baseData);
      }),
    ).rejects.toThrow(/não está disponível/i);
  });
});
