/**
 * Testes unitários para funções puras de cotação de frete.
 * Cobre: isRetryableError, extractCompanyName, parseQuoteOption, mapMeQuoteToShippingOptions
 */
import { describe, it, expect } from 'vitest';
import {
  isRetryableError,
  extractCompanyName,
  parseQuoteOption,
  mapMeQuoteToShippingOptions,
} from '../useShippingCalculation';

// ─── isRetryableError ───────────────────────────────────────────────────────

describe('isRetryableError', () => {
  it('retorna false para status 4xx (400–499)', () => {
    expect(isRetryableError(undefined, 400)).toBe(false);
    expect(isRetryableError(undefined, 401)).toBe(false);
    expect(isRetryableError(undefined, 403)).toBe(false);
    expect(isRetryableError(undefined, 404)).toBe(false);
    expect(isRetryableError(undefined, 422)).toBe(false);
    expect(isRetryableError(undefined, 499)).toBe(false);
  });

  it('retorna true para status 5xx', () => {
    expect(isRetryableError(undefined, 500)).toBe(true);
    expect(isRetryableError(undefined, 502)).toBe(true);
    expect(isRetryableError(undefined, 503)).toBe(true);
  });

  it('retorna true quando status é undefined (falha de rede)', () => {
    expect(isRetryableError(undefined, undefined)).toBe(true);
  });

  it('detecta mensagens de erro 4xx no texto', () => {
    expect(isRetryableError('404 Not Found', undefined)).toBe(false);
    expect(isRetryableError('not found', undefined)).toBe(false);
    expect(isRetryableError('400 Bad Request', undefined)).toBe(false);
    expect(isRetryableError('Missing required fields', undefined)).toBe(false);
    expect(isRetryableError('Invalid CEP format', undefined)).toBe(false);
    expect(isRetryableError('401 Unauthorized', undefined)).toBe(false);
    expect(isRetryableError('403 Forbidden', undefined)).toBe(false);
  });

  it('retorna true para mensagens genéricas de erro', () => {
    expect(isRetryableError('Connection refused', undefined)).toBe(true);
    expect(isRetryableError('timeout', undefined)).toBe(true);
    expect(isRetryableError('ECONNRESET', undefined)).toBe(true);
  });

  it('status 4xx tem prioridade sobre mensagem (bloqueia retry)', () => {
    // status 400 → false, mesmo com mensagem retryable
    expect(isRetryableError('timeout', 400)).toBe(false);
  });

  it('mensagem 4xx bloqueia retry mesmo com status 5xx (defense in depth)', () => {
    // Se a mensagem indica erro do cliente, não retenta mesmo com status 5xx
    expect(isRetryableError('not found', 500)).toBe(false);
  });
});

// ─── extractCompanyName ─────────────────────────────────────────────────────

describe('extractCompanyName', () => {
  it('retorna string diretamente', () => {
    expect(extractCompanyName('Correios')).toBe('Correios');
    expect(extractCompanyName('')).toBe('');
  });

  it('extrai name de objeto { name: string }', () => {
    expect(extractCompanyName({ name: 'Jadlog' })).toBe('Jadlog');
  });

  it('retorna string vazia para objeto sem name', () => {
    expect(extractCompanyName({ id: 1 })).toBe('');
    expect(extractCompanyName({})).toBe('');
  });

  it('retorna string vazia para null/undefined/number', () => {
    expect(extractCompanyName(null)).toBe('');
    expect(extractCompanyName(undefined)).toBe('');
    expect(extractCompanyName(42)).toBe('');
  });

  it('retorna string vazia para objeto com name undefined', () => {
    expect(extractCompanyName({ name: undefined })).toBe('');
  });
});

// ─── parseQuoteOption ───────────────────────────────────────────────────────

// Tipo parcial para simular respostas incompletas da API (testes de edge case)
type PartialQuoteOption = Partial<{ id: number | null; service_id: number | null; name: string; company: string | { name: string; id?: number; picture?: string }; price: number | string; delivery_time: number }>;

/** Helper para cast seguro — evita `as any` nos testes */
const asQuoteOption = (partial: PartialQuoteOption) =>
  partial as Parameters<typeof parseQuoteOption>[0];

