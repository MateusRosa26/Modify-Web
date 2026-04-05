import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerAnalyticsAdapter } from '@hooks/analytics/use-seller-analytics-adapter';
import { type SellerOrder } from '@hooks/seller/use-seller-orders';
import { OrderCard } from '@components/orders/OrderCard';
import { formatCurrency, formatNumber } from '@utils/formatters';
import {
  FiDollarSign,
  FiShoppingBag,
  FiStar,
  FiTruck,
  FiBox,
  FiChevronRight,
  FiPlus,
  FiPackage,
} from 'react-icons/fi';
import s from './SellerDashboard.module.css';

const statusLabels: Record<string, string> = {
  PENDING_PAYMENT: 'Aguardando Pagamento',
  PAYMENT_CONFIRMED: 'Pagamento Confirmado',
  READY_TO_SHIP: 'Pronto para envio',
  IN_PRODUCTION: 'Em produção',
  LABEL_GENERATED: 'Etiqueta Gerada',
  LABEL_EXPIRED: 'Etiqueta Expirada',
  SHIPPED: 'Postado',
  DELIVERED: 'Concluído',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
  REFUNDED: 'Reembolsado',
  DISPUTED: 'Em Disputa',
};

// --- Trend Arrow SVG ---
const TrendArrow: React.FC<{ direction: 'up' | 'down' }> = ({ direction }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {direction === 'up' ? (
      <polyline points="18 15 12 9 6 15" />
    ) : (
      <polyline points="6 9 12 15 18 9" />
    )}
  </svg>
);

// --- KPI Card ---
interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  trend?: { value: number; isPercentage: boolean };
  subtitle?: string;
  previous?: string;
  current?: string;
}

const KpiCard: React.FC<KpiCardProps> = ({
  icon,
  label,
  value,
  trend,
  subtitle,
  previous,
  current,
}) => {
  const trendClass = trend
    ? trend.value > 0
      ? s['kpi-trend--up']
      : trend.value < 0
        ? s['kpi-trend--down']
        : s['kpi-trend--neutral']
    : '';

  return (
    <div className={s['kpi-card']}>
      <div className={s['kpi-icon']}>{icon}</div>
      <h3 className={s['kpi-label']}>{label}</h3>
      <p className={s['kpi-value']}>{value}</p>

      {trend && trend.value !== 0 ? (
        <div className={`${s['kpi-trend']} ${trendClass}`}>
          <TrendArrow direction={trend.value > 0 ? 'up' : 'down'} />
          {trend.isPercentage
            ? `${Math.abs(trend.value).toFixed(0)}%`
            : Math.abs(trend.value).toFixed(1)}
        </div>
      ) : trend && trend.value === 0 ? (
        <div className={`${s['kpi-trend']} ${s['kpi-trend--neutral']}`}>—</div>
      ) : null}

      {subtitle && <div className={s['kpi-subtitle']}>{subtitle}</div>}

      {previous && current && (
        <div className={s['kpi-transition']}>
          <span className={s['kpi-transition-prev']}>{previous}</span>
          <span className={s['kpi-transition-arrow']}>→</span>
          <span className={s['kpi-transition-curr']}>{current}</span>
        </div>
      )}
    </div>
  );
};

