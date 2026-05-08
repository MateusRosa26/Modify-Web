import React from 'react';
import s from './OutcomeBadge.module.css';

export type Outcome = 'compra' | 'carrinho' | 'explorou' | 'saiu' | 'bounce';
/** @deprecated Use `Outcome` instead. */
export type SessionOutcome = Outcome;

interface OutcomeBadgeProps {
  outcome: Outcome;
}

const LABELS: Record<Outcome, { label: string; icon: string; cls: string }> = {
  compra:   { label: 'Compra',   icon: '✅', cls: 'compra' },
  carrinho: { label: 'Carrinho', icon: '🛒', cls: 'carrinho' },
  explorou: { label: 'Explorou', icon: '🔍', cls: 'explorou' },
  saiu:     { label: 'Saiu',     icon: '⚪', cls: 'saiu' },
  bounce:   { label: 'Bounce',   icon: '❌', cls: 'bounce' },
};

export const OutcomeBadge: React.FC<OutcomeBadgeProps> = ({ outcome }) => {
  const o = LABELS[outcome];
  return (
    <span className={`${s.badge} ${s[o.cls]}`}>
      <span aria-hidden>{o.icon}</span>
      <span>{o.label}</span>
    </span>
  );
};

export interface DeriveOutcomeInput {
  pagesViewed: number;
  durationSeconds: number | null;
  isBounce: boolean | null;
  hasSale?: boolean;
  hasCartAdd?: boolean;
}

export function deriveOutcome(i: DeriveOutcomeInput): Outcome {
  if (i.hasSale) return 'compra';
  if (i.hasCartAdd) return 'carrinho';
  if (i.isBounce === true) return 'bounce';
  const dur = i.durationSeconds ?? 0;
  if (i.pagesViewed <= 1 && dur < 10) return 'bounce';
  if (i.pagesViewed >= 3 || dur >= 60) return 'explorou';
  return 'saiu';
}
