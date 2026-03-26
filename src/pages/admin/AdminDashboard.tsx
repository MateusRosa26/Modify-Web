import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { ROUTES } from '@constants/routes';
import { useAdminSiteAccess } from '@hooks/admin/use-admin-site-access';
import { useAdminDashboardStats } from '@hooks/admin/use-admin-dashboard-stats';
import './AdminDashboard.module.css';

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

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDateShort(dateStr: string): string {
  const parts = dateStr.split('-');
  return `${parts[2]}/${parts[1]}`;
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
    refetch: refetchAccess,
  } = useAdminSiteAccess(0);

  const {
    summaryCards,
    dailySales,
    monthlyRevenue,
    funnel,
    topProducts,
    topSellers,
    isLoading: statsLoading,
    refetch: refetchStats,
  } = useAdminDashboardStats();

  const handleRefresh = () => {
    refetchAccess();
    refetchStats();
  };

  const dailySalesFormatted = dailySales.map((d) => ({
    ...d,
    label: formatDateShort(d.date),
  }));

  return (
    <div className="admin-dashboard">
      <Helmet>
        <title>Dashboard — Admin | Modify</title>
      </Helmet>

      <nav className="admin-breadcrumb" aria-label="Navegação">
        <Link to={ROUTES.ADMIN_DASHBOARD}>Admin</Link>
        <span className="admin-breadcrumb-sep">/</span>
        <span>Dashboard</span>
      </nav>

      <header className="admin-dashboard-header">
        <div className="admin-dashboard-header-row">
          <div>
            <h1>Painel administrativo</h1>
            <p className="admin-dashboard-subtitle">Área restrita ao administrador</p>
          </div>
          <button type="button" className="admin-dashboard-refresh" onClick={handleRefresh}>
            Atualizar
          </button>
        </div>
      </header>

      {/* ── Summary Cards ── */}
      <section className="admin-dash-cards">
        {statsLoading ? (
          <p className="admin-dashboard-loading">Carregando resumo...</p>
        ) : summaryCards ? (
          <>
            <div className="admin-dash-card">
              <span className="admin-dash-card-label">Total Vendas (mês)</span>
              <span className="admin-dash-card-value">{summaryCards.totalOrders}</span>
            </div>
            <div className="admin-dash-card">
              <span className="admin-dash-card-label">Receita (mês)</span>
              <span className="admin-dash-card-value">{formatBRL(summaryCards.totalRevenue)}</span>
            </div>
            <div className="admin-dash-card">
              <span className="admin-dash-card-label">Novos Usuários (mês)</span>
              <span className="admin-dash-card-value">{summaryCards.newUsers}</span>
            </div>
            <div className="admin-dash-card">
              <span className="admin-dash-card-label">Ticket Médio</span>
              <span className="admin-dash-card-value">{formatBRL(summaryCards.averageTicket)}</span>
            </div>
          </>
        ) : null}
      </section>

      {/* ── Charts ── */}
      <section className="admin-dash-charts">
        <div className="admin-dashboard-card">
          <h2>Vendas por dia (últimos 30 dias)</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={dailySalesFormatted}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} />
              <Tooltip
                formatter={(value) => [Number(value), 'Pedidos']}
                labelFormatter={(label: string) => `Data: ${label}`}
              />
              <Bar dataKey="orders" fill="#e6a57e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="admin-dashboard-card">
          <h2>Receita mensal (últimos 6 meses)</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={monthlyRevenue}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v: number) => `R$${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(value: number) => [formatBRL(value), 'Receita']} />
              <Line
                type="monotone"
                dataKey="revenue"
                stroke="#1a1a2e"
                strokeWidth={2}
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="admin-dashboard-card">
          <h2>Funil de conversão (últimos 30 dias)</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={funnel} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis type="category" dataKey="step" width={100} tick={{ fontSize: 13 }} />
              <Tooltip formatter={(value: number) => [value, 'Eventos']} />
              <Bar dataKey="count" fill="#e6a57e" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* ── Rankings ── */}
      <section className="admin-dash-rankings">
        <div className="admin-dashboard-card">
          <h2>Top 5 Produtos</h2>
          {topProducts.length > 0 ? (
            <div className="admin-dashboard-table-wrap">
              <table className="admin-dashboard-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Nome</th>
                    <th>Qtd vendida</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((p, i) => (
                    <tr key={p.name}>
                      <td>{i + 1}</td>
                      <td>{p.name}</td>
                      <td>{p.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="admin-dashboard-empty">Sem dados no período.</p>
          )}
        </div>

        <div className="admin-dashboard-card">
          <h2>Top 5 Vendedores</h2>
          {topSellers.length > 0 ? (
            <div className="admin-dashboard-table-wrap">
              <table className="admin-dashboard-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Loja</th>
                    <th>Receita</th>
                  </tr>
                </thead>
                <tbody>
                  {topSellers.map((s, i) => (
                    <tr key={s.name}>
                      <td>{i + 1}</td>
                      <td>{s.name}</td>
                      <td>{formatBRL(s.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="admin-dashboard-empty">Sem dados no período.</p>
          )}
        </div>
      </section>

      {/* ── Events table (existing) ── */}
      <section className="admin-dashboard-content">
        <div className="admin-dashboard-card admin-dashboard-card--access">
          <div className="admin-dashboard-card-header">
            <h2>Acessos do site</h2>
          </div>

          {summaryError && (
            <p className="admin-dashboard-error">Erro ao carregar resumo: {String(summaryError)}</p>
          )}

          {summaryLoading ? (
            <p className="admin-dashboard-loading">Carregando resumo...</p>
          ) : summary ? (
            <>
              <div className="admin-dashboard-summary">
                <div className="admin-dashboard-stat">
                  <span className="admin-dashboard-stat-value">{summary.totalEvents}</span>
                  <span className="admin-dashboard-stat-label">Total de eventos</span>
                </div>
                {summary.dateRange && (
                  <div className="admin-dashboard-stat">
                    <span className="admin-dashboard-stat-label">Período</span>
                    <span className="admin-dashboard-stat-value admin-dashboard-stat-value--small">
                      {formatDate(summary.dateRange.min)} até {formatDate(summary.dateRange.max)}
                    </span>
                  </div>
                )}
              </div>
              {summary.byEventType.length > 0 && (
                <div className="admin-dashboard-breakdown">
                  <h3>Por tipo de evento</h3>
                  <ul className="admin-dashboard-event-types">
                    {summary.byEventType.map(({ event_type, count }) => (
                      <li key={event_type}>
                        <span className="admin-dashboard-event-type-name">
                          {EVENT_LABELS[event_type] ?? event_type}
                        </span>
                        <span className="admin-dashboard-event-type-count">{count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : null}

          <h3 className="admin-dashboard-events-title">Últimos eventos (50)</h3>
          {eventsError && (
            <p className="admin-dashboard-error">Erro ao carregar eventos: {String(eventsError)}</p>
          )}
          {eventsLoading ? (
            <p className="admin-dashboard-loading">Carregando eventos...</p>
          ) : events.length > 0 ? (
            <div className="admin-dashboard-table-wrap">
              <table className="admin-dashboard-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Vendedor</th>
                    <th>Produto</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((ev) => (
                    <tr key={ev.id}>
                      <td>{formatDate(ev.created_at)}</td>
                      <td>{EVENT_LABELS[ev.event_type] ?? ev.event_type}</td>
                      <td title={ev.seller_id ?? undefined}>{ev.seller_name ?? ev.seller_id ?? '—'}</td>
                      <td title={ev.product_id ?? undefined}>{ev.product_name ?? ev.product_id ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="admin-dashboard-empty">Nenhum evento registrado.</p>
          )}
        </div>

        {accessLogs.length > 0 && (
          <div className="admin-dashboard-card">
            <h2>Logs de acesso (access_logs)</h2>
            {accessLogsLoading ? (
              <p className="admin-dashboard-loading">Carregando...</p>
            ) : (
              <div className="admin-dashboard-table-wrap">
                <table className="admin-dashboard-table">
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
