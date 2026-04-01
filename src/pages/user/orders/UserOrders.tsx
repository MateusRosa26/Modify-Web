import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserOrders } from '@hooks/user/use-user-orders';
import { useOrderReviewsStatus } from '@hooks/user/use-order-reviews-status';
import { formatCurrency } from '@utils/formatters';
import { FiEye, FiChevronLeft, FiChevronRight, FiHelpCircle, FiStar, FiMapPin } from 'react-icons/fi';
import { ReviewFormModal } from '@components/reviews/ReviewFormModal';
import s from './UserOrders.module.css';

const ITEMS_PER_PAGE = 5;

type DateRange = 'all' | '7d' | '30d' | 'this_month' | 'last_month';

const DATE_PRESETS: { value: DateRange; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: '7d', label: 'Últ. 7 dias' },
  { value: '30d', label: 'Últ. 30 dias' },
  { value: 'this_month', label: 'Este mês' },
  { value: 'last_month', label: 'Mês passado' },
];

export const UserOrders: React.FC = () => {
  const navigate = useNavigate();
  const { orders, isLoading, error } = useUserOrders();
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRange>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [reviewModalOrderId, setReviewModalOrderId] = useState<string | null>(null);
  const { isReviewed, isLoading: isLoadingReviewStatus } = useOrderReviewsStatus(reviewModalOrderId);

  const orderForReview = reviewModalOrderId ? orders.find((o) => o.id === reviewModalOrderId) : null;
  const firstUnreviewedItem = useMemo(() => {
    if (!orderForReview?.items?.length) return null;
    const seen = new Set<string>();
    const uniqueByProduct = orderForReview.items.filter((item) => {
      if (seen.has(item.product_id)) return false;
      seen.add(item.product_id);
      return true;
    });
    return uniqueByProduct.find((item) => !isReviewed(item.product_id)) ?? null;
  }, [orderForReview?.items, isReviewed]);

  // Formatar número do pedido
  const formatOrderNumber = (orderNumber: string | null, orderId: string) => {
    if (orderNumber) {
      return orderNumber.length > 6 ? orderNumber.substring(0, 6) : orderNumber;
    }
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
      'PENDING_PAYMENT': 'Ag. Pagamento',
      'PAYMENT_CONFIRMED': 'Pag. Confirmado',
      'IN_PRODUCTION': 'Em Produção',
      'READY_TO_SHIP': 'Pronto p/ Envio',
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
      'PENDING_PAYMENT': s['status-processing'],
      'PAYMENT_CONFIRMED': s['status-confirmed'],
      'IN_PRODUCTION': s['status-production'],
      'READY_TO_SHIP': s['status-ready'],
      'SHIPPED': s['status-shipped'],
      'DELIVERED': s['status-delivered'],
      'COMPLETED': s['status-completed'],
      'CANCELLED': s['status-cancelled'],
      'REFUNDED': s['status-refunded'],
      'DISPUTED': s['status-disputed'],
    };
    return statusClassMap[status] || s['status-default'];
  };

  // Calcular intervalo de datas
  const getDateRange = (range: DateRange): { start: Date; end: Date } | null => {
    if (range === 'all') return null;
    const now = new Date();
    switch (range) {
      case '7d':
        return { start: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), end: now };
      case '30d':
        return { start: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), end: now };
      case 'this_month':
        return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: now };
      case 'last_month': {
        const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
        return { start, end };
      }
    }
  };

  // Filtrar pedidos por status e data
  const filteredOrders = useMemo(() => {
    let result = orders;

    if (selectedStatus !== 'all') {
      result = result.filter((order) => order.status === selectedStatus);
    }

    const range = getDateRange(dateRange);
    if (range) {
      result = result.filter((order) => {
        const orderDate = new Date(order.created_at);
        return orderDate >= range.start && orderDate <= range.end;
      });
    }

    return result;
  }, [orders, selectedStatus, dateRange]);

  // Resetar página quando o filtro mudar
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedStatus, dateRange]);

  // Calcular total de páginas
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / ITEMS_PER_PAGE));

  // Calcular pedidos da página atual
  const paginatedOrders = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return filteredOrders.slice(startIndex, endIndex);
  }, [filteredOrders, currentPage]);

  const handlePreviousPage = () => setCurrentPage((prev) => Math.max(1, prev - 1));
  const handleNextPage = () => setCurrentPage((prev) => Math.min(totalPages, prev + 1));
  const handlePageChange = (page: number) => setCurrentPage(page);

  if (isLoading) {
    return (
      <div className={s['user-orders']}>
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Carregando pedidos...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s['user-orders']}>
        <div className={s['error-state']}>
          <p>Erro ao carregar pedidos. Tente novamente mais tarde.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={s['user-orders']}>
      <h1>Meus Pedidos</h1>

      {/* Filters */}
      <div className={s['orders-filters']}>
        {/* Status */}
        <select
          className={s['status-filter-select']}
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          aria-label="Filtrar por status"
        >
          <option value="all">Todos os Status</option>
          <option value="PENDING_PAYMENT">Ag. Pagamento</option>
          <option value="PAYMENT_CONFIRMED">Pag. Confirmado</option>
          <option value="IN_PRODUCTION">Em Produção</option>
          <option value="READY_TO_SHIP">Pronto p/ Envio</option>
          <option value="SHIPPED">Enviado</option>
          <option value="DELIVERED">Entregue</option>
          <option value="COMPLETED">Concluído</option>
          <option value="CANCELLED">Cancelado</option>
        </select>

        {/* Filtros de data */}
        <div className={s['date-filter-chips']} role="group" aria-label="Filtrar por período">
          {DATE_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              className={`${s['date-chip']} ${dateRange === preset.value ? s.active : ''}`}
              onClick={() => setDateRange(preset.value)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      {filteredOrders.length > 0 ? (
        <>
          <div className={s['orders-list']}>
            {paginatedOrders.map((order) => {
              const firstItem = order.items?.[0];
              const productImage = firstItem?.product?.images?.find((img: any) => img.is_primary)?.image
                || firstItem?.product?.images?.[0]?.image;

              return (
                <div key={order.id} className={s['order-card']}>
                  <div className={s['order-header-info']}>
                    <div className={s['order-number-date']}>
                      <span className={s['order-number']}>Pedido #{formatOrderNumber(order.order_number, order.id)}</span>
                      <span className={s['order-date']}>{formatDate(order.created_at)}</span>
                    </div>
                    <div className={s['order-status-price']}>
                      <span className={`${s['order-status']} ${getStatusClass(order.status)}`}>
                        {getStatusLabel(order.status)}
                      </span>
                      <span className={s['order-total']}>{formatCurrency(order.total_amount)}</span>
                    </div>
                  </div>

                  <div className={s['order-items']}>
                    {order.items?.map((item, index) => (
                      <div key={item.id} className={s['order-item']}>
                        {index === 0 && productImage && (
                          <img
                            src={productImage}
                            alt={item.product?.name || 'Produto'}
                            className={s['product-thumbnail']}
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        )}
                        <div className={s['item-info']}>
                          <p className={s['item-name']}>
                            {item.product?.name || 'Produto não encontrado'}
                          </p>
                          <p className={s['item-seller']}>
                            {order.seller?.brand_name || 'Modify Upcycle Studio'} · Qtd: {item.quantity}
                          </p>
                        </div>
                        <button
                          className={s['btn-help']}
                          onClick={() => navigate(`/minha-conta/suporte/novo?orderId=${order.id}&productId=${item.product_id}`)}
                          title="Preciso de ajuda com este produto"
                        >
                          <FiHelpCircle size={16} />
                          Ajuda
                        </button>
                      </div>
                    ))}
                  </div>

                  {order.shipping_address && (
                    <div className={s['order-shipping-address']}>
                      <FiMapPin size={13} className={s['order-shipping-icon']} />
                      <span>
                        {order.shipping_address.street_address}, {order.shipping_address.city} — {order.shipping_address.state}
                        {order.shipping_address.postal_code ? `, ${order.shipping_address.postal_code}` : ''}
                      </span>
                    </div>
                  )}

                  <div className={s['order-card-actions']}>
                    <button
                      className={s['btn-view-details']}
                      onClick={() => navigate(`/minha-conta/pedidos/${order.id}`)}
                    >
                      <FiEye size={16} />
                      Ver Detalhes
                    </button>
                    {(order.status === 'DELIVERED' || order.status === 'COMPLETED') && (
                      <button
                        type="button"
                        className={s['btn-review-order']}
                        onClick={() => setReviewModalOrderId(order.id)}
                      >
                        <FiStar size={16} />
                        Avaliar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className={s['pagination-controls']}>
              <button
                className={s['pagination-btn']}
                onClick={handlePreviousPage}
                disabled={currentPage === 1}
                aria-label="Página anterior"
              >
                <FiChevronLeft size={20} />
              </button>

              <div className={s['pagination-numbers']}>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    className={`${s['pagination-number']} ${currentPage === page ? s.active : ''}`}
                    onClick={() => handlePageChange(page)}
                    aria-label={`Ir para página ${page}`}
                    aria-current={currentPage === page ? 'page' : undefined}
                  >
                    {page}
                  </button>
                ))}
              </div>

              <button
                className={s['pagination-btn']}
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                aria-label="Próxima página"
              >
                <FiChevronRight size={20} />
              </button>
            </div>
          )}

          {/* Pagination Info */}
          <div className={s['pagination-info']}>
            <p>
              Mostrando {((currentPage - 1) * ITEMS_PER_PAGE) + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, filteredOrders.length)} de {filteredOrders.length} pedido{filteredOrders.length !== 1 ? 's' : ''}
            </p>
          </div>
        </>
      ) : (
        <div className="empty-state">
          <p>Nenhum pedido encontrado{dateRange !== 'all' || selectedStatus !== 'all' ? ' para os filtros selecionados' : ''}.</p>
          {(dateRange !== 'all' || selectedStatus !== 'all') && (
            <button
              type="button"
              className={s['btn-clear-filters']}
              onClick={() => { setDateRange('all'); setSelectedStatus('all'); }}
            >
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {reviewModalOrderId && orderForReview && !isLoadingReviewStatus && firstUnreviewedItem && (
        <ReviewFormModal
          isOpen
          onClose={() => setReviewModalOrderId(null)}
          onSuccess={() => setReviewModalOrderId(null)}
          orderId={orderForReview.id}
          productId={firstUnreviewedItem.product_id}
          sellerId={orderForReview.seller_id}
          productName={firstUnreviewedItem.product?.name || 'Produto'}
        />
      )}
      {reviewModalOrderId && orderForReview && !isLoadingReviewStatus && !firstUnreviewedItem && (
        <div
          className="review-form-modal-overlay"
          role="dialog"
          aria-live="polite"
          onMouseDown={(e) => e.target === e.currentTarget && setReviewModalOrderId(null)}
        >
          <div className="review-form-modal-content" style={{ maxWidth: '360px' }} onMouseDown={(e) => e.stopPropagation()}>
            <p style={{ margin: 0, padding: '24px', textAlign: 'center' }}>
              Você já avaliou todos os itens deste pedido.
            </p>
            <div style={{ padding: '0 24px 24px', display: 'flex', justifyContent: 'center' }}>
              <button type="button" className="review-form-btn review-form-btn-primary" onClick={() => setReviewModalOrderId(null)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
