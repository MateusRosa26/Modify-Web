import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pagination } from '../Pagination';

describe('Pagination', () => {
  it('renders page indicator', () => {
    render(<Pagination page={2} pageSize={50} total={234} onPageChange={() => {}} />);
    expect(screen.getByText(/51–100 de 234/)).toBeInTheDocument();
  });

  it('disables Previous on first page', () => {
    render(<Pagination page={1} pageSize={50} total={100} onPageChange={() => {}} />);
    const prev = screen.getByRole('button', { name: /anterior/i });
    expect(prev).toBeDisabled();
  });

  it('disables Next on last page', () => {
    render(<Pagination page={2} pageSize={50} total={100} onPageChange={() => {}} />);
    const next = screen.getByRole('button', { name: /próxima/i });
    expect(next).toBeDisabled();
  });

  it('calls onPageChange with next page on click', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination page={1} pageSize={50} total={234} onPageChange={onPageChange} />);
    const next = screen.getByRole('button', { name: /próxima/i });
    await user.click(next);
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('handles total=0 gracefully', () => {
    render(<Pagination page={1} pageSize={50} total={0} onPageChange={() => {}} />);
    expect(screen.getByText(/0 de 0/)).toBeInTheDocument();
  });
});
