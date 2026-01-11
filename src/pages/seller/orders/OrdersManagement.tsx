import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerOrders, type SellerOrder } from '@hooks/seller/use-seller-orders';
import { formatCurrency } from '@utils/formatters';
import { FiArrowLeft } from 'react-icons/fi';
import './OrdersManagement.css';

const statusOptions = [
  { value: 'all', label: 'Todos os Pedidos' },
  { value: 'PENDING_PAYMENT', label: 'Aguardando Pagamento' },
  { value: 'PAYMENT_CONFIRMED', label: 'Pagamento Confirmado' },
  { value: 'SHIPPED', label: 'Enviado' },
  { value: 'CANCELLED', label: 'Cancelado' }
];

const statusLabels: Record<string, string> = {
  'PENDING_PAYMENT': 'Aguardando Pagamento',
  'PAYMENT_CONFIRMED': 'Pagamento Confirmado',
  'SHIPPED': 'Enviado',
  'CANCELLED': 'Cancelado'
};

export const OrdersManagement: React.FC = () => {
  const navigate = useNavigate();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<SellerOrder | null>(null);
  const [showOrderDetails, setShowOrderDetails] = useState(false);

  // Buscar pedidos usando hook
  const { orders, isLoading, error } = useSellerOrders();

  // Filtrar e buscar pedidos
  const filteredOrders = useMemo(() => {
    if (!orders) return [];
    
    return orders.filter(order => {
      // Verificar se order_number existe antes de usar toLowerCase
      const orderNumber = order.order_number?.toLowerCase() || '';
      const searchTermLower = searchTerm.toLowerCase();
      const matchesSearch = orderNumber.includes(searchTermLower);
      const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
      const isNotPendingPayment = order.status !== 'PENDING_PAYMENT';
      
      return matchesSearch && matchesStatus && isNotPendingPayment;
    });
  }, [orders, searchTerm, statusFilter]);

  // Função para abrir detalhes do pedido
  const handleViewDetails = (order: SellerOrder) => {
    setSelectedOrder(order);
    setShowOrderDetails(true);
  };

  if (isLoading) {
    return (
      <div className="orders-loading">
        <div className="loading-spinner"></div>
        <h2>Carregando pedidos...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div className="orders-error">
        <h2>Erro ao carregar pedidos</h2>
        <p>{error.message}</p>
      </div>
    );
  }

  return (
    <div className="orders-management">
      {/* Header */}
      <div className="orders-header">
        <button 
          className="btn-back"
          onClick={() => navigate('/area-do-vendedor')}
        >
          <FiArrowLeft /> Voltar
        </button>
        <div className="header-content">
          <div className="header-title-group">
            <h1>Gerenciamento de Pedidos</h1>
          </div>
        </div>
        <div className="orders-stats">
          <span>Total: {orders?.length || 0}</span>
          <span>Filtrados: {filteredOrders.length}</span>
        </div>
      </div>

      {/* Filtros e Busca */}
      <div className="orders-filters">
        <div className="search-box">
          <input
            type="text"
            placeholder="Buscar por número do pedido..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>
        
        <div className="status-filter">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="status-select"
          >
            {statusOptions.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lista de Pedidos */}
      <div className="orders-list">
        {filteredOrders.length > 0 ? (
          filteredOrders.map(order => (
            <div key={order.id} className="order-card">
              <div className="order-info">
                <div className="order-header">
                  <span className="order-number">#{order.order_number}</span>
                  <span className="order-date">
                    {new Date(order.created_at).toLocaleDateString('pt-BR')}
                  </span>
                </div>
                
                <div className="order-details">
                  <span className="order-value">{formatCurrency(order.total_amount)}</span>
                  <span className={`order-status status-${order.status?.toLowerCase()}`}>
                    {statusLabels[order.status] || order.status}
                  </span>
                </div>
              </div>

              <div className="order-actions">
                <button
                  onClick={() => handleViewDetails(order)}
                  className="btn-view"
                >
                  Ver Detalhes
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="empty-state">
            <p>Nenhum pedido encontrado.</p>
          </div>
        )}
      </div>

      {/* Modal de Detalhes do Pedido */}
      {showOrderDetails && selectedOrder && (
        <div className="modal-overlay" onClick={() => setShowOrderDetails(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Detalhes do Pedido #{selectedOrder.order_number}</h2>
              <button
                className="modal-close"
                onClick={() => setShowOrderDetails(false)}
              >
                ×
              </button>
            </div>
            
            <div className="modal-body">
              <div className="order-detail-section">
                <h3>Informações do Pedido</h3>
                <div className="detail-grid">
                  <div className="detail-item">
                    <label>Status:</label>
                    <span className={`status-badge status-${selectedOrder.status?.toLowerCase()}`}>
                      {statusLabels[selectedOrder.status] || selectedOrder.status}
                    </span>
                  </div>
                  <div className="detail-item">
                    <label>Valor Total:</label>
                    <span>{formatCurrency(selectedOrder.total_amount)}</span>
                  </div>
                  <div className="detail-item">
                    <label>Data do Pedido:</label>
                    <span>{new Date(selectedOrder.created_at).toLocaleDateString('pt-BR')}</span>
                  </div>
                  <div className="detail-item">
                    <label>Última Atualização:</label>
                    <span>{new Date(selectedOrder.updated_at).toLocaleDateString('pt-BR')}</span>
                  </div>
                </div>
              </div>

              {selectedOrder.customer_notes && (
                <div className="order-detail-section">
                  <h3>Observações do Cliente</h3>
                  <p>{selectedOrder.customer_notes}</p>
                </div>
              )}

              {selectedOrder.seller_notes && (
                <div className="order-detail-section">
                  <h3>Observações do Vendedor</h3>
                  <p>{selectedOrder.seller_notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
