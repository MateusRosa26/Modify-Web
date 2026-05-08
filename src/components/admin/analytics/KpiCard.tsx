import React from 'react';
import s from './KpiCard.module.css';

export type KpiFormat = 'integer' | 'decimal' | 'currency' | 'percent' | 'duration';

interface KpiCardProps {
  label: string;
  value: number | null;
  format?: KpiFormat;
  deltaPercent?: number;
  loading?: boolean;
  /** Optional series of recent values to render as an inline sparkline. */
  sparkline?: number[];
}

function formatValue(v: number | null, fmt: KpiFormat): string {
  if (v === null || Number.isNaN(v)) return '—';
  switch (fmt) {
    case 'currency':
      return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    case 'percent':
      return `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
    case 'duration':
      return v < 60
        ? `${Math.round(v)}s`
        : `${Math.floor(v / 60)}m ${Math.round(v % 60)}s`;
    case 'decimal':
      return v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
    case 'integer':
    default:
      return Math.round(v).toLocaleString('pt-BR');
  }
}

const SPARK_W = 80;
const SPARK_H = 22;

function Sparkline({ values }: { values: number[] }): React.ReactElement | null {
  if (values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  const step = SPARK_W / (values.length - 1);
  const points = values
    .map((v, i) => `${(i * step).toFixed(1)},${(SPARK_H - ((v - min) / range) * SPARK_H).toFixed(1)}`)
    .join(' ');
  return (
    <svg className={s['an-kpi__spark']} viewBox={`0 0 ${SPARK_W} ${SPARK_H}`} preserveAspectRatio="none" aria-hidden>
      <polyline fill="none" stroke="#e6a57e" strokeWidth="1.5" points={points} />
    </svg>
  );
}

export const KpiCard: React.FC<KpiCardProps> = ({ label, value, format = 'integer', deltaPercent, loading, sparkline }) => {
  const FLAT_THRESHOLD = 0.5;
  const direction =
    deltaPercent === undefined ? null
    : Math.abs(deltaPercent) < FLAT_THRESHOLD ? 'flat'
    : deltaPercent > 0 ? 'up'
    : 'down';
  return (
    <div className={s['an-kpi']}>
      <div className={s['an-kpi__label']}>{label}</div>
      {loading ? (
        <div className={s['an-kpi__skeleton']} data-testid="kpi-skeleton" />
      ) : (
        <>
          <div className={s['an-kpi__row']}>
            <div className={s['an-kpi__value']}>{formatValue(value, format)}</div>
            {sparkline && sparkline.length >= 2 && <Sparkline values={sparkline} />}
          </div>
          {deltaPercent !== undefined && direction !== null && (
            <div
              className={`${s['an-kpi__delta']} ${
                direction === 'up'   ? s['an-kpi__delta--up']
                : direction === 'down' ? s['an-kpi__delta--down']
                : s['an-kpi__delta--flat']
              }`}
              data-direction={direction}
            >
              {direction !== 'flat' && (
                <span aria-hidden>{direction === 'up' ? '▲' : '▼'}</span>
              )}
              <span>{Math.abs(deltaPercent).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%</span>
            </div>
          )}
        </>
      )}
    </div>
  );
};
