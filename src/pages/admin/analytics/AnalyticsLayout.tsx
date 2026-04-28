import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ROUTES } from '@constants/routes';
import { AnalyticsFilters } from '@components/admin/analytics/AnalyticsFilters';
import s from './AnalyticsLayout.module.css';

type Tab = { to: string; label: string; end?: boolean };

const TABS: readonly Tab[] = [
  { to: ROUTES.ADMIN_ANALYTICS, label: 'Visão Geral', end: true },
  { to: ROUTES.ADMIN_ANALYTICS_ACQUISITION, label: 'Aquisição' },
  { to: ROUTES.ADMIN_ANALYTICS_BEHAVIOR, label: 'Comportamento' },
  { to: ROUTES.ADMIN_ANALYTICS_REALTIME, label: 'Tempo Real' },
  { to: ROUTES.ADMIN_ANALYTICS_SESSIONS, label: 'Sessões' },
  { to: ROUTES.ADMIN_ANALYTICS_VISITORS, label: 'Visitantes' },
];

export const AnalyticsLayout: React.FC = () => {
  return (
    <div className={s['an-layout']}>
      <Helmet>
        <title>Analytics — Modify Admin</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <header className={s['an-header']}>
        <h1 className={s['an-title']}>Analytics</h1>
        <nav className={s['an-tabs']}>
          {TABS.map(t => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `${s['an-tab']}${isActive ? ` ${s['an-tab--active']}` : ''}`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
        <AnalyticsFilters />
      </header>
      <div className={s['an-content']}>
        <Outlet />
      </div>
    </div>
  );
};
