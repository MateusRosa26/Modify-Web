import { render } from '@testing-library/react';
import { describe, it, expect, beforeAll, vi } from 'vitest';
import { StackedTimelineChart } from '../StackedTimelineChart';

// Recharts ResponsiveContainer uses ResizeObserver and getBoundingClientRect,
// neither of which works in jsdom. Provide stubs so it renders its children.
beforeAll(() => {
  global.ResizeObserver = vi.fn().mockImplementation(cb => ({
    observe: vi.fn(() => cb([{ contentRect: { width: 600, height: 300 } }], null)),
    unobserve: vi.fn(),
    disconnect: vi.fn(),
  }));
  Element.prototype.getBoundingClientRect = vi.fn(() => ({
    width: 600, height: 300, top: 0, left: 0, right: 600, bottom: 300, x: 0, y: 0, toJSON: () => ({}),
  }));
});

const data = [
  { date: '2026-04-29', sessions: 5, uniqueVisitors: 4, byChannel: { Direct: 2, Organic: 2, Social: 1, Paid: 0, Referral: 0, Email: 0 } },
  { date: '2026-04-30', sessions: 7, uniqueVisitors: 5, byChannel: { Direct: 4, Organic: 1, Social: 2, Paid: 0, Referral: 0, Email: 0 } },
];

describe('StackedTimelineChart', () => {
  it('renders without crashing with data', () => {
    const { container } = render(<StackedTimelineChart data={data} />);
    expect(container).toBeTruthy();
    // Recharts renders SVG inside a ResponsiveContainer.
    expect(container.querySelector('svg, .recharts-wrapper')).toBeTruthy();
  });

  it('renders empty state when data is empty', () => {
    const { getByText } = render(<StackedTimelineChart data={[]} />);
    expect(getByText(/sem dados/i)).toBeInTheDocument();
  });
});
