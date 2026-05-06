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

  it('renders flat (no arrow) when delta is near zero', () => {
    const { container } = render(<KpiCard label="X" value={100} deltaPercent={0} />);
    expect(container.textContent).not.toContain('▲');
    expect(container.textContent).not.toContain('▼');
    expect(container.textContent).toContain('0,0%');
    const block = container.querySelector('[data-direction]');
    expect(block?.getAttribute('data-direction')).toBe('flat');
  });

  it('treats |delta| < 0.5% as flat', () => {
    const { container } = render(<KpiCard label="X" value={100} deltaPercent={0.3} />);
    expect(container.textContent).not.toContain('▲');
    expect(container.querySelector('[data-direction]')?.getAttribute('data-direction')).toBe('flat');
  });

  it('uses filled triangle ▲ for positive delta', () => {
    render(<KpiCard label="X" value={100} deltaPercent={12.5} />);
    expect(screen.getByText(/▲/)).toBeInTheDocument();
  });

  it('uses filled triangle ▼ for negative delta', () => {
    render(<KpiCard label="X" value={100} deltaPercent={-8.3} />);
    expect(screen.getByText(/▼/)).toBeInTheDocument();
  });

  it('omits delta block entirely when prop is undefined', () => {
    const { container } = render(<KpiCard label="X" value={100} />);
    expect(container.querySelector('[data-direction]')).toBeNull();
  });
});
