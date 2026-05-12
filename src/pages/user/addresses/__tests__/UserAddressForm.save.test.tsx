import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserAddressForm } from '../UserAddressForm';

const createMutate = vi.fn().mockResolvedValue({ id: 'a1' });

vi.mock('@hooks/user/use-user-addresses', () => ({
  useUserAddresses: () => ({
    addresses: [],
    isLoading: false,
    createAddress: { mutateAsync: createMutate, isPending: false },
    updateAddress: { mutateAsync: vi.fn(), isPending: false },
  }),
}));

vi.mock('@utils/address-validation', () => ({
  BRAZILIAN_STATES: [{ code: 'SP', name: 'São Paulo' }],
  fetchAddressByCEP: vi.fn().mockResolvedValue({
    cep: '01310-100',
    logradouro: 'Avenida Paulista',
    bairro: 'Bela Vista',
    localidade: 'São Paulo',
    uf: 'SP',
  }),
}));

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/minha-conta/enderecos/novo']}>
        <Routes>
          <Route path="/minha-conta/enderecos/novo" element={children} />
          <Route path="/minha-conta/enderecos" element={<div>lista</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('UserAddressForm — save payload', () => {
  beforeEach(() => {
    createMutate.mockClear();
  });

  it('envia number e neighborhood como campos separados', async () => {
    const user = userEvent.setup();
    render(<UserAddressForm />, { wrapper });

    await user.type(screen.getByPlaceholderText(/Casa, Trabalho/i), 'Casa');
    await user.type(screen.getByLabelText(/CEP/i), '01310-100');
    await user.tab(); // triggers onBlur on CEP → handleCEPBlur

    await waitFor(() => {
      expect((screen.getByLabelText(/Rua \/ Logradouro/i) as HTMLInputElement).value).toBe(
        'Avenida Paulista'
      );
    });

    await user.type(screen.getByLabelText(/^Número/i), '1578');

    await user.click(screen.getByRole('button', { name: /Salvar Endereço/i }));

    await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));
    const payload = createMutate.mock.calls[0][0];

    expect(payload.street_address).toBe('Avenida Paulista');
    expect(payload.number).toBe('1578');
    expect(payload.neighborhood).toBe('Bela Vista');
    expect(payload.city).toBe('São Paulo');
    expect(payload.state).toBe('SP');
    expect(payload.postal_code).toBe('01310100');
  });

  it('envia "S/N" quando checkbox "Sem número" está marcado', async () => {
    const user = userEvent.setup();
    render(<UserAddressForm />, { wrapper });

    await user.type(screen.getByPlaceholderText(/Casa, Trabalho/i), 'Praça');
    await user.type(screen.getByLabelText(/CEP/i), '01310-100');
    await user.tab(); // triggers onBlur on CEP → handleCEPBlur

    await waitFor(() => {
      expect((screen.getByLabelText(/Rua \/ Logradouro/i) as HTMLInputElement).value).toBe(
        'Avenida Paulista'
      );
    });

    await user.click(screen.getByLabelText(/Sem número/i));

    await user.click(screen.getByRole('button', { name: /Salvar Endereço/i }));

    await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));
    expect(createMutate.mock.calls[0][0].number).toBe('S/N');
  });
});
