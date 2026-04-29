import React from 'react';
import { KpiCard, BotBadge, TimelineChart, DataTable, type DataTableColumn } from '@components/admin/analytics';
import { useAnalyticsKpis, useAnalyticsTimeseries, usePageBehavior, type TopPage } from '@hooks/admin/analytics';
import { formatPath } from '@utils/analytics-format';
import s from './AnalyticsOverviewPage.module.css';

const topPagesColumns: DataTableColumn<TopPage & { _rank?: number }>[] = [
  {
    key: 'path',
    header: 'Página',
    render: r => (
      <span className={r._rank === 0 ? s['overview__top-1'] : undefined}>
        {r._rank === 0 && <span className={s['overview__crown']} aria-hidden>★</span>}
        {formatPath(r.pagePath)}
      </span>
    ),
  },
  { key: 'views', header: 'Visualizações', render: r => r.views.toLocaleString('pt-BR'), align: 'right' },
  { key: 'sessions', header: 'Sessões únicas', render: r => r.uniqueSessions.toLocaleString('pt-BR'), align: 'right' },
];

export const AnalyticsOverviewPage: React.FC = () => {
  const kpis = useAnalyticsKpis();
  const series = useAnalyticsTimeseries();
  const pages = usePageBehavior(5);

  // Annotate rank so the top page can be highlighted.
  const rankedPages = (pages.data ?? []).map((p, i) => ({ ...p, _rank: i }));

  return (
    <div className={s['overview']}>
      {kpis.data && kpis.data.botSessions > 0 && (
        <BotBadge botSessions={kpis.data.botSessions} humanSessions={kpis.data.humanSessions} />
      )}

      <section className={s['overview__kpis']}>
        <KpiCard label="Sessões" value={kpis.data?.sessions ?? null} loading={kpis.isLoading} sparkline={series.data?.map(d => d.sessions)} />
        <KpiCard label="Visitantes únicos" value={kpis.data?.uniqueVisitors ?? null} loading={kpis.isLoading} sparkline={series.data?.map(d => d.uniqueVisitors)} />
        <KpiCard label="Duração média" value={kpis.data?.avgSessionDurationSeconds ?? null} format="duration" loading={kpis.isLoading} />
        <KpiCard label="Taxa de rejeição" value={kpis.data?.bounceRate ?? null} format="percent" loading={kpis.isLoading} />
        <KpiCard label="Páginas / sessão" value={kpis.data?.pagesPerSession ?? null} format="decimal" loading={kpis.isLoading} />
      </section>

      <section className={s['overview__chart']}>
        <h2 className={s['overview__h2']}>Sessões por dia</h2>
        {series.isLoading ? (
          <div className={s['overview__loading']}>Carregando...</div>
        ) : (
          <TimelineChart data={series.data ?? []} />
        )}
      </section>

      <section className={s['overview__table']}>
        <h2 className={s['overview__h2']}>Top 5 páginas</h2>
        <DataTable rows={rankedPages} columns={topPagesColumns} loading={pages.isLoading} emptyMessage="Sem visualizações no período." />
      </section>
    </div>
  );
};
