import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { RelativeTime } from '../RelativeTime';

describe('RelativeTime', () => {
  it('renders relative text inside a <time> element with dateTime ISO', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-05T12:00:00Z'));
    render(<RelativeTime ts="2026-05-05T11:55:00Z" />);
    const t = screen.getByText('há 5 min');
    expect(t.tagName).toBe('TIME');
    expect(t.getAttribute('dateTime')).toMatch(/^2026-05-05T11:55:00/);
    vi.useRealTimers();
  });

  it('uses provided title prop, otherwise falls back to ISO', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-05T12:00:00Z'));
    const { rerender } = render(<RelativeTime ts="2026-05-05T11:55:00Z" title="Custom title" />);
    expect(screen.getByText('há 5 min').getAttribute('title')).toBe('Custom title');

    rerender(<RelativeTime ts="2026-05-05T11:55:00Z" />);
    expect(screen.getByText('há 5 min').getAttribute('title')).toMatch(/^2026-05-05T11:55:00/);
    vi.useRealTimers();
  });
});
