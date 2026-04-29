import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';

export interface AnalyticsKpis {
  sessions: number;
  uniqueVisitors: number;
  avgSessionDurationSeconds: number;
  bounceRate: number;
  pagesPerSession: number;
  botSessions: number;
  humanSessions: number;
}

interface MarketplaceDailyRow {
  date: string;
  sessions_total: number;
  sessions_human: number;
  sessions_bot: number;
  unique_visitors_daily: number;
  avg_session_duration_seconds: number;
  bounce_rate: number;
  pages_per_session: number;
}

function reduceRows(rows: MarketplaceDailyRow[], includeBots: boolean): AnalyticsKpis {
  if (rows.length === 0) {
    return { sessions: 0, uniqueVisitors: 0, avgSessionDurationSeconds: 0, bounceRate: 0, pagesPerSession: 0, botSessions: 0, humanSessions: 0 };
  }
  const totalSessions = rows.reduce((acc, r) => acc + (includeBots ? r.sessions_total : r.sessions_human), 0);
  const uniqueVisitors = rows.reduce((acc, r) => acc + r.unique_visitors_daily, 0);
  const weightedDur = rows.reduce((acc, r) => acc + r.avg_session_duration_seconds * r.sessions_human, 0);
  const totalForAvg = rows.reduce((acc, r) => acc + r.sessions_human, 0);
  const weightedBounce = rows.reduce((acc, r) => acc + r.bounce_rate * r.sessions_human, 0);
  const weightedPps = rows.reduce((acc, r) => acc + Number(r.pages_per_session) * r.sessions_human, 0);

  return {
    sessions: totalSessions,
    uniqueVisitors,
    avgSessionDurationSeconds: totalForAvg > 0 ? weightedDur / totalForAvg : 0,
    bounceRate: totalForAvg > 0 ? weightedBounce / totalForAvg : 0,
    pagesPerSession: totalForAvg > 0 ? weightedPps / totalForAvg : 0,
    botSessions: rows.reduce((acc, r) => acc + r.sessions_bot, 0),
    humanSessions: rows.reduce((acc, r) => acc + r.sessions_human, 0),
  };
}

interface SessionRow {
  duration_seconds: number | null;
  is_bounce: boolean | null;
  is_bot: boolean;
  pages_viewed: number;
  visitor_id: string;
}

function aggregateFromSessions(rows: SessionRow[], includeBots: boolean): AnalyticsKpis {
  const total = rows.length;
  const botCount = rows.filter(r => r.is_bot).length;
  const humanCount = total - botCount;
  const considered = includeBots ? rows : rows.filter(r => !r.is_bot);
  const humans = rows.filter(r => !r.is_bot);
  const visitors = new Set(considered.map(r => r.visitor_id)).size;

  const durationSamples = humans.filter(r => r.duration_seconds !== null);
  const avgDur = durationSamples.length > 0
    ? durationSamples.reduce((a, r) => a + (r.duration_seconds ?? 0), 0) / durationSamples.length
    : 0;

  const bounces = humans.filter(r => r.is_bounce === true).length;
  const bounceRate = humans.length > 0 ? (100 * bounces) / humans.length : 0;
  const pps = humans.length > 0
    ? humans.reduce((a, r) => a + r.pages_viewed, 0) / humans.length
    : 0;

  return {
    sessions: considered.length,
    uniqueVisitors: visitors,
    avgSessionDurationSeconds: avgDur,
    bounceRate,
    pagesPerSession: pps,
    botSessions: botCount,
    humanSessions: humanCount,
  };
}

export function useAnalyticsKpis() {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();
  const startDate = range.startISO.slice(0, 10);
  const endDate = range.endISO.slice(0, 10);
  const useRollup = filters.device === 'all';

  return useQuery({
    queryKey: ['admin-analytics', 'kpis', startDate, endDate, filters.includeBots, filters.device],
    staleTime: 60_000,
    queryFn: async (): Promise<AnalyticsKpis> => {
      if (useRollup) {
        // Fast path: pre-aggregated rollup table (no device dim).
        const { data, error } = await supabase
          .from('analytics_marketplace_daily')
          .select('date, sessions_total, sessions_human, sessions_bot, unique_visitors_daily, avg_session_duration_seconds, bounce_rate, pages_per_session')
          .gte('date', startDate)
          .lte('date', endDate)
          .order('date', { ascending: true });
        if (error) throw error;
        return reduceRows((data as MarketplaceDailyRow[]) ?? [], filters.includeBots);
      }
      // Device filter active: query analytics_session directly.
      const { data, error } = await supabase
        .from('analytics_session')
        .select('duration_seconds, is_bounce, is_bot, pages_viewed, visitor_id')
        .gte('started_at', range.startISO)
        .lt('started_at', range.endISO)
        .eq('device_type', filters.device);
      if (error) throw error;
      return aggregateFromSessions((data as SessionRow[]) ?? [], filters.includeBots);
    },
  });
}
