import React from 'react';
import { formatPath } from '@utils/analytics-format';
import s from './SessionTimeline.module.css';

export interface TimelineEvent {
  id: string;
  eventType: string;
  createdAt: string;
  pagePath?: string | null;
  ctaId?: string | null;
  durationMs?: number | null;
  scrollDepth?: number | null;
}

interface SessionTimelineProps {
  events: TimelineEvent[];
  loading?: boolean;
}

const formatTime = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(iso));

const formatDelta = (currentMs: number, previousMs: number): string => {
  const diff = Math.max(0, Math.round((currentMs - previousMs) / 1000));
  if (diff < 60) return `+${diff}s`;
  if (diff < 3600) return `+${Math.floor(diff / 60)}m ${diff % 60}s`;
  return `+${Math.floor(diff / 3600)}h ${Math.floor((diff % 3600) / 60)}m`;
};

const eventDetail = (e: TimelineEvent): string => {
  if (e.eventType === 'page_view' || e.eventType === 'page_exit') {
    return e.pagePath ? formatPath(e.pagePath) : '';
  }
  if (e.eventType === 'cta_click') return e.ctaId ?? '';
  if (e.eventType === 'scroll_milestone') return e.scrollDepth ? `${e.scrollDepth}%` : '';
  return '';
};

export const SessionTimeline: React.FC<SessionTimelineProps> = ({ events, loading }) => {
  if (loading) return <div className={s['an-tl__empty']}>Carregando timeline...</div>;
  if (events.length === 0) return <div className={s['an-tl__empty']}>Sem eventos nessa sessão.</div>;

  return (
    <ol className={s['an-tl']}>
      {events.map((e, i) => {
        const currentMs = new Date(e.createdAt).getTime();
        const previousMs = i > 0 ? new Date(events[i - 1].createdAt).getTime() : currentMs;
        const delta = i === 0 ? null : formatDelta(currentMs, previousMs);
        return (
          <li key={e.id} className={s['an-tl__item']}>
            <div className={s['an-tl__marker']} aria-hidden />
            <div className={s['an-tl__body']}>
              <div className={s['an-tl__head']}>
                <span className={s['an-tl__time']}>{formatTime(e.createdAt)}</span>
                {delta && <span className={s['an-tl__delta']}>{delta}</span>}
              </div>
              <div className={s['an-tl__type']}>{e.eventType}</div>
              {eventDetail(e) && <div className={s['an-tl__detail']}>{eventDetail(e)}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
};
