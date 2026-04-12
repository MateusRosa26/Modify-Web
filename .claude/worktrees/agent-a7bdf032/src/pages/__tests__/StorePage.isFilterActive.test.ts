import { describe, it, expect } from 'vitest';
import type { ProductFiltersData } from '@components/product';

// isFilterActive será definida em StorePage.tsx no próximo step.
// Replicada aqui para que os testes sirvam como spec executável antes da implementação real.
function isFilterActive(key: string, filters: ProductFiltersData): boolean {
  switch (key) {
    case 'gender':   return !!filters.gender;
    case 'price':    return (filters.priceRanges?.length ?? 0) > 0
                       || filters.minPrice !== undefined
                       || filters.maxPrice !== undefined;
    case 'category': return (filters.categoryIds?.length ?? 0) > 0
                       || (filters.subcategoryIds?.length ?? 0) > 0;
    case 'size':     return (filters.sizes?.length ?? 0) > 0;
    case 'material': return (filters.fabricIds?.length ?? 0) > 0;
    case 'quality':  return (filters.qualityLevels?.length ?? 0) > 0;
    default:         return false;
  }
}

describe('isFilterActive', () => {
  it('retorna false para filtros vazios', () => {
    const empty: ProductFiltersData = {};
    expect(isFilterActive('gender', empty)).toBe(false);
    expect(isFilterActive('price', empty)).toBe(false);
    expect(isFilterActive('category', empty)).toBe(false);
    expect(isFilterActive('size', empty)).toBe(false);
    expect(isFilterActive('material', empty)).toBe(false);
    expect(isFilterActive('quality', empty)).toBe(false);
  });

  it('gender: ativo quando gender está definido', () => {
    expect(isFilterActive('gender', { gender: 'FEMININO' })).toBe(true);
    expect(isFilterActive('gender', { gender: undefined })).toBe(false);
  });

  it('price: ativo via priceRanges', () => {
    expect(isFilterActive('price', { priceRanges: ['up-to-99'] })).toBe(true);
    expect(isFilterActive('price', { priceRanges: [] })).toBe(false);
  });

  it('price: ativo via minPrice ou maxPrice (incluindo 0)', () => {
    // minPrice: 0 é considerado ativo — significa que o usuário explicitamente
    // digitou um valor mínimo. O filtro age mesmo que 0 não filtre nada na prática.
    expect(isFilterActive('price', { minPrice: 50 })).toBe(true);
    expect(isFilterActive('price', { maxPrice: 200 })).toBe(true);
    expect(isFilterActive('price', { minPrice: 0 })).toBe(true);
  });

  it('category: ativo via categoryIds ou subcategoryIds', () => {
    expect(isFilterActive('category', { categoryIds: ['1'] })).toBe(true);
    expect(isFilterActive('category', { subcategoryIds: ['2'] })).toBe(true);
    expect(isFilterActive('category', { categoryIds: [], subcategoryIds: [] })).toBe(false);
  });

  it('size: ativo via sizes', () => {
    expect(isFilterActive('size', { sizes: ['M'] })).toBe(true);
    expect(isFilterActive('size', { sizes: [] })).toBe(false);
  });

  it('material: ativo via fabricIds', () => {
    expect(isFilterActive('material', { fabricIds: ['algodao'] })).toBe(true);
  });

  it('quality: ativo via qualityLevels', () => {
    expect(isFilterActive('quality', { qualityLevels: ['premium'] })).toBe(true);
  });

  it('chave desconhecida retorna false (color e subcategory omitidos do strip)', () => {
    expect(isFilterActive('color', { gender: 'FEMININO' })).toBe(false);
    expect(isFilterActive('brand', {})).toBe(false);
  });
});
