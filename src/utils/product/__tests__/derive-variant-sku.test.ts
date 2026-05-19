// src/utils/product/__tests__/derive-variant-sku.test.ts
import { describe, it, expect } from 'vitest';
import { deriveVariantSku } from '../derive-variant-sku';

describe('deriveVariantSku', () => {
  it('retorna null quando base é null', () => {
    expect(deriveVariantSku(null, 'P', 'Azul')).toBeNull();
  });

  it('retorna null quando base é string vazia', () => {
    expect(deriveVariantSku('', 'P', 'Azul')).toBeNull();
  });

  it('retorna null quando base é undefined', () => {
    expect(deriveVariantSku(undefined, 'P', 'Azul')).toBeNull();
  });

  it('concatena base + size + color com normalização', () => {
    expect(deriveVariantSku('CAM-001', 'P', 'Azul Marinho')).toBe('CAM-001-P-AZUL-MARINHO');
  });

  it('remove acentos da entrada', () => {
    expect(deriveVariantSku('camiseta', 'M', 'cinza-açaí')).toBe('CAMISETA-M-CINZA-ACAI');
  });

  it('normaliza espaços e símbolos para hífen', () => {
    expect(deriveVariantSku('cam 001', 'M', 'preto')).toBe('CAM-001-M-PRETO');
  });

  it('retorna apenas base normalizada quando size e color são null', () => {
    expect(deriveVariantSku('CAM-001', null, null)).toBe('CAM-001');
  });

  it('ignora partes null mantendo o restante', () => {
    expect(deriveVariantSku('CAM-001', null, 'Azul')).toBe('CAM-001-AZUL');
    expect(deriveVariantSku('CAM-001', 'P', null)).toBe('CAM-001-P');
  });

  it('retorna null quando base normaliza para vazio (só símbolos)', () => {
    expect(deriveVariantSku('###', 'P', 'Azul')).toBeNull();
    expect(deriveVariantSku('---', 'P', 'Azul')).toBeNull();
  });

  it('descarta size/color que normalizam para vazio sem hífen pendurado', () => {
    expect(deriveVariantSku('CAM-001', 'P', '###')).toBe('CAM-001-P');
    expect(deriveVariantSku('CAM-001', '---', 'Azul')).toBe('CAM-001-AZUL');
  });

  it('lida com emoji/unicode astral sem quebrar', () => {
    // Emojis são removidos pelo replace de não-alfanumérico; resta a parte válida
    expect(deriveVariantSku('CAM😀-001', 'P', 'Azul')).toBe('CAM-001-P-AZUL');
  });

  it('aceita base que já está em maiúsculas e sem mudar', () => {
    expect(deriveVariantSku('SKU123', 'G', 'VERDE')).toBe('SKU123-G-VERDE');
  });
});
