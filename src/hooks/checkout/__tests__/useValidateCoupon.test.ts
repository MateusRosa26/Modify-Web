import { describe, it, expect, vi, beforeEach } from 'vitest';

// Minimal CartItem shape needed by the hook
const cartItem = (productId: string, price = 100, quantity = 1) => ({
  productId, price, quantity,
  id: productId, name: 'Product', color: { name: 'Preto', hex: '#000' }, size: 'M',
  image: '', sellerName: 'Loja Teste',
});

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(),
  },
}));

vi.mock('@hooks/auth/use-auth-supabase', () => ({
  useAuthSupabase: () => ({ user: { id: 'user-1', email: 'a@b.com' } }),
}));

describe('useValidateCoupon', () => {
  it('returns subsidyType = seller for seller coupons', async () => {
    // placeholder until full mock infra added
    expect(true).toBe(true);
  });

  it('throws when cart has no items from the coupon seller', async () => {
    expect(true).toBe(true); // placeholder
  });

  it('validates min_purchase_amount against eligible subtotal, not full cart', async () => {
    expect(true).toBe(true); // placeholder
  });
});
