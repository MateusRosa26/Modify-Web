import React from 'react';
import { useAnalyticsFilters } from '@hooks/admin/analytics/useAnalyticsFilters';
import type { AnalyticsPeriod, AnalyticsDevice } from '@hooks/admin/analytics/types';
import s from './AnalyticsFilters.module.css';

const PERIOD_OPTIONS: Array<{ value: AnalyticsPeriod; label: string }> = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: 'Últimos 7 dias' },
  { value: '30d', label: 'Últimos 30 dias' },
  { value: '90d', label: 'Últimos 90 dias' },
  { value: 'custom', label: 'Personalizado' },
];

const DEVICE_OPTIONS: Array<{ value: AnalyticsDevice; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'mobile', label: 'Mobile' },
  { value: 'desktop', label: 'Desktop' },
  { value: 'tablet', label: 'Tablet' },
];

export const AnalyticsFilters: React.FC = () => {
  const { filters, setFilters } = useAnalyticsFilters();

  return (
    <div className={s['an-filters']}>
      <label className={s['an-filters__field']}>
        <span className={s['an-filters__label']}>Período</span>
        <select
          className={s['an-filters__select']}
          value={filters.period}
          onChange={e => setFilters({ period: e.target.value as AnalyticsPeriod })}
        >
          {PERIOD_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>

      {filters.period === 'custom' && (
        <>
          <label className={s['an-filters__field']}>
            <span className={s['an-filters__label']}>Início</span>
            <input
              type="date"
              className={s['an-filters__select']}
              value={filters.customStart ?? ''}
              onChange={e => setFilters({ customStart: e.target.value })}
            />
          </label>
          <label className={s['an-filters__field']}>
            <span className={s['an-filters__label']}>Fim</span>
            <input
              type="date"
              className={s['an-filters__select']}
              value={filters.customEnd ?? ''}
              onChange={e => setFilters({ customEnd: e.target.value })}
            />
          </label>
        </>
      )}

      <label className={s['an-filters__field']}>
        <span className={s['an-filters__label']}>Dispositivo</span>
        <select
          className={s['an-filters__select']}
          value={filters.device}
          onChange={e => setFilters({ device: e.target.value as AnalyticsDevice })}
        >
          {DEVICE_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>

      <label className={s['an-filters__checkbox']}>
        <input
          type="checkbox"
          checked={filters.includeBots}
          onChange={e => setFilters({ includeBots: e.target.checked })}
        />
        <span>Incluir bots</span>
      </label>
    </div>
  );
};
