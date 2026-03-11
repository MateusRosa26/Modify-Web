import { describe, it, expect } from 'vitest';
import { getColorDisplayName, getColorHexByName } from '../colors';

describe('getColorDisplayName', () => {
  it('returns display name override for mostarda', () => {
    expect(getColorDisplayName('mostarda')).toBe('Amarelo');
  });

  it('converts hyphens to spaces', () => {
    expect(getColorDisplayName('azul-claro-bebe')).toBe('azul claro bebe');
  });

  it('returns empty string for undefined', () => {
    expect(getColorDisplayName(undefined)).toBe('');
  });
});

describe('getColorHexByName', () => {
  it('returns correct hex for new color: nude', () => {
    expect(getColorHexByName('nude').toLowerCase()).toBe('#e8c9a0');
  });

  it('returns correct hex for new color: dourado with correct value', () => {
    // Should return the new #C5A028, not the old #FFD700
    expect(getColorHexByName('dourado').toUpperCase()).toBe('#C5A028');
  });

  it('returns correct hex for bordo', () => {
    expect(getColorHexByName('bordô').toUpperCase()).toBe('#7D1128');
  });

  it('returns correct hex for caqui', () => {
    expect(getColorHexByName('cáqui').toUpperCase()).toBe('#C3B091');
  });

  it('returns fallback gray for unknown color', () => {
    expect(getColorHexByName('xyzunknown')).toBe('#808080');
  });
});
