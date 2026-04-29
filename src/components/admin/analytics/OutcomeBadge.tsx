import React from 'react';
import s from './OutcomeBadge.module.css';

export type SessionOutcome = 'engaged' | 'bounce' | 'short' | 'unknown';

interface OutcomeBadgeProps {
  outcome: SessionOutcome;
}

const LABELS: Record<SessionOutcome, string> = {
  engaged: 'Engajado',
  bounce: 'Bounce',
  short: 'Saída precoce',
  unknown: '—',
};

export const OutcomeBadge: React.FC<OutcomeBadgeProps> = ({ outcome }) => {
  if (outcome === 'unknown') return <span className={s['an-outcome--unknown']}>—</span>;
  return (
    <span className={`${s['an-outcome']} ${s[`an-outcome--${outcome}`]}`}>
      {LABELS[outcome]}
    </span>
  );
};

/**
 * Derive a session outcome from the fields available on a SessionRow.
 *  - bounce: server-flagged is_bounce (1 page, <10s)
 *  - short:  pagesViewed <= 1 AND durationSeconds < 30s (no bounce flag yet)
 *  - engaged: pagesViewed >= 2 OR durationSeconds >= 30s
 *  - unknown: not enough signal
 */
export function deriveOutcome(input: {
  pagesViewed: number;
  durationSeconds: number | null;
  isBounce: boolean | null;
}): SessionOutcome {
  if (input.isBounce === true) return 'bounce';
  if (input.pagesViewed >= 2) return 'engaged';
  if (input.durationSeconds !== null && input.durationSeconds >= 30) return 'engaged';
  if (input.pagesViewed <= 1 && (input.durationSeconds === null || input.durationSeconds < 30)) {
    return 'short';
  }
  return 'unknown';
}
