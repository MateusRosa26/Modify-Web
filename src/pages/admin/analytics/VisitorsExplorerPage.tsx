import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DataTable, type DataTableColumn, type SortDir, Pagination } from '@components/admin/analytics';
import { useVisitorList, useAnalyticsFilters, type VisitorRow, type VisitorSortKey } from '@hooks/admin/analytics';
import { formatShortDateTime } from '@utils/analytics-format';
import { ROUTES } from '@constants/routes';
import s from './VisitorsExplorerPage.module.css';

export const VisitorsExplorerPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<VisitorSortKey>('last');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const navigate = useNavigate();
  const { filters } = useAnalyticsFilters();
  const list = useVisitorList(page, 50, sortBy, sortDir);

  // Reset to page 1 when filters or sort change.
  useEffect(() => {
    setPage(1);
  }, [filters.period, filters.customStart, filters.customEnd, filters.device, filters.includeBots, sortBy, sortDir]);

  const columns: DataTableColumn<VisitorRow>[] = [
    { key: 'visitor', header: 'Visitante', render: r => <code className={s['code']}>{r.visitorId.slice(0, 8)}…</code> },
    { key: 'first', header: 'Primeira visita', render: r => formatShortDateTime(r.firstSeenAt), sortable: true },
    { key: 'last', header: 'Última visita', render: r => formatShortDateTime(r.lastSeenAt), sortable: true },
    { key: 'sessions', header: 'Sessões', render: r => r.totalSessions.toLocaleString('pt-BR'), align: 'right', sortable: true },
    { key: 'events', header: 'Eventos', render: r => r.totalEvents.toLocaleString('pt-BR'), align: 'right', sortable: true },
    { key: 'firstSrc', header: 'Primeira fonte', render: r => r.firstUtmSource ?? '(direct)', sortable: true },
    { key: 'lastSrc', header: 'Última fonte', render: r => r.lastUtmSource ?? '(direct)', sortable: true },
    { key: 'country', header: 'País', render: r => r.lastCountry ?? '—', sortable: true },
    { key: 'user', header: 'Usuário', render: r => r.userId ? <code className={s['code']}>{r.userId.slice(0, 8)}…</code> : <span className={s['anon']}>anônimo</span> },
  ];

  return (
    <div className={s['visitors']}>
      <p className={s['visitors__hint']}>Clique em um visitante para ver detalhes e suas sessões.</p>
      <DataTable
        rows={list.data?.rows ?? []}
        columns={columns}
        loading={list.isLoading}
        emptyMessage="Sem visitantes no período."
        onRowClick={(row) => navigate(ROUTES.ADMIN_ANALYTICS_VISITOR_DETAIL.replace(':visitorId', row.visitorId))}
        sortBy={sortBy}
        sortDir={sortDir}
        onSortChange={(key, dir) => { setSortBy(key as VisitorSortKey); setSortDir(dir); }}
      />
      <Pagination page={page} pageSize={50} total={list.data?.total ?? 0} onPageChange={setPage} />
    </div>
  );
};
