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

const formatDelta = (currentMs: number, previousMs: number): string | null => {
  const diff = Math.max(0, Math.round((currentMs - previousMs) / 1000));
  if (diff === 0) return null; // Hide +0s noise when consecutive events fire in the same second.
  if (diff < 60) return `+${diff}s`;
  if (diff < 3600) return `+${Math.floor(diff / 60)}m ${diff % 60}s`;
  return `+${Math.floor(diff / 3600)}h ${Math.floor((diff % 3600) / 60)}m`;
};

const EVENT_LABELS: Record<string, string> = {
  page_view: 'Visualização de página',
  page_exit: 'Saída de página',
  cta_click: 'Clique em CTA',
  scroll_milestone: 'Scroll',
  product_view: 'Visualização de produto',
  cart_add: 'Adicionou ao carrinho',
  cart_remove: 'Removeu do carrinho',
  wishlist_add: 'Adicionou aos favoritos',
  checkout_start: 'Iniciou checkout',
  order_review: 'Revisou pedido',
  sale: 'Compra concluída',
  search: 'Busca',
  store_view: 'Visualização de loja',
};

const formatEventType = (type: string): string => EVENT_LABELS[type] ?? type;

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
              <div className={s['an-tl__type']}>{formatEventType(e.eventType)}</div>
              {eventDetail(e) && <div className={s['an-tl__detail']}>{eventDetail(e)}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
};
