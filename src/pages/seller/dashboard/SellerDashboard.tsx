import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerAnalyticsAdapter } from '@hooks/analytics/use-seller-analytics-adapter';
import { useSellerSubscription } from '@hooks/seller/use-seller-subscription';
import { formatCurrency, formatPercentage, formatNumber, formatRelativeDate } from '@utils/formatters';
import {
  FiPackage,
  FiShoppingCart,
  FiShoppingBag,
  FiClock,
  FiTrendingUp,
  FiEye,
  FiPlus,
  FiTag,
  FiStar,
  FiHome,
  FiLayers,
  FiBox,
  FiHeart,
} from 'react-icons/fi';
import './SellerDashboard.css';

type StatsPeriod = '7d' | '30d';

export const SellerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<StatsPeriod>('30d');

  const {
    stats,
    recentOrders,
    products,
    top5Products,
    isLoading,
    error,
  } = useSellerAnalyticsAdapter(period);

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
          <h1>Dashboard</h1>
          {getCurrentPlanBadge() && (
            <div className="subscription-badges-container">
              {getCurrentPlanBadge()}
            </div>
          )}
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
            className="btn-new-product"
            onClick={() => navigate('/seller/products/new')}
          >
            <FiPlus size={20} />
            Novo Produto
          </button>
        </div>
      </div>

      {/* Estatísticas: uma seção, 2 linhas (6 colunas × 2) */}
      <div className="stats-section">
        <div className="stats-grid stats-grid-two-rows">
          <div className="stat-card">
            <div className="stat-icon">
              <FiShoppingCart className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Total de Vendas</h3>
              <p className="stat-value">{formatCurrency(stats?.totalSales)}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <FiPackage className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Total de Pedidos</h3>
              <p className="stat-value">{formatNumber(stats?.totalOrders ?? 0)}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <FiTag className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Ticket Médio</h3>
              <p className="stat-value">{formatCurrency(stats?.averageTicket)}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <FiTrendingUp className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Taxa de Conversão</h3>
              <p className="stat-value">{formatPercentage(stats?.conversion)}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <FiEye className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Visualizações de Produtos</h3>
              <p className="stat-value">{formatNumber(stats?.productViews ?? 0)}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <FiHome className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Visitas na Loja</h3>
              <p className="stat-value">{formatNumber(stats?.storeViews ?? 0)}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <FiLayers className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Itens no Carrinho</h3>
              <p className="stat-value">{formatNumber(stats?.cartAdds ?? 0)}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <FiStar className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Avaliação Média</h3>
              <p className="stat-value">{stats?.rating != null ? stats.rating.toFixed(1) : '—'}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <FiShoppingBag className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Produtos Ativos</h3>
              <p className="stat-value">{formatNumber(stats?.activeProducts ?? 0)}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <FiClock className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Aguardando Envio</h3>
              <p className="stat-value">{formatNumber(stats?.pendingOrders ?? 0)}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <FiBox className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Estoque Total</h3>
              <p className="stat-value">{formatNumber(stats?.totalStock ?? 0)}</p>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon">
              <FiHeart className="stat-icon-react" />
            </div>
            <div className="stat-content">
              <h3>Favoritos</h3>
              <p className="stat-value">{formatNumber(stats?.totalFavorites ?? 0)}</p>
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
            onClick={() => navigate('/seller/orders')}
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
                {recentOrders.map(order => (
                  <button
                    type="button"
                    key={order.id}
                    className="order-item order-item-clickable"
                    onClick={() => navigate('/seller/orders')}
                  >
                    <div className="order-info">
                      <span className="order-number">#{order.order_number}</span>
                      <span className="order-customer">{(order as any).customer_name ?? 'Cliente'}</span>
                      <span className="order-date">{formatRelativeDate((order as any).created_at)}</span>
                    </div>
                    <div className="order-details">
                      <span className="order-value">{formatCurrency(order.total_amount)}</span>
                      <span className={`order-status status-${order.status?.toLowerCase()}`}>
                        {order.status === 'PENDING_PAYMENT' ? 'Aguardando pagamento' :
                         order.status === 'PAYMENT_CONFIRMED' ? 'Pagamento confirmado' :
                         order.status === 'READY_TO_SHIP' ? 'Pronto para envio' :
                         order.status === 'IN_PRODUCTION' ? 'Em produção' :
                         order.status === 'SHIPPED' ? 'Enviado' :
                         order.status === 'DELIVERED' ? 'Entregue' :
                         order.status === 'CANCELLED' ? 'Cancelado' :
                         order.status}
                      </span>
                    </div>
                  </button>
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

        {/* Top 5 Produtos com insights */}
        <div className="content-card">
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
              <div className="products-list">
                {top5Products.map((product: any) => (
                  <button
                    type="button"
                    key={product.id}
                    className="product-item product-item-clickable"
                    onClick={() => navigate('/seller/products')}
                  >
                    <div className="product-info">
                      <span className="product-name">{product.name}</span>
                      <span className="product-price">{formatCurrency(product.price)}</span>
                      <div className="product-insights">
                        <span>Visualizações: {formatNumber(product._views ?? 0)}</span>
                        <span>Vendas (período): {formatNumber(product._sales ?? 0)}</span>
                        <span>Receita: {formatCurrency(product._revenue)}</span>
                      </div>
                    </div>
                    <div className="product-details">
                      <span className="product-stock">Estoque: {product.stock_quantity ?? product.total_stock ?? 0}</span>
                      <span className={`product-status status-${product.status?.toLowerCase()}`}>
                        {product.status === 'ACTIVE' ? 'Ativo' :
                         product.status === 'DISCONTINUED' ? 'Inativo' :
                         product.status === 'DRAFT' ? 'Rascunho' :
                         product.status === 'ARCHIVED' ? 'Arquivado' :
                         product.status === 'SOLD_OUT' ? 'Esgotado' :
                         product.status}
                      </span>
                    </div>
                  </button>
                ))}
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