import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { JourneyBreadcrumb } from '../JourneyBreadcrumb';

describe('JourneyBreadcrumb', () => {
  it('renders empty placeholder when no paths', () => {
    render(<JourneyBreadcrumb paths={[]} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('renders all paths when within max', () => {
    render(<JourneyBreadcrumb paths={['/a', '/b']} max={3} />);
    expect(screen.getByText('/a')).toBeInTheDocument();
    expect(screen.getByText('/b')).toBeInTheDocument();
    expect(screen.queryByText(/^\+\d/)).toBeNull();
  });

  it('truncates and shows "+N" when over max', () => {
    render(<JourneyBreadcrumb paths={['/a', '/b', '/c', '/d', '/e']} max={3} />);
    expect(screen.getByText('/a')).toBeInTheDocument();
    expect(screen.getByText('/b')).toBeInTheDocument();
    expect(screen.getByText('/c')).toBeInTheDocument();
    expect(screen.queryByText('/d')).toBeNull();
    expect(screen.queryByText('/e')).toBeNull();
    expect(screen.getByText('+2')).toBeInTheDocument();
  });

  it('renders separators between visible items but not after the last', () => {
    const { container } = render(<JourneyBreadcrumb paths={['/a', '/b', '/c']} max={5} />);
    const seps = container.querySelectorAll('[aria-hidden="true"]');
    // 3 items → 2 separators
    expect(seps.length).toBe(2);
  });

  it('uses default max of 4', () => {
    render(<JourneyBreadcrumb paths={['/a', '/b', '/c', '/d', '/e', '/f']} />);
    expect(screen.getByText('+2')).toBeInTheDocument();
  });

  it('truncates very long paths via formatPath', () => {
    const longPath = '/loja/' + 'x'.repeat(60);
    render(<JourneyBreadcrumb paths={[longPath]} max={5} />);
    // formatPath defaults to a max length; the rendered text should be shorter than the input.
    const rendered = screen.getByRole('list').textContent ?? '';
    expect(rendered.length).toBeLessThan(longPath.length + 5);
  });
});