describe('parseQuoteOption', () => {
  it('retorna null para option undefined', () => {
    expect(parseQuoteOption(undefined, 'Fallback')).toBeNull();
  });

  it('retorna null quando id e service_id são ambos undefined', () => {
    expect(parseQuoteOption(asQuoteOption({ name: 'Test', company: 'X', price: 10, delivery_time: 3 }), 'Fallback')).toBeNull();
  });

  it('retorna null quando id e service_id são ambos null', () => {
    expect(parseQuoteOption(asQuoteOption({ id: null, service_id: null, name: 'Test', company: 'X', price: 10, delivery_time: 3 }), 'Fallback')).toBeNull();
  });

  it('usa id quando disponível', () => {
    const result = parseQuoteOption(asQuoteOption({ id: 1, name: 'PAC', company: 'Correios', price: 15.5, delivery_time: 7 }), 'Fallback');
    expect(result).toEqual({
      id: '1',
      name: 'PAC',
      price: 15.5,
      estimatedDays: 7,
      company: 'Correios',
    });
  });

  it('usa service_id como fallback quando id é undefined', () => {
    const result = parseQuoteOption(asQuoteOption({ service_id: 42, name: 'SEDEX', company: 'Correios', price: 25, delivery_time: 2 }), 'Fallback');
    expect(result!.id).toBe('42');
  });

  it('usa id: 0 (zero é válido, não é null)', () => {
    const result = parseQuoteOption(asQuoteOption({ id: 0, name: 'Test', company: 'X', price: 10, delivery_time: 3 }), 'Fallback');
    expect(result!.id).toBe('0');
  });

  it('usa fallbackName quando name é undefined', () => {
    const result = parseQuoteOption(asQuoteOption({ id: 5, company: 'X', price: 10, delivery_time: 3 }), 'Entrega econômica');
    expect(result!.name).toBe('Entrega econômica');
  });

  it('converte price string para number (API retorna string)', () => {
    const result = parseQuoteOption(asQuoteOption({ id: 1, name: 'PAC', company: 'X', price: '15.50', delivery_time: 3 }), 'Fallback');
    expect(result!.price).toBe(15.5);
  });

  it('retorna price 0 quando price é undefined', () => {
    const result = parseQuoteOption(asQuoteOption({ id: 1, name: 'PAC', company: 'X', delivery_time: 3 }), 'Fallback');
    expect(result!.price).toBe(0);
  });

  it('extrai company de objeto { name }', () => {
    const result = parseQuoteOption(asQuoteOption({ id: 1, name: 'PAC', company: { name: 'Jadlog' }, price: 10, delivery_time: 3 }), 'Fallback');
    expect(result!.company).toBe('Jadlog');
  });
});

// ─── mapMeQuoteToShippingOptions ────────────────────────────────────────────

