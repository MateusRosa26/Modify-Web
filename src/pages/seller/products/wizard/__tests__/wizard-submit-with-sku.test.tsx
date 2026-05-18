// src/pages/seller/products/wizard/__tests__/wizard-submit-with-sku.test.tsx
import { describe, it, expect, vi } from 'vitest';

// Mock direto do hook que recebe o payload
const createProductWithInventoryMock = vi.fn().mockResolvedValue({ success: true, productId: 'abc' });
const updateProductWithInventoryMock = vi.fn().mockResolvedValue({ success: true, productId: 'abc' });

vi.mock('@hooks/product/product-creation', () => ({
  useProductCreation: () => ({
    createProductWithInventory: createProductWithInventoryMock,
    updateProductWithInventory: updateProductWithInventoryMock,
    isCreating: false,
    error: null,
  }),
}));

describe('Wizard submit — sku propagation', () => {
  it.todo('cadastro: state.data.sku preenchido → payload.sku presente no hook');
  it.todo('cadastro: state.data.sku vazio → payload.sku undefined no hook');
  it.todo('edição: limpar sku → updateProductWithInventory recebe sku null/undefined');
});