// --- Main Component ---
export const SellerDashboard: React.FC = () => {
  const navigate = useNavigate();

  const {
    stats,
    periodComparison,
    recentOrders,
    products,
    isLoading,
    error,
  } = useSellerAnalyticsAdapter('30d');

  // Derive low-stock products
  const lowStockCount = useMemo(() => {
    if (!products?.length) return 0;
    return products.filter((p: any) => {
      const qty = Number((p as any).stock_quantity ?? (p as any).total_stock ?? 0);
      return qty > 0 && qty < 5;
    }).length;
  }, [products]);

  const hasAlerts = (stats?.pendingOrders ?? 0) > 0 || lowStockCount > 0;
  const alertCount = (((stats?.pendingOrders ?? 0) > 0 ? 1 : 0) + (lowStockCount > 0 ? 1 : 0));

  if (isLoading) {
    return (
      <div className={s['dashboard-loading']}>
        <div className="loading-spinner"></div>
        <h2>Carregando...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s['dashboard-error']}>
        <h2>Erro ao carregar</h2>
        <p>{error.message}</p>
      </div>
    );
  }

  const growth = periodComparison?.growthPct;
  const prev = periodComparison?.previous;
  const curr = periodComparison?.current;

  return (
    <div className={s['seller-dashboard']}>
      {/* Header */}
      <div className={s['dashboard-header']}>
        <h1>Início</h1>
        <button
          type="button"
          className={s['btn-new-product']}
          onClick={() => navigate('/vendedor/produtos/novo')}
        >
          <FiPlus size={18} />
          Novo Produto
        </button>
      </div>

      {/* KPIs */}
      <div className={s['kpi-grid']}>
        <KpiCard
          icon={<FiDollarSign size={24} />}
          label="Receita"
          value={formatCurrency(stats?.totalSales ?? 0)}
          trend={{ value: growth?.salesRevenue ?? 0, isPercentage: true }}
          previous={formatCurrency(prev?.salesRevenue ?? 0)}
          current={formatCurrency(curr?.salesRevenue ?? 0)}
        />
        <KpiCard
          icon={<FiShoppingBag size={24} />}
          label="Vendas"
          value={formatNumber(stats?.totalOrders ?? 0)}
          trend={{ value: growth?.salesCount ?? 0, isPercentage: true }}
          previous={String(prev?.salesCount ?? 0)}
          current={String(curr?.salesCount ?? 0)}
        />
        <KpiCard
          icon={<FiStar size={24} />}
          label="Avaliação"
          value={stats?.rating != null && stats.rating > 0 ? stats.rating.toFixed(1) : '—'}
          trend={
            stats?.rating != null && stats.rating > 0
              ? { value: growth?.rating ?? 0, isPercentage: false }
              : undefined
          }
          previous={
            prev?.rating != null && prev.rating > 0
              ? prev.rating.toFixed(1)
              : undefined
          }
          current={
            curr?.rating != null && curr.rating > 0
              ? curr.rating.toFixed(1)
              : undefined
          }
        />
        <KpiCard
          icon={<FiTruck size={24} />}
          label="Pedidos Pendentes"
          value={formatNumber(stats?.pendingOrders ?? 0)}
          subtitle="aguardando envio"
        />
      </div>

      {/* Content: Alerts + Orders */}
      <div
        className={`${s['content-grid']} ${!hasAlerts ? s['content-grid--full'] : ''}`}
      >
        {/* Ações Pendentes */}
        {hasAlerts && (
          <div className={s['section-card']}>
            <div className={s['section-header']}>
              <h3>Ações Pendentes</h3>
              <span className={s['section-header-badge']}>{alertCount}</span>
            </div>
            <div className={s['alert-list']}>
              {(stats?.pendingOrders ?? 0) > 0 && (
                <div
                  className={`${s['alert-item']} ${s['alert-item--orders']}`}
                  onClick={() => navigate('/vendedor/pedidos?status=READY_TO_SHIP')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate('/vendedor/pedidos?status=READY_TO_SHIP');
                    }
                  }}
                >
                  <FiTruck
                    size={18}
                    className={`${s['alert-icon']} ${s['alert-icon--orders']}`}
                  />
                  <div className={s['alert-content']}>
                    <div className={s['alert-title']}>
                      {stats!.pendingOrders} pedido{stats!.pendingOrders > 1 ? 's' : ''} aguardando
                      envio
                    </div>
                    <div className={s['alert-subtitle']}>Preparar e despachar</div>
                  </div>
                  <FiChevronRight size={16} className={s['alert-chevron']} />
                </div>
              )}
              {lowStockCount > 0 && (
                <div
                  className={`${s['alert-item']} ${s['alert-item--stock']}`}
                  onClick={() => navigate('/vendedor/produtos')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate('/vendedor/produtos');
                    }
                  }}
                >
                  <FiBox
                    size={18}
                    className={`${s['alert-icon']} ${s['alert-icon--stock']}`}
                  />
                  <div className={s['alert-content']}>
                    <div className={s['alert-title']}>
                      {lowStockCount} produto{lowStockCount > 1 ? 's' : ''} com estoque baixo
                    </div>
                    <div className={s['alert-subtitle']}>Menos de 5 unidades</div>
                  </div>
                  <FiChevronRight size={16} className={s['alert-chevron']} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Pedidos Recentes */}
        <div className={s['section-card']}>
          <div className={s['section-header']}>
            <h3>Pedidos Recentes</h3>
            <button
              type="button"
              className={s['section-header-link']}
              onClick={() => navigate('/vendedor/pedidos')}
            >
              Ver todos →
            </button>
          </div>
          <div className={s['section-body']}>
            {recentOrders && recentOrders.length > 0 ? (
              <div className={s['orders-list']}>
                {recentOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order as SellerOrder}
                    onViewDetails={(o) => navigate(`/vendedor/pedidos?orderId=${o.id}`)}
                    statusLabels={statusLabels}
                  />
                ))}
              </div>
            ) : (
              <div className={s['empty-state']}>
                <FiPackage className={s['empty-state-icon']} size={40} />
                <p className={s['empty-state-title']}>Ainda não há pedidos</p>
                <p className={s['empty-state-text']}>
                  Os pedidos aparecerão aqui quando os clientes comprarem.
                </p>
                <button
                  type="button"
                  className={s['btn-empty-state']}
                  onClick={() => navigate('/vendedor/produtos/novo')}
                >
                  Cadastrar primeiro produto
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