describe('mapMeQuoteToShippingOptions', () => {
  it('retorna [] para null/undefined/non-object', () => {
    expect(mapMeQuoteToShippingOptions(null)).toEqual([]);
    expect(mapMeQuoteToShippingOptions(undefined)).toEqual([]);
    expect(mapMeQuoteToShippingOptions('')).toEqual([]);
    expect(mapMeQuoteToShippingOptions(42)).toEqual([]);
  });

  it('retorna [] para objeto vazio', () => {
    expect(mapMeQuoteToShippingOptions({})).toEqual([]);
  });

  it('retorna apenas cheapest quando fastest é o mesmo id', () => {
    const data = {
      cheapest: { id: 1, name: 'PAC', company: 'Correios', price: '15.00', delivery_time: 7 },
      fastest: { id: 1, name: 'PAC', company: 'Correios', price: '15.00', delivery_time: 7 },
    };
    const result = mapMeQuoteToShippingOptions(data);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('1');
  });

  it('retorna 2 opções quando cheapest e fastest são diferentes', () => {
    const data = {
      cheapest: { id: 1, name: 'PAC', company: 'Correios', price: '15.00', delivery_time: 7 },
      fastest: { id: 2, name: 'SEDEX', company: 'Correios', price: '30.00', delivery_time: 2 },
    };
    const result = mapMeQuoteToShippingOptions(data);
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('PAC');
    expect(result[1].name).toBe('SEDEX');
  });

  it('retorna apenas cheapest quando fastest é undefined', () => {
    const data = {
      cheapest: { id: 1, name: 'PAC', company: 'Correios', price: 15, delivery_time: 7 },
    };
    const result = mapMeQuoteToShippingOptions(data);
    expect(result).toHaveLength(1);
  });

  it('retorna apenas fastest quando cheapest é undefined', () => {
    const data = {
      fastest: { id: 2, name: 'SEDEX', company: 'Correios', price: 30, delivery_time: 2 },
    };
    const result = mapMeQuoteToShippingOptions(data);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('SEDEX');
  });

  it('ignora opções com id e service_id ambos undefined (bug fix)', () => {
    const data = {
      cheapest: { name: 'PAC', company: 'Correios', price: 15, delivery_time: 7 },
      fastest: { id: 2, name: 'SEDEX', company: 'Correios', price: 30, delivery_time: 2 },
    };
    const result = mapMeQuoteToShippingOptions(data);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('SEDEX');
  });

  it('nunca gera id "undefined" ou "null" (bug fix crítico)', () => {
    const cases = [
      { cheapest: { name: 'X', company: 'Y', price: 10, delivery_time: 3 } },
      { cheapest: { id: null, service_id: null, name: 'X', company: 'Y', price: 10, delivery_time: 3 } },
      { fastest: { name: 'X', company: 'Y', price: 10, delivery_time: 3 } },
    ];
    for (const data of cases) {
      const result = mapMeQuoteToShippingOptions(data);
      for (const option of result) {
        expect(option.id).not.toBe('undefined');
        expect(option.id).not.toBe('null');
      }
    }
  });

  it('converte preços string para number corretamente', () => {
    const data = {
      cheapest: { id: 1, name: 'PAC', company: 'Correios', price: '37.79', delivery_time: 7 },
    };
    const result = mapMeQuoteToShippingOptions(data);
    expect(result[0].price).toBe(37.79);
    expect(typeof result[0].price).toBe('number');
  });

  it('lida com company como objeto { name } da API', () => {
    const data = {
      cheapest: { id: 1, name: 'PAC', company: { name: 'Correios', id: 1, picture: 'url' }, price: 15, delivery_time: 7 },
    };
    const result = mapMeQuoteToShippingOptions(data);
    expect(result[0].company).toBe('Correios');
  });
});

// ─── Consistência de peso (documentação) ────────────────────────────────────

describe('Consistência de peso (regra: banco=gramas, API=kg)', () => {
  it('conversão gramas → kg: sempre dividir por 1000', () => {
    // Simula a lógica que DEVE existir em todos os pontos do sistema
    const convertWeightToKg = (weightInGrams: number) => weightInGrams / 1000;

    // Produto leve: 300g → 0.3 kg
    expect(convertWeightToKg(300)).toBeCloseTo(0.3);
    // Produto médio: 1500g → 1.5 kg (NÃO deve ser tratado como "já em kg")
    expect(convertWeightToKg(1500)).toBeCloseTo(1.5);
    // Produto pesado: 5000g → 5.0 kg
    expect(convertWeightToKg(5000)).toBeCloseTo(5.0);
    // Produto muito leve: 50g → 0.05 kg
    expect(convertWeightToKg(50)).toBeCloseTo(0.05);
  });

  it('peso > 1000g NÃO significa "já está em kg" (bug corrigido)', () => {
    // O bug antigo fazia: rawWeight > 1000 ? rawWeight : rawWeight / 1000
    // Isso transformava 1500g em 1500 kg (ERRADO!)
    const buggyConvert = (w: number) => (w > 1000 ? w : w / 1000);
    const correctConvert = (w: number) => w / 1000;

    // 1500g: buggy retorna 1500 (kg!), correto retorna 1.5 kg
    expect(buggyConvert(1500)).toBe(1500); // ERRADO
    expect(correctConvert(1500)).toBeCloseTo(1.5); // CORRETO

    // 800g: ambos funcionam (não ativa a condição > 1000)
    expect(buggyConvert(800)).toBeCloseTo(0.8);
    expect(correctConvert(800)).toBeCloseTo(0.8);
  });

  it('peso total com múltiplas quantidades calcula corretamente', () => {
    const convertWeightToKg = (weightInGrams: number) => weightInGrams / 1000;

    // 3 camisetas de 300g cada = 0.9 kg
    const totalWeight = convertWeightToKg(300) * 3;
    expect(totalWeight).toBeCloseTo(0.9);

    // 2 jaquetas de 1500g cada = 3.0 kg (não 3000 kg!)
    const totalWeight2 = convertWeightToKg(1500) * 2;
    expect(totalWeight2).toBeCloseTo(3.0);
  });
});
