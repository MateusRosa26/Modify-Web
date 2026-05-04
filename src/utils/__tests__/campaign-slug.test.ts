import { describe, it, expect } from 'vitest';
import { slugifyCampaign, isReservedSlug, RESERVED_SLUGS } from '../campaign-slug';

describe('slugifyCampaign', () => {
  it('lowercases and replaces spaces with hyphens', () => {
    expect(slugifyCampaign('Dia das Mães')).toBe('dia-das-maes');
  });

  it('strips accents via NFD normalization', () => {
    expect(slugifyCampaign('Coleção Verão')).toBe('colecao-verao');
  });

  it('removes non-alphanumeric except hyphens', () => {
    expect(slugifyCampaign('50% OFF! @ liquidação')).toBe('50-off-liquidacao');
  });

  it('collapses multiple hyphens', () => {
    expect(slugifyCampaign('Dia   das    Mães')).toBe('dia-das-maes');
  });

  it('trims leading/trailing hyphens', () => {
    expect(slugifyCampaign('---test---')).toBe('test');
  });

  it('returns empty string for empty input', () => {
    expect(slugifyCampaign('')).toBe('');
    expect(slugifyCampaign('   ')).toBe('');
  });
});

describe('isReservedSlug', () => {
  it('returns true for reserved slugs', () => {
    for (const reserved of RESERVED_SLUGS) {
      expect(isReservedSlug(reserved)).toBe(true);
    }
  });

  it('returns false for non-reserved slugs', () => {
    expect(isReservedSlug('dia-das-maes')).toBe(false);
    expect(isReservedSlug('black-friday')).toBe(false);
  });

  it('is case-insensitive', () => {
    expect(isReservedSlug('ADMIN')).toBe(true);
    expect(isReservedSlug('Admin')).toBe(true);
  });
});
