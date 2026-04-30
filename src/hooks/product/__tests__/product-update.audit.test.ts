import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const mockUpdate = vi.fn();
const mockEq = vi.fn();
const mockSelect = vi.fn();
const mockSingle = vi.fn();
const mockFrom = vi.fn();

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: (...args: any[]) => mockFrom(...args),
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'user-being-tested' } },
        error: null,
      }),
    },
  },
}));

vi.mock('@hooks/store/ensure-auto-sections', () => ({
  ensureAutoSectionsFromProductCategories: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@hooks/product/product-form-shared', () => ({
  validateProductData: vi.fn().mockReturnValue({ isValid: true, errors: [] }),
  validateInventoryItems: vi.fn().mockReturnValue({ isValid: true, errors: [] }),
}));

import { useProductUpdate } from '@hooks/product/product-update';

const minimumProductData = {
  name: 'Teste',
  description: 'desc',
  price: 100,
  categoryId: 'cat-1',
  sellerId: 'seller-1',
  selectedSizes: ['M'],
  selectedColors: ['color-1'],
  status: 'ACTIVE',
  isActive: true,
  images: [],
} as any;

const minimumInventory = [
  {
    sizeName: 'M',
    colorId: 'color-1',
    colorName: 'Vermelho',
    isCustomColor: false,
    quantity: 5,
    isActive: true,
  },
] as any;

describe('useProductUpdate.updateProductWithInventory — audit columns', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const updateChain: any = {
      update: mockUpdate.mockReturnThis(),
      eq: mockEq.mockReturnThis(),
      select: mockSelect.mockResolvedValue({ data: [{ id: 'p1' }], error: null }),
      single: mockSingle.mockResolvedValue({ data: { id: 'p1' }, error: null }),
      delete: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      ilike: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    };
    mockFrom.mockReturnValue(updateChain);
  });

  it('inclui last_edited_by e last_edited_at no payload do UPDATE em products', async () => {
    const { result } = renderHook(() => useProductUpdate());

    await act(async () => {
      await result.current.updateProductWithInventory('p1', minimumProductData, minimumInventory);
    });

    const productsUpdateCall = mockUpdate.mock.calls.find(call => {
      return call[0] && typeof call[0] === 'object' && 'name' in call[0];
    });
    expect(productsUpdateCall).toBeDefined();
    const payload = productsUpdateCall![0];
    expect(payload.last_edited_by).toBe('user-being-tested');
    expect(typeof payload.last_edited_at).toBe('string');
    expect(() => new Date(payload.last_edited_at)).not.toThrow();
    expect(Number.isNaN(new Date(payload.last_edited_at).getTime())).toBe(false);
  });
});
