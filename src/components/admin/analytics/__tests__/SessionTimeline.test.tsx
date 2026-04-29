import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SessionTimeline, type TimelineEvent } from '../SessionTimeline';

const events: TimelineEvent[] = [
  { id: '1', eventType: 'page_view', createdAt: '2026-04-28T10:00:00Z', pagePath: '/home' },
  { id: '2', eventType: 'cta_click', createdAt: '2026-04-28T10:00:05Z', ctaId: 'home-hero-cta' },
  { id: '3', eventType: 'page_view', createdAt: '2026-04-28T10:00:17Z', pagePath: '/products' },
];

describe('SessionTimeline', () => {
  it('renders all events with friendly pt-BR labels', () => {
    render(<SessionTimeline events={events} />);
    expect(screen.getAllByText('Visualização de página')).toHaveLength(2);
    expect(screen.getByText('Clique em CTA')).toBeInTheDocument();
    expect(screen.getByText(/home-hero-cta/)).toBeInTheDocument();
  });

  it('shows time deltas between events', () => {
    render(<SessionTimeline events={events} />);
    expect(screen.getByText(/\+5s/)).toBeInTheDocument();
    expect(screen.getByText(/\+12s/)).toBeInTheDocument();
  });

  it('handles empty list', () => {
    render(<SessionTimeline events={[]} />);
    expect(screen.getByText(/sem eventos/i)).toBeInTheDocument();
  });

  it('shows page path for page_view events', () => {
    render(<SessionTimeline events={events} />);
    expect(screen.getByText('/home')).toBeInTheDocument();
    expect(screen.getByText('/products')).toBeInTheDocument();
  });
});
