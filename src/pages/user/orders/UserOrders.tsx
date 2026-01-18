import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserOrders } from '@hooks/user/use-user-orders';
import { formatCurrency } from '@utils/formatters';
import { FiEye, FiHelpCircle } from 'react-icons/fi';
import './UserOrders.css';

export const UserOrders: React.FC = () => {
  const navigate = useNavigate();
  const { orders, isLoading, error } = useUserOrders();
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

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

  // Filtrar pedidos por status
  const filteredOrders = useMemo(() => {
    if (selectedStatus === 'all') {
      return orders;
    }
    return orders.filter(order => order.status === selectedStatus);
  }, [orders, selectedStatus]);

  if (isLoading) {
    return (
      <div className="user-orders">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Carregando pedidos...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="user-orders">
        <div className="error-state">
          <p>Erro ao carregar pedidos. Tente novamente mais tarde.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="user-orders">
      <h1>Meus Pedidos</h1>

      {/* Filters */}
      <div className="orders-filters">
        <select
          className="status-filter-select"
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
        >
          <option value="all">Todos os Pedidos</option>
          <option value="PENDING_PAYMENT">Aguardando Pagamento</option>
          <option value="PAYMENT_CONFIRMED">Pagamento Confirmado</option>
          <option value="IN_PRODUCTION">Em Produção</option>
          <option value="READY_TO_SHIP">Pronto para Envio</option>
          <option value="SHIPPED">Enviado</option>
          <option value="DELIVERED">Entregue</option>
          <option value="COMPLETED">Concluído</option>
          <option value="CANCELLED">Cancelado</option>
        </select>
      </div>

      {/* Orders List */}
      {filteredOrders.length > 0 ? (
        <div className="orders-list">
          {filteredOrders.map((order) => {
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
                      <button
                        className="btn-help"
                        onClick={() => navigate(`/user/support/new?orderId=${order.id}&productId=${item.product_id}`)}
                        title="Preciso de ajuda com este produto"
                      >
                        <FiHelpCircle size={18} />
                        Ajuda
                      </button>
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
  );
};

