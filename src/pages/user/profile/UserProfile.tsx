import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { useUserOrders } from '@hooks/user/use-user-orders';
import { formatCurrency } from '@utils/formatters';
import { supabase } from '@lib/supabase';
import { FiEdit2, FiBell, FiEye, FiMapPin, FiUser, FiHelpCircle, FiHome } from 'react-icons/fi';
import './UserProfile.css';

export const UserProfile: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthSupabase();
  const { orders, isLoading: isLoadingOrders } = useUserOrders();

  // Buscar dados do usuário da tabela users
  const { data: userData } = useQuery({
    queryKey: ['user-profile', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('users')
        .select('first_name, last_name, username, email')
        .eq('id', user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // Buscar dados do usuário
  const userName = userData?.first_name && userData?.last_name
    ? `${userData.first_name} ${userData.last_name}`
    : userData?.username || user?.user_metadata?.username || 'Usuário';
  
  const userEmail = userData?.email || user?.email || '';
  
  // Gerar iniciais do nome
  const getInitials = (name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  // Pedidos recentes (últimos 2)
  const recentOrders = orders.slice(0, 2);

  // Formatar número do pedido
  const formatOrderNumber = (orderNumber: string | null, orderId: string) => {
    if (orderNumber) {
      return orderNumber.length > 6 ? orderNumber.substring(0, 6) : orderNumber;
    }
    // Se não tiver order_number, usar os primeiros 6 caracteres do ID
    return orderId.substring(0, 6);
  };

  // Formatar data
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  // Traduzir status
  const getStatusLabel = (status: string) => {
    const statusMap: Record<string, string> = {
      'PENDING_PAYMENT': 'Aguardando Pagamento',
      'PAYMENT_CONFIRMED': 'Pagamento Confirmado',
      'IN_PRODUCTION': 'Em Produção',
      'READY_TO_SHIP': 'Pronto para Envio',
      'SHIPPED': 'Enviado',
      'DELIVERED': 'Entregue',
      'COMPLETED': 'Concluído',
      'CANCELLED': 'Cancelado',
      'REFUNDED': 'Reembolsado',
      'DISPUTED': 'Em Disputa',
    };
    return statusMap[status] || status;
  };

  // Obter classe CSS do status
  const getStatusClass = (status: string) => {
    const statusClassMap: Record<string, string> = {
      'PENDING_PAYMENT': 'status-processing',
      'PAYMENT_CONFIRMED': 'status-confirmed',
      'IN_PRODUCTION': 'status-processing',
      'READY_TO_SHIP': 'status-ready',
      'SHIPPED': 'status-shipped',
      'DELIVERED': 'status-delivered',
      'COMPLETED': 'status-completed',
      'CANCELLED': 'status-cancelled',
      'REFUNDED': 'status-refunded',
      'DISPUTED': 'status-disputed',
    };
    return statusClassMap[status] || 'status-default';
  };

  return (
    <div className="user-profile">
      {/* Header */}
      <div className="profile-header">
        <h1 className="profile-title">Meu Perfil</h1>
        <button className="btn-notification" aria-label="Notificações">
          <FiBell size={24} />
        </button>
      </div>

      {/* User Info Section */}
      <div className="profile-info-section">
        <div className="avatar-container">
          <div className="avatar-circle">
            {getInitials(userName)}
          </div>
          <div className="avatar-verified-badge">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <circle cx="10" cy="10" r="10" fill="#10B981"/>
              <path d="M6 10L9 13L14 7" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        </div>
        <h2 className="user-name">{userName}</h2>
        <p className="user-email">{userEmail}</p>
        <div className="profile-actions">
          <button 
            className="btn-home"
            onClick={() => navigate('/')}
          >
            <FiHome size={16} />
            Voltar para Homepage
          </button>
          <button 
            className="btn-edit-profile"
            onClick={() => navigate('/user/personal-data')}
          >
            <FiEdit2 size={16} />
            Editar Perfil
          </button>
        </div>
      </div>

      {/* Personal Data Section */}
      <div className="personal-data-section">
        <div className="section-header">
          <h3 className="section-title">Dados Pessoais</h3>
          <button
            className="btn-link"
            onClick={() => navigate('/user/personal-data')}
          >
            Editar
          </button>
        </div>
        <div className="personal-data-preview">
          <div className="data-item">
            <span className="data-label">Nome:</span>
            <span className="data-value">{userName || 'Não informado'}</span>
          </div>
          <div className="data-item">
            <span className="data-label">E-mail:</span>
            <span className="data-value">{userEmail || 'Não informado'}</span>
          </div>
          <button
            className="btn-view-details"
            onClick={() => navigate('/user/personal-data')}
          >
            <FiUser size={16} />
            Ver Detalhes
          </button>
        </div>
      </div>

      {/* Recent Orders Section */}
      <div className="recent-orders-section">
        <div className="section-header">
          <h3 className="section-title">Pedidos Recentes</h3>
          {orders.length > 2 && (
            <button 
              className="btn-see-all"
              onClick={() => navigate('/user/orders')}
            >
              Ver Todos
            </button>
          )}
        </div>

        {isLoadingOrders ? (
          <div className="loading-state">
            <div className="loading-spinner"></div>
            <p>Carregando pedidos...</p>
          </div>
        ) : recentOrders.length > 0 ? (
          <div className="orders-list">
            {recentOrders.map((order) => {
              const firstItem = order.items?.[0];
              const productImage = firstItem?.product?.images?.find((img: any) => img.is_primary)?.image 
                || firstItem?.product?.images?.[0]?.image;

              return (
                <div key={order.id} className="order-card">
                  <div className="order-header-info">
                    <div className="order-number-date">
                      <span className="order-number">Pedido #{formatOrderNumber(order.order_number, order.id)}</span>
                      <span className="order-date">{formatDate(order.created_at)}</span>
                    </div>
                    <div className="order-status-price">
                      <span className={`order-status ${getStatusClass(order.status)}`}>
                        {getStatusLabel(order.status)}
                      </span>
                      <span className="order-total">{formatCurrency(order.total_amount)}</span>
                    </div>
                  </div>

                  <div className="order-items">
                    {order.items?.map((item, index) => (
                      <div key={item.id} className="order-item">
                        {index === 0 && productImage && (
                          <img 
                            src={productImage} 
                            alt={item.product?.name || 'Produto'}
                            className="product-thumbnail"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        )}
                        <div className="item-info">
                          <p className="item-name">
                            {item.product?.name || 'Produto não encontrado'}
                          </p>
                          <p className="item-seller">
                            {order.seller?.brand_name || 'Modify Upcycle Studio'} - Qtd: {item.quantity}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button 
                    className="btn-view-details"
                    onClick={() => navigate(`/user/orders/${order.id}`)}
                  >
                    <FiEye size={16} />
                    Ver Detalhes
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <p>Nenhum pedido encontrado.</p>
          </div>
        )}
      </div>

      {/* Addresses Section */}
      <div className="addresses-section">
        <div className="section-header">
          <h3 className="section-title">Meus Endereços</h3>
          <button
            className="btn-link"
            onClick={() => navigate('/user/addresses')}
          >
            Ver Todos
          </button>
        </div>
        <div className="addresses-preview">
          <button
            className="btn-add-address"
            onClick={() => navigate('/user/addresses')}
          >
            <FiMapPin size={20} />
            Gerenciar Endereços
          </button>
        </div>
      </div>

      {/* Support Section */}
      <div className="support-section">
        <div className="section-header">
          <h3 className="section-title">Suporte</h3>
          <button
            className="btn-link"
            onClick={() => navigate('/user/support')}
          >
            Acessar
          </button>
        </div>
        <div className="support-card-placeholder">
          <FiHelpCircle size={24} className="support-icon" />
          <p>Encontre respostas rápidas ou entre em contato conosco.</p>
        </div>
      </div>
    </div>
  );
};

