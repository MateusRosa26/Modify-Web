import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DataTable, type DataTableColumn, Pagination } from '@components/admin/analytics';
import { useVisitorList, useAnalyticsFilters, type VisitorRow } from '@hooks/admin/analytics';
import { ROUTES } from '@constants/routes';
import s from './VisitorsExplorerPage.module.css';

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

export const VisitorsExplorerPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const { filters } = useAnalyticsFilters();
  const list = useVisitorList(page, 50);

  // Reset to page 1 when filters change.
  useEffect(() => {
    setPage(1);
  }, [filters.period, filters.customStart, filters.customEnd, filters.device, filters.includeBots]);

  const columns: DataTableColumn<VisitorRow>[] = [
    { key: 'visitor', header: 'Visitante', render: r => <code className={s['code']}>{r.visitorId.slice(0, 8)}…</code> },
    { key: 'first', header: 'Primeira visita', render: r => formatDateTime(r.firstSeenAt) },
    { key: 'last', header: 'Última visita', render: r => formatDateTime(r.lastSeenAt) },
    { key: 'sessions', header: 'Sessões', render: r => r.totalSessions.toLocaleString('pt-BR'), align: 'right' },
    { key: 'events', header: 'Eventos', render: r => r.totalEvents.toLocaleString('pt-BR'), align: 'right' },
    { key: 'firstSrc', header: 'Primeira fonte', render: r => r.firstUtmSource ?? '(direct)' },
    { key: 'lastSrc', header: 'Última fonte', render: r => r.lastUtmSource ?? '(direct)' },
    { key: 'country', header: 'País', render: r => r.lastCountry ?? '—' },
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
      />
      <Pagination page={page} pageSize={50} total={list.data?.total ?? 0} onPageChange={setPage} />
    </div>
  );
};
