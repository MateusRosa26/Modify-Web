import { describe, it, expect } from 'vitest';
import type { ProductFiltersData } from '@components/product';

// isExploreFilterActive será definida em ExploreProductsPage.tsx.
// Replicada aqui para que os testes sirvam como spec executável antes da implementação.
function isExploreFilterActive(key: string, filters: ProductFiltersData): boolean {
  switch (key) {
    case 'gender':   return !!filters.gender;
    case 'price':    return (filters.priceRanges?.length ?? 0) > 0
                       || filters.minPrice !== undefined
                       || filters.maxPrice !== undefined;
    case 'category': return (filters.categoryIds?.length ?? 0) > 0
                       || (filters.subcategoryIds?.length ?? 0) > 0;
    case 'size':     return (filters.sizes?.length ?? 0) > 0;
    case 'color':    return (filters.colors?.length ?? 0) > 0;
    case 'material': return (filters.fabricIds?.length ?? 0) > 0;
    case 'quality':  return (filters.qualityLevels?.length ?? 0) > 0;
    case 'brand':    return (filters.brandIds?.length ?? 0) > 0;
    default:         return false;
  }
}

describe('isExploreFilterActive', () => {
  it('retorna false para filtros vazios', () => {
    const empty: ProductFiltersData = {};
    expect(isExploreFilterActive('gender', empty)).toBe(false);
    expect(isExploreFilterActive('price', empty)).toBe(false);
    expect(isExploreFilterActive('category', empty)).toBe(false);
    expect(isExploreFilterActive('size', empty)).toBe(false);
    expect(isExploreFilterActive('color', empty)).toBe(false);
    expect(isExploreFilterActive('material', empty)).toBe(false);
    expect(isExploreFilterActive('quality', empty)).toBe(false);
    expect(isExploreFilterActive('brand', empty)).toBe(false);
  });

  it('gender: ativo quando gender está definido', () => {
    expect(isExploreFilterActive('gender', { gender: 'FEMININO' })).toBe(true);
    expect(isExploreFilterActive('gender', { gender: 'MASCULINO' })).toBe(true);
    expect(isExploreFilterActive('gender', { gender: 'UNISEX' })).toBe(true);
    expect(isExploreFilterActive('gender', { gender: undefined })).toBe(false);
  });

  it('price: ativo via priceRanges', () => {
    expect(isExploreFilterActive('price', { priceRanges: ['up-to-99'] })).toBe(true);
    expect(isExploreFilterActive('price', { priceRanges: [] })).toBe(false);
  });

  it('price: ativo via minPrice ou maxPrice (incluindo 0)', () => {
    expect(isExploreFilterActive('price', { minPrice: 50 })).toBe(true);
    expect(isExploreFilterActive('price', { maxPrice: 200 })).toBe(true);
    expect(isExploreFilterActive('price', { minPrice: 0 })).toBe(true);
  });

  it('category: ativo via categoryIds ou subcategoryIds', () => {
    expect(isExploreFilterActive('category', { categoryIds: ['1'] })).toBe(true);
    expect(isExploreFilterActive('category', { subcategoryIds: ['2'] })).toBe(true);
    expect(isExploreFilterActive('category', { categoryIds: [], subcategoryIds: [] })).toBe(false);
  });

  it('size: ativo via sizes', () => {
    expect(isExploreFilterActive('size', { sizes: ['M'] })).toBe(true);
    expect(isExploreFilterActive('size', { sizes: [] })).toBe(false);
  });

  it('color: ativo via colors (exclusivo da Explorar — StorePage não tem)', () => {
    expect(isExploreFilterActive('color', { colors: ['preto'] })).toBe(true);
    expect(isExploreFilterActive('color', { colors: [] })).toBe(false);
  });

  it('material: ativo via fabricIds', () => {
    expect(isExploreFilterActive('material', { fabricIds: ['algodao'] })).toBe(true);
  });

  it('quality: ativo via qualityLevels', () => {
    expect(isExploreFilterActive('quality', { qualityLevels: ['premium'] })).toBe(true);
  });

  it('brand: ativo via brandIds (exclusivo da Explorar — StorePage usa hideBrandFilter)', () => {
    expect(isExploreFilterActive('brand', { brandIds: ['seller-123'] })).toBe(true);
    expect(isExploreFilterActive('brand', { brandIds: [] })).toBe(false);
  });

  it('chave desconhecida retorna false', () => {
    expect(isExploreFilterActive('unknown', { gender: 'FEMININO' })).toBe(false);
  });
});
