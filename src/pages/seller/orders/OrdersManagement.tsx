import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSellerOrders, type SellerOrder } from '@hooks/seller/use-seller-orders';
import { FiArrowLeft, FiSearch } from 'react-icons/fi';
import { OrderCard } from '@components/orders/OrderCard';
import { OrderDetailsModal } from '@components/orders/OrderDetailsModal';
import s from './OrdersManagement.module.css';

const statusOptions = [
  { value: 'all', label: 'Todos os Pedidos' },
  { value: 'PENDING_PAYMENT', label: 'Aguardando Pagamento' },
  { value: 'PAYMENT_CONFIRMED', label: 'Pagamento Confirmado' },
  { value: 'READY_TO_SHIP', label: 'Pronto para Envio' },
  { value: 'IN_PRODUCTION', label: 'Em Produção' },
  { value: 'LABEL_GENERATED', label: 'Etiqueta Gerada' },
  { value: 'LABEL_EXPIRED', label: 'Etiqueta Expirada' },
  { value: 'SHIPPED', label: 'Postado' },
  { value: 'DELIVERED', label: 'Entregue' },
  { value: 'COMPLETED', label: 'Finalizado' },
  { value: 'CANCELLED', label: 'Cancelado' },
  { value: 'REFUNDED', label: 'Reembolsado' },
  { value: 'DISPUTED', label: 'Em Disputa' }
];

