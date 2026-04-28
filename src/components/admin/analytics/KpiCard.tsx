import React from 'react';
import s from './KpiCard.module.css';

export type KpiFormat = 'integer' | 'decimal' | 'currency' | 'percent' | 'duration';

interface KpiCardProps {
  label: string;
  value: number | null;
  format?: KpiFormat;
  deltaPercent?: number;
  loading?: boolean;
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

export const KpiCard: React.FC<KpiCardProps> = ({ label, value, format = 'integer', deltaPercent, loading }) => {
  const direction = deltaPercent === undefined ? null : deltaPercent >= 0 ? 'up' : 'down';
  return (
    <div className={s['an-kpi']}>
      <div className={s['an-kpi__label']}>{label}</div>
      {loading ? (
        <div className={s['an-kpi__skeleton']} data-testid="kpi-skeleton" />
      ) : (
        <>
          <div className={s['an-kpi__value']}>{formatValue(value, format)}</div>
          {deltaPercent !== undefined && (
            <div
              className={`${s['an-kpi__delta']} ${direction === 'up' ? s['an-kpi__delta--up'] : s['an-kpi__delta--down']}`}
              data-direction={direction ?? undefined}
            >
              <span aria-hidden>{direction === 'up' ? '↑' : '↓'}</span>
              <span>{Math.abs(deltaPercent).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%</span>
            </div>
          )}
        </>
      )}
    </div>
  );
};
