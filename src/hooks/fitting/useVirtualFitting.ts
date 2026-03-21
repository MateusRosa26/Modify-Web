import type { SizeData } from '@lib/size-tables';

// --- Types ---

export type FitPreference = 'justo' | 'regular' | 'folgado';

export interface UserMeasurements {
  busto_cm?: number | null;
  cintura_cm?: number | null;
  quadril_cm?: number | null;
}

type FitStatus = 'ok' | 'tight' | 'loose' | 'no-data';

export interface FitDetail {
  size: string;
  score: number;
  bustFit: FitStatus;
  waistFit: FitStatus;
  hipsFit: FitStatus;
}

export interface FitResult {
  recommendedSize: string | null;
  fitDetails: FitDetail[];
  hasUserMeasurements: boolean;
  needsMeasurements: string[];
}

// --- Offset per fit preference ---

const FIT_OFFSET: Record<FitPreference, number> = {
  justo: 0,
  regular: 1,
  folgado: 2,
};

// --- Pure calculation function (exported for testing) ---

// Fit status semantics (from garment's perspective):
// tight = user measurement below garment range — garment may feel loose
// loose = user measurement above garment range — garment may feel tight
function evaluateMeasurement(
  userValue: number | null | undefined,
  min: number | undefined,
  max: number | undefined
): { fit: FitStatus; matches: boolean } {
  if (userValue == null) return { fit: 'no-data', matches: false };
  if (min == null || max == null) return { fit: 'no-data', matches: false };
  if (userValue < min) return { fit: 'tight', matches: false };
  if (userValue > max) return { fit: 'loose', matches: false };
  return { fit: 'ok', matches: true };
}

export function calculateFitRecommendation(
  measurements: UserMeasurements,
  sizeTable: SizeData[],
  preference: FitPreference
): FitResult {
  const { busto_cm, cintura_cm, quadril_cm } = measurements;

  const hasUserMeasurements = !!(busto_cm || cintura_cm || quadril_cm);

  const needsMeasurements: string[] = [];
  if (!busto_cm) needsMeasurements.push('busto_cm');
  if (!cintura_cm) needsMeasurements.push('cintura_cm');
  if (!quadril_cm) needsMeasurements.push('quadril_cm');

  if (!hasUserMeasurements || sizeTable.length === 0) {
    return {
      recommendedSize: null,
      fitDetails: [],
      hasUserMeasurements,
      needsMeasurements,
    };
  }

  // Apply fit offset to user measurements (simulates larger body → tends toward bigger size)
  const offset = FIT_OFFSET[preference];
  const adjustedBusto = busto_cm ? busto_cm + offset : null;
  const adjustedCintura = cintura_cm ? cintura_cm + offset : null;
  const adjustedQuadril = quadril_cm ? quadril_cm + offset : null;

  const fitDetails: FitDetail[] = sizeTable.map((sizeData) => {
    const bust = evaluateMeasurement(adjustedBusto, sizeData.bust_min, sizeData.bust_max);
    const waist = evaluateMeasurement(adjustedCintura, sizeData.waist_min, sizeData.waist_max);
    const hips = evaluateMeasurement(adjustedQuadril, sizeData.hips_min, sizeData.hips_max);

    const score = [bust, waist, hips].filter((m) => m.matches).length;

    return {
      size: sizeData.size,
      score,
      bustFit: bust.fit,
      waistFit: waist.fit,
      hipsFit: hips.fit,
    };
  });

  const hasNumericRanges = sizeTable.some(
    (s) => s.bust_min != null || s.waist_min != null || s.hips_min != null
  );

  if (!hasNumericRanges) {
    return { recommendedSize: null, fitDetails, hasUserMeasurements, needsMeasurements };
  }

  const maxScore = Math.max(...fitDetails.map((d) => d.score));

  if (maxScore === 0) {
    return { recommendedSize: null, fitDetails, hasUserMeasurements, needsMeasurements };
  }

  const bestSizes = fitDetails.filter((d) => d.score === maxScore);

  // Tiebreaker: justo → first (smaller), regular/folgado → last (larger)
  const recommended =
    preference === 'justo'
      ? bestSizes[0]
      : bestSizes[bestSizes.length - 1];

  return {
    recommendedSize: recommended.size,
    fitDetails,
    hasUserMeasurements,
    needsMeasurements,
  };
}

// --- React Hook (thin wrapper, no memoization — computation is cheap) ---

export function useVirtualFitting(
  measurements: UserMeasurements,
  sizeTable: SizeData[],
  preference: FitPreference
): FitResult {
  return calculateFitRecommendation(measurements, sizeTable, preference);
}
