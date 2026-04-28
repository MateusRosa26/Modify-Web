import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { AnalyticsFilters, AnalyticsPeriod, AnalyticsDevice, AcquisitionAttribution, DateRange } from './types';

const DEFAULT_FILTERS: AnalyticsFilters = {
  period: '7d',
  device: 'all',
  includeBots: false,
  attribution: 'last',
};

const VALID_PERIODS: AnalyticsPeriod[] = ['today', '7d', '30d', '90d', 'custom'];
const VALID_DEVICES: AnalyticsDevice[] = ['all', 'mobile', 'desktop', 'tablet'];
const VALID_ATTRIBUTIONS: AcquisitionAttribution[] = ['first', 'last'];

function parseFilters(params: URLSearchParams): AnalyticsFilters {
  const period = params.get('period');
  const device = params.get('device');
  const attribution = params.get('attribution');
  const includeBots = params.get('includeBots') === '1';

  return {
    period: period && VALID_PERIODS.includes(period as AnalyticsPeriod)
      ? (period as AnalyticsPeriod)
      : DEFAULT_FILTERS.period,
    customStart: params.get('customStart') ?? undefined,
    customEnd: params.get('customEnd') ?? undefined,
    device: device && VALID_DEVICES.includes(device as AnalyticsDevice)
      ? (device as AnalyticsDevice)
      : DEFAULT_FILTERS.device,
    includeBots,
    attribution: attribution && VALID_ATTRIBUTIONS.includes(attribution as AcquisitionAttribution)
      ? (attribution as AcquisitionAttribution)
      : DEFAULT_FILTERS.attribution,
  };
}

function toRangeFromPeriod(filters: AnalyticsFilters): DateRange {
  if (filters.period === 'custom' && filters.customStart && filters.customEnd) {
    return {
      startISO: new Date(`${filters.customStart}T00:00:00.000Z`).toISOString(),
      endISO: new Date(`${filters.customEnd}T23:59:59.999Z`).toISOString(),
    };
  }

  const now = new Date();
  const end = new Date(now);
  const start = new Date(now);

  switch (filters.period) {
    case 'today':
      start.setUTCHours(0, 0, 0, 0);
      break;
    case '7d':
      start.setUTCDate(start.getUTCDate() - 7);
      break;
    case '30d':
      start.setUTCDate(start.getUTCDate() - 30);
      break;
    case '90d':
      start.setUTCDate(start.getUTCDate() - 90);
      break;
    default:
      start.setUTCDate(start.getUTCDate() - 7);
  }

  return { startISO: start.toISOString(), endISO: end.toISOString() };
}

export interface UseAnalyticsFiltersReturn {
  filters: AnalyticsFilters;
  setFilters: (patch: Partial<AnalyticsFilters>) => void;
  toRange: () => DateRange;
}

export function useAnalyticsFilters(): UseAnalyticsFiltersReturn {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);

  const setFilters = useCallback(
    (patch: Partial<AnalyticsFilters>) => {
      const next = new URLSearchParams(params);
      const merged = { ...filters, ...patch };

      if (merged.period === DEFAULT_FILTERS.period) next.delete('period');
      else next.set('period', merged.period);

      if (merged.period === 'custom') {
        if (merged.customStart) next.set('customStart', merged.customStart);
        else next.delete('customStart');
        if (merged.customEnd) next.set('customEnd', merged.customEnd);
        else next.delete('customEnd');
      } else {
        next.delete('customStart');
        next.delete('customEnd');
      }

      if (merged.device === DEFAULT_FILTERS.device) next.delete('device');
      else next.set('device', merged.device);

      if (merged.includeBots) next.set('includeBots', '1');
      else next.delete('includeBots');

      if (merged.attribution === DEFAULT_FILTERS.attribution) next.delete('attribution');
      else next.set('attribution', merged.attribution);

      setParams(next, { replace: true });
    },
    [filters, params, setParams]
  );

  const toRange = useCallback(() => toRangeFromPeriod(filters), [filters]);

  return { filters, setFilters, toRange };
}
