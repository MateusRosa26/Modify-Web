import { describe, it, expect } from 'vitest';
import { calculateFitRecommendation } from '../useVirtualFitting';
import type { SizeData } from '@lib/size-tables';

// Fixture: standard size table (P, M, G) — ranges are 6cm wide, adjacent
const SIZE_TABLE: SizeData[] = [
  { size: 'P', measurements: '', bust_min: 80, bust_max: 86, waist_min: 64, waist_max: 70, hips_min: 88, hips_max: 94 },
  { size: 'M', measurements: '', bust_min: 86, bust_max: 92, waist_min: 70, waist_max: 76, hips_min: 94, hips_max: 100 },
  { size: 'G', measurements: '', bust_min: 92, bust_max: 98, waist_min: 76, waist_max: 82, hips_min: 100, hips_max: 106 },
];

describe('calculateFitRecommendation', () => {
  // --- Basic matching ---
  it('recommends M when measurements fall in M range (score 3)', () => {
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

  // --- Tolerance (within 3cm of range) ---
  it('gives partial score (0.5) when measurement is within 3cm of range', () => {
    // busto=79 is 1cm below P min (80) → within tolerance → 0.5
    const result = calculateFitRecommendation(
      { busto_cm: 79, cintura_cm: 66, quadril_cm: 90 },
      SIZE_TABLE,
      'justo'
    );
    expect(result.recommendedSize).toBe('P');
    const pDetail = result.fitDetails.find(d => d.size === 'P');
    expect(pDetail?.score).toBe(2.5); // bust=0.5 + waist=1 + hips=1
    expect(pDetail?.bustFit).toBe('tight');
  });

  it('gives 0 score when measurement is far outside range (>3cm)', () => {
    // busto=75 is 5cm below P min (80) → outside tolerance → 0
    const result = calculateFitRecommendation(
      { busto_cm: 75, cintura_cm: 66, quadril_cm: 90 },
      SIZE_TABLE,
      'justo'
    );
    const pDetail = result.fitDetails.find(d => d.size === 'P');
    expect(pDetail?.score).toBe(2); // bust=0 + waist=1 + hips=1
  });

  it('tolerance works on upper boundary too', () => {
    // busto=94 is 2cm above M max (92) → within tolerance → 0.5
    const result = calculateFitRecommendation(
      { busto_cm: 94, cintura_cm: 73, quadril_cm: 97 },
      SIZE_TABLE,
      'justo'
    );
    const mDetail = result.fitDetails.find(d => d.size === 'M');
    expect(mDetail?.bustFit).toBe('loose');
    expect(mDetail?.score).toBe(2.5); // bust=0.5 + waist=1 + hips=1
  });

  // --- Preference behavior ---
  it('justo and regular recommend the best match (M)', () => {
    const justo = calculateFitRecommendation(
      { busto_cm: 88, cintura_cm: 72, quadril_cm: 96 },
      SIZE_TABLE,
      'justo'
    );
    const regular = calculateFitRecommendation(
      { busto_cm: 88, cintura_cm: 72, quadril_cm: 96 },
      SIZE_TABLE,
      'regular'
    );
    expect(justo.recommendedSize).toBe('M');
    expect(regular.recommendedSize).toBe('M');
  });

  it('folgado recommends one size UP from the best match', () => {
    // Best match is M (score 3), folgado bumps to G for extra room
    const result = calculateFitRecommendation(
      { busto_cm: 88, cintura_cm: 72, quadril_cm: 96 },
      SIZE_TABLE,
      'folgado'
    );
    expect(result.recommendedSize).toBe('G');
  });

  it('folgado stays at largest size when best match is already the largest', () => {
    // Best match is G — can't go higher
    const result = calculateFitRecommendation(
      { busto_cm: 95, cintura_cm: 79, quadril_cm: 103 },
      SIZE_TABLE,
      'folgado'
    );
    expect(result.recommendedSize).toBe('G');
  });

  // --- Tiebreaker ---
  it('tiebreak justo: picks smaller size when both match equally', () => {
    // Measurements at exact boundary between P and M — both score 3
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

  it('tiebreak regular: picks larger size when both match equally', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 86, cintura_cm: 70, quadril_cm: 94 },
      SIZE_TABLE,
      'regular'
    );
    expect(result.recommendedSize).toBe('M');
  });

  it('tiebreak folgado at boundary: picks size above the larger tie', () => {
    // P and M both score 3 at boundary, folgado tiebreaks to M, then bumps to G
    const result = calculateFitRecommendation(
      { busto_cm: 86, cintura_cm: 70, quadril_cm: 94 },
      SIZE_TABLE,
      'folgado'
    );
    expect(result.recommendedSize).toBe('G');
  });

  // --- Always recommends (even with low score) ---
  it('recommends closest size even when measurements are outside all ranges', () => {
    // busto=50 is far below everything, but algorithm still picks smallest
    const result = calculateFitRecommendation(
      { busto_cm: 50, cintura_cm: 40, quadril_cm: 55 },
      SIZE_TABLE,
      'regular'
    );
    // All scores are 0, fallback picks by preference direction
    expect(result.recommendedSize).not.toBeNull();
    expect(result.hasUserMeasurements).toBe(true);
  });

  it('far-outside with justo picks smallest, with folgado bumps up from largest fallback', () => {
    const justo = calculateFitRecommendation(
      { busto_cm: 50, cintura_cm: 40, quadril_cm: 55 },
      SIZE_TABLE,
      'justo'
    );
    const folgado = calculateFitRecommendation(
      { busto_cm: 50, cintura_cm: 40, quadril_cm: 55 },
      SIZE_TABLE,
      'folgado'
    );
    expect(justo.recommendedSize).toBe('P');
    // Folgado fallback picks largest (G), can't bump further → stays G
    expect(folgado.recommendedSize).toBe('G');
  });

  // --- Partial measurements ---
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

  // --- Edge cases ---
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

  // --- Fit status diagnostics ---
  it('marks tight/loose/ok correctly', () => {
    // busto=79 is 1cm below P min (80) → tight
    // cintura=66 is in P range (64-70) → ok
    // quadril=95 is 1cm above P max (94) → loose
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
