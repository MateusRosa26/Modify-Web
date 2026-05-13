import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AddressIncompleteBanner,
  isAddressIncomplete,
} from '../AddressIncompleteBanner';

describe('isAddressIncomplete', () => {
  it('retorna false quando number e neighborhood estão preenchidos', () => {
    expect(isAddressIncomplete({ number: '123', neighborhood: 'Centro' })).toBe(false);
  });

  it('retorna true quando number está vazio', () => {
    expect(isAddressIncomplete({ number: '', neighborhood: 'Centro' })).toBe(true);
    expect(isAddressIncomplete({ number: null, neighborhood: 'Centro' })).toBe(true);
  });

  it('retorna true quando neighborhood está vazio', () => {
    expect(isAddressIncomplete({ number: '123', neighborhood: '' })).toBe(true);
    expect(isAddressIncomplete({ number: '123', neighborhood: null })).toBe(true);
  });

  it('retorna false para null/undefined (sem endereço — não é "incompleto", é "ausente")', () => {
    expect(isAddressIncomplete(null)).toBe(false);
    expect(isAddressIncomplete(undefined)).toBe(false);
  });

  it('considera "S/N" como number válido (já é fallback explícito)', () => {
    expect(isAddressIncomplete({ number: 'S/N', neighborhood: 'Centro' })).toBe(false);
  });
});

describe('AddressIncompleteBanner', () => {
  it('não renderiza nada quando show=false', () => {
    const { container } = render(<AddressIncompleteBanner show={false} />);
    expect(container.firstChild).toBeNull();
  });

  it('renderiza mensagem default quando show=true', () => {
    render(<AddressIncompleteBanner show={true} />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/número ou bairro/i)).toBeInTheDocument();
  });

  it('renderiza CTA quando onEdit fornecido', async () => {
    const onEdit = vi.fn();
    const user = userEvent.setup();
    render(<AddressIncompleteBanner show={true} onEdit={onEdit} />);
    const btn = screen.getByRole('button', { name: /Editar endereço/i });
    await user.click(btn);
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('não renderiza CTA quando onEdit ausente', () => {
    render(<AddressIncompleteBanner show={true} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('usa mensagem customizada quando passada', () => {
    render(<AddressIncompleteBanner show={true} message="Texto custom" />);
    expect(screen.getByText('Texto custom')).toBeInTheDocument();
  });
});
