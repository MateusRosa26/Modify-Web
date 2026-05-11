import { describe, it, expect } from 'vitest';
import { matchVariants, type InventoryRow, type NSVariant } from '../match-variants';

describe('matchVariants', () => {
  const inventory: InventoryRow[] = [
    { id: 'a', size_name: 'P', color_name: 'Azul Marinho' },
    { id: 'b', size_name: 'M', color_name: 'Vermelho' },
    { id: 'c', size_name: 'P', color_name: 'Vermelho' },
  ];

  it('exact match by color+size', () => {
    const ns: NSVariant = { id: 1, values: ['Azul Marinho', 'P'] };
    const res = matchVariants(ns, inventory, 0, 1);
    expect(res?.id).toBe('a');
  });

  it('matches case-insensitive when exact fails', () => {
    const ns: NSVariant = { id: 2, values: ['azul marinho', 'p'] };
    const res = matchVariants(ns, inventory, 0, 1);
    expect(res?.id).toBe('a');
  });

  it('returns null when no match', () => {
    const ns: NSVariant = { id: 3, values: ['Verde', 'XXG'] };
    const res = matchVariants(ns, inventory, 0, 1);
    expect(res).toBeNull();
  });

  it('falls back to color-only match when size cannot be matched (sizeMappings preserved scenario)', () => {
    const ns: NSVariant = { id: 4, values: ['Vermelho', 'pequeno'] };
    const res = matchVariants(ns, inventory, 0, 1);
    expect(res?.color_name).toBe('Vermelho');
  });

  it('handles missing color/size indexes gracefully (returns null)', () => {
    const ns: NSVariant = { id: 5, values: [] };
    expect(matchVariants(ns, inventory, 0, 1)).toBeNull();
  });

  it('handles inventory rows with null size/color (no match)', () => {
    const inv: InventoryRow[] = [{ id: 'x', size_name: null, color_name: null }];
    const ns: NSVariant = { id: 6, values: ['Azul', 'P'] };
    expect(matchVariants(ns, inv, 0, 1)).toBeNull();
  });

  it('handles NS localized object values (e.g. {pt, en}) — exact match', () => {
    const ns: NSVariant = {
      id: 7,
      values: [{ pt: 'Vermelho', en: 'Red' }, { pt: 'M', en: 'M' }],
    };
    const res = matchVariants(ns, inventory, 0, 1);
    expect(res?.id).toBe('b');
  });

  it('handles NS localized object values with pt-BR key', () => {
    const ns: NSVariant = {
      id: 8,
      values: [{ 'pt-BR': 'Azul Marinho' }, { 'pt-BR': 'P' }],
    };
    const res = matchVariants(ns, inventory, 0, 1);
    expect(res?.id).toBe('a');
  });

  it('handles localized object values case-insensitive', () => {
    const ns: NSVariant = {
      id: 9,
      values: [{ pt: 'azul marinho' }, { pt: 'p' }],
    };
    const res = matchVariants(ns, inventory, 0, 1);
    expect(res?.id).toBe('a');
  });
});
