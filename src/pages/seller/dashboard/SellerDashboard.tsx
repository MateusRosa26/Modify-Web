import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerAnalyticsAdapter } from '@hooks/analytics/use-seller-analytics-adapter';
import { useSellerSubscription } from '@hooks/seller/use-seller-subscription';
import { type SellerOrder } from '@hooks/seller/use-seller-orders';
import { OrderCard } from '@components/orders/OrderCard';
import { formatCurrency, formatPercentage, formatNumber } from '@utils/formatters';
import {
  FiPackage,
  FiShoppingCart,
  FiShoppingBag,
  FiClock,
  FiTrendingUp,
  FiTrendingDown,
  FiEye,
  FiPlus,
  FiTag,
  FiStar,
  FiHome,
  FiLayers,
  FiBox,
  FiHeart,
  FiBarChart2,
} from 'react-icons/fi';
import './SellerDashboard.css';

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

type StatsPeriod = '7d' | '30d';

export const SellerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<StatsPeriod>('30d');

  const {
    stats,
    periodComparison,
    recentOrders,
    top5Products,
    isLoading,
    error,
  } = useSellerAnalyticsAdapter(period);

  const getTrendIcon = (value: number) =>
    value >= 0 ? <FiTrendingUp className="stat-trend-icon" /> : <FiTrendingDown className="stat-trend-icon" />;

  const { subscriptionPlan, isLoading: isLoadingSubscription } = useSellerSubscription();

  // Função para obter o badge do plano atual
  const getCurrentPlanBadge = () => {
    if (isLoadingSubscription || !subscriptionPlan) {
      return null;
    }

    // Normalizar PREMIUM para PRO (se necessário)
    const normalizedPlan = subscriptionPlan;

    switch (normalizedPlan) {
      case 'FREE':
        return (
          <span className="subscription-badge subscription-badge-free">
            Free
          </span>
        );
      case 'PLUS':
        return (
          <span className="subscription-badge subscription-badge-plus">
            Plus
          </span>
        );
      case 'PRO':
        return (
          <span className="subscription-badge subscription-badge-pro">
            Pro
          </span>
        );
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="dashboard-loading">
        <div className="loading-spinner"></div>
        <h2>Carregando dashboard...</h2>
        {error && <p className="error-message">Erro: {error.message}</p>}
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-error">
        <h2>Erro ao carregar dashboard</h2>
        <p>{error.message}</p>
      </div>
    );
  }

  return (
    <div className="seller-dashboard">
      {/* Dashboard Header */}
      <div className="dashboard-header-simple">
        <div className="dashboard-header-left">
          <div className="dashboard-title-wrapper">
            <h1>Dashboard</h1>
            {getCurrentPlanBadge() && (
              <div className="subscription-badges-container">
                {getCurrentPlanBadge()}
              </div>
            )}
          </div>
        </div>
        <div className="dashboard-header-actions">
          <div className="period-selector">
            <span className="period-label">Período:</span>
            <button
              type="button"
              className={`period-btn ${period === '7d' ? 'active' : ''}`}
              onClick={() => setPeriod('7d')}
            >
              7 dias
            </button>
            <button
              type="button"
              className={`period-btn ${period === '30d' ? 'active' : ''}`}
              onClick={() => setPeriod('30d')}
            >
              30 dias
            </button>
          </div>
          <button
            type="button"
            className="btn-link btn-insights"
            onClick={() => navigate('/seller/analytics-pro')}
            title="Ver analytics completo"
          >
            <FiBarChart2 size={18} />
            Insights
          </button>
          <button
            type="button"
            className="btn-new-product"
            onClick={() => navigate('/seller/products/new')}
          >
            <FiPlus size={20} />
            Novo Produto
          </button>
        </div>
      </div>

      {/* Estatísticas: comparativo período anterior → atual (equivalente à página de insights) */}
      <div className="stats-section">
        <div className="stats-section-inner">
          <p className="stats-section-period-label">Período anterior → Período atual</p>
          <div className="stats-grid stats-grid-two-rows">
          {/* Card 1: Total de Vendas */}
          <div className="stat-card">
            <div className="stat-icon">
              <FiShoppingCart className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Total de Vendas</h3>
              <div className="evolution-value">{formatCurrency(stats?.totalSales)}</div>
              <div className={`evolution-trend ${periodComparison ? (periodComparison.growthPct.salesRevenue >= 0 ? 'positive' : 'negative') : 'neutral'}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.salesRevenue)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.salesRevenue)) : '0,00%'}</span>
              </div>
              <div className="evolution-transition">
                <span className="evolution-previous">{formatCurrency(periodComparison?.previous.salesRevenue ?? 0)}</span>
                <span className="evolution-arrow">→</span>
                <span className="evolution-current">{formatCurrency(periodComparison?.current.salesRevenue ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 2: Total de Pedidos */}
          <div className="stat-card">
            <div className="stat-icon">
              <FiPackage className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Total de Pedidos</h3>
              <div className="evolution-value">{formatNumber(stats?.totalOrders ?? 0)}</div>
              <div className={`evolution-trend ${periodComparison ? (periodComparison.growthPct.salesCount >= 0 ? 'positive' : 'negative') : 'neutral'}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.salesCount)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.salesCount)) : '0,00%'}</span>
              </div>
              <div className="evolution-transition">
                <span className="evolution-previous">{periodComparison?.previous.salesCount ?? 0}</span>
                <span className="evolution-arrow">→</span>
                <span className="evolution-current">{periodComparison?.current.salesCount ?? 0}</span>
              </div>
            </div>
          </div>
          {/* Card 3: Taxa de Conversão */}
          <div className="stat-card">
            <div className="stat-icon">
              <FiTrendingUp className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Taxa de Conversão</h3>
              <div className="evolution-value">{formatPercentage(stats?.conversion)}</div>
              <div className={`evolution-trend ${periodComparison ? (periodComparison.growthPct.conversion >= 0 ? 'positive' : 'negative') : 'neutral'}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.conversion)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.conversion)) : '0,00%'}</span>
              </div>
              <div className="evolution-transition">
                <span className="evolution-previous">{formatPercentage(periodComparison?.previous.conversion ?? 0)}</span>
                <span className="evolution-arrow">→</span>
                <span className="evolution-current">{formatPercentage(periodComparison?.current.conversion ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 4: Ticket Médio */}
          <div className="stat-card">
            <div className="stat-icon">
              <FiTag className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Ticket Médio</h3>
              <div className="evolution-value">{formatCurrency(stats?.averageTicket)}</div>
              <div className={`evolution-trend ${periodComparison ? (periodComparison.growthPct.avgTicket >= 0 ? 'positive' : 'negative') : 'neutral'}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.avgTicket)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.avgTicket)) : '0,00%'}</span>
              </div>
              <div className="evolution-transition">
                <span className="evolution-previous">{formatCurrency(periodComparison?.previous.avgTicket ?? 0)}</span>
                <span className="evolution-arrow">→</span>
                <span className="evolution-current">{formatCurrency(periodComparison?.current.avgTicket ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 5: Avaliação Média */}
          <div className="stat-card">
            <div className="stat-icon">
              <FiStar className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Avaliação Média</h3>
              <div className="evolution-value">{stats?.rating != null ? stats.rating.toFixed(1) : '—'}</div>
              <div className={`evolution-trend ${periodComparison ? (periodComparison.growthPct.rating >= 0 ? 'positive' : 'negative') : 'neutral'}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.rating)}
                <span>{periodComparison ? (periodComparison.growthPct.rating >= 0 ? '+' : '') + periodComparison.growthPct.rating.toFixed(1) : '0,0'}</span>
              </div>
              <div className="evolution-transition">
                <span className="evolution-previous">{(periodComparison?.previous.rating ?? 0).toFixed(1)}</span>
                <span className="evolution-arrow">→</span>
                <span className="evolution-current">{(periodComparison?.current.rating ?? 0).toFixed(1)}</span>
              </div>
            </div>
          </div>
          {/* Card 6: Favoritos */}
          <div className="stat-card">
            <div className="stat-icon">
              <FiHeart className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Favoritos</h3>
              <div className="evolution-value">{formatNumber(stats?.totalFavorites ?? 0)}</div>
              <div className={`evolution-trend ${periodComparison ? (periodComparison.growthPct.favorites >= 0 ? 'positive' : 'negative') : 'neutral'}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.favorites)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.favorites)) : '0,00%'}</span>
              </div>
              <div className="evolution-transition">
                <span className="evolution-previous">{formatNumber(periodComparison?.previous.favorites ?? 0)}</span>
                <span className="evolution-arrow">→</span>
                <span className="evolution-current">{formatNumber(periodComparison?.current.favorites ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 7: Visitas na Loja */}
          <div className="stat-card">
            <div className="stat-icon">
              <FiHome className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Visitas na Loja</h3>
              <div className="evolution-value">{formatNumber(stats?.storeViews ?? 0)}</div>
              <div className={`evolution-trend ${periodComparison ? (periodComparison.growthPct.storeViews >= 0 ? 'positive' : 'negative') : 'neutral'}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.storeViews)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.storeViews)) : '0,00%'}</span>
              </div>
              <div className="evolution-transition">
                <span className="evolution-previous">{formatNumber(periodComparison?.previous.storeViews ?? 0)}</span>
                <span className="evolution-arrow">→</span>
                <span className="evolution-current">{formatNumber(periodComparison?.current.storeViews ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 8: Visualizações de Produtos */}
          <div className="stat-card">
            <div className="stat-icon">
              <FiEye className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Visualizações de Produtos</h3>
              <div className="evolution-value">{formatNumber(stats?.productViews ?? 0)}</div>
              <div className={`evolution-trend ${periodComparison ? (periodComparison.growthPct.productViews >= 0 ? 'positive' : 'negative') : 'neutral'}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.productViews)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.productViews)) : '0,00%'}</span>
              </div>
              <div className="evolution-transition">
                <span className="evolution-previous">{formatNumber(periodComparison?.previous.productViews ?? 0)}</span>
                <span className="evolution-arrow">→</span>
                <span className="evolution-current">{formatNumber(periodComparison?.current.productViews ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 9: Itens no Carrinho */}
          <div className="stat-card">
            <div className="stat-icon">
              <FiLayers className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Itens no Carrinho</h3>
              <div className="evolution-value">{formatNumber(stats?.cartAdds ?? 0)}</div>
              <div className={`evolution-trend ${periodComparison ? (periodComparison.growthPct.cartAdds >= 0 ? 'positive' : 'negative') : 'neutral'}`}>
                {periodComparison && getTrendIcon(periodComparison.growthPct.cartAdds)}
                <span>{periodComparison ? formatPercentage(Math.abs(periodComparison.growthPct.cartAdds)) : '0,00%'}</span>
              </div>
              <div className="evolution-transition">
                <span className="evolution-previous">{formatNumber(periodComparison?.previous.cartAdds ?? 0)}</span>
                <span className="evolution-arrow">→</span>
                <span className="evolution-current">{formatNumber(periodComparison?.current.cartAdds ?? 0)}</span>
              </div>
            </div>
          </div>
          {/* Card 10: Produtos Ativos */}
          <div className="stat-card">
            <div className="stat-icon">
              <FiShoppingBag className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Produtos Ativos</h3>
              <p className="stat-value">{formatNumber(stats?.activeProducts ?? 0)}</p>
            </div>
          </div>
          {/* Card 11: Estoque Total */}
          <div className="stat-card">
            <div className="stat-icon">
              <FiBox className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Estoque Total</h3>
              <p className="stat-value">{formatNumber(stats?.totalStock ?? 0)}</p>
            </div>
          </div>
          {/* Card 12: Aguardando Envio */}
          <div className="stat-card">
            <div className="stat-icon">
              <FiClock className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Aguardando Envio</h3>
              <p className="stat-value">{formatNumber(stats?.pendingOrders ?? 0)}</p>
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* Atalho: Pedidos para enviar */}
      {stats?.pendingOrders != null && stats.pendingOrders > 0 && (
        <div className="dashboard-actions">
          <button
            type="button"
            className="btn-actions-link"
            onClick={() => navigate('/seller/orders?status=READY_TO_SHIP')}
          >
            {stats.pendingOrders} pedido(s) aguardando envio →
          </button>
        </div>
      )}

      {/* Content Grid */}
      <div className="dashboard-content">
        {/* Recent Orders */}
        <div className="content-card">
          <div className="card-header">
            <h3>Pedidos Recentes</h3>
            <button
              type="button"
              className="btn-link"
              onClick={() => navigate('/seller/orders')}
            >
              Ver todos
            </button>
          </div>
          <div className="card-content">
            {recentOrders && recentOrders.length > 0 ? (
              <div className="orders-list">
                {recentOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order as SellerOrder}
                    onViewDetails={(o) => navigate(`/seller/orders?orderId=${o.id}`)}
                    statusLabels={statusLabels}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state-block">
                <FiPackage className="empty-state-icon" size={40} />
                <p className="empty-state-title">Ainda não há pedidos</p>
                <p className="empty-state-text">Os pedidos aparecerão aqui quando os clientes comprarem.</p>
                <button
                  type="button"
                  className="btn-empty-state"
                  onClick={() => navigate('/seller/orders')}
                >
                  Ver pedidos
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Top 5 Produtos com insights (layout ProductCard) */}
        <div className="content-card dashboard-top5">
          <div className="card-header">
            <h3>Top 5 Produtos</h3>
            <button
              type="button"
              className="btn-link"
              onClick={() => navigate('/seller/products')}
            >
              Gerenciar
            </button>
          </div>
          <div className="card-content">
            {top5Products && top5Products.length > 0 ? (
              <div className="products-list dashboard-top5-list">
                {top5Products.map((product: any) => {
                  const images = product.images ?? [];
                  const mainImage = images.find((img: any) => img.is_primary) || images[0];
                  const handleCardClick = () => navigate('/seller/products');
                  const handleKeyDown = (e: React.KeyboardEvent) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleCardClick();
                    }
                  };
                  const stockAlertClass = product.stockStatus === 'out_of_stock' ? 'product-card--out-of-stock' : product.stockStatus === 'low_stock' ? 'product-card--low-stock' : '';
                  return (
                    <div
                      key={product.id}
                      className={`product-card${stockAlertClass ? ` ${stockAlertClass}` : ''}`}
                      role="button"
                      tabIndex={0}
                      onClick={handleCardClick}
                      onKeyDown={handleKeyDown}
                    >
                      <div className="product-image-wrapper">
                        <div className="product-image">
                          {mainImage?.image ? (
                            <img
                              src={mainImage.image}
                              alt={mainImage.alt_text || product.name}
                            />
                          ) : (
                            <div className="no-image">
                              <FiBox size={48} style={{ opacity: 0.3 }} />
                            </div>
                          )}
                        </div>
                        <div className="product-price-badge-column">
                          <div className="product-pricing">
                            <span className="regular-price">{formatCurrency(product.price)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="product-info">
                        <h4 className="product-name">{product.name}</h4>
                        <div className="product-stats">
                          <div className="product-stats-row-metrics-1">
                            <span className="views-count">
                              <FiEye size={16} />
                              {formatNumber(product._views ?? product.viewsThisMonth ?? 0)} visualizações
                            </span>
                            <span className="sales-count">
                              <FiShoppingBag size={16} />
                              {formatNumber(product._sales ?? product.salesThisMonth ?? 0)} vendas
                            </span>
                          </div>
                          <div className="product-stats-row-metrics-2">
                            <span className="favorites-count">
                              <FiHeart size={16} />
                              {product.totalFavorites ?? 0} favoritos
                            </span>
                            <span className="cart-additions-count">
                              <FiShoppingCart size={16} />
                              {product.cartAdditionsThisMonth ?? 0} adições ao carrinho
                            </span>
                          </div>
                          <div className="product-stats-row-status">
                            <span className={`status-badge status-${(product.status || '').toLowerCase()}`}>
                              {product.status === 'ACTIVE' ? 'Ativo' :
                               product.status === 'DISCONTINUED' ? 'Inativo' :
                               product.status === 'DRAFT' ? 'Rascunho' :
                               product.status === 'ARCHIVED' ? 'Arquivado' :
                               product.status === 'SOLD_OUT' ? 'Esgotado' :
                               product.status || '—'}
                            </span>
                            <span className={`stock-status ${product.stockStatus || 'in_stock'}`}>
                              {product.stockStatus === 'out_of_stock' ? 'Sem estoque' :
                               product.stockStatus === 'low_stock' ? 'Estoque baixo' :
                               'Em estoque'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state-block">
                <FiShoppingBag className="empty-state-icon" size={40} />
                <p className="empty-state-title">Nenhum produto cadastrado</p>
                <p className="empty-state-text">Cadastre produtos para ver o Top 5 com desempenho no período.</p>
                <button
                  type="button"
                  className="btn-empty-state"
                  onClick={() => navigate('/seller/products/new')}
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