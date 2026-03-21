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

// Tolerance in cm — measurements within this distance of a range boundary
// still count as a partial match (0.5 points instead of 1)
const TOLERANCE_CM = 3;

// --- Pure calculation function (exported for testing) ---

// Fit status semantics:
// ok = within range
// tight = measurement below range min (user is smaller than garment expects)
// loose = measurement above range max (user is larger than garment expects)
// no-data = missing measurement or missing range
function evaluateMeasurement(
  userValue: number | null | undefined,
  min: number | undefined,
  max: number | undefined
): { fit: FitStatus; score: number } {
  if (userValue == null) return { fit: 'no-data', score: 0 };
  if (min == null || max == null) return { fit: 'no-data', score: 0 };

  if (userValue >= min && userValue <= max) {
    return { fit: 'ok', score: 1 };
  }

  if (userValue < min) {
    // Within tolerance? Partial match
    const distance = min - userValue;
    return { fit: 'tight', score: distance <= TOLERANCE_CM ? 0.5 : 0 };
  }

  // userValue > max
  const distance = userValue - max;
  return { fit: 'loose', score: distance <= TOLERANCE_CM ? 0.5 : 0 };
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

  // No offset applied — measurements are used as-is
  // Preference only affects tiebreaker (justo→smaller, folgado→larger)
  const fitDetails: FitDetail[] = sizeTable.map((sizeData) => {
    const bust = evaluateMeasurement(busto_cm, sizeData.bust_min, sizeData.bust_max);
    const waist = evaluateMeasurement(cintura_cm, sizeData.waist_min, sizeData.waist_max);
    const hips = evaluateMeasurement(quadril_cm, sizeData.hips_min, sizeData.hips_max);

    const score = bust.score + waist.score + hips.score;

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

  // Always recommend something if there are numeric ranges,
  // even with low score — the user can see the compatibility percentage
  if (maxScore === 0) {
    // All scores are 0 — pick by preference direction
    // justo → first (smallest), folgado → last (largest)
    const fallback = preference === 'justo'
      ? fitDetails[0]
      : fitDetails[fitDetails.length - 1];
    return {
      recommendedSize: fallback.size,
      fitDetails,
      hasUserMeasurements,
      needsMeasurements,
    };
  }

  const bestSizes = fitDetails.filter((d) => d.score === maxScore);

  // Tiebreaker: justo → first (smaller), regular/folgado → last (larger)
  const bestMatch =
    preference === 'justo'
      ? bestSizes[0]
      : bestSizes[bestSizes.length - 1];

  // Justo/Folgado: shift one size down/up from best match if the adjacent
  // size meets the minimum score threshold.
  // Folgado is forgiving (score > 0): loose clothing still works even with partial fit.
  // Justo is strict (score >= 1.5): tight clothing that doesn't fit is unwearable,
  // so we require at least one full match + one tolerance match.
  let recommended = bestMatch;
  const bestIndex = fitDetails.findIndex((d) => d.size === bestMatch.size);

  if (preference === 'folgado' && bestIndex < fitDetails.length - 1) {
    const nextUp = fitDetails[bestIndex + 1];
    if (nextUp.score > 0) {
      recommended = nextUp;
    }
  } else if (preference === 'justo' && bestIndex > 0) {
    const nextDown = fitDetails[bestIndex - 1];
    if (nextDown.score >= 1.5) {
      recommended = nextDown;
    }
  }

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
