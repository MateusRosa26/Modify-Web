import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SizeChip } from '../SizeChip';

describe('SizeChip', () => {
  it('renders size label', () => {
    render(<SizeChip size="M" isSelected={false} onClick={vi.fn()} />);
    expect(screen.getByText('M')).toBeTruthy();
  });

  it('calls onClick with size name', () => {
    const onClick = vi.fn();
    render(<SizeChip size="GG" isSelected={false} onClick={onClick} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledWith('GG');
  });

  it('has selected class when isSelected=true', () => {
    render(<SizeChip size="P" isSelected={true} onClick={vi.fn()} />);
    expect(screen.getByRole('button').className).toMatch(/selected/);
  });

  it('is disabled when isDisabled=true', () => {
    render(<SizeChip size="PP" isSelected={false} onClick={vi.fn()} isDisabled={true} />);
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
