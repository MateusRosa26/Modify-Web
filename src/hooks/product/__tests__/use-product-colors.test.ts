import { describe, it, expect } from 'vitest';
import type { ColorOption } from '../use-product-colors';

describe('ColorOption interface', () => {
  it('has colorGroup field', () => {
    const color: ColorOption = {
      id: '1',
      name: 'azul',
      displayName: 'Azul',
      hexCode: '#0066CC',
      category: 'standard',
      isCustom: false,
      isAvailable: true,
      sortOrder: 2,
      colorGroup: 'azul',
    };
    expect(color.colorGroup).toBe('azul');
  });
});
