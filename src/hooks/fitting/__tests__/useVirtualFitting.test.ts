import { describe, it, expect } from 'vitest';
import { calculateFitRecommendation } from '../useVirtualFitting';
import type { SizeData } from '@lib/size-tables';

// Fixture: standard size table (P, M, G)
const SIZE_TABLE: SizeData[] = [
  { size: 'P', measurements: '', bust_min: 80, bust_max: 86, waist_min: 64, waist_max: 70, hips_min: 88, hips_max: 94 },
  { size: 'M', measurements: '', bust_min: 86, bust_max: 92, waist_min: 70, waist_max: 76, hips_min: 94, hips_max: 100 },
  { size: 'G', measurements: '', bust_min: 92, bust_max: 98, waist_min: 76, waist_max: 82, hips_min: 100, hips_max: 106 },
];

describe('calculateFitRecommendation', () => {
  it('recommends M when measurements fall in M range', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 88, cintura_cm: 72, quadril_cm: 96 },
      SIZE_TABLE,
      'justo'
    );
    expect(result.recommendedSize).toBe('M');
    expect(result.fitDetails.find(d => d.size === 'M')?.score).toBe(3);
  });

  it('recommends P when measurements fall in P range', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 82, cintura_cm: 66, quadril_cm: 90 },
      SIZE_TABLE,
      'justo'
    );
    expect(result.recommendedSize).toBe('P');
  });

  it('with folgado, user at upper boundary of M shifts to G', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 91, cintura_cm: 75, quadril_cm: 99 },
      SIZE_TABLE,
      'folgado'
    );
    expect(result.recommendedSize).toBe('G');
  });

  it('with justo, no offset applied — stays in original range', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 91, cintura_cm: 75, quadril_cm: 99 },
      SIZE_TABLE,
      'justo'
    );
    expect(result.recommendedSize).toBe('M');
  });

  it('tiebreak justo: picks smaller size when both match equally', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 86, cintura_cm: 70, quadril_cm: 94 },
      SIZE_TABLE,
      'justo'
    );
    expect(result.recommendedSize).toBe('P');
    const pScore = result.fitDetails.find(d => d.size === 'P')?.score;
    const mScore = result.fitDetails.find(d => d.size === 'M')?.score;
    expect(pScore).toBe(mScore);
  });

  it('tiebreak folgado: picks larger size', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 86, cintura_cm: 70, quadril_cm: 94 },
      SIZE_TABLE,
      'folgado'
    );
    expect(result.recommendedSize).toBe('M');
  });

  it('returns null when measurements are far outside all ranges', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 50, cintura_cm: 40, quadril_cm: 55 },
      SIZE_TABLE,
      'regular'
    );
    expect(result.recommendedSize).toBeNull();
    expect(result.hasUserMeasurements).toBe(true);
  });

  it('works with only bust measurement', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 88 },
      SIZE_TABLE,
      'regular'
    );
    expect(result.recommendedSize).toBe('M');
    expect(result.fitDetails.find(d => d.size === 'M')?.waistFit).toBe('no-data');
    expect(result.fitDetails.find(d => d.size === 'M')?.hipsFit).toBe('no-data');
    expect(result.needsMeasurements).toContain('cintura_cm');
    expect(result.needsMeasurements).toContain('quadril_cm');
  });

  it('returns null recommendation when no measurements provided', () => {
    const result = calculateFitRecommendation({}, SIZE_TABLE, 'regular');
    expect(result.recommendedSize).toBeNull();
    expect(result.hasUserMeasurements).toBe(false);
  });

  it('returns null recommendation when size table has no numeric ranges', () => {
    const noRanges: SizeData[] = [
      { size: 'P', measurements: 'Comprimento: 60cm' },
      { size: 'M', measurements: 'Comprimento: 65cm' },
    ];
    const result = calculateFitRecommendation(
      { busto_cm: 88, cintura_cm: 72, quadril_cm: 96 },
      noRanges,
      'regular'
    );
    expect(result.recommendedSize).toBeNull();
  });

  it('returns null recommendation for empty size table', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 88, cintura_cm: 72, quadril_cm: 96 },
      [],
      'regular'
    );
    expect(result.recommendedSize).toBeNull();
  });

  it('marks tight/loose/ok correctly', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 79, cintura_cm: 66, quadril_cm: 95 },
      SIZE_TABLE,
      'justo'
    );
    const pDetail = result.fitDetails.find(d => d.size === 'P');
    expect(pDetail?.bustFit).toBe('tight');
    expect(pDetail?.waistFit).toBe('ok');
    expect(pDetail?.hipsFit).toBe('loose');
  });

  it('hasUserMeasurements is true when at least one measurement provided', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 88 },
      SIZE_TABLE,
      'regular'
    );
    expect(result.hasUserMeasurements).toBe(true);
  });
});
