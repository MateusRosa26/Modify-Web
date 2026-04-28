import React, { useEffect, useState } from 'react';
import { DataTable, type DataTableColumn, Pagination, SessionDrawer } from '@components/admin/analytics';
import { useSessionList, useSessionDetail, useAnalyticsFilters, type SessionRow } from '@hooks/admin/analytics';
import s from './SessionsExplorerPage.module.css';

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

const formatDuration = (sec: number | null): string => {
  if (sec === null) return '—';
  if (sec < 60) return `${sec}s`;
  return `${Math.floor(sec / 60)}m ${sec % 60}s`;
};

export const SessionsExplorerPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [openSession, setOpenSession] = useState<SessionRow | null>(null);
  const { filters } = useAnalyticsFilters();

  // Reset to page 1 when filters change so we don't get stuck past the new total.
  useEffect(() => {
    setPage(1);
  }, [filters.period, filters.customStart, filters.customEnd, filters.device, filters.includeBots]);

  const list = useSessionList(page, 50);
  const detail = useSessionDetail(openSession?.sessionId ?? null);

  const columns: DataTableColumn<SessionRow>[] = [
    { key: 'started', header: 'Iniciada', render: r => formatDateTime(r.startedAt) },
    { key: 'dur', header: 'Duração', render: r => formatDuration(r.durationSeconds), align: 'right' },
    { key: 'visitor', header: 'Visitante', render: r => <code className={s['code']}>{r.visitorId.slice(0, 8)}…</code> },
    { key: 'flow', header: 'Entrada → Saída', render: r => `${r.landingPage ?? '—'} → ${r.exitPage ?? '—'}` },
    { key: 'pages', header: 'Páginas', render: r => r.pagesViewed.toLocaleString('pt-BR'), align: 'right' },
    { key: 'events', header: 'Eventos', render: r => r.eventsCount.toLocaleString('pt-BR'), align: 'right' },
    { key: 'src', header: 'Fonte', render: r => r.utmSource ?? '(direct)' },
    { key: 'device', header: 'Dispositivo', render: r => r.deviceType ?? '—' },
    { key: 'country', header: 'País', render: r => r.country ?? '—' },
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
