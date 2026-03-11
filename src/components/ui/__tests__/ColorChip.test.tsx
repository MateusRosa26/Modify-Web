import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ColorChip } from '../ColorChip';

describe('ColorChip', () => {
  const defaultProps = {
    id: 'color-1',
    hexCode: '#FF0000',
    displayName: 'Vermelho',
    isSelected: false,
    onClick: vi.fn(),
  };

  it('renders swatch with correct background color', () => {
    render(<ColorChip {...defaultProps} />);
    const swatch = screen.getByRole('button', { name: /Selecionar Vermelho/ });
    expect(swatch).toHaveStyle({ backgroundColor: '#FF0000' });
  });

  it('shows display name in title attribute', () => {
    render(<ColorChip {...defaultProps} />);
    expect(screen.getByTitle('Vermelho')).toBeTruthy();
  });

  it('calls onClick when clicked', () => {
    const onClick = vi.fn();
    render(<ColorChip {...defaultProps} onClick={onClick} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledWith('color-1');
  });

  it('has selected ring when isSelected=true', () => {
    render(<ColorChip {...defaultProps} isSelected={true} />);
    const swatch = screen.getByRole('button');
    expect(swatch.className).toMatch(/selected/);
  });

  it('shows delete button on hover for deletable chips', () => {
    render(<ColorChip {...defaultProps} isDeletable={true} onDelete={vi.fn()} />);
    // delete button exists in DOM (visible on hover via CSS)
    expect(screen.getByLabelText('Remover Vermelho')).toBeTruthy();
  });
});
