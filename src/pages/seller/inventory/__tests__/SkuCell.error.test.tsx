/**
 * Testes de regressão para o componente SkuCell.
 * Cobre: em caso de erro no PATCH, o valor do input reverte para o original.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SkuCell } from '../InventoryManagement';

// deriveVariantSku — mocked so we don't pull in product utils here.
vi.mock('@utils/product/derive-variant-sku', () => ({
  deriveVariantSku: () => null,
}));

describe('SkuCell — tratamento de erro no onSave', () => {
  const baseRow = { id: 'inv-1', sku: 'SKU-ORIGINAL', sizeName: 'P', colorName: 'Azul' };

  // Suppress alert() calls in tests
  const originalAlert = window.alert;
  beforeEach(() => { window.alert = vi.fn(); });
  afterEach(() => { window.alert = originalAlert; });

  it('reverte para o valor original quando onSave rejeita', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('PATCH failed'));

    render(<SkuCell row={baseRow} productSku={null} onSave={onSave} />);

    // Entra em modo edição clicando no display
    fireEvent.click(screen.getByRole('button'));

    const input = screen.getByRole('textbox') as HTMLInputElement;
    expect(input).toBeInTheDocument();

    // Altera o valor
    fireEvent.change(input, { target: { value: 'SKU-NOVO' } });
    expect(input.value).toBe('SKU-NOVO');

    // Dispara onBlur que chama onSave e vai lançar erro
    fireEvent.blur(input);

    // Aguarda o ciclo assíncrono e verifica que o editing foi fechado
    await waitFor(() => {
      expect(screen.getByRole('button')).toBeInTheDocument();
    });

    // O display deve mostrar o SKU original (valor revertido)
    expect(screen.getByRole('button').textContent).toContain('SKU-ORIGINAL');
  });

  it('exibe alert de erro quando onSave rejeita', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('PATCH failed'));

    render(<SkuCell row={baseRow} productSku={null} onSave={onSave} />);

    fireEvent.click(screen.getByRole('button'));
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: 'SKU-ERRADO' } });
    fireEvent.blur(input);

    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith(expect.stringMatching(/Erro ao salvar SKU/i));
    });
  });

  it('fecha normalmente sem alert quando onSave resolve', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(<SkuCell row={baseRow} productSku={null} onSave={onSave} />);

    fireEvent.click(screen.getByRole('button'));
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: 'SKU-OK' } });
    fireEvent.blur(input);

    await waitFor(() => {
      expect(screen.getByRole('button')).toBeInTheDocument();
    });

    // Sem alert de erro
    expect(window.alert).not.toHaveBeenCalled();
  });
});
