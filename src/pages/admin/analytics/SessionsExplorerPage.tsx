import React, { useEffect, useState } from 'react';
import { DataTable, type DataTableColumn, type SortDir, Pagination, SessionDrawer, OutcomeBadge, deriveOutcome } from '@components/admin/analytics';
import { useSessionList, useSessionDetail, useAnalyticsFilters, type SessionRow, type SessionSortKey } from '@hooks/admin/analytics';
import { formatPath, formatShortDateTime, formatDurationSeconds } from '@utils/analytics-format';
import s from './SessionsExplorerPage.module.css';

export const SessionsExplorerPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [openSession, setOpenSession] = useState<SessionRow | null>(null);
  const [sortBy, setSortBy] = useState<SessionSortKey>('started');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const { filters } = useAnalyticsFilters();

  // Reset to page 1 when filters or sort change so we don't get stuck past the new total.
  useEffect(() => {
    setPage(1);
  }, [filters.period, filters.customStart, filters.customEnd, filters.device, filters.includeBots, sortBy, sortDir]);

  const list = useSessionList(page, 50, sortBy, sortDir);
  const detail = useSessionDetail(openSession?.sessionId ?? null);

  const columns: DataTableColumn<SessionRow>[] = [
    { key: 'started', header: 'Iniciada', render: r => formatShortDateTime(r.startedAt), sortable: true },
    { key: 'dur', header: 'Duração', render: r => formatDurationSeconds(r.durationSeconds), align: 'right', sortable: true },
    {
      key: 'outcome',
      header: 'Resultado',
      render: r => <OutcomeBadge outcome={deriveOutcome({ pagesViewed: r.pagesViewed, durationSeconds: r.durationSeconds, isBounce: r.isBounce })} />,
    },
    { key: 'visitor', header: 'Visitante', render: r => <code className={s['code']}>{r.visitorId.slice(0, 8)}…</code> },
    { key: 'flow', header: 'Entrada → Saída', render: r => `${formatPath(r.landingPage, 30)} → ${formatPath(r.exitPage, 30)}` },
    { key: 'pages', header: 'Páginas', render: r => r.pagesViewed.toLocaleString('pt-BR'), align: 'right', sortable: true },
    { key: 'events', header: 'Eventos', render: r => r.eventsCount.toLocaleString('pt-BR'), align: 'right', sortable: true },
    { key: 'src', header: 'Fonte', render: r => r.utmSource ?? '(direct)', sortable: true },
    { key: 'device', header: 'Dispositivo', render: r => r.deviceType ?? '—', sortable: true },
  ];

  return (
    <div className={s['sessions']}>
      <p className={s['sessions__hint']}>Clique em uma linha para ver a linha do tempo da sessão.</p>
      <DataTable
        rows={list.data?.rows ?? []}
        columns={columns}
        loading={list.isLoading}
        emptyMessage="Sem sessões no período."
        onRowClick={setOpenSession}
        sortBy={sortBy}
        sortDir={sortDir}
        onSortChange={(key, dir) => { setSortBy(key as SessionSortKey); setSortDir(dir); }}
      />
      <Pagination
        page={page}
        pageSize={50}
        total={list.data?.total ?? 0}
        onPageChange={setPage}
      />
      <SessionDrawer
        open={openSession !== null}
        onClose={() => setOpenSession(null)}
        sessionId={openSession?.sessionId ?? null}
        visitorId={openSession?.visitorId ?? null}
        startedAt={openSession?.startedAt}
        durationSeconds={openSession?.durationSeconds ?? null}
        landingPage={openSession?.landingPage}
        exitPage={openSession?.exitPage}
        utmSource={openSession?.utmSource}
        device={openSession?.deviceType}
        country={openSession?.country}
        events={detail.data ?? []}
        loading={detail.isLoading}
      />
    </div>
  );
};
