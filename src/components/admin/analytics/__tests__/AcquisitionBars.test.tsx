import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { AcquisitionBars } from '../AcquisitionBars';

const data = [
  { channel: 'Social' as const,  count: 30, sources: [{ source: 'instagram', count: 18 }, { source: 'tiktok', count: 12 }] },
  { channel: 'Organic' as const, count: 20, sources: [{ source: 'google', count: 20 }] },
  { channel: 'Direct' as const,  count: 10, sources: [{ source: '(direct)', count: 10 }] },
];

describe('AcquisitionBars', () => {
  it('renders one row per channel', () => {
    render(<AcquisitionBars data={data} />);
    expect(screen.getByText('Social')).toBeInTheDocument();
    expect(screen.getByText('Organic')).toBeInTheDocument();
    expect(screen.getByText('Direct')).toBeInTheDocument();
  });

  it('shows count and percentage per channel', () => {
    render(<AcquisitionBars data={data} />);
    // total = 60; Social=50%, Organic=33.3%, Direct=16.7%
    expect(screen.getByText(/50,0%/)).toBeInTheDocument();
    expect(screen.getByText(/33,3%/)).toBeInTheDocument();
    expect(screen.getByText(/16,7%/)).toBeInTheDocument();
  });

  it('hides sources by default and reveals them on click', () => {
    render(<AcquisitionBars data={data} />);
    expect(screen.queryByText('instagram')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Social/ }));
    expect(screen.getByText('instagram')).toBeInTheDocument();
    expect(screen.getByText('tiktok')).toBeInTheDocument();
  });

  it('renders empty state when data is empty', () => {
    render(<AcquisitionBars data={[]} />);
    expect(screen.getByText(/sem dados|nenhum/i)).toBeInTheDocument();
  });
});
