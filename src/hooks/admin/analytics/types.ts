export type AnalyticsPeriod = 'today' | '7d' | '30d' | '90d' | 'custom';

export type AnalyticsDevice = 'all' | 'mobile' | 'desktop' | 'tablet';

export type AcquisitionAttribution = 'first' | 'last';

export interface AnalyticsFilters {
  period: AnalyticsPeriod;
  /** ISO date 'YYYY-MM-DD'. Used only when period === 'custom'. */
  customStart?: string;
  customEnd?: string;
  device: AnalyticsDevice;
  includeBots: boolean;
  /** For acquisition page only. */
  attribution: AcquisitionAttribution;
}

export interface DateRange {
  startISO: string;
  endISO: string;
}
