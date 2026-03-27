import { describe, it, expect } from 'vitest';
import s from '@pages/product/ExploreProductsPage.module.css';

describe('ExploreProductsPage CSS module exports', () => {
  it('exports explore-filters-sidebar class', () => {
    expect(s['explore-filters-sidebar']).toBeDefined();
    expect(s['explore-filters-sidebar']).not.toBe('');
  });
});
