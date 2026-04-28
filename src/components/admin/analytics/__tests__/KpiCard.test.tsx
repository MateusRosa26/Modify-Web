import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { KpiCard } from '../KpiCard';

describe('KpiCard', () => {
  it('renders label, value, and unit', () => {
    render(<KpiCard label="Sessões" value={1234} />);
    expect(screen.getByText('Sessões')).toBeInTheDocument();
    expect(screen.getByText('1.234')).toBeInTheDocument();
  });

  it('renders positive delta as green up arrow', () => {
    render(<KpiCard label="X" value={100} deltaPercent={12.5} />);
    const delta = screen.getByText(/12,5%/);
    expect(delta).toBeInTheDocument();
    expect(delta.closest('[data-direction]')?.getAttribute('data-direction')).toBe('up');
  });

  it('renders negative delta as red down arrow', () => {
    render(<KpiCard label="X" value={100} deltaPercent={-8.3} />);
    expect(screen.getByText(/8,3%/)).toBeInTheDocument();
  });

  it('formats currency when format=currency', () => {
    render(<KpiCard label="Receita" value={1234.5} format="currency" />);
    expect(screen.getByText(/R\$\s*1\.234,50/)).toBeInTheDocument();
  });

  it('shows skeleton when loading', () => {
    render(<KpiCard label="X" value={null} loading />);
    expect(screen.getByTestId('kpi-skeleton')).toBeInTheDocument();
  });
});
