import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CheckoutAddressSection } from '../CheckoutAddressSection';

const createMutate = vi.fn().mockResolvedValue({ id: 'new-addr' });

vi.mock('@hooks/user/use-user-addresses', () => ({
  useUserAddresses: () => ({
    addresses: [],
    isLoading: false,
    createAddress: { mutateAsync: createMutate, isPending: false },
  }),
}));

// Mock ViaCEP fetch
global.fetch = vi.fn().mockResolvedValue({
  json: () => Promise.resolve({
    cep: '01310-100',
    logradouro: 'Avenida Paulista',
    bairro: 'Bela Vista',
    localidade: 'São Paulo',
    uf: 'SP',
  }),
}) as any;

describe('CheckoutAddressSection — save payload', () => {
  beforeEach(() => {
    createMutate.mockClear();
  });

  it('envia number e neighborhood separados ao criar novo endereço', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<CheckoutAddressSection selectedAddressId={null} onAddressSelect={onSelect} />);

    await user.click(screen.getByRole('button', { name: /Adicionar Endereço/i }));

    await user.type(screen.getByLabelText(/Nome do endereço/i), 'Trabalho');
    await user.type(screen.getByLabelText(/^CEP/i), '01310-100');
    await user.click(screen.getByRole('button', { name: /Buscar/i }));

    await waitFor(() => {
      expect((screen.getByLabelText(/Logradouro/i) as HTMLInputElement).value).toBe(
        'Avenida Paulista'
      );
    });

    await user.type(screen.getByLabelText(/^Número/i), '1578');

    await user.click(screen.getByRole('button', { name: /Salvar/i }));

    await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));
    const payload = createMutate.mock.calls[0][0];
    expect(payload.number).toBe('1578');
    expect(payload.neighborhood).toBe('Bela Vista');
  });
});
