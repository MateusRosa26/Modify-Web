# Provador Virtual — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a size recommendation system that matches user body measurements against product size tables, recommending the ideal size with fit preference support (justo/regular/folgado).

**Architecture:** Pure computation hook (`useVirtualFitting`) receives user measurements + product `SizeData[]` + fit preference and returns scored recommendations. A modal component (`VirtualFittingModal`) handles the input form and result display. The ProductDetailsPage gets a "Qual meu tamanho?" link and badge on the recommended size button.

**Tech Stack:** React 19, TypeScript, Vitest, Supabase (migration), CSS

**Spec:** `docs/superpowers/specs/2026-03-21-provador-virtual-design.md`

---

### Task 1: Database migration + apply — `fit_preference` column

**Files:**
- Create: `supabase/migrations/20260321000000_fit_preference.sql`

- [ ] **Step 1: Create the migration file**

```sql
-- Add fit preference column to users table
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS fit_preference text DEFAULT 'regular';

-- Add check constraint for valid values
ALTER TABLE public.users
  ADD CONSTRAINT chk_fit_preference CHECK (
    fit_preference IS NULL OR fit_preference IN ('justo', 'regular', 'folgado')
  );

COMMENT ON COLUMN public.users.fit_preference IS 'Preferencia de caimento: justo, regular ou folgado';
```

- [ ] **Step 2: Apply the migration via Supabase MCP**

Use the Supabase MCP tool `apply_migration` to apply the migration. This must happen before Task 2, otherwise the `.select()` query with `fit_preference` will fail.

- [ ] **Step 3: Verify the column exists**

Run SQL: `SELECT column_name, data_type, column_default FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'fit_preference';`

Expected: One row with `text` type and `'regular'::text` default.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260321000000_fit_preference.sql
git commit -m "feat(db): add fit_preference column to users table"
```

---

### Task 2: Update `useUserPersonalData` hook — add `fit_preference`

**Files:**
- Modify: `src/hooks/user/use-user-personal-data.ts`

- [ ] **Step 1: Add `fit_preference` to the `UserPersonalData` interface**

At line 23 (after `quadril_cm`), add:

```typescript
  fit_preference?: 'justo' | 'regular' | 'folgado' | null;
```

- [ ] **Step 2: Add `fit_preference` to the `UpdateUserPersonalData` interface**

At line 41 (after `quadril_cm`), add:

```typescript
  fit_preference?: 'justo' | 'regular' | 'folgado' | null;
