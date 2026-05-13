import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockUpdateChain = { eq: vi.fn().mockReturnThis() };
const mockSelectMaybeSingle = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn().mockReturnValue(mockUpdateChain);

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: { id: 'u1' }, error: null }),
          maybeSingle: mockSelectMaybeSingle,
          order: vi.fn().mockReturnValue({
            limit: vi.fn().mockReturnValue({ maybeSingle: mockSelectMaybeSingle }),
          }),
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({ maybeSingle: mockSelectMaybeSingle }),
            }),
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({ maybeSingle: mockSelectMaybeSingle }),
              }),
            }),
          }),
        }),
      }),
      update: mockUpdate,
      insert: mockInsert,
    })),
    functions: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) },
  },
}));

vi.mock('@hooks/auth/use-auth-supabase', () => ({
  useAuthSupabase: () => ({ user: { id: 'u1', email: 't@t.com' } }),
}));

import { useSellerPersonalData } from '../use-seller-personal-data';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSellerPersonalData address persistence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSelectMaybeSingle.mockResolvedValue({ data: null, error: null });
    mockInsert.mockResolvedValue({ data: null, error: null });
    mockUpdateChain.eq.mockResolvedValue({ data: null, error: null });
  });

  it('persiste number e neighborhood separadamente em addresses (não concatena em street_address)', async () => {
    const { result } = renderHook(() => useSellerPersonalData(), { wrapper });

    await act(async () => {
      await result.current.updatePersonalDataAsync({
        street_address: 'Rua das Flores',
        number: '123',
        address_line_2: 'Apto 5',
        neighborhood: 'Centro',
        city: 'São Paulo',
        state: 'SP',
        postal_code: '01000000',
      });
    });

    const allInsertCalls = mockInsert.mock.calls;
    const allUpdateCalls = mockUpdate.mock.calls;
    const persistedPayloads = [
      ...allInsertCalls.map((c) => c[0]),
      ...allUpdateCalls.map((c) => c[0]),
    ];
    const addressRow = persistedPayloads.find(
      (p: any) => p?.street_address === 'Rua das Flores' && p?.number === '123'
    );

    expect(addressRow).toBeTruthy();
    expect(addressRow.street_address).toBe('Rua das Flores');
    expect(addressRow.number).toBe('123');
    expect(addressRow.neighborhood).toBe('Centro');
    expect(addressRow.address_line_2).toBe('Apto 5');
  });

  it('persiste null em number quando vazio (não envia string vazia)', async () => {
    const { result } = renderHook(() => useSellerPersonalData(), { wrapper });

    await act(async () => {
      await result.current.updatePersonalDataAsync({
        street_address: 'Praça da Sé',
        number: '',
        neighborhood: '',
        city: 'São Paulo',
        state: 'SP',
        postal_code: '01000000',
      });
    });

    const persistedPayloads = [
      ...mockInsert.mock.calls.map((c) => c[0]),
      ...mockUpdate.mock.calls.map((c) => c[0]),
    ];
    const addressRow = persistedPayloads.find(
      (p: any) => p?.street_address === 'Praça da Sé'
    );
    expect(addressRow.number).toBeNull();
    expect(addressRow.neighborhood).toBeNull();
  });
});
