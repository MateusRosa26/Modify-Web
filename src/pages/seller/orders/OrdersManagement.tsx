import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSellerOrders, type SellerOrder } from '@hooks/seller/use-seller-orders';
import { FiArrowLeft } from 'react-icons/fi';
import { OrderCard } from '@components/orders/OrderCard';
import { OrderDetailsModal } from '@components/orders/OrderDetailsModal';
import './OrdersManagement.css';

const statusOptions = [
  { value: 'all', label: 'Todos os Pedidos' },
  { value: 'PENDING_PAYMENT', label: 'Aguardando Pagamento' },
  { value: 'PAYMENT_CONFIRMED', label: 'Pagamento Confirmado' },
  { value: 'READY_TO_SHIP', label: 'Pronto para envio' },
  { value: 'IN_PRODUCTION', label: 'Em produção' },
  { value: 'LABEL_GENERATED', label: 'Etiqueta Gerada' },
  { value: 'LABEL_EXPIRED', label: 'Etiqueta Expirada' },
  { value: 'SHIPPED', label: 'Postado' },
  { value: 'COMPLETED', label: 'Concluído' },
  { value: 'CANCELLED', label: 'Cancelado' },
  { value: 'REFUNDED', label: 'Reembolsado' },
  { value: 'DISPUTED', label: 'Em Disputa' }
];

const statusLabels: Record<string, string> = {
  'PENDING_PAYMENT': 'Aguardando Pagamento',
  'PAYMENT_CONFIRMED': 'Pagamento Confirmado',
  'READY_TO_SHIP': 'Pronto para envio',
  'IN_PRODUCTION': 'Em produção',
  'LABEL_GENERATED': 'Etiqueta Gerada',
  'LABEL_EXPIRED': 'Etiqueta Expirada',
  'SHIPPED': 'Postado',
  'DELIVERED': 'Concluído',
  'COMPLETED': 'Concluído',
  'CANCELLED': 'Cancelado',
  'REFUNDED': 'Reembolsado',
  'DISPUTED': 'Em Disputa'
};

export const OrdersManagement: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const statusFromUrl = searchParams.get('status') || '';
  const orderIdFromUrl = searchParams.get('orderId') || '';

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState(() =>
    statusFromUrl && statusOptions.some(o => o.value === statusFromUrl) ? statusFromUrl : 'all'
  );
  const [selectedOrder, setSelectedOrder] = useState<SellerOrder | null>(null);
  const [showOrderDetails, setShowOrderDetails] = useState(false);

  // Buscar pedidos usando hook
  const { orders, isLoading, error } = useSellerOrders();

  // Aplicar status da URL na montagem (e quando URL mudar)
  useEffect(() => {
    if (statusFromUrl && statusOptions.some(o => o.value === statusFromUrl)) {
      setStatusFilter(statusFromUrl);
    }
  }, [statusFromUrl]);

  // Abrir detalhes do pedido quando orderId vem da URL (ex.: clique no dashboard)
  useEffect(() => {
    if (!orderIdFromUrl || !orders?.length) return;
    const order = orders.find(o => String(o.id) === orderIdFromUrl);
    if (order) {
      setSelectedOrder(order);
      setShowOrderDetails(true);
    }
  }, [orderIdFromUrl, orders]);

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
            <OrderCard
              key={order.id}
              order={order}
              onViewDetails={handleViewDetails}
              statusLabels={statusLabels}
            />
          ))
        ) : (
          <div className="empty-state">
            <p>Nenhum pedido encontrado.</p>
          </div>
        )}
      </div>

      {/* Modal de Detalhes do Pedido */}
      {selectedOrder && (
        <OrderDetailsModal
          order={selectedOrder}
          isOpen={showOrderDetails}
          onClose={() => setShowOrderDetails(false)}
          statusLabels={statusLabels}
        />
      )}
    </div>
  );
};
