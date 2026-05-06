import React, { useEffect, useState } from 'react';
import {
  DataTable, type DataTableColumn, type SortDir, Pagination, SessionDrawer,
  OutcomeBadge, deriveOutcome, type Outcome,
  VisitorIdentity, ChannelBadge, JourneyBreadcrumb, RelativeTime,
} from '@components/admin/analytics';
import { useSessionList, useSessionDetail, useAnalyticsFilters, type SessionRow, type SessionSortKey } from '@hooks/admin/analytics';
import { formatDurationSeconds } from '@utils/analytics-format';
import s from './SessionsExplorerPage.module.css';

const CHANNELS = ['', 'Direct', 'Organic', 'Social', 'Paid', 'Referral', 'Email'] as const;
const OUTCOMES: Array<'' | Outcome> = ['', 'compra', 'carrinho', 'explorou', 'saiu', 'bounce'];

export const SessionsExplorerPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [openSession, setOpenSession] = useState<SessionRow | null>(null);
  const [sortBy, setSortBy] = useState<SessionSortKey>('started');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [channelGroup, setChannelGroup] = useState<string>('');
  const [outcome, setOutcome] = useState<'' | Outcome>('');
  const { filters } = useAnalyticsFilters();

  useEffect(() => {
    setPage(1);
  }, [filters.period, filters.customStart, filters.customEnd, filters.device, filters.includeBots, sortBy, sortDir, channelGroup, outcome]);

  const list = useSessionList(page, 50, sortBy, sortDir, {
    channelGroup: channelGroup || undefined,
    outcome: (outcome || undefined) as Outcome | undefined,
  });
  const detail = useSessionDetail(openSession?.sessionId ?? null);

  const columns: DataTableColumn<SessionRow>[] = [
    { key: 'started', header: 'Quando', render: r => <RelativeTime ts={r.startedAt} />, sortable: true },
    {
      key: 'who',
      header: 'Quem',
      render: r => (
        <VisitorIdentity
          visitorId={r.visitorId}
          userId={r.userId}
          userEmail={r.userEmail}
          userName={r.userName}
          variant="compact"
        />
      ),
    },
    {
      key: 'src',
      header: 'Veio de',
      render: r => <ChannelBadge channel={r.channelGroup} source={r.utmSource} />,
      sortable: true,
    },
    {
      key: 'flow',
      header: 'Jornada',
      render: r => (
        <div className={s['sessions__journey']}>
          <JourneyBreadcrumb paths={r.pageJourney ?? []} max={4} />
          <OutcomeBadge outcome={deriveOutcome({
            pagesViewed: r.pagesViewed,
            durationSeconds: r.durationSeconds,
            isBounce: r.isBounce,
            hasSale: r.hasSale,
            hasCartAdd: r.hasCartAdd,
          })} />
        </div>
      ),
    },
    { key: 'dur', header: 'Duração', render: r => formatDurationSeconds(r.durationSeconds), align: 'right', sortable: true },
  ];

  return (
    <div className={s['sessions']}>
      <div className={s['sessions__filters']}>
        <label className={s['sessions__field']}>
          Canal
          <select value={channelGroup} onChange={e => setChannelGroup(e.target.value)}>
            {CHANNELS.map(c => <option key={c} value={c}>{c || 'Todos'}</option>)}
          </select>
        </label>
        <label className={s['sessions__field']}>
          Resultado
          <select value={outcome} onChange={e => setOutcome(e.target.value as '' | Outcome)}>
            {OUTCOMES.map(o => <option key={o} value={o}>{o || 'Todos'}</option>)}
          </select>
        </label>
      </div>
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
      <Pagination page={page} pageSize={50} total={list.data?.total ?? 0} onPageChange={setPage} />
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
