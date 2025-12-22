import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerAnalyticsAdapter } from '@hooks/analytics/use-seller-analytics-adapter';
import { useAnalyticsAccess } from '@hooks/analytics/use-analytics-access';
import { formatCurrency, formatPercentage, formatNumber } from '@utils/formatters';
import { supabase } from '@lib/supabase';
import { hasValidPaymentCredentials } from '@utils/auth/check-payment-credentials';
import { MdSwapVert } from 'react-icons/md';
import { FiPackage, FiUser, FiBarChart2, FiMessageCircle, FiLogOut, FiStar } from 'react-icons/fi';
import vendasIcon from '@assets/Icons/Dashboard/Vendas.svg?url';
import totalPedidosIcon from '@assets/Icons/Dashboard/Total de pedidos.svg?url';
import produtosAtivosIcon from '@assets/Icons/Dashboard/Produtos Ativos.svg?url';
import pedidosPendentesIcon from '@assets/Icons/Dashboard/Pedidos pendentes.svg?url';
import visitasIcon from '@assets/Icons/Dashboard/visitas.svg?url';
import './SellerDashboard.css';

export const SellerDashboard: React.FC = () => {
  const navigate = useNavigate();
  console.log("🔍 SellerDashboard: Iniciando componente");
  const [isCheckingMP, setIsCheckingMP] = useState(true);

  // Verificar se Mercado Pago está conectado
  // IMPORTANTE: Esta verificação só deve rodar quando o usuário acessa o dashboard diretamente,
  // não durante o fluxo de cadastro
  useEffect(() => {
    const checkMercadoPagoConnection = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
          console.log('⚠️ Usuário não autenticado, redirecionando para home...');
          navigate('/', { replace: true });
          return;
        }

        // Buscar dados do usuário
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('user_type, is_email_verified, mp_connected')
          .eq('id', user.id)
          .single();

        if (userError) {
          console.error('❌ Erro ao buscar dados do usuário:', userError);
          setIsCheckingMP(false);
          return;
        }

        // Verificar se é vendedor
        if (userData?.user_type !== 'SELLER') {
          // Usuário não é SELLER, redirecionar para home
          console.log('⚠️ Usuário não é SELLER, redirecionando para home...');
          navigate('/', { replace: true });
          return;
        }

        // Verificar se email está verificado
        if (!userData.is_email_verified) {
          console.log('⚠️ Email não verificado, redirecionando para verificação...');
          navigate('/seller/verify-email', { replace: true });
          return;
        }

        // Verificar se tem payment credentials válidas
        const hasValidCredentials = await hasValidPaymentCredentials(user.id);
        
        if (!hasValidCredentials) {
          // Não tem credentials válidas, redirecionar para step 3 (apenas quando acessa dashboard diretamente)
          console.log('⚠️ Não tem payment credentials válidas, redirecionando para vinculação...');
          navigate('/seller/signup?step=3', { replace: true });
          return;
        }

        setIsCheckingMP(false);
      } catch (error) {
        console.error('❌ Erro ao verificar conexão MP:', error);
        setIsCheckingMP(false);
      }
    };

    checkMercadoPagoConnection();
  }, [navigate]);

  const {
    stats,
    recentOrders,
    products,
    isLoading,
    error
  } = useSellerAnalyticsAdapter();

  const { canAccessAnalyticsPro } = useAnalyticsAccess();

  console.log("🔍 SellerDashboard: Dados recebidos", {
    stats,
    recentOrders,
    products,
    isLoading,
    error
  });

  const handleLogout = async () => {
    if (!window.confirm('Tem certeza que deseja sair da sua conta?')) {
      return;
    }

    try {
      await supabase.auth.signOut();
      navigate('/');
      window.location.reload(); // Força recarregamento para limpar estado
    } catch (error: any) {
      console.error('Erro ao fazer logout:', error);
      alert('Erro ao fazer logout. Tente novamente.');
    }
  };

  // Mostrar loading enquanto verifica MP
  if (isCheckingMP) {
    return (
      <div className="dashboard-loading">
        <div className="loading-spinner"></div>
        <h2>Verificando conexão...</h2>
      </div>
    );
  }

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
      {/* Header */}
      <div className="dashboard-header">
        <button 
          className="btn-back-to-site"
          onClick={() => navigate('/')}
        >
          ← Voltar ao Site
        </button>
        <div className="dashboard-actions">
          <button 
            className="btn-primary"
            onClick={() => navigate('/seller/products/new')}
          >
            + Novo Produto
          </button>
          <button 
            className="btn-secondary"
            onClick={() => navigate('/seller/products')}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <FiPackage style={{ fontSize: '18px', color: '#4a5568' }} />
            Meus Produtos
          </button>
          <button 
            className="btn-secondary"
            onClick={() => navigate('/seller/store-settings')}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3"/>
              <path d="M12 1v6m0 6v6M5.64 5.64l4.24 4.24m4.24 4.24l4.24 4.24M1 12h6m6 0h6M5.64 18.36l4.24-4.24m4.24-4.24l4.24-4.24"/>
            </svg>
            Configurações
          </button>
          <button 
            className="btn-secondary"
            onClick={() => navigate('/seller/store-sections')}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
              <line x1="9" y1="3" x2="9" y2="21"/>
              <line x1="3" y1="9" x2="21" y2="9"/>
            </svg>
            Seções da Loja
          </button>
          <button 
            className="btn-secondary"
            onClick={() => navigate('/seller/personal-data')}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <FiUser style={{ fontSize: '18px', color: '#4a5568' }} />
            Dados Pessoais
          </button>
          {canAccessAnalyticsPro && (
            <button 
              className="btn-secondary"
              onClick={() => navigate('/seller/analytics-pro')}
              style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            >
              <FiBarChart2 style={{ fontSize: '18px', color: '#4a5568' }} />
              Ver Analytics
            </button>
          )}
          <button 
            className="btn-secondary"
            onClick={() => navigate('/seller/reviews')}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <FiStar style={{ fontSize: '18px', color: '#4a5568' }} />
            Avaliações
          </button>
          <button 
            className="btn-secondary"
            onClick={() => navigate('/seller/support')}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <FiMessageCircle style={{ fontSize: '18px', color: '#4a5568' }} />
            Suporte
          </button>
          <button 
            className="btn-logout"
            onClick={handleLogout}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <FiLogOut style={{ fontSize: '18px', color: '#991b1b' }} />
            Sair
          </button>
        </div>
      </div>

      {/* Dashboard Title */}
      <div className="dashboard-title-section">
        <h1>Dashboard do Vendedor</h1>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">
            <img src={vendasIcon} alt="Vendas" style={{ width: '100%', height: '100%', objectFit: 'contain', background: 'transparent' }} />
          </div>
          <div className="stat-content">
            <h3>Total de Vendas</h3>
            <p className="stat-value">{formatCurrency(stats?.totalSales)}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <img src={totalPedidosIcon} alt="Total de Pedidos" style={{ width: '85%', height: '85%', objectFit: 'contain', background: 'transparent' }} />
          </div>
          <div className="stat-content">
            <h3>Total de Pedidos</h3>
            <p className="stat-value">{stats?.totalOrders || 0}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <img src={produtosAtivosIcon} alt="Produtos Ativos" style={{ width: '100%', height: '100%', objectFit: 'contain', background: 'transparent' }} />
          </div>
          <div className="stat-content">
            <h3>Produtos Ativos</h3>
            <p className="stat-value">{stats?.activeProducts || 0}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <img src={pedidosPendentesIcon} alt="Aguardando Envio" style={{ width: '100%', height: '100%', objectFit: 'contain', background: 'transparent' }} />
          </div>
          <div className="stat-content">
            <h3>Aguardando Envio</h3>
            <p className="stat-value">{stats?.pendingOrders || 0}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <MdSwapVert style={{ width: '100%', height: '100%', color: '#e6a57e', fontSize: '32px' }} />
          </div>
          <div className="stat-content">
            <h3>Taxa de Conversão</h3>
            <p className="stat-value">{formatPercentage(stats?.conversion)}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <img src={visitasIcon} alt="Visitas" style={{ width: '100%', height: '100%', objectFit: 'contain', background: 'transparent' }} />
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
                        {order.status === 'PENDING_PAYMENT' ? 'Aguardando Pagamento' :
                         order.status === 'PAYMENT_CONFIRMED' ? 'Pagamento Confirmado' :
                         order.status === 'READY_TO_SHIP' ? 'Pronto para Envio' :
                         order.status === 'IN_PRODUCTION' ? 'Em Produção' :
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