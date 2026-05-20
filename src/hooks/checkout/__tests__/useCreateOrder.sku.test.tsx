/**
 * Testes focados no snapshot de SKU ao criar order_items.
 * Verifica que `sku` do CartItem é propagado corretamente para a coluna
 * `order_items.sku` — incluindo o caso undefined → null.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCreateOrder } from '../useCreateOrder';
import type { CartItem } from '@contexts/CartContext';

// ─── Mock capture helpers ──────────────────────────────────────────────────────

const orderItemsInsertSpy = vi.fn();

// Minimal per-table mock that drives the entire happy path:
//  products         → maybeSingle returns seller_id
//  seller_profiles  → maybeSingle returns approved seller (first call from getSellerIdFromCart)
//                     second call (inside shipment section) returns user_id
//  orders           → insert/select/maybeSingle returns a fake order
//  order_items      → insert captured by spy, returns no error
//  order_shipments  → insert swallowed (not under test here)
//  seller_addresses → maybeSingle returns no address (no-op)
//  addresses        → maybeSingle returns no address (no-op)

const productMaybeSingle = vi.fn();
const sellerMaybeSingle = vi.fn();
const orderMaybeSingle = vi.fn();
const sellerAddrMaybeSingle = vi.fn();
const userAddrMaybeSingle = vi.fn();

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'products') {
        return {
          select: () => ({
            eq: () => ({ maybeSingle: productMaybeSingle }),
            in: () => ({ data: [], error: null }),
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
      if (table === 'orders') {
        return {
          insert: () => ({
            select: () => ({
              maybeSingle: orderMaybeSingle,
            }),
          }),
          delete: () => ({ eq: () => Promise.resolve({ error: null }) }),
        };
      }
      if (table === 'order_items') {
        return {
          insert: (payload: unknown) => {
            orderItemsInsertSpy(payload);
            return Promise.resolve({ error: null });
          },
        };
      }
      if (table === 'order_shipments') {
        return {
          insert: () => Promise.resolve({ error: null }),
        };
      }
      if (table === 'seller_addresses') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({ maybeSingle: sellerAddrMaybeSingle }),
              }),
            }),
          }),
        };
      }
      if (table === 'addresses') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({ maybeSingle: userAddrMaybeSingle }),
              }),
            }),
          }),
        };
      }
      // Any other table: no-op
      return {
        insert: () => Promise.resolve({ error: null }),
        update: () => ({ eq: () => ({ eq: () => ({ select: () => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) }) }) }) }),
        select: () => ({ eq: () => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) }) }),
      } as never;
    },
    auth: { getUser: vi.fn() },
  },
}));

vi.mock('@hooks/auth/use-auth-supabase', () => ({
  useAuthSupabase: () => ({ user: { id: 'u1' } }),
}));

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const baseData = {
  subtotal: 50,
  shippingAddressId: 'addr-1',
  shippingCost: 10,
  shippingOptionId: 'option-1',
  shippingOptionName: 'PAC',
  shippingEstimatedDays: 5,
  discountAmount: 0,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function setupHappyPath() {
  // products → seller_id lookup
  productMaybeSingle.mockResolvedValueOnce({ data: { seller_id: 'seller-1' }, error: null });
  // seller_profiles → approval check (approved)
  sellerMaybeSingle.mockResolvedValueOnce({
    data: { id: 'seller-1', approval_status: 'approved' },
    error: null,
  });
  // orders insert → created order
  orderMaybeSingle.mockResolvedValueOnce({
    data: { id: 'order-abc', order_number: 'MOD-001', total_amount: 60 },
    error: null,
  });
  // seller_profiles → user_id lookup (inside shipment section)
  sellerMaybeSingle.mockResolvedValueOnce({ data: { user_id: 'seller-user-1' }, error: null });
  // seller_addresses → no address found
  sellerAddrMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
  // addresses → no address found
  userAddrMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('useCreateOrder — SKU snapshot in order_items', () => {
  beforeEach(() => {
    orderItemsInsertSpy.mockClear();
    productMaybeSingle.mockReset();
    sellerMaybeSingle.mockReset();
    orderMaybeSingle.mockReset();
    sellerAddrMaybeSingle.mockReset();
    userAddrMaybeSingle.mockReset();
  });

  it('propaga sku do CartItem para order_items quando sku está presente', async () => {
    setupHappyPath();

    const cartItems: CartItem[] = [
      {
        productId: 'p1',
        quantity: 2,
        price: 25,
        size: 'M',
        color: { name: 'Preto', hex: '#000' },
        sku: 'TEST-SKU-1',
        productName: 'Camiseta',
        productImage: '',
        unitPrice: 25,
        sellerName: 'Loja A',
        sellerId: 'seller-1',
      } as unknown as CartItem,
    ];

    const { result } = renderHook(() => useCreateOrder());

    await act(async () => {
      await result.current.createOrder({ ...baseData, cartItems });
    });

    expect(orderItemsInsertSpy).toHaveBeenCalledOnce();

    const insertedItems: unknown[] = orderItemsInsertSpy.mock.calls[0][0];
    expect(insertedItems).toHaveLength(1);
    expect(insertedItems[0]).toMatchObject({ sku: 'TEST-SKU-1' });
  });

  it('define sku como null no order_item quando CartItem não tem sku', async () => {
    setupHappyPath();

    const cartItems: CartItem[] = [
      {
        productId: 'p2',
        quantity: 1,
        price: 50,
        size: 'G',
        color: { name: 'Branco', hex: '#fff' },
        // sku propositalmente ausente
        productName: 'Calça',
        productImage: '',
        unitPrice: 50,
        sellerName: 'Loja A',
        sellerId: 'seller-1',
      } as unknown as CartItem,
    ];

    const { result } = renderHook(() => useCreateOrder());

    await act(async () => {
      await result.current.createOrder({ ...baseData, cartItems });
    });

    expect(orderItemsInsertSpy).toHaveBeenCalledOnce();

    const insertedItems: unknown[] = orderItemsInsertSpy.mock.calls[0][0];
    expect(insertedItems).toHaveLength(1);
    expect(insertedItems[0]).toMatchObject({ sku: null });
  });

  it('trata múltiplos itens com e sem sku corretamente', async () => {
    setupHappyPath();

    const cartItems: CartItem[] = [
      {
        productId: 'p1',
        quantity: 1,
        price: 25,
        size: 'M',
        color: { name: 'Preto', hex: '#000' },
        sku: 'SKU-WITH-VALUE',
        productName: 'Camiseta',
        productImage: '',
        unitPrice: 25,
        sellerName: 'Loja A',
        sellerId: 'seller-1',
      } as unknown as CartItem,
      {
        productId: 'p2',
        quantity: 1,
        price: 25,
        size: 'P',
        color: { name: 'Azul', hex: '#00f' },
        sku: null,
        productName: 'Shorts',
        productImage: '',
        unitPrice: 25,
        sellerName: 'Loja A',
        sellerId: 'seller-1',
      } as unknown as CartItem,
    ];

    const { result } = renderHook(() => useCreateOrder());

    await act(async () => {
      await result.current.createOrder({ ...baseData, cartItems });
    });

    expect(orderItemsInsertSpy).toHaveBeenCalledOnce();

    const insertedItems: unknown[] = orderItemsInsertSpy.mock.calls[0][0];
    expect(insertedItems).toHaveLength(2);
    expect(insertedItems[0]).toMatchObject({ product_id: 'p1', sku: 'SKU-WITH-VALUE' });
    expect(insertedItems[1]).toMatchObject({ product_id: 'p2', sku: null });
  });
});
