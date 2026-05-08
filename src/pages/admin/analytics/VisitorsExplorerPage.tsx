import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DataTable, type DataTableColumn, type SortDir, Pagination,
  VisitorIdentity, ChannelBadge, RelativeTime,
} from '@components/admin/analytics';
import { useVisitorList, useAnalyticsFilters, type VisitorRow, type VisitorSortKey } from '@hooks/admin/analytics';
import { ROUTES } from '@constants/routes';
import s from './VisitorsExplorerPage.module.css';

export const VisitorsExplorerPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<VisitorSortKey>('last');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [onlyLoggedIn, setOnlyLoggedIn] = useState(false);
  const [emailQueryInput, setEmailQueryInput] = useState('');
  const [emailQuery, setEmailQuery] = useState('');
  const navigate = useNavigate();
  const { filters } = useAnalyticsFilters();

  // Debounce email input -> emailQuery (300ms)
  useEffect(() => {
    const t = setTimeout(() => setEmailQuery(emailQueryInput.trim()), 300);
    return () => clearTimeout(t);
  }, [emailQueryInput]);

  const list = useVisitorList(page, 50, sortBy, sortDir, { onlyLoggedIn, emailQuery });

  // Reset to page 1 when filters or sort change.
  useEffect(() => {
    setPage(1);
  }, [
    filters.period, filters.customStart, filters.customEnd, filters.device, filters.includeBots,
    sortBy, sortDir, onlyLoggedIn, emailQuery,
  ]);

  const columns: DataTableColumn<VisitorRow>[] = [
    {
      key: 'visitor',
      header: 'Visitante',
      render: r => (
        <VisitorIdentity
          visitorId={r.visitorId}
          userId={r.userId}
          userEmail={r.userEmail}
          userName={r.userName}
          userRole={r.userRole}
          userAvatar={r.userAvatar}
          variant="compact"
        />
      ),
    },
    {
      key: 'last',
      header: 'Última visita',
      render: r => <RelativeTime ts={r.lastSeenAt} />,
      sortable: true,
    },
    {
      key: 'sessions',
      header: 'Sessões',
      render: r => r.totalSessions.toLocaleString('pt-BR'),
      align: 'right',
      sortable: true,
    },
    {
      key: 'channel',
      header: 'Canal',
      render: r => <ChannelBadge channel={r.lastChannelGroup} source={r.lastUtmSource} />,
    },
    {
      key: 'locale',
      header: 'Localidade',
      render: r => [r.lastCountry, r.lastRegion].filter(Boolean).join(', ') || '—',
    },
  ];

  return (
    <div className={s['visitors']}>
      <div className={s['visitors__filters']}>
        <label className={s['visitors__check']}>
          <input
            type="checkbox"
            checked={onlyLoggedIn}
            onChange={e => setOnlyLoggedIn(e.target.checked)}
          />
          só logados
        </label>
        <input
          type="search"
          className={s['visitors__search']}
          placeholder="🔍 buscar email…"
          value={emailQueryInput}
          onChange={e => setEmailQueryInput(e.target.value)}
          aria-label="Buscar por email"
        />
      </div>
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
