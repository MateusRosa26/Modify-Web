import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';
import { useAdminSiteAccess } from '@hooks/admin/use-admin-site-access';
import s from './AdminDashboard.module.css';

const EVENT_LABELS: Record<string, string> = {
  product_view: 'Visualização de produto',
  store_view: 'Visualização de loja',
  cart_add: 'Adição ao carrinho',
  cart_remove: 'Remoção do carrinho',
  wishlist_add: 'Adição à lista de desejos',
  wishlist_remove: 'Remoção da lista de desejos',
  checkout_start: 'Início do checkout',
  checkout_step: 'Passo do checkout',
  order_review: 'Revisão do pedido',
  sale: 'Venda',
  search: 'Busca',
  filter_applied: 'Filtro aplicado',
  coupon_applied: 'Cupom aplicado',
  coupon_removed: 'Cupom removido',
  payment_method_selected: 'Método de pagamento selecionado',
};

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AdminDashboard: React.FC = () => {
  const {
    summary,
    summaryLoading,
    summaryError,
    events,
    eventsLoading,
    eventsError,
    accessLogs,
    accessLogsLoading,
    refetch,
  } = useAdminSiteAccess(0);

  return (
    <div className={s['admin-dashboard']}>
      <Helmet>
        <title>Dashboard — Admin | Modify</title>
      </Helmet>
      <nav className="admin-breadcrumb" aria-label="Navegação">
        <Link to={ROUTES.ADMIN_DASHBOARD}>Admin</Link>
        <span className="admin-breadcrumb-sep">/</span>
        <span>Dashboard</span>
      </nav>
      <header className={s['admin-dashboard-header']}>
        <h1>Painel administrativo</h1>
        <p className={s['admin-dashboard-subtitle']}>Área restrita ao administrador</p>
      </header>

      <section className={s['admin-dashboard-content']}>
        <div className={s['admin-dashboard-card']}>
          <h2>Bem-vindo à área admin</h2>
          <p>
            Aqui você pode gerenciar configurações da plataforma, usuários e conteúdo.
            Use a seção &quot;Acessos do site&quot; para ver todos os eventos de analytics.
          </p>
        </div>

        <div className={`${s['admin-dashboard-card']} ${s['admin-dashboard-card--access']}`}>
          <div className={s['admin-dashboard-card-header']}>
            <h2>Acessos do site</h2>
            <button type="button" className={s['admin-dashboard-refresh']} onClick={() => refetch()}>
              Atualizar
            </button>
          </div>

          {summaryError && (
            <p className={s['admin-dashboard-error']}>Erro ao carregar resumo: {String(summaryError)}</p>
          )}

          {summaryLoading ? (
            <p className={s['admin-dashboard-loading']}>Carregando resumo...</p>
          ) : summary ? (
            <>
              <div className={s['admin-dashboard-summary']}>
                <div className={s['admin-dashboard-stat']}>
                  <span className={s['admin-dashboard-stat-value']}>{summary.totalEvents}</span>
                  <span className={s['admin-dashboard-stat-label']}>Total de eventos</span>
                </div>
                {summary.dateRange && (
                  <div className={s['admin-dashboard-stat']}>
                    <span className={s['admin-dashboard-stat-label']}>Período</span>
                    <span className={`${s['admin-dashboard-stat-value']} ${s['admin-dashboard-stat-value--small']}`}>
                      {formatDate(summary.dateRange.min)} até {formatDate(summary.dateRange.max)}
                    </span>
                  </div>
                )}
              </div>
              {summary.byEventType.length > 0 && (
                <div className={s['admin-dashboard-breakdown']}>
                  <h3>Por tipo de evento</h3>
                  <ul className={s['admin-dashboard-event-types']}>
                    {summary.byEventType.map(({ event_type, count }) => (
                      <li key={event_type}>
                        <span className={s['admin-dashboard-event-type-name']}>
                          {EVENT_LABELS[event_type] ?? event_type}
                        </span>
                        <span className={s['admin-dashboard-event-type-count']}>{count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : null}

          <h3 className={s['admin-dashboard-events-title']}>Últimos eventos (50)</h3>
          {eventsError && (
            <p className={s['admin-dashboard-error']}>Erro ao carregar eventos: {String(eventsError)}</p>
          )}
          {eventsLoading ? (
            <p className={s['admin-dashboard-loading']}>Carregando eventos...</p>
          ) : events.length > 0 ? (
            <div className={s['admin-dashboard-table-wrap']}>
              <table className={s['admin-dashboard-table']}>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Seller ID</th>
                    <th>Product ID</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((ev) => (
                    <tr key={ev.id}>
                      <td>{formatDate(ev.created_at)}</td>
                      <td>{EVENT_LABELS[ev.event_type] ?? ev.event_type}</td>
                      <td className={s['admin-dashboard-cell-id']}>{ev.seller_id ?? '—'}</td>
                      <td className={s['admin-dashboard-cell-id']}>{ev.product_id ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className={s['admin-dashboard-empty']}>Nenhum evento registrado.</p>
          )}
        </div>

        {accessLogs.length > 0 && (
          <div className={s['admin-dashboard-card']}>
            <h2>Logs de acesso (access_logs)</h2>
            {accessLogsLoading ? (
              <p className={s['admin-dashboard-loading']}>Carregando...</p>
            ) : (
              <div className={s['admin-dashboard-table-wrap']}>
                <table className={s['admin-dashboard-table']}>
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Ação</th>
                      <th>Endpoint</th>
                      <th>Método</th>
                      <th>Status</th>
                      <th>IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accessLogs.slice(0, 20).map((log: Record<string, unknown>) => (
                      <tr key={String(log.id)}>
                        <td>{log.created_at ? formatDate(String(log.created_at)) : '—'}</td>
                        <td>{String(log.action ?? '—')}</td>
                        <td>{String(log.endpoint ?? '—')}</td>
                        <td>{String(log.method ?? '—')}</td>
                        <td>{log.status_code != null ? String(log.status_code) : '—'}</td>
                        <td>{String(log.ip_address ?? '—')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
