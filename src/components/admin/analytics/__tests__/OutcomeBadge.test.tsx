import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { OutcomeBadge, deriveOutcome, type Outcome } from '../OutcomeBadge';

describe('deriveOutcome', () => {
  it('compra wins over everything', () => {
    expect(deriveOutcome({ pagesViewed: 1, durationSeconds: 5, isBounce: true, hasSale: true })).toBe('compra');
  });
  it('carrinho when cart_add but no sale', () => {
    expect(deriveOutcome({ pagesViewed: 4, durationSeconds: 120, isBounce: false, hasCartAdd: true })).toBe('carrinho');
  });
  it('bounce when isBounce flag set', () => {
    expect(deriveOutcome({ pagesViewed: 1, durationSeconds: 5, isBounce: true })).toBe('bounce');
  });
  it('bounce when 1 page and < 10s', () => {
    expect(deriveOutcome({ pagesViewed: 1, durationSeconds: 5, isBounce: false })).toBe('bounce');
  });
  it('explorou when pagesViewed >= 3', () => {
    expect(deriveOutcome({ pagesViewed: 4, durationSeconds: 60, isBounce: false })).toBe('explorou');
  });
  it('explorou when duration >= 60s even with few pages', () => {
    expect(deriveOutcome({ pagesViewed: 2, durationSeconds: 75, isBounce: false })).toBe('explorou');
  });
  it('saiu when 1-2 pages, >=10s, no engagement', () => {
    expect(deriveOutcome({ pagesViewed: 2, durationSeconds: 30, isBounce: false })).toBe('saiu');
  });
});

describe('OutcomeBadge labels', () => {
  const cases: Array<[Outcome, string]> = [
    ['compra',   'Compra'],
    ['carrinho', 'Carrinho'],
    ['explorou', 'Explorou'],
    ['saiu',     'Saiu'],
    ['bounce',   'Bounce'],
  ];
  it.each(cases)('renders %s -> %s', (outcome, label) => {
    render(<OutcomeBadge outcome={outcome} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
