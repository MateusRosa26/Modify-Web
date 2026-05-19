import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useValidateCoupon } from '../useValidateCoupon';

vi.mock('@hooks/auth/use-auth-supabase', () => ({
  useAuthSupabase: () => ({ user: { id: 'user-1', email: 'a@b.com' } }),
}));

// Supabase mock — configurável por teste via setupFromMock()
const fromMock = vi.fn();
vi.mock('@lib/supabase', () => ({
  supabase: { from: (...args: unknown[]) => fromMock(...args) },
}));

/** Cria um chain thenable que resolve para `value` em `maybeSingle()` e em `await chain` */
const thenableChain = (value: unknown) => {
  const p = Promise.resolve(value);
  const chain: Record<string, unknown> = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(value),
    then: p.then.bind(p),
    catch: p.catch.bind(p),
    finally: p.finally.bind(p),
  };
  // Cada método do chain deve devolver o próprio chain (para encadeamento)
  (chain.select as ReturnType<typeof vi.fn>).mockReturnValue(chain);
  (chain.eq as ReturnType<typeof vi.fn>).mockReturnValue(chain);
  (chain.in as ReturnType<typeof vi.fn>).mockReturnValue(chain);
  return chain;
};

const cartItem = (productId: string, price = 100, quantity = 1) => ({
  productId,
  price,
  quantity,
  id: productId,
  name: 'Produto',
  color: { name: 'Preto', hex: '#000' },
  size: 'M',
  image: '',
  sellerName: 'Loja Teste',
  sellerId: 'seller-1',
});

const baseCoupon = {
  id: 'coupon-1',
  code: 'LOJA1234',
  subsidy_type: 'seller',
  seller_id: 'seller-1',
  is_active: true,
  valid_from: null,
  valid_until: null,
  max_uses: null,
  current_uses: 0,
  applicable_product_ids: null,
  applicable_to: 'all',
  applicable_user_ids: null,
  applicable_user_emails: null,
  max_uses_per_user: 1,
  discount_type: 'percentage',
  discount_value: 20,
  max_discount_amount: null,
  min_purchase_amount: null,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useValidateCoupon', () => {
  it('returns subsidyType = seller for seller coupons', async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === 'coupons')
        return thenableChain({ data: baseCoupon, error: null });
      if (table === 'seller_profiles')
        return thenableChain({ data: { brand_name: 'Loja X', approval_status: 'approved' }, error: null });
      if (table === 'products')
        return thenableChain({ data: [{ id: 'p1', seller_id: 'seller-1' }], error: null });
      if (table === 'coupon_usage')
        return thenableChain({ count: 0, error: null });
      return thenableChain({ data: null, error: null });
    });

    const { result } = renderHook(() => useValidateCoupon());
    const outcome = await result.current.validateCoupon('LOJA1234', [cartItem('p1')]);

    expect(outcome.subsidyType).toBe('seller');
    expect(outcome.discountAmount).toBeGreaterThan(0);
  });

  it('throws when cart has no items from the coupon seller', async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === 'coupons')
        return thenableChain({ data: baseCoupon, error: null });
      if (table === 'products')
        // produto pertence a outro vendedor
        return thenableChain({ data: [{ id: 'p1', seller_id: 'other-seller' }], error: null });
      if (table === 'seller_profiles')
        return thenableChain({ data: { brand_name: 'Loja X', approval_status: 'approved' }, error: null });
      return thenableChain({ data: null, error: null });
    });

    const { result } = renderHook(() => useValidateCoupon());

    await expect(
      result.current.validateCoupon('LOJA1234', [cartItem('p1')])
    ).rejects.toThrow('Este cupom é válido apenas para produtos de Loja X');
  });

  it('validates min_purchase_amount against eligible subtotal, not full cart', async () => {
    const couponWithMin = { ...baseCoupon, min_purchase_amount: 200 };

    fromMock.mockImplementation((table: string) => {
      if (table === 'coupons')
        return thenableChain({ data: couponWithMin, error: null });
      if (table === 'seller_profiles')
        return thenableChain({ data: { brand_name: 'Loja X', approval_status: 'approved' }, error: null });
      if (table === 'products')
        // p1 é do vendedor (seller-1), p2 é de outro vendedor
        return thenableChain({
          data: [
            { id: 'p1', seller_id: 'seller-1' },
            { id: 'p2', seller_id: 'other-seller' },
          ],
          error: null,
        });
      return thenableChain({ data: null, error: null });
    });

    const { result } = renderHook(() => useValidateCoupon());

    // p1 (50) + p2 (200) = 250 total, mas elegível = p1 (50) < mínimo 200
    await expect(
      result.current.validateCoupon('LOJA1234', [cartItem('p1', 50), cartItem('p2', 200)])
    ).rejects.toThrow('Valor mínimo para este cupom: R$ 200,00');
  });

  it('throws "Cupom inválido." when coupon seller is pending', async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === 'coupons')
        return thenableChain({ data: baseCoupon, error: null });
      if (table === 'seller_profiles')
        return thenableChain({ data: { brand_name: 'Loja X', approval_status: 'pending' }, error: null });
      return thenableChain({ data: null, error: null });
    });

    const { result } = renderHook(() => useValidateCoupon());

    await expect(
      result.current.validateCoupon('LOJA1234', [cartItem('p1')])
    ).rejects.toThrow('Cupom inválido.');
  });

  it('throws "Cupom inválido." when coupon seller is rejected', async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === 'coupons')
        return thenableChain({ data: baseCoupon, error: null });
      if (table === 'seller_profiles')
        return thenableChain({ data: { brand_name: 'Loja X', approval_status: 'rejected' }, error: null });
      return thenableChain({ data: null, error: null });
    });

    const { result } = renderHook(() => useValidateCoupon());

    await expect(
      result.current.validateCoupon('LOJA1234', [cartItem('p1')])
    ).rejects.toThrow('Cupom inválido.');
  });
});
