import { describe, it, expect } from 'vitest';
import {
  parseLegacyStreetAddress,
  resolveAddressNumber,
  resolveStreetAddress,
} from '../address-parser';

describe('parseLegacyStreetAddress', () => {
  it('separa "Rua X, 123" em rua e número', () => {
    expect(parseLegacyStreetAddress('Rua das Flores, 123')).toEqual({
      street: 'Rua das Flores',
      number: '123',
    });
  });

  it('aceita número alfanumérico (100A, 123-B)', () => {
    expect(parseLegacyStreetAddress('Av. Paulista, 1500A')).toEqual({
      street: 'Av. Paulista',
      number: '1500A',
    });
  });

  it('quando há 3+ partes, mantém número na 2ª e ignora resto (complemento já vive em address_line_2)', () => {
    expect(parseLegacyStreetAddress('Rua X, 100, Apto 5')).toEqual({
      street: 'Rua X',
      number: '100',
    });
  });

  it('retorna street sem mudança e number vazio quando não há vírgula', () => {
    expect(parseLegacyStreetAddress('Praça da Sé')).toEqual({
      street: 'Praça da Sé',
      number: '',
    });
  });

  it('lida com espaços extras em volta da vírgula', () => {
    expect(parseLegacyStreetAddress('Rua Y  ,   42  ')).toEqual({
      street: 'Rua Y',
      number: '42',
    });
  });

  it('retorna ambos vazios para input vazio/nullish', () => {
    expect(parseLegacyStreetAddress('')).toEqual({ street: '', number: '' });
    expect(parseLegacyStreetAddress(null)).toEqual({ street: '', number: '' });
    expect(parseLegacyStreetAddress(undefined)).toEqual({ street: '', number: '' });
  });

  it('quando 2ª parte não parece número (sem dígito), trata tudo como street', () => {
    expect(parseLegacyStreetAddress('Rua das Couves, Centro')).toEqual({
      street: 'Rua das Couves, Centro',
      number: '',
    });
  });

  it('quando 2ª parte tem dígito + texto, considera número (ex: "Lote 5")', () => {
    expect(parseLegacyStreetAddress('Quadra 3, Lote 5')).toEqual({
      street: 'Quadra 3',
      number: 'Lote 5',
    });
  });
});

describe('resolveAddressNumber', () => {
  it('prefere coluna number quando preenchida', () => {
    expect(resolveAddressNumber({ number: '42', street_address: 'Rua X, 99' })).toBe('42');
  });

  it('aceita "S/N" como número válido vindo da coluna', () => {
    expect(resolveAddressNumber({ number: 'S/N', street_address: 'Praça da Sé' })).toBe('S/N');
  });

  it('usa parser quando number é null e street_address tem vírgula', () => {
    expect(resolveAddressNumber({ number: null, street_address: 'Rua X, 99' })).toBe('99');
  });

  it('retorna "S/N" como último recurso (evita placeholder NUMERO do ME)', () => {
    expect(resolveAddressNumber({ number: null, street_address: 'Praça da Sé' })).toBe('S/N');
    expect(resolveAddressNumber({ number: '', street_address: '' })).toBe('S/N');
  });
});

describe('resolveStreetAddress', () => {
  it('retorna street_address original quando number está na coluna', () => {
    expect(resolveStreetAddress({ number: '42', street_address: 'Rua das Flores' })).toBe(
      'Rua das Flores'
    );
  });

  it('extrai street do parser quando number é null', () => {
    expect(resolveStreetAddress({ number: null, street_address: 'Rua X, 99' })).toBe('Rua X');
  });

  it('retorna string vazia para input nulo', () => {
    expect(resolveStreetAddress({ number: null, street_address: null })).toBe('');
  });
});
