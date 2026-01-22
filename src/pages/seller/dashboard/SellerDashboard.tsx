import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerAnalyticsAdapter } from '@hooks/analytics/use-seller-analytics-adapter';
import { useSellerSubscription } from '@hooks/seller/use-seller-subscription';
import { formatCurrency, formatPercentage, formatNumber } from '@utils/formatters';
import { FiPackage, FiShoppingCart, FiShoppingBag, FiClock, FiTrendingUp, FiEye, FiPlus } from 'react-icons/fi';
import './SellerDashboard.css';

export const SellerDashboard: React.FC = () => {
  const navigate = useNavigate();
  console.log("🔍 SellerDashboard: Iniciando componente");

  const {
    stats,
    recentOrders,
    products,
    isLoading,
    error
  } = useSellerAnalyticsAdapter();

  const { subscriptionPlan, isLoading: isLoadingSubscription } = useSellerSubscription();

  console.log("🔍 SellerDashboard: Dados recebidos", {
    stats,
    recentOrders,
    products,
    isLoading,
    error
  });

  // Função para obter o badge do plano atual
  const getCurrentPlanBadge = () => {
    if (isLoadingSubscription || !subscriptionPlan) {
      return null;
    }

    // Normalizar PREMIUM para PRO
    const normalizedPlan = subscriptionPlan === 'PREMIUM' ? 'PRO' : subscriptionPlan;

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
        <button 
          className="btn-new-product"
          onClick={() => navigate('/seller/products/new')}
        >
          <FiPlus size={20} />
          Novo Produto
        </button>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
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
            <p className="stat-value">{stats?.totalOrders || 0}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <FiShoppingBag className="stat-icon-react" />
          </div>
          <div className="stat-content">
            <h3>Produtos Ativos</h3>
            <p className="stat-value">{stats?.activeProducts || 0}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <FiClock className="stat-icon-react" />
          </div>
          <div className="stat-content">
            <h3>Aguardando Envio</h3>
            <p className="stat-value">{stats?.pendingOrders || 0}</p>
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
            <h3>Visitas</h3>
            <p className="stat-value">{formatNumber(stats?.visits)}</p>
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div className="dashboard-content">
        {/* Recent Orders */}
        <div className="content-card">
          <div className="card-header">
            <h3>Pedidos Recentes</h3>
            <button 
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
                  <div key={order.id} className="order-item">
                    <div className="order-info">
                      <span className="order-number">#{order.order_number}</span>
                      <span className="order-customer">{order.customer_id}</span>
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
                  </div>
                ))}
              </div>
            ) : (
              <p className="empty-state">Nenhum pedido encontrado.</p>
            )}
          </div>
        </div>

        {/* Products */}
        <div className="content-card">
          <div className="card-header">
            <h3>Produtos</h3>
            <button 
              className="btn-link"
              onClick={() => navigate('/seller/products')}
            >
              Gerenciar
            </button>
          </div>
          <div className="card-content">
            {products && products.length > 0 ? (
              <div className="products-list">
                {products.slice(0, 5).map(product => (
                  <div key={product.id} className="product-item">
                    <div className="product-info">
                      <span className="product-name">{product.name}</span>
                      <span className="product-price">{formatCurrency(product.price)}</span>
                    </div>
                    <div className="product-details">
                      <span className="product-stock">Estoque: {product.stock_quantity}</span>
                      <span className={`product-status status-${product.status?.toLowerCase()}`}>
                        {product.status === 'ACTIVE' ? 'Ativo' :
                         product.status === 'DISCONTINUED' ? 'Inativo' :
                         product.status === 'DRAFT' ? 'Rascunho' :
                         product.status === 'ARCHIVED' ? 'Arquivado' :
                         product.status === 'SOLD_OUT' ? 'Esgotado' :
                         product.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="empty-state">Nenhum produto encontrado.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};