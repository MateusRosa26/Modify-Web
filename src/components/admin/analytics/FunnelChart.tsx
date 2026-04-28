import React from 'react';
import s from './FunnelChart.module.css';

export interface FunnelStep {
  stepIndex: number;
  eventType: string;
  uniqueSessionsReached: number;
  conversionFromPrevious: number;
}

interface FunnelChartProps {
  steps: FunnelStep[];
  loading?: boolean;
}

export const FunnelChart: React.FC<FunnelChartProps> = ({ steps, loading }) => {
  if (loading) return <div className={s['an-funnel__empty']}>Carregando...</div>;
  if (steps.length === 0) return <div className={s['an-funnel__empty']}>Sem dados.</div>;

  const max = steps[0]?.uniqueSessionsReached || 1;

  return (
    <ol className={s['an-funnel']}>
      {steps.map(step => {
        const pct = (step.uniqueSessionsReached / max) * 100;
        return (
          <li key={step.stepIndex} className={s['an-funnel__step']}>
            <div className={s['an-funnel__head']}>
              <span className={s['an-funnel__label']}>{step.stepIndex}. {step.eventType}</span>
              <span className={s['an-funnel__count']}>
                {step.uniqueSessionsReached.toLocaleString('pt-BR')}
                {step.stepIndex > 1 && (
                  <span className={s['an-funnel__cvr']}> · {step.conversionFromPrevious.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%</span>
                )}
              </span>
            </div>
            <div className={s['an-funnel__bar']}>
              <div className={s['an-funnel__fill']} style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
};
