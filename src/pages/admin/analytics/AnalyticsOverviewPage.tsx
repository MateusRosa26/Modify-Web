import React from 'react';
import { KpiCard, BotBadge, TimelineChart, DataTable, type DataTableColumn } from '@components/admin/analytics';
import { useAnalyticsKpis, useAnalyticsTimeseries, usePageBehavior, type TopPage } from '@hooks/admin/analytics';
import { formatPath } from '@utils/analytics-format';
import s from './AnalyticsOverviewPage.module.css';

const topPagesColumns: DataTableColumn<TopPage>[] = [
  { key: 'path', header: 'Página', render: r => formatPath(r.pagePath) },
  { key: 'views', header: 'Visualizações', render: r => r.views.toLocaleString('pt-BR'), align: 'right' },
  { key: 'sessions', header: 'Sessões únicas', render: r => r.uniqueSessions.toLocaleString('pt-BR'), align: 'right' },
];

export const AnalyticsOverviewPage: React.FC = () => {
  const kpis = useAnalyticsKpis();
  const series = useAnalyticsTimeseries();
  const pages = usePageBehavior(5);

  return (
    <div className={s['overview']}>
      {kpis.data && kpis.data.botSessions > 0 && (
        <BotBadge botSessions={kpis.data.botSessions} humanSessions={kpis.data.humanSessions} />
      )}

      <section className={s['overview__kpis']}>
        <KpiCard label="Sessões" value={kpis.data?.sessions ?? null} loading={kpis.isLoading} />
        <KpiCard label="Visitantes únicos" value={kpis.data?.uniqueVisitors ?? null} loading={kpis.isLoading} />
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
        <DataTable rows={pages.data ?? []} columns={topPagesColumns} loading={pages.isLoading} emptyMessage="Sem visualizações no período." />
      </section>
    </div>
  );
};
