import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserOrders } from '@hooks/user/use-user-orders';
import { useOrderReviewsStatus } from '@hooks/user/use-order-reviews-status';
import { formatCurrency } from '@utils/formatters';
import { FiEye, FiChevronLeft, FiChevronRight, FiHelpCircle, FiStar, FiMapPin } from 'react-icons/fi';
import { ReviewFormModal } from '@components/reviews/ReviewFormModal';
import './UserOrders.css';

const ITEMS_PER_PAGE = 5;

export const UserOrders: React.FC = () => {
  const navigate = useNavigate();
  const { orders, isLoading, error } = useUserOrders();
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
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

  // Resetar página quando o filtro mudar
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedStatus]);

  // Calcular total de páginas
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / ITEMS_PER_PAGE));

  // Calcular pedidos da página atual
  const paginatedOrders = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return filteredOrders.slice(startIndex, endIndex);
  }, [filteredOrders, currentPage]);

  // Funções de navegação
  const handlePreviousPage = () => {
    setCurrentPage(prev => Math.max(1, prev - 1));
  };

  const handleNextPage = () => {
    setCurrentPage(prev => Math.min(totalPages, prev + 1));
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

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
        <>
          <div className="orders-list">
            {paginatedOrders.map((order) => {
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

                {order.shipping_address && (
                  <div className="order-shipping-address">
                    <FiMapPin size={13} className="order-shipping-icon" />
                    <span>
                      {order.shipping_address.street_address}, {order.shipping_address.city} — {order.shipping_address.state}
                      {order.shipping_address.postal_code ? `, ${order.shipping_address.postal_code}` : ''}
                    </span>
                  </div>
                )}

                <div className="order-card-actions">
                  <button
                    className="btn-view-details"
                    onClick={() => navigate(`/user/orders/${order.id}`)}
                  >
                    <FiEye size={16} />
                    Ver Detalhes
                  </button>
                  {(order.status === 'DELIVERED' || order.status === 'COMPLETED') && (
                    <button
                      type="button"
                      className="btn-review-order"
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
            <div className="pagination-controls">
              <button
                className="pagination-btn"
                onClick={handlePreviousPage}
                disabled={currentPage === 1}
                aria-label="Página anterior"
              >
                <FiChevronLeft size={20} />
              </button>

              <div className="pagination-numbers">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    className={`pagination-number ${currentPage === page ? 'active' : ''}`}
                    onClick={() => handlePageChange(page)}
                    aria-label={`Ir para página ${page}`}
                  >
                    {page}
                  </button>
                ))}
              </div>

              <button
                className="pagination-btn"
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                aria-label="Próxima página"
              >
                <FiChevronRight size={20} />
              </button>
            </div>
          )}

          {/* Pagination Info */}
          {filteredOrders.length > 0 && (
            <div className="pagination-info">
              <p>
                Mostrando {((currentPage - 1) * ITEMS_PER_PAGE) + 1} - {Math.min(currentPage * ITEMS_PER_PAGE, filteredOrders.length)} de {filteredOrders.length} pedidos
              </p>
            </div>
          )}
        </>
      ) : (
        <div className="empty-state">
          <p>Nenhum pedido encontrado.</p>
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

