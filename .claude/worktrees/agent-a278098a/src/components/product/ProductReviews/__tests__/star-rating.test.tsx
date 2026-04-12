import { describe, it, expect } from 'vitest';
import s from '../ProductReviews.module.css';

describe('ProductReviews star rating CSS classes', () => {
  it('exports a .star class from module CSS', () => {
    expect(s.star).toBeDefined();
    expect(s.star).not.toBe('');
  });

  it('exports a .filled class from module CSS', () => {
    expect(s.filled).toBeDefined();
    expect(s.filled).not.toBe('');
  });
});
