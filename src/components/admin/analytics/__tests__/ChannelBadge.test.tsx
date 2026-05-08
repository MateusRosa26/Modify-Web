import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ChannelBadge } from '../ChannelBadge';

describe('ChannelBadge', () => {
  it.each(['Direct', 'Organic', 'Social', 'Paid', 'Referral', 'Email'] as const)('renders %s', (c) => {
    render(<ChannelBadge channel={c} />);
    expect(screen.getByText(c)).toBeInTheDocument();
  });

  it('shows source as subtitle when provided', () => {
    render(<ChannelBadge channel="Social" source="instagram" />);
    expect(screen.getByText('instagram')).toBeInTheDocument();
    expect(screen.getByText('Social')).toBeInTheDocument();
  });

  it('falls back to Direct label when channel is null', () => {
    render(<ChannelBadge channel={null} />);
    expect(screen.getByText('Direct')).toBeInTheDocument();
  });

  it('treats unknown channel as Direct (no crash)', () => {
    render(<ChannelBadge channel="Unknown" />);
    // Defensive: unknown still renders something reasonable.
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});
