import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { SessionTimeline, type TimelineEvent } from './SessionTimeline';
import s from './SessionDrawer.module.css';

interface SessionDrawerProps {
  open: boolean;
  onClose: () => void;
  sessionId: string | null;
  visitorId: string | null;
  startedAt?: string;
  durationSeconds?: number | null;
  landingPage?: string | null;
  exitPage?: string | null;
  utmSource?: string | null;
  device?: string | null;
  country?: string | null;
  events: TimelineEvent[];
  loading?: boolean;
}

const formatDuration = (s: number | null | undefined): string => {
  if (s === null || s === undefined) return '—';
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
};

export const SessionDrawer: React.FC<SessionDrawerProps> = (props) => {
  const { open, onClose } = props;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!props.open || !props.sessionId) return null;

  const visitorHref = props.visitorId
    ? ROUTES.ADMIN_ANALYTICS_VISITOR_DETAIL.replace(':visitorId', props.visitorId)
    : '#';

  return (
    <>
      <div className={s['an-drawer__backdrop']} onClick={props.onClose} aria-hidden />
      <aside className={s['an-drawer']} role="dialog" aria-label="Detalhes da sessão">
        <header className={s['an-drawer__header']}>
          <h3 className={s['an-drawer__title']}>Sessão {props.sessionId.slice(0, 8)}…</h3>
          <button type="button" onClick={props.onClose} className={s['an-drawer__close']} aria-label="Fechar">×</button>
        </header>
        <dl className={s['an-drawer__meta']}>
          <div><dt>Iniciada</dt><dd>{props.startedAt ? new Date(props.startedAt).toLocaleString('pt-BR') : '—'}</dd></div>
          <div><dt>Duração</dt><dd>{formatDuration(props.durationSeconds ?? null)}</dd></div>
          <div><dt>Entrada</dt><dd>{props.landingPage ?? '—'}</dd></div>
          <div><dt>Saída</dt><dd>{props.exitPage ?? '—'}</dd></div>
          <div><dt>Fonte</dt><dd>{props.utmSource ?? '(direct)'}</dd></div>
          <div><dt>Dispositivo</dt><dd>{props.device ?? '—'}</dd></div>
          <div><dt>País</dt><dd>{props.country ?? '—'}</dd></div>
          <div><dt>Visitante</dt><dd>
            {props.visitorId ? (
              <Link to={visitorHref} className={s['an-drawer__link']}>{props.visitorId.slice(0, 8)}… ↗</Link>
            ) : '—'}
          </dd></div>
        </dl>
        <section className={s['an-drawer__timeline']}>
          <h4 className={s['an-drawer__h4']}>Linha do tempo</h4>
          <SessionTimeline events={props.events} loading={props.loading} />
        </section>
      </aside>
    </>
  );
};
