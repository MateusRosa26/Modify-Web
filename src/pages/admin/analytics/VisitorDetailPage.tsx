import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { SessionDrawer, KpiCard, type TimelineEvent } from '@components/admin/analytics';
import { useVisitorDetail, useSessionDetail, type VisitorSession } from '@hooks/admin/analytics';
import { formatPath, formatLongDateTime } from '@utils/analytics-format';
import s from './VisitorDetailPage.module.css';

export const VisitorDetailPage: React.FC = () => {
  const { visitorId } = useParams<{ visitorId: string }>();
  const detail = useVisitorDetail(visitorId);
  const [openSession, setOpenSession] = useState<VisitorSession | null>(null);
  const sessionEvents = useSessionDetail(openSession?.sessionId ?? null);

  if (detail.isLoading) return <div className={s['vd__loading']}>Carregando visitante...</div>;
  if (!detail.data?.profile) return <div className={s['vd__empty']}>Visitante não encontrado.</div>;

  const profile = detail.data.profile;
  const totalRevenue = detail.data.orders.reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className={s['vd']}>
      <header className={s['vd__header']}>
        <Link to={ROUTES.ADMIN_ANALYTICS_VISITORS} className={s['vd__back']}>← Visitantes</Link>
        <h1 className={s['vd__title']}>
          Visitante <code className={s['vd__code']}>{profile.visitorId.slice(0, 8)}…</code>
          <button
            type="button"
            className={s['vd__copy']}
            onClick={() => navigator.clipboard?.writeText(profile.visitorId)}
            title="Copiar UUID completo"
            aria-label="Copiar UUID completo"
          >
            ⧉
          </button>
        </h1>
      </header>

      <section className={s['vd__kpis']}>
        <KpiCard label="Sessões" value={profile.totalSessions} />
        <KpiCard label="Eventos" value={profile.totalEvents} />
        <KpiCard label="Pedidos" value={detail.data.orders.length} />
        <KpiCard label="Receita" value={totalRevenue} format="currency" />
      </section>

      <section className={s['vd__panel']}>
        <h2 className={s['vd__h2']}>Atribuição</h2>
        <dl className={s['vd__attr']}>
          <div><dt>Primeira visita</dt><dd>{formatLongDateTime(profile.firstSeenAt)}</dd></div>
          <div><dt>Última visita</dt><dd>{formatLongDateTime(profile.lastSeenAt)}</dd></div>
          <div><dt>Primeira fonte</dt><dd>{profile.firstUtmSource ?? '(direct)'} / {profile.firstUtmMedium ?? '(none)'}</dd></div>
          <div><dt>Última fonte</dt><dd>{profile.lastUtmSource ?? '(direct)'} / {profile.lastUtmMedium ?? '(none)'}</dd></div>
          <div><dt>Primeira campanha</dt><dd>{profile.firstUtmCampaign ?? '—'}</dd></div>
          <div><dt>Última campanha</dt><dd>{profile.lastUtmCampaign ?? '—'}</dd></div>
          <div><dt>Primeira landing</dt><dd>{formatPath(profile.firstLandingPage)}</dd></div>
          <div><dt>Último país</dt><dd>{profile.lastCountry ?? '—'}{profile.lastRegion ? `, ${profile.lastRegion}` : ''}{profile.lastCity ? `, ${profile.lastCity}` : ''}</dd></div>
          <div><dt>Último dispositivo</dt><dd>{profile.lastDeviceType ?? '—'}</dd></div>
          <div><dt>Browser/OS</dt><dd>{profile.lastBrowser ?? '—'} / {profile.lastOs ?? '—'}</dd></div>
          <div><dt>Usuário</dt><dd>{profile.userId ? <code className={s['vd__code']}>{profile.userId.slice(0, 8)}…</code> : <span className={s['vd__anon']}>anônimo</span>}</dd></div>
        </dl>
      </section>

      {detail.data.orders.length > 0 && (
        <section className={s['vd__panel']}>
          <h2 className={s['vd__h2']}>Pedidos ({detail.data.orders.length})</h2>
          <ul className={s['vd__orders']}>
            {detail.data.orders.map(o => (
              <li key={o.id} className={s['vd__order']}>
                <span className={s['vd__order-date']}>{formatLongDateTime(o.createdAt)}</span>
                <span className={s['vd__order-status']}>{o.status}</span>
                <span className={s['vd__order-amount']}>{o.totalAmount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={s['vd__panel']}>
        <h2 className={s['vd__h2']}>Sessões ({detail.data.sessions.length})</h2>
        <ul className={s['vd__sessions']}>
          {detail.data.sessions.map(sess => (
            <li key={sess.sessionId} className={s['vd__session']}>
              <button type="button" className={s['vd__session-btn']} onClick={() => setOpenSession(sess)}>
                <span className={s['vd__session-date']}>{formatLongDateTime(sess.startedAt)}</span>
                <span className={s['vd__session-meta']}>
                  {sess.pagesViewed} páginas · {sess.eventsCount} eventos · {sess.utmSource ?? '(direct)'}
                </span>
                <ol className={s['vd__journey']}>
                  {(() => {
                    const journey = sess.pageJourney.length > 0
                      ? sess.pageJourney
                      : [sess.landingPage, sess.exitPage].filter(Boolean) as string[];
                    if (journey.length === 0) return <li className={s['vd__journey-step--empty']}>—</li>;
                    const MAX = 10;
                    const visible = journey.slice(0, MAX);
                    const hidden = journey.length - visible.length;
                    return (
                      <>
                        {visible.map((path, i) => (
                          <li key={i} className={s['vd__journey-step']}>
                            <code>{formatPath(path, 36)}</code>
                          </li>
                        ))}
                        {hidden > 0 && (
                          <li className={s['vd__journey-more']}>+ {hidden} a mais</li>
                        )}
                      </>
                    );
                  })()}
                </ol>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <SessionDrawer
        open={openSession !== null}
        onClose={() => setOpenSession(null)}
        sessionId={openSession?.sessionId ?? null}
        visitorId={profile.visitorId}
        startedAt={openSession?.startedAt}
        durationSeconds={openSession?.durationSeconds ?? null}
        landingPage={openSession?.landingPage}
        exitPage={openSession?.exitPage}
        utmSource={openSession?.utmSource}
        device={openSession?.deviceType}
        country={openSession?.country}
        events={(sessionEvents.data ?? []) as TimelineEvent[]}
        loading={sessionEvents.isLoading}
      />
    </div>
  );
};