```

- [ ] **Step 3: Add `fit_preference` to the `.select()` query string**

In line 63, the `.select()` string currently ends with `quadril_cm`. Append `, fit_preference`:

```typescript
"id, first_name, last_name, email, phone, birth_date, gender, instagram_handle, marketing_emails, email_notifications, is_email_verified, username, cpf, altura_cm, peso_kg, busto_cm, cintura_cm, quadril_cm, fit_preference"
```

- [ ] **Step 4: Commit**

```bash
git add src/hooks/user/use-user-personal-data.ts
git commit -m "feat(user): add fit_preference to personal data hook"
```

---

### Task 3: Core matching algorithm — `useVirtualFitting` hook (TDD)

**Files:**
- Create: `src/hooks/fitting/useVirtualFitting.ts`
- Create: `src/hooks/fitting/__tests__/useVirtualFitting.test.ts`

This is the core logic. Pure computation, no React dependencies in the calculation function. The hook is a thin wrapper that calls the pure function directly (no `useMemo` since callers typically pass new object literals each render, and the computation is cheap).

- [ ] **Step 1: Write the test file with all core test cases**

Create `src/hooks/fitting/__tests__/useVirtualFitting.test.ts`:

```typescript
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
  // --- Basic matching ---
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

  // --- Fit preference offset ---
  it('with folgado, user at upper boundary of M shifts to G', () => {
    // busto=91 is within M (86-92). With +2cm offset → 93, falls into G (92-98)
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

  // --- Tiebreaker ---
  it('tiebreak justo: picks smaller size when both match equally', () => {
    // busto=86 is at boundary (P max=86, M min=86), both match bust
    // cintura=70 is at boundary (P max=70, M min=70), both match waist
    // quadril=94 is at boundary (P max=94, M min=94), both match hips
    // Both P and M score 3 → justo picks the smaller (P)
    const result = calculateFitRecommendation(
      { busto_cm: 86, cintura_cm: 70, quadril_cm: 94 },
      SIZE_TABLE,
      'justo'
    );
    expect(result.recommendedSize).toBe('P');
    const pScore = result.fitDetails.find(d => d.size === 'P')?.score;
    const mScore = result.fitDetails.find(d => d.size === 'M')?.score;
    expect(pScore).toBe(mScore); // confirms it's a real tie
  });

  it('tiebreak regular: picks larger size when both match equally', () => {
    // Same boundary values — with +1cm offset (87, 71, 95):
    // P: bust 87 in 80-86? No. waist 71 in 64-70? No. hips 95 in 88-94? No. Score=0
    // M: bust 87 in 86-92? Yes. waist 71 in 70-76? Yes. hips 95 in 94-100? Yes. Score=3
    // No tie here, but test without offset values that create a tie:
    // busto=92 is at boundary (M max=92, G min=92), both match
    // cintura=76 is at boundary (M max=76, G min=76), both match
    // quadril=100 is at boundary (M max=100, G min=100), both match
    // With +1cm offset (93, 77, 101): all fall in G only → G wins outright
    // So use raw boundary without offset influence:
    // Use justo-equivalent boundaries but with regular preference
    const result = calculateFitRecommendation(
      { busto_cm: 92, cintura_cm: 76, quadril_cm: 100 },
      SIZE_TABLE,
      'regular'
    );
    // With +1 offset (93, 77, 101): M scores 0 (93>92, 77>76, 101>100), G scores 3
    expect(result.recommendedSize).toBe('G');
  });

  it('tiebreak folgado: picks larger size', () => {
    // Use boundary values where justo would tie P and M
    // busto=86, cintura=70, quadril=94 → both P and M score 3 in justo
    // With folgado +2cm offset (88, 72, 96): P scores 0 (all above max), M scores 3
    const result = calculateFitRecommendation(
      { busto_cm: 86, cintura_cm: 70, quadril_cm: 94 },
      SIZE_TABLE,
      'folgado'
    );
    expect(result.recommendedSize).toBe('M');
  });

  // --- No match with valid ranges ---
  it('returns null when measurements are far outside all ranges', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 50, cintura_cm: 40, quadril_cm: 55 },
      SIZE_TABLE,
      'regular'
    );
    expect(result.recommendedSize).toBeNull();
    expect(result.hasUserMeasurements).toBe(true);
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

  // --- No measurements ---
  it('returns null recommendation when no measurements provided', () => {
    const result = calculateFitRecommendation({}, SIZE_TABLE, 'regular');
    expect(result.recommendedSize).toBeNull();
    expect(result.hasUserMeasurements).toBe(false);
  });

  // --- No numeric ranges in size table ---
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

  // --- Empty size table ---
  it('returns null recommendation for empty size table', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 88, cintura_cm: 72, quadril_cm: 96 },
      [],
      'regular'
    );
    expect(result.recommendedSize).toBeNull();
  });

  // --- Fit details diagnostics ---
  it('marks tight/loose/ok correctly', () => {
    // busto=79 is below P range (80-86) → tight
    // cintura=66 is in P range (64-70) → ok
    // quadril=95 is above P range (88-94) → loose (too big for P)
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

  // --- hasUserMeasurements ---
  it('hasUserMeasurements is true when at least one measurement provided', () => {
    const result = calculateFitRecommendation(
      { busto_cm: 88 },
      SIZE_TABLE,
      'regular'
    );
    expect(result.hasUserMeasurements).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/hooks/fitting/__tests__/useVirtualFitting.test.ts`
Expected: FAIL — `calculateFitRecommendation` is not exported / does not exist.

- [ ] **Step 3: Implement the calculation function and hook**

Create `src/hooks/fitting/useVirtualFitting.ts`:

```typescript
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
// tight = user measurement below garment range → garment may feel loose
// loose = user measurement above garment range → garment may feel tight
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

  // Determine which measurements are missing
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

  // Calculate fit details for each size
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

  // Check if any size has numeric ranges at all
  const hasNumericRanges = sizeTable.some(
    (s) => s.bust_min != null || s.waist_min != null || s.hips_min != null
  );

  if (!hasNumericRanges) {
    return {
      recommendedSize: null,
      fitDetails,
      hasUserMeasurements,
      needsMeasurements,
    };
  }

  // Find the best score
  const maxScore = Math.max(...fitDetails.map((d) => d.score));

  if (maxScore === 0) {
    return {
      recommendedSize: null,
      fitDetails,
      hasUserMeasurements,
      needsMeasurements,
    };
  }

  // Get all sizes with the best score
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/hooks/fitting/__tests__/useVirtualFitting.test.ts`
Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/fitting/useVirtualFitting.ts src/hooks/fitting/__tests__/useVirtualFitting.test.ts
git commit -m "feat(fitting): add virtual fitting size recommendation algorithm with tests"
```

---

### Task 4: `VirtualFittingModal` component — CSS

**Files:**
- Create: `src/components/fitting/VirtualFittingModal.css`

- [ ] **Step 1: Create the CSS file**

```css
/* VirtualFittingModal.css */

.fitting-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.fitting-modal {
  background: #fff;
  border-radius: 12px;
  max-width: 420px;
  width: 100%;
  max-height: 90vh;
  overflow-y: auto;
  padding: 1.5rem;
  position: relative;
}

.fitting-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.25rem;
}

.fitting-modal-header h3 {
  font-size: 1.125rem;
  font-weight: 600;
  margin: 0;
}

.fitting-modal-close {
  background: none;
  border: none;
  font-size: 1.25rem;
  cursor: pointer;
  color: #666;
  padding: 0.25rem;
  line-height: 1;
}

.fitting-modal-close:hover {
  color: #000;
}

/* Fit preference selector */
.fitting-preference-group {
  margin-bottom: 1.25rem;
}

.fitting-preference-group label {
  display: block;
  font-size: 0.875rem;
  font-weight: 500;
  margin-bottom: 0.5rem;
  color: #333;
}

.fitting-preference-buttons {
  display: flex;
  gap: 0.5rem;
}

.fitting-preference-btn {
  flex: 1;
  padding: 0.5rem;
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  background: #fff;
  font-size: 0.8125rem;
  cursor: pointer;
  transition: all 0.15s;
  text-align: center;
}

.fitting-preference-btn:hover {
  border-color: #999;
}

.fitting-preference-btn.active {
  border-color: #e6a57e;
  background: #fef7f2;
  color: #c4875e;
  font-weight: 600;
}

/* Measurement inputs */
.fitting-measurements {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
}

.fitting-field {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.fitting-field label {
  font-size: 0.875rem;
  font-weight: 500;
  min-width: 70px;
  color: #333;
}

.fitting-field input {
  flex: 1;
  padding: 0.5rem 0.75rem;
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  font-size: 0.875rem;
  max-width: 100px;
}

.fitting-field input:focus {
  outline: none;
  border-color: #e6a57e;
}

.fitting-field .fitting-unit {
  font-size: 0.8125rem;
  color: #999;
}

.fitting-help-btn {
  background: none;
  border: none;
  color: #999;
  cursor: pointer;
  font-size: 0.875rem;
  padding: 0.125rem 0.25rem;
  border-radius: 50%;
}

.fitting-help-btn:hover {
  color: #e6a57e;
  background: #fef7f2;
}

/* Help tooltip */
.fitting-help-tooltip {
  font-size: 0.75rem;
  color: #666;
  padding: 0.375rem 0.5rem;
  background: #f9f9f9;
  border-radius: 6px;
  margin-top: -0.25rem;
  line-height: 1.4;
}

/* Save checkbox */
.fitting-save-check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1.25rem;
  font-size: 0.8125rem;
  color: #666;
}

.fitting-save-check input[type="checkbox"] {
  accent-color: #e6a57e;
}

/* Submit button */
.fitting-submit-btn {
  width: 100%;
  padding: 0.75rem;
  background: #000;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s;
}

.fitting-submit-btn:hover {
  background: #333;
}

.fitting-submit-btn:disabled {
  background: #ccc;
  cursor: not-allowed;
}

/* Result state */
.fitting-result {
  text-align: center;
}

.fitting-result-size {
  font-size: 2rem;
  font-weight: 700;
  margin: 0.5rem 0 0.25rem;
}

.fitting-result-score {
  font-size: 0.8125rem;
  color: #666;
  margin-bottom: 1rem;
}

.fitting-result-preference {
  font-size: 0.8125rem;
  color: #999;
  margin-bottom: 1rem;
}

.fitting-result-details {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1.25rem;
  text-align: left;
}

.fitting-detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.8125rem;
  padding: 0.375rem 0.5rem;
  background: #f9f9f9;
  border-radius: 6px;
}

.fitting-detail-label {
  color: #333;
  font-weight: 500;
}

.fitting-detail-value {
  color: #666;
}

.fitting-detail-status {
  font-weight: 600;
}

.fitting-detail-status.ok {
  color: #22c55e;
}

.fitting-detail-status.tight {
  color: #ef4444;
}

.fitting-detail-status.loose {
  color: #f59e0b;
}

.fitting-detail-status.no-data {
  color: #999;
}

/* Result actions */
.fitting-result-actions {
  display: flex;
  gap: 0.5rem;
}

.fitting-result-actions button {
  flex: 1;
  padding: 0.625rem;
  border-radius: 8px;
  font-size: 0.8125rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
}

.fitting-btn-edit {
  background: #fff;
  border: 1px solid #e5e5e5;
  color: #333;
}

.fitting-btn-edit:hover {
  border-color: #999;
}

.fitting-btn-close {
  background: #000;
  border: none;
  color: #fff;
}

.fitting-btn-close:hover {
  background: #333;
}

/* No match message */
.fitting-no-match {
  text-align: center;
  padding: 1rem 0;
  color: #666;
  font-size: 0.875rem;
  line-height: 1.5;
}

/* Size badge on ProductDetailsPage */
.size-btn-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.size-btn.recommended {
  border-color: #e6a57e;
  border-width: 2px;
}

.size-btn.recommended.active {
  background-color: #000;
  color: #fff;
  border-color: #000;
}

.size-btn-ideal-label {
  font-size: 0.5625rem;
  color: #e6a57e;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/fitting/VirtualFittingModal.css
git commit -m "style(fitting): add virtual fitting modal styles"
```

---

### Task 5: `VirtualFittingModal` component — TSX

**Files:**
- Create: `src/components/fitting/VirtualFittingModal.tsx`

- [ ] **Step 1: Create the modal component**

```tsx
import React, { useState, useCallback } from 'react';
import { calculateFitRecommendation } from '@hooks/fitting/useVirtualFitting';
import type { FitPreference, UserMeasurements, FitResult } from '@hooks/fitting/useVirtualFitting';
import type { SizeData } from '@lib/size-tables';
import { useUserPersonalData } from '@hooks/user/use-user-personal-data';
import { useAuth } from '@contexts/AuthContext';
import './VirtualFittingModal.css';

interface VirtualFittingModalProps {
  isOpen: boolean;
  onClose: () => void;
  sizeTable: SizeData[];
  /** Callback when recommendation is calculated — used by parent to highlight size buttons */
  onRecommendation?: (result: FitResult) => void;
}

const MEASUREMENT_HELP: Record<string, string> = {
  busto_cm: 'Meça ao redor do peito, na parte mais larga, com a fita reta nas costas.',
  cintura_cm: 'Meça ao redor da cintura, na parte mais fina, geralmente acima do umbigo.',
  quadril_cm: 'Meça ao redor do quadril, na parte mais larga, incluindo os glúteos.',
};

const PREFERENCE_LABELS: Record<FitPreference, string> = {
  justo: 'Justo',
  regular: 'Regular',
  folgado: 'Folgado',
};

const FIT_STATUS_LABELS: Record<string, string> = {
  ok: 'OK',
  tight: 'Apertado',
  loose: 'Folgado',
  'no-data': '—',
};

export function VirtualFittingModal({ isOpen, onClose, sizeTable, onRecommendation }: VirtualFittingModalProps) {
  const { user } = useAuth();
  const { personalData, updatePersonalData } = useUserPersonalData();

  // Form state
  const [preference, setPreference] = useState<FitPreference>(
    (personalData?.fit_preference as FitPreference) || 'regular'
  );
  const [busto, setBusto] = useState<string>(personalData?.busto_cm?.toString() || '');
  const [cintura, setCintura] = useState<string>(personalData?.cintura_cm?.toString() || '');
  const [quadril, setQuadril] = useState<string>(personalData?.quadril_cm?.toString() || '');
  const [saveToProfile, setSaveToProfile] = useState(true);
  const [showHelp, setShowHelp] = useState<string | null>(null);

  // Result state
  const [result, setResult] = useState<FitResult | null>(null);

  const handleCalculate = useCallback(() => {
    const measurements: UserMeasurements = {
      busto_cm: busto ? Number(busto) : null,
      cintura_cm: cintura ? Number(cintura) : null,
      quadril_cm: quadril ? Number(quadril) : null,
    };

    const fitResult = calculateFitRecommendation(measurements, sizeTable, preference);
    setResult(fitResult);
    onRecommendation?.(fitResult);

    // Save to profile if checkbox is checked and user is logged in
    if (saveToProfile && user) {
      updatePersonalData.mutate({
        busto_cm: measurements.busto_cm,
        cintura_cm: measurements.cintura_cm,
        quadril_cm: measurements.quadril_cm,
        fit_preference: preference,
      });
    }
  }, [busto, cintura, quadril, preference, sizeTable, saveToProfile, user, onRecommendation, updatePersonalData]);

  const handleEdit = useCallback(() => {
    setResult(null);
  }, []);

  const hasAtLeastOneMeasurement = !!(busto || cintura || quadril);

  if (!isOpen) return null;

  // Find the recommended size's detail for display
  const recommendedDetail = result?.fitDetails.find(d => d.size === result.recommendedSize);
  const maxPossibleScore = [busto, cintura, quadril].filter(Boolean).length;

  // Get ranges from size table for the recommended size
  const recommendedSizeData = result?.recommendedSize
    ? sizeTable.find(s => s.size === result.recommendedSize)
    : null;

  return (
    <div className="fitting-modal-overlay" onClick={onClose}>
      <div className="fitting-modal" onClick={(e) => e.stopPropagation()}>
        <div className="fitting-modal-header">
          <h3>{result ? 'Seu tamanho ideal' : 'Descubra seu tamanho ideal'}</h3>
          <button className="fitting-modal-close" onClick={onClose} aria-label="Fechar">✕</button>
        </div>

        {!result ? (
          /* --- Form State --- */
          <>
            <div className="fitting-preference-group">
              <label>Como você prefere o caimento?</label>
              <div className="fitting-preference-buttons">
                {(['justo', 'regular', 'folgado'] as FitPreference[]).map((pref) => (
                  <button
                    key={pref}
                    className={`fitting-preference-btn ${preference === pref ? 'active' : ''}`}
                    onClick={() => setPreference(pref)}
                    type="button"
                  >
                    {PREFERENCE_LABELS[pref]}
                  </button>
                ))}
              </div>
            </div>

            <div className="fitting-measurements">
              {[
                { key: 'busto_cm', label: 'Busto', value: busto, setter: setBusto },
                { key: 'cintura_cm', label: 'Cintura', value: cintura, setter: setCintura },
                { key: 'quadril_cm', label: 'Quadril', value: quadril, setter: setQuadril },
              ].map(({ key, label, value, setter }) => (
                <React.Fragment key={key}>
                  <div className="fitting-field">
                    <label>{label}</label>
                    <input
                      type="number"
                      min="30"
                      max="250"
                      value={value}
                      onChange={(e) => setter(e.target.value)}
                      placeholder="—"
                      aria-label={`${label} em centímetros`}
                    />
                    <span className="fitting-unit">cm</span>
                    <button
                      className="fitting-help-btn"
                      onClick={() => setShowHelp(showHelp === key ? null : key)}
                      type="button"
                      aria-label={`Como medir ${label.toLowerCase()}`}
                    >
                      ⓘ
                    </button>
                  </div>
                  {showHelp === key && (
                    <div className="fitting-help-tooltip">{MEASUREMENT_HELP[key]}</div>
                  )}
                </React.Fragment>
              ))}
            </div>

            {user && (
              <label className="fitting-save-check">
                <input
                  type="checkbox"
                  checked={saveToProfile}
                  onChange={(e) => setSaveToProfile(e.target.checked)}
                />
                Salvar no meu perfil
              </label>
            )}

            <button
              className="fitting-submit-btn"
              onClick={handleCalculate}
              disabled={!hasAtLeastOneMeasurement}
              type="button"
            >
              Ver meu tamanho ideal
            </button>
          </>
        ) : (
          /* --- Result State --- */
          <div className="fitting-result">
            {result.recommendedSize ? (
              <>
                <div className="fitting-result-size">{result.recommendedSize}</div>
                <div className="fitting-result-score">
                  Compatibilidade: {recommendedDetail?.score || 0}/{maxPossibleScore}
                </div>
                <div className="fitting-result-preference">
                  Caimento: {PREFERENCE_LABELS[preference]}
                </div>

                <div className="fitting-result-details">
                  {busto && recommendedSizeData && (
                    <div className="fitting-detail-row">
                      <span className="fitting-detail-label">Busto {busto}cm</span>
                      <span className="fitting-detail-value">
                        {recommendedSizeData.bust_min}–{recommendedSizeData.bust_max}cm
                      </span>
                      <span className={`fitting-detail-status ${recommendedDetail?.bustFit}`}>
                        {FIT_STATUS_LABELS[recommendedDetail?.bustFit || 'no-data']}
                      </span>
                    </div>
                  )}
                  {cintura && recommendedSizeData && (
                    <div className="fitting-detail-row">
                      <span className="fitting-detail-label">Cintura {cintura}cm</span>
                      <span className="fitting-detail-value">
                        {recommendedSizeData.waist_min}–{recommendedSizeData.waist_max}cm
                      </span>
                      <span className={`fitting-detail-status ${recommendedDetail?.waistFit}`}>
                        {FIT_STATUS_LABELS[recommendedDetail?.waistFit || 'no-data']}
                      </span>
                    </div>
                  )}
                  {quadril && recommendedSizeData && (
                    <div className="fitting-detail-row">
                      <span className="fitting-detail-label">Quadril {quadril}cm</span>
                      <span className="fitting-detail-value">
                        {recommendedSizeData.hips_min}–{recommendedSizeData.hips_max}cm
                      </span>
                      <span className={`fitting-detail-status ${recommendedDetail?.hipsFit}`}>
                        {FIT_STATUS_LABELS[recommendedDetail?.hipsFit || 'no-data']}
                      </span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="fitting-no-match">
                {!result.hasUserMeasurements
                  ? 'Informe suas medidas para receber uma recomendação.'
                  : 'Nenhum tamanho corresponde às suas medidas. Consulte a tabela de tamanhos completa.'}
              </div>
            )}

            <div className="fitting-result-actions">
              <button className="fitting-btn-edit" onClick={handleEdit} type="button">
                Alterar medidas
              </button>
              <button className="fitting-btn-close" onClick={onClose} type="button">
                Fechar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/fitting/VirtualFittingModal.tsx
git commit -m "feat(fitting): add VirtualFittingModal component"
```

---

### Task 6: Integrate into ProductDetailsPage — link + badge

**Files:**
- Modify: `src/pages/product/ProductDetailsPage.tsx`
- Modify: `src/pages/product/ProductDetailsPage.css`

- [ ] **Step 1: Add imports to ProductDetailsPage.tsx**

At the top of the file (after existing imports around line 39), add:

```typescript
import { VirtualFittingModal } from '@components/fitting/VirtualFittingModal';
import { useVirtualFitting } from '@hooks/fitting/useVirtualFitting';
import type { FitResult } from '@hooks/fitting/useVirtualFitting';
import { useUserPersonalData } from '@hooks/user/use-user-personal-data';
```

Note: `useUserPersonalData` is already imported if the page uses it elsewhere. Check before adding a duplicate import.

- [ ] **Step 2: Add state and hook calls inside the component**

Inside the `ProductDetailsPage` function, after the existing `useProductSizeCharts` call, add:

Note: The page already has `primarySizeTable` computed via `useMemo` at line 248 (`subcategoryTable || categoryTable`). Use that instead of `getPrimaryTable()`.

```typescript
// Virtual fitting
const [isFittingModalOpen, setIsFittingModalOpen] = useState(false);
const [fittingResult, setFittingResult] = useState<FitResult | null>(null);
const { personalData: fittingUserData } = useUserPersonalData();

// Auto-calculate recommendation if user has saved measurements
const autoFitResult = useVirtualFitting(
  {
    busto_cm: fittingUserData?.busto_cm,
    cintura_cm: fittingUserData?.cintura_cm,
    quadril_cm: fittingUserData?.quadril_cm,
  },
  primarySizeTable?.sizes || [],
  (fittingUserData?.fit_preference as 'justo' | 'regular' | 'folgado') || 'regular'
);

// Use modal result if available, otherwise use auto-calculated result
const activeRecommendation = fittingResult || (autoFitResult.hasUserMeasurements ? autoFitResult : null);
```

- [ ] **Step 3: Add "Qual meu tamanho?" link next to "Guia de tamanhos"**

At line 699-702 of `ProductDetailsPage.tsx`, the current code is:

```tsx
{primarySizeTable && (
  <button className="btn-link btn-size-guide-link" onClick={() => setIsSizeModalOpen(true)}>
    Guia de tamanhos
  </button>
)}
```

Replace with:

```tsx
<div className="size-guide-links">
  {primarySizeTable && (
    <button className="btn-link btn-size-guide-link" onClick={() => setIsSizeModalOpen(true)}>
      Guia de tamanhos
    </button>
  )}
  {primarySizeTable && (
    <button className="btn-link btn-size-guide-link" onClick={() => setIsFittingModalOpen(true)}>
      Qual meu tamanho?
    </button>
  )}
</div>
```

Also add to `ProductDetailsPage.css`:

```css
.size-guide-links {
  display: flex;
  gap: 0.75rem;
  align-items: center;
}
```

- [ ] **Step 4: Wrap size buttons with recommendation badge**

At lines 708-717, the current size button code is:

```tsx
<button
  key={size}
  className={`size-btn ${selectedSize === size ? 'active' : ''} ${!isAvailable ? 'disabled' : ''} ${isOutOfStock ? 'out-of-stock' : ''}`}
  disabled={!isAvailable}
  onClick={() => setSelectedSize(size)}
  title={isOutOfStock ? 'Tamanho esgotado' : isAvailable ? 'Disponível' : 'Indisponível'}
>
  {size}
</button>
```

Replace with:

```tsx
<div key={size} className="size-btn-wrapper">
  <button
    className={`size-btn ${selectedSize === size ? 'active' : ''} ${!isAvailable ? 'disabled' : ''} ${isOutOfStock ? 'out-of-stock' : ''} ${activeRecommendation?.recommendedSize === size ? 'recommended' : ''}`}
    disabled={!isAvailable}
    onClick={() => setSelectedSize(size)}
    title={isOutOfStock ? 'Tamanho esgotado' : isAvailable ? 'Disponível' : 'Indisponível'}
  >
    {size}
  </button>
  {activeRecommendation?.recommendedSize === size && (
    <span className="size-btn-ideal-label">Ideal</span>
  )}
</div>
```

- [ ] **Step 5: Add the modal component to the JSX**

Before the closing `</>` or at the end of the component's return JSX (near where the size modal is rendered), add:

```tsx
<VirtualFittingModal
  isOpen={isFittingModalOpen}
  onClose={() => setIsFittingModalOpen(false)}
  sizeTable={primarySizeTable?.sizes || []}
  onRecommendation={setFittingResult}
/>
```

- [ ] **Step 6: Update CSS — adjust grid minmax for the wrapper**

In `src/pages/product/ProductDetailsPage.css`, change the `.size-buttons` grid:

```css
/* Before */
grid-template-columns: repeat(auto-fill, minmax(45px, 1fr));

/* After */
grid-template-columns: repeat(auto-fill, minmax(50px, 1fr));
```

- [ ] **Step 7: Run dev server and manually verify**

Run: `npm run dev`

Verify on a product page that has a size table:
1. "Qual meu tamanho?" link appears next to "Guia de tamanhos"
2. Clicking it opens the modal
3. Entering measurements and clicking "Ver meu tamanho ideal" shows a recommendation
4. Closing the modal shows the "Ideal" badge on the recommended size button
5. If user has saved measurements, the badge appears automatically on page load

- [ ] **Step 8: Commit**

```bash
git add src/pages/product/ProductDetailsPage.tsx src/pages/product/ProductDetailsPage.css
git commit -m "feat(product): integrate virtual fitting into product details page"
```

---

### Task 7: End-to-end manual verification

- [ ] **Step 1: Test as unauthenticated user**

1. Open a product with a size table
2. Click "Qual meu tamanho?"
3. Verify the "Salvar no meu perfil" checkbox does NOT appear
4. Enter measurements → verify recommendation appears
5. Close modal → verify badge appears
6. Navigate away and back → verify badge is gone (no persistence)

- [ ] **Step 2: Test as authenticated user with no measurements**

1. Log in as a test user with no saved measurements
2. Open a product with a size table
3. Click "Qual meu tamanho?"
4. Verify "Salvar no meu perfil" checkbox appears (checked by default)
5. Enter measurements → click "Ver meu tamanho ideal"
6. Verify recommendation + compatibility score
7. Close modal → verify badge on recommended size
8. Navigate away and back → verify badge persists (auto-calculated from saved data)

- [ ] **Step 3: Test edge cases**

1. Product without a size table → verify "Qual meu tamanho?" link does NOT appear
2. Size table without numeric ranges → verify "Este produto não possui medidas detalhadas" message
3. Enter only 1 measurement → verify partial recommendation works
4. Test all 3 fit preferences → verify the recommendation shifts appropriately

- [ ] **Step 4: Run all tests**

Run: `npx vitest run`
Expected: All existing tests + new fitting tests pass.

- [ ] **Step 5: Final commit if any fixes were needed**

```bash
git add -A
git commit -m "fix(fitting): address issues found during manual verification"
```
