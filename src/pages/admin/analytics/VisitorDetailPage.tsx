import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import {
  SessionDrawer, KpiCard, type TimelineEvent,
  VisitorIdentity, ChannelBadge, JourneyBreadcrumb, RelativeTime, OutcomeBadge, deriveOutcome,
} from '@components/admin/analytics';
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
  const sessions = detail.data.sessions ?? [];
  const totalRevenue = detail.data.orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalPages = sessions.reduce((sum, sess) => sum + (sess.pagesViewed ?? 0), 0) || profile.totalEvents;

  return (
    <div className={s['vd']}>
      <header className={s['vd__header']}>
        <Link to={ROUTES.ADMIN_ANALYTICS_VISITORS} className={s['vd__back']}>← Visitantes</Link>
        {profile.userId ? (
          <div className={s['vd__hero']}>
            <VisitorIdentity
              visitorId={profile.visitorId}
              userId={profile.userId}
              userEmail={profile.userEmail}
              userName={profile.userName}
              userRole={profile.userRole}
              userAvatar={profile.userAvatar}
              variant="expanded"
            />
            <p className={s['vd__hero-meta']}>
              Cliente desde {formatLongDateTime(profile.firstSeenAt)} · última visita <RelativeTime ts={profile.lastSeenAt} />
            </p>
            <button
              type="button"
              className={s['vd__copy']}
              onClick={() => navigator.clipboard?.writeText(profile.visitorId)}
              title="Copiar UUID completo"
              aria-label="Copiar UUID completo"
            >
              ⧉ <code className={s['vd__code']}>{profile.visitorId.slice(0, 8)}…</code>
            </button>
          </div>
        ) : (
          <h1 className={s['vd__title']}>
            Visitante <code className={s['vd__code']}>{profile.visitorId.slice(0, 8)}…</code>
            <button
              type="button"
              className={s['vd__copy']}
              onClick={() => navigator.clipboard?.writeText(profile.visitorId)}
              title="Copiar UUID completo"
              aria-label="Copiar UUID completo"
            >⧉</button>
          </h1>
        )}
      </header>

      <section className={s['vd__kpis']}>
        <KpiCard label="Sessões" value={profile.totalSessions} />
        <KpiCard label="Páginas" value={totalPages} />
        <KpiCard label="Pedidos" value={detail.data.orders.length} />
        <KpiCard label="Receita" value={totalRevenue} format="currency" />
      </section>

      <section className={s['vd__panel']}>
        <h2 className={s['vd__h2']}>Como nos encontrou</h2>
        <div className={s['vd__attr-grid']}>
          <div className={s['vd__attr-block']}>
            <div className={s['vd__attr-label']}>Primeira visita</div>
            <div className={s['vd__attr-row']}>
              <ChannelBadge channel={profile.firstChannelGroup} source={profile.firstUtmSource} />
              <span className={s['vd__attr-meta']}>
                {profile.firstUtmMedium ? `(${profile.firstUtmMedium})` : ''} — {profile.firstUtmCampaign ? `campanha "${profile.firstUtmCampaign}"` : 'sem campanha'}
              </span>
            </div>
            <div className={s['vd__attr-secondary']}>
              {formatLongDateTime(profile.firstSeenAt)} · {formatPath(profile.firstLandingPage)}
            </div>
          </div>

          <div className={s['vd__attr-block']}>
            <div className={s['vd__attr-label']}>Última visita</div>
            <div className={s['vd__attr-row']}>
              <ChannelBadge channel={profile.lastChannelGroup} source={profile.lastUtmSource} />
              <span className={s['vd__attr-meta']}>
                {profile.lastUtmMedium ? `(${profile.lastUtmMedium})` : ''} — {profile.lastUtmCampaign ? `campanha "${profile.lastUtmCampaign}"` : 'sem campanha'}
              </span>
            </div>
            <div className={s['vd__attr-secondary']}>
              {formatLongDateTime(profile.lastSeenAt)}
            </div>
          </div>

          <div className={s['vd__attr-block']}>
            <div className={s['vd__attr-label']}>Dispositivo</div>
            <div className={s['vd__attr-row']}>
              <span>{profile.lastDeviceType ?? '—'}</span>
              <span className={s['vd__attr-meta']}>
                {profile.lastBrowser ?? '—'} / {profile.lastOs ?? '—'}
              </span>
            </div>
            <div className={s['vd__attr-secondary']}>
              {[profile.lastCountry, profile.lastRegion, profile.lastCity].filter(Boolean).join(', ') || '—'}
            </div>
          </div>
        </div>
        <details className={s['vd__details']}>
          <summary>Detalhes técnicos</summary>
          <dl className={s['vd__details-dl']}>
            <div><dt>UTM term (primeira)</dt><dd>{profile.firstUtmTerm ?? '—'}</dd></div>
            <div><dt>UTM content (primeira)</dt><dd>{profile.firstUtmContent ?? '—'}</dd></div>
            <div><dt>UTM term (última)</dt><dd>{profile.lastUtmTerm ?? '—'}</dd></div>
            <div><dt>UTM content (última)</dt><dd>{profile.lastUtmContent ?? '—'}</dd></div>
            <div><dt>Referrer (primeiro)</dt><dd className={s['vd__details-mono']}>{profile.firstReferrer ?? '—'}</dd></div>
            <div><dt>Referrer (último)</dt><dd className={s['vd__details-mono']}>{profile.lastReferrer ?? '—'}</dd></div>
            <div><dt>gclid (primeiro)</dt><dd>{profile.firstGclid ?? '—'}</dd></div>
            <div><dt>gclid (último)</dt><dd>{profile.lastGclid ?? '—'}</dd></div>
            <div><dt>fbclid (primeiro)</dt><dd>{profile.firstFbclid ?? '—'}</dd></div>
            <div><dt>fbclid (último)</dt><dd>{profile.lastFbclid ?? '—'}</dd></div>
            <div><dt>Última landing</dt><dd className={s['vd__details-mono']}>{profile.lastLandingPage ?? '—'}</dd></div>
          </dl>
        </details>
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
        <h2 className={s['vd__h2']}>Sessões ({sessions.length})</h2>
        <ul className={s['vd__sessions']}>
          {sessions.map(sess => {
            const outcome = deriveOutcome({
              pagesViewed: sess.pagesViewed,
              durationSeconds: sess.durationSeconds,
              isBounce: sess.isBounce ?? null,
            });
            return (
              <li key={sess.sessionId}>
                <button type="button" className={s['vd__session-btn']} onClick={() => setOpenSession(sess)}>
                  <div className={s['vd__session-row']}>
                    <RelativeTime ts={sess.startedAt} />
                    <ChannelBadge channel={sess.channelGroup} source={sess.utmSource} />
                    <span className={s['vd__session-meta']}>
                      {sess.durationSeconds != null ? `${Math.floor((sess.durationSeconds ?? 0) / 60)}m ${Math.round((sess.durationSeconds ?? 0) % 60)}s` : '—'}
                    </span>
                    <OutcomeBadge outcome={outcome} />
                  </div>
                  <JourneyBreadcrumb paths={sess.pageJourney ?? []} max={5} />
                </button>
              </li>
            );
          })}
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