const statusLabels: Record<string, string> = {
  'PENDING_PAYMENT': 'Aguardando Pagamento',
  'PAYMENT_CONFIRMED': 'Pagamento Confirmado',
  'READY_TO_SHIP': 'Pronto para Envio',
  'IN_PRODUCTION': 'Em Produção',
  'LABEL_GENERATED': 'Etiqueta Gerada',
  'LABEL_EXPIRED': 'Etiqueta Expirada',
  'SHIPPED': 'Postado',
  'DELIVERED': 'Entregue',
  'COMPLETED': 'Finalizado',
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
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [datePreset, setDatePreset] = useState('all');
  const toYMD = (d: Date) => d.toISOString().slice(0, 10);
  const datePresetOptions = [
    { value: 'all', label: 'Todos os períodos' },
    { value: '7', label: 'Últimos 7 dias' },
    { value: '30', label: 'Últimos 30 dias' },
    { value: 'month', label: 'Este mês' },
    { value: 'lastMonth', label: 'Mês anterior' }
  ];
  const handleDatePresetChange = (value: string) => {
    setDatePreset(value);
    if (value === 'all') {
      setDateFrom('');
      setDateTo('');
      return;
    }
    const today = new Date();
    const to = new Date(today);
    const from = new Date(today);
    if (value === '7') from.setDate(from.getDate() - 6);
    else if (value === '30') from.setDate(from.getDate() - 29);
    else if (value === 'month') from.setDate(1);
    else if (value === 'lastMonth') {
      from.setMonth(from.getMonth() - 1);
      from.setDate(1);
      to.setDate(0);
    }
    setDateFrom(toYMD(from));
    setDateTo(toYMD(to));
  };
  const [statusFilter, setStatusFilter] = useState(() =>
    statusFromUrl && statusOptions.some(o => o.value === statusFromUrl) ? statusFromUrl : 'all'
  );
  const [selectedOrder, setSelectedOrder] = useState<SellerOrder | null>(null);
  const [showOrderDetails, setShowOrderDetails] = useState(false);

  // Buscar pedidos usando hook
  const { orders, isLoading, error, updateOrderStatus } = useSellerOrders();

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

  const orderMatchesDateRange = (order: SellerOrder): boolean => {
    if (!dateFrom && !dateTo) return true;
    const orderDate = new Date(order.order_date || order.created_at || 0);
    orderDate.setHours(0, 0, 0, 0);
    const orderTime = orderDate.getTime();
    if (dateFrom) {
      const from = new Date(dateFrom + 'T00:00:00').getTime();
      if (orderTime < from) return false;
    }
    if (dateTo) {
      const to = new Date(dateTo + 'T23:59:59.999').getTime();
      if (orderTime > to) return false;
    }
    return true;
  };

  const filteredOrders = useMemo(() => {
    if (!orders) return [];
    const searchTermLower = searchTerm.trim().toLowerCase();
    const byStatusAndDate = (order: SellerOrder) => {
      const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
      const isNotPendingPayment = order.status !== 'PENDING_PAYMENT';
      const matchesDate = orderMatchesDateRange(order);
      return matchesStatus && isNotPendingPayment && matchesDate;
    };
    if (!searchTermLower) {
      return orders.filter(byStatusAndDate);
    }
    return orders.filter(order => {
      if (!byStatusAndDate(order)) return false;
      const orderNumber = order.order_number?.toLowerCase() || '';
      const orderId = String(order.id ?? '').toLowerCase();
      const customerName = order.customer
        ? `${(order.customer.first_name || '').toLowerCase()} ${(order.customer.last_name || '').toLowerCase()}`.trim()
        : '';
      const customerEmail = (order.customer?.email ?? '').toLowerCase();
      const orderItems = order.items ?? (order as any).order_items ?? [];
      const productNames = Array.isArray(orderItems)
        ? orderItems.map((item: any) => (item.product?.name ?? '').toLowerCase()).filter(Boolean)
        : [];
      const matchesOrderNumber = orderNumber.includes(searchTermLower);
      const matchesOrderId = orderId.includes(searchTermLower);
      const matchesCustomer = customerName.includes(searchTermLower) || customerEmail.includes(searchTermLower);
      const matchesProduct = productNames.some(name => name.includes(searchTermLower));
      return matchesOrderNumber || matchesOrderId || matchesCustomer || matchesProduct;
    });
  }, [orders, searchTerm, statusFilter, dateFrom, dateTo]);

  // Função para abrir detalhes do pedido
  const handleViewDetails = (order: SellerOrder) => {
    setSelectedOrder(order);
    setShowOrderDetails(true);
  };

  if (isLoading) {
    return (
      <div className={s['orders-loading']}>
        <div className="loading-spinner"></div>
        <h2>Carregando pedidos...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s['orders-error']}>
        <h2>Erro ao carregar pedidos</h2>
        <p>{error.message}</p>
      </div>
    );
  }

  return (
    <div className={s['orders-management']}>
      {/* Header */}
      <div className={s['orders-header']}>
        <button
          className="btn-back"
          onClick={() => navigate('/vendedor')}
        >
          <FiArrowLeft /> Voltar
        </button>
        <div className="header-content">
          <div className="header-title-group">
            <h1>Gerenciamento de Pedidos</h1>
            <p className={s['orders-header-subtitle']}>Anexe a NF-e do pedido para liberar a etiqueta de envio</p>
          </div>
        </div>
        <div className={s['orders-stats']}>
          <span>Total: {orders?.length || 0}</span>
          <span>Filtrados: {filteredOrders.length}</span>
        </div>
      </div>

      {/* Fluxo de pedidos */}
      <div className={s['orders-workflow-banner']}>
        <span className={`${s['workflow-step']} ${s['workflow-step--confirmed']}`}>Pagamento Confirmado</span>
        <span className={s['workflow-arrow']}>→</span>
        <span className={`${s['workflow-step']} ${s['workflow-step--invoice']}`}>Anexe a NF-e</span>
        <span className={s['workflow-arrow']}>→</span>
        <span className={`${s['workflow-step']} ${s['workflow-step--label']}`}>Etiqueta Gerada</span>
        <span className={s['workflow-arrow']}>→</span>
        <span className={`${s['workflow-step']} ${s['workflow-step--shipped']}`}>Poste o Pedido</span>
        <span className={s['workflow-arrow']}>→</span>
        <span className={`${s['workflow-step']} ${s['workflow-step--done']}`}>Concluído</span>
      </div>

      {/* Guia rápido de NF-e */}
      <div className={s['orders-nfe-guide']}>
        <div className={s['nfe-guide-icon']} aria-hidden="true">📄</div>
        <div className={s['nfe-guide-body']}>
          <h3 className={s['nfe-guide-title']}>O que fazer quando receber um pedido?</h3>
          <ol className={s['nfe-guide-steps']}>
            <li>Ao ver <strong>Pagamento Confirmado</strong>, prepare o produto e emita a <strong>Nota Fiscal Eletrônica (NF-e)</strong> no portal da SEFAZ do seu estado.</li>
            <li>Clique em <strong>"Anexar NF-e"</strong> no pedido e faça upload do arquivo XML ou PDF.</li>
            <li>A etiqueta de envio é gerada automaticamente pelo Melhor Envio após o upload.</li>
            <li>Imprima a etiqueta, cole na embalagem e poste nos Correios ou transportadora indicada.</li>
          </ol>
        </div>
        <div className={s['nfe-guide-alert']}>
          <span className={s['nfe-guide-alert-icon']}>⏱</span>
          <span>Emita em até <strong>3 dias úteis</strong> após o pagamento para não prejudicar a entrega.</span>
        </div>
      </div>

      {/* Filtros e Busca */}
      <div className={s['orders-filters']}>
        <div className={s['search-box']}>
          <FiSearch className={s['search-icon']} aria-hidden />
          <input
            type="text"
            placeholder="Buscar por número, produto, cliente ou e-mail..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={s['search-input']}
          />
        </div>

        <div className={s['date-filter']}>
          <div className={s['date-range']}>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className={s['date-input']}
              aria-label="Data inicial"
              title="Data inicial"
            />
            <span className={s['date-filter-sep']}>até</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className={s['date-input']}
              aria-label="Data final"
              title="Data final"
            />
          </div>
          <div className={s['date-presets']}>
            <select
              value={datePreset}
              onChange={(e) => handleDatePresetChange(e.target.value)}
              className={s['date-preset-select']}
              aria-label="Período predefinido"
            >
              {datePresetOptions.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className={s['status-filter']}>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={s['status-select']}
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
      <div className={s['orders-list']}>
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
          <div className={s['empty-state']}>
            <div className={s['empty-state-icon']} aria-hidden="true">📦</div>
            <h2 className={s['empty-state-title']}>Nenhum pedido encontrado</h2>
            <p className={s['empty-state-desc']}>
              {searchTerm || statusFilter !== 'all' || datePreset !== 'all'
                ? 'Nenhum pedido corresponde aos filtros selecionados. Tente ajustar a busca.'
                : 'Seus pedidos aparecerão aqui assim que um comprador finalizar uma compra na sua loja.'}
            </p>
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
          onCancelOrder={(orderId) => updateOrderStatus({ orderId, status: 'CANCELLED' })}
        />
      )}
    </div>
  );
};
