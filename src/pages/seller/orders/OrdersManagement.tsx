import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { formatCurrency } from '@utils/formatters';
import { FiArrowLeft } from 'react-icons/fi';
import './OrdersManagement.css';

interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  user_id: string;
  status: string;
  total_amount: number;
  created_at: string;
  updated_at: string;
  payment_status: string;
  estimated_delivery_date: string;
  customer_notes?: string;
  designer_notes?: string;
  customer?: {
    username: string;
    first_name: string;
    last_name: string;
    email: string;
  };
}

const statusOptions = [
  { value: 'all', label: 'Todos os Pedidos' },
  { value: 'PENDING_PAYMENT', label: 'Aguardando Pagamento' },
  { value: 'PAYMENT_CONFIRMED', label: 'Pagamento Confirmado' },
  { value: 'IN_PRODUCTION', label: 'Em Produção' },
  { value: 'SHIPPED', label: 'Enviado' },
  { value: 'DELIVERED', label: 'Entregue' },
  { value: 'CANCELLED', label: 'Cancelado' }
];

const statusLabels: Record<string, string> = {
  'PENDING_PAYMENT': 'Aguardando Pagamento',
  'PAYMENT_CONFIRMED': 'Pagamento Confirmado',
  'IN_PRODUCTION': 'Em Produção',
  'SHIPPED': 'Enviado',
  'DELIVERED': 'Entregue',
  'CANCELLED': 'Cancelado'
};

export const OrdersManagement: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthSupabase();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showOrderDetails, setShowOrderDetails] = useState(false);

  // Buscar pedidos
  const { data: orders, isLoading, error } = useQuery({
    queryKey: ['orders', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      
      // Buscar seller_profile primeiro
      const { data: sellerProfile, error: sellerError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();
      
      if (sellerError) {
        console.error('Erro ao buscar perfil do vendedor:', sellerError);
        // Se não encontrar seller_profile, retornar array vazio
        // ou lançar erro dependendo do comportamento desejado
        if (sellerError.code === 'PGRST116') {
          // PGRST116 = nenhuma linha retornada
          return [];
        }
        throw sellerError;
      }
      
      if (!sellerProfile?.id) {
        console.warn('Perfil de vendedor não encontrado para o usuário');
        return [];
      }
      
      const { data, error: ordersError } = await supabase
        .from('orders')
        .select(`
          *,
          customer:users!orders_customer_id_fkey(
            username,
            first_name,
            last_name,
            email
          )
        `)
        .eq('seller_id', sellerProfile.id)
        .order('created_at', { ascending: false });
      
      if (ordersError) {
        console.error('Erro ao buscar pedidos:', ordersError);
        throw ordersError;
      }
      
      return data || [];
    },
    enabled: !!user?.id,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
    staleTime: 0
  });

  // Filtrar e buscar pedidos
  const filteredOrders = useMemo(() => {
    if (!orders) return [];
    
    return orders.filter(order => {
      // Verificar se order_number existe antes de usar toLowerCase
      const orderNumber = order.order_number?.toLowerCase() || '';
      const searchTermLower = searchTerm.toLowerCase();
      const matchesSearch = orderNumber.includes(searchTermLower);
      const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
      
      return matchesSearch && matchesStatus;
    });
  }, [orders, searchTerm, statusFilter]);

  // Função para abrir detalhes do pedido
  const handleViewDetails = (order: Order) => {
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
                
                {order.customer && (
                  <div className="order-customer">
                    <span className="customer-name">
                      {order.customer.first_name && order.customer.last_name
                        ? `${order.customer.first_name} ${order.customer.last_name}`
                        : order.customer.username || order.customer.email || 'Cliente'}
                    </span>
                  </div>
                )}
                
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
                  {selectedOrder.customer && (
                    <div className="detail-item">
                      <label>Cliente:</label>
                      <span>
                        {selectedOrder.customer.first_name && selectedOrder.customer.last_name
                          ? `${selectedOrder.customer.first_name} ${selectedOrder.customer.last_name}`
                          : selectedOrder.customer.username || selectedOrder.customer.email || 'N/A'}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {selectedOrder.customer_notes && (
                <div className="order-detail-section">
                  <h3>Observações do Cliente</h3>
                  <p>{selectedOrder.customer_notes}</p>
                </div>
              )}

              {selectedOrder.designer_notes && (
                <div className="order-detail-section">
                  <h3>Observações do Designer</h3>
                  <p>{selectedOrder.designer_notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
