import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockEq = vi.fn();
const mockMaybeSingle = vi.fn();
const mockFrom = vi.fn();

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: (...args: any[]) => mockFrom(...args),
  },
}));

vi.mock('@contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'admin-user-id' },
  }),
}));

import { useSellerProducts } from '@hooks/product/useSellerProducts';

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useSellerProducts.prepareProductForEdit', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    const chain: any = {
      select: vi.fn().mockReturnThis(),
      eq: mockEq.mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: {
          id: 'p1',
          seller_id: 'seller-other',
          name: 'Produto Teste',
        },
        error: null,
      }),
      maybeSingle: mockMaybeSingle.mockResolvedValue({
        data: {
          id: 'p1',
          seller_id: 'seller-other',
          name: 'Produto Teste',
        },
        error: null,
      }),
    };
    mockFrom.mockReturnValue(chain);
  });

  it('NÃO inclui filtro .eq("seller_id", ...) quando bypassSellerFilter=true', async () => {
    const { result } = renderHook(
      () => useSellerProducts({ status: 'ACTIVE', sortBy: 'name', sortOrder: 'desc' }),
      { wrapper }
    );

    // Limpar chamadas acumuladas pelo useQuery que roda em background ao montar o hook
    mockEq.mockClear();

    await result.current.prepareProductForEdit({
      productId: 'p1',
      bypassSellerFilter: true,
    });

    // Filtrar apenas as chamadas vindas do prepareProductForEdit (excluir 'seller_id' de useQuery)
    // O useQuery background chama .eq('user_id', ...) + .eq('seller_id', ...) + .eq('status', ...)
    // O prepareProductForEdit com bypassSellerFilter=true NÃO deve chamar .eq('seller_id', ...)
    const eqCalls = mockEq.mock.calls;
    // Remove chamadas de background do useQuery: user_id + seller_id + status = 3 primeiras chamadas
    const backgroundCallCount = eqCalls.findIndex(call => call[0] === 'id' && call[1] === 'p1');
    const mutationOnlyCalls = backgroundCallCount >= 0 ? eqCalls.slice(backgroundCallCount) : eqCalls;
    const hasSellerIdFilter = mutationOnlyCalls.some(call => call[0] === 'seller_id');
    expect(hasSellerIdFilter).toBe(false);
    expect(eqCalls.some(call => call[0] === 'id' && call[1] === 'p1')).toBe(true);
  });

  it('INCLUI filtro .eq("seller_id", ...) quando bypassSellerFilter=false (default)', async () => {
    const sellerProfileChain: any = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: { id: 'seller-mine' },
        error: null,
      }),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: 'seller-mine' },
        error: null,
      }),
    };
    const productChain: any = {
      select: vi.fn().mockReturnThis(),
      eq: mockEq.mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: { id: 'p1', seller_id: 'seller-mine' },
        error: null,
      }),
      maybeSingle: mockMaybeSingle.mockResolvedValue({
        data: { id: 'p1', seller_id: 'seller-mine' },
        error: null,
      }),
    };
    mockFrom.mockImplementation((table: string) =>
      table === 'seller_profiles' ? sellerProfileChain : productChain
    );

    const { result } = renderHook(
      () => useSellerProducts({ status: 'ACTIVE', sortBy: 'name', sortOrder: 'desc' }),
      { wrapper }
    );

    // Limpar chamadas acumuladas pelo useQuery que roda em background ao montar o hook
    mockEq.mockClear();

    await result.current.prepareProductForEdit({ productId: 'p1' });

    const eqCalls = mockEq.mock.calls;
    const idIdx = eqCalls.findIndex(c => c[0] === 'id' && c[1] === 'p1');
    const mutationOnlyCalls = idIdx >= 0 ? eqCalls.slice(idIdx) : eqCalls;
    expect(mutationOnlyCalls.some(call => call[0] === 'seller_id')).toBe(true);
  });
});
