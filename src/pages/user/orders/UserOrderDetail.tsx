import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useUserOrders, type OrderItem } from '@hooks/user/use-user-orders';
import { useOrderReviewsStatus } from '@hooks/user/use-order-reviews-status';
import { formatCurrency } from '@utils/formatters';
import { getColorDisplayName } from '@lib/colors';
import { FiPackage, FiCreditCard, FiMapPin, FiStar, FiArrowLeft, FiTruck, FiCopy, FiCheck, FiClock, FiHome, FiXCircle, FiHelpCircle, FiExternalLink } from 'react-icons/fi';
import { ReviewFormModal } from '@components/reviews/ReviewFormModal';
import { ROUTES } from '@constants/routes';
import s from './UserOrderDetail.module.css';

/* ── Status Timeline ── */
const TIMELINE_STEPS = [
  { key: 'PENDING_PAYMENT', label: 'Aguardando Pagamento', icon: FiClock },
  { key: 'PAYMENT_CONFIRMED', label: 'Pagamento Confirmado', icon: FiCreditCard },
  { key: 'IN_PRODUCTION', label: 'Em Preparação', icon: FiPackage },
  { key: 'READY_TO_SHIP', label: 'Pronto para Envio', icon: FiPackage },
  { key: 'SHIPPED', label: 'A Caminho', icon: FiTruck },
  { key: 'DELIVERED', label: 'Entregue', icon: FiHome },
  { key: 'COMPLETED', label: 'Finalizado', icon: FiStar },
] as const;

const SPECIAL_STATUSES: Record<string, string> = {
  CANCELLED: 'Cancelado',
  REFUNDED: 'Reembolsado',
  DISPUTED: 'Em Disputa',
};

interface StatusTimelineProps {
  status: string;
  createdAt: string;
  updatedAt: string;
}

const StatusTimeline: React.FC<StatusTimelineProps> = ({ status, createdAt, updatedAt }) => {
  const isSpecial = status in SPECIAL_STATUSES;
  const currentIndex = TIMELINE_STEPS.findIndex(step => step.key === status);
  // For special statuses, figure out how far along the order got.
  // We treat CANCELLED/REFUNDED/DISPUTED as interrupting right after PAYMENT_CONFIRMED at minimum.
  const activeIndex = isSpecial ? 1 : currentIndex;

  const formatShortDate = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className={s['detail-section']}>
      <h3 className={s['section-heading']}>
        <FiTruck size={18} />
        Acompanhamento do Pedido
      </h3>
      <div className={s['status-timeline']}>
        {TIMELINE_STEPS.map((step, index) => {
          const isActive = index <= activeIndex;
          const isCurrent = index === activeIndex;
          const StepIcon = step.icon;

          return (
            <div
              key={step.key}
              className={`${s['timeline-step']} ${isActive ? s['timeline-step--active'] : ''} ${isCurrent ? s['timeline-step--current'] : ''}`}
            >
              {index > 0 && (
                <div className={`${s['timeline-line']} ${isActive ? s['timeline-line--active'] : ''}`} />
              )}
              <div className={`${s['timeline-dot']} ${isActive ? s['timeline-dot--active'] : ''} ${isCurrent ? s['timeline-dot--current'] : ''}`}>
                <StepIcon size={16} />
              </div>
              <div className={s['timeline-content']}>
                <span className={s['timeline-label']}>{step.label}</span>
                {index === 0 && createdAt && (
                  <span className={s['timeline-date']}>{formatShortDate(createdAt)}</span>
                )}
                {isCurrent && index > 0 && updatedAt && (
                  <span className={s['timeline-date']}>{formatShortDate(updatedAt)}</span>
                )}
              </div>
            </div>
          );
        })}

        {/* Special status indicator */}
        {isSpecial && (
          <div className={`${s['timeline-step']} ${s['timeline-step--special']}`}>
            <div className={s['timeline-line']} />
            <div className={`${s['timeline-dot']} ${s['timeline-dot--special']}`}>
              <FiXCircle size={16} />
            </div>
            <div className={s['timeline-content']}>
              <span className={`${s['timeline-label']} ${s['timeline-label--special']}`}>{SPECIAL_STATUSES[status]}</span>
              {updatedAt && (
                <span className={s['timeline-date']}>{formatShortDate(updatedAt)}</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const UserOrderDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { orders, isLoading, error } = useUserOrders();
  const [itemToReview, setItemToReview] = useState<OrderItem | null>(null);
  const [trackingCopied, setTrackingCopied] = useState(false);

  // Encontrar o pedido específico
  const order = orders.find(o => o.id === id);
  const canReview = order && (order.status === 'DELIVERED' || order.status === 'COMPLETED');
  const { isReviewed } = useOrderReviewsStatus(canReview ? order.id : null);

  const uniqueItemsByProduct = useMemo(() => {
    if (!order?.items?.length) return [];
    const seen = new Set<string>();
    return order.items.filter((item) => {
      if (seen.has(item.product_id)) return false;
      seen.add(item.product_id);
      return true;
    });
  }, [order?.items]);

  // Formatar data
  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Formatar número do pedido
  const formatOrderNumber = (orderNumber: string | null, orderId: string) => {
    if (orderNumber) {
      return orderNumber;
    }
    return orderId.substring(0, 8).toUpperCase();
  };

  // Traduzir status
  const getStatusLabel = (status: string) => {
    const statusMap: Record<string, string> = {
      'PENDING_PAYMENT': 'Aguardando Pagamento',
      'PAYMENT_CONFIRMED': 'Pagamento Confirmado',
      'IN_PRODUCTION': 'Em Preparação',
      'READY_TO_SHIP': 'Pronto para Envio',
      'SHIPPED': 'A Caminho',
      'DELIVERED': 'Entregue',
      'COMPLETED': 'Finalizado',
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
      'IN_PRODUCTION': 'status-production',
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

  // Traduzir método de pagamento
  const getPaymentMethodLabel = (method: string) => {
    const methodMap: Record<string, string> = {
      'CREDIT_CARD': 'Cartão de Crédito',
      'DEBIT_CARD': 'Cartão de Débito',
      'PIX': 'PIX',
      'BANK_TRANSFER': 'Transferência Bancária',
      'ESCROW': 'Escrow',
      'MERCADO_PAGO': 'Mercado Pago',
    };
    return methodMap[method] || method;
  };

  // Traduzir status de pagamento
  const getPaymentStatusLabel = (status: string) => {
    const statusMap: Record<string, string> = {
      'PENDING': 'Pendente',
      'PAID': 'Pago',
      'FAILED': 'Falhou',
      'REFUNDED': 'Reembolsado',
      'PARTIALLY_REFUNDED': 'Parcialmente Reembolsado',
    };
    return statusMap[status] || status;
  };

  if (isLoading) {
    return (
      <div className={s['user-order-detail']}>
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Carregando detalhes do pedido...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className={s['user-order-detail']}>
        <div className={s['error-state']}>
          <h2>Pedido não encontrado</h2>
          <p>O pedido solicitado não foi encontrado ou você não tem permissão para visualizá-lo.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={s['user-order-detail']}>
      {/* Page Header */}
      <div className={s['order-detail-page-header']}>
        <button className={s['order-detail-back-btn']} onClick={() => navigate(ROUTES.ACCOUNT_ORDERS)}>
          <FiArrowLeft size={18} />
          Meus Pedidos
        </button>
        <h1>Detalhes do Pedido</h1>
      </div>

      {/* Order Info Card */}
      <div className={s['order-info-card']}>
        <div className={s['order-header']}>
          <div>
            <h2>Pedido #{formatOrderNumber(order.order_number, order.id)}</h2>
            <p className={s['order-date']}>{formatDate(order.created_at)}</p>
          </div>
          <span className={`${s['order-status-badge']} ${s[getStatusClass(order.status)]}`}>
            {getStatusLabel(order.status)}
          </span>
        </div>
      </div>

      {/* Status Timeline */}
      <StatusTimeline
        status={order.status}
        createdAt={order.created_at}
        updatedAt={order.updated_at}
      />

      {/* Rastreio */}
      {order.shipment?.me_tracking_code && (
        <div className={s['detail-section']}>
          <h3 className={s['section-heading']}>
            <FiTruck size={18} />
            Rastreio
          </h3>
          <div className={s['tracking-card']}>
            {order.shipment.me_service_name && (
              <div className={s['tracking-carrier']}>
                <label>Transportadora:</label>
                <span>{order.shipment.me_service_name}</span>
              </div>
            )}
            <div className={s['tracking-code-row']}>
              <div className={s['tracking-code-info']}>
                <label>Código de rastreio:</label>
                <span className={s['tracking-code-value']}>{order.shipment.me_tracking_code}</span>
              </div>
              <button
                type="button"
                className={`${s['tracking-copy-btn']} ${trackingCopied ? s['copied'] : ''}`}
                onClick={() => {
                  navigator.clipboard.writeText(order.shipment!.me_tracking_code!);
                  setTrackingCopied(true);
                  setTimeout(() => setTrackingCopied(false), 2000);
                }}
              >
                {trackingCopied ? <FiCheck size={16} /> : <FiCopy size={16} />}
                {trackingCopied ? 'Copiado!' : 'Copiar'}
              </button>
            </div>
            <a
              href={`https://www.melhorenvio.com.br/rastreio/${order.shipment.me_tracking_code}`}
              target="_blank"
              rel="noopener noreferrer"
              className={s['tracking-link']}
            >
              <FiExternalLink size={15} />
              Rastrear Envio
            </a>
          </div>
        </div>
      )}

      {/* Order Items */}
      <div className={s['detail-section']}>
        <h3 className={s['section-heading']}>
          <FiPackage size={18} />
          Itens do Pedido
        </h3>
        <div className={s['items-list']}>
          {order.items && order.items.length > 0 ? (
            order.items.map((item) => {
              const productImage = item.product?.images?.find((img: any) => img.is_primary)?.image
                || item.product?.images?.[0]?.image;

              return (
                <div key={item.id} className={s['item-card']}>
                  {productImage && (
                    <img
                      src={productImage}
                      alt={item.product?.name || 'Produto'}
                      className={s['item-image']}
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  )}
                  <div className={s['item-details']}>
                    <h4 className={s['item-name']}>
                      {item.product?.name || 'Produto não encontrado'}
                    </h4>
                    <div className={s['item-specs']}>
                      {item.selected_size && (
                        <span className={s['spec-badge']}>Tamanho: {item.selected_size}</span>
                      )}
                      {item.selected_color && (
                        <span className={s['spec-badge']}>Cor: {getColorDisplayName(item.selected_color)}</span>
                      )}
                    </div>
                    <div className={s['item-pricing']}>
                      <span className={s['item-quantity']}>Quantidade: {item.quantity}</span>
                      <span className={s['item-price']}>{formatCurrency(item.total_price)}</span>
                    </div>
                    {item.customer_notes && (
                      <p className={s['item-notes']}>
                        <strong>Observações:</strong> {item.customer_notes}
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <p className={s['empty-message']}>Nenhum item encontrado neste pedido.</p>
          )}
        </div>
      </div>

      {/* Order Summary */}
      <div className={s['detail-section']}>
        <h3 className={s['section-heading']}>
          <FiCreditCard size={18} />
          Resumo Financeiro
        </h3>
        <div className={s['summary-card']}>
          <div className={s['summary-row']}>
            <span>Subtotal:</span>
            <span>{formatCurrency(order.subtotal)}</span>
          </div>
          {order.shipping_cost > 0 && (
            <div className={s['summary-row']}>
              <span>Frete:</span>
              <span>{formatCurrency(order.shipping_cost)}</span>
            </div>
          )}
          {order.tax_amount > 0 && (
            <div className={s['summary-row']}>
              <span>Taxas:</span>
              <span>{formatCurrency(order.tax_amount)}</span>
            </div>
          )}
          {order.discount_amount > 0 && (
            <div className={`${s['summary-row']} ${s['discount']}`}>
              <span>
                Desconto{order.coupon_code ? (
                  <span className={s['coupon-badge']}> {order.coupon_code}</span>
                ) : null}:
              </span>
              <span>- {formatCurrency(order.discount_amount)}</span>
            </div>
          )}
          <div className={`${s['summary-row']} ${s['total']}`}>
            <span>Total:</span>
            <span>{formatCurrency(order.total_amount)}</span>
          </div>
        </div>
      </div>

      {/* Endereço + Pagamento lado a lado */}
      <div className={s['two-col-grid']}>
        {/* Endereço de Entrega */}
        <div className={s['detail-section']}>
          <h3 className={s['section-heading']}>
            <FiMapPin size={18} />
            Endereço de Entrega
          </h3>
          {order.shipping_address ? (
            <div className={s['info-card']}>
              {order.shipping_address.recipient_name && (
                <div className={s['info-card-item']}>
                  <label>Destinatário:</label>
                  <span>{order.shipping_address.recipient_name}</span>
                </div>
              )}
              <div className={s['info-card-item']}>
                <label>Endereço:</label>
                <span>
                  {order.shipping_address.street_address}
                  {order.shipping_address.number && `, ${order.shipping_address.number}`}
                  {order.shipping_address.address_line_2 && ` - ${order.shipping_address.address_line_2}`}
                  {order.shipping_address.neighborhood && ` - ${order.shipping_address.neighborhood}`}
                </span>
              </div>
              <div className={s['info-card-item']}>
                <label>Cidade/Estado:</label>
                <span>{order.shipping_address.city} - {order.shipping_address.state}</span>
              </div>
              <div className={s['info-card-item']}>
                <label>CEP:</label>
                <span>{order.shipping_address.postal_code}</span>
              </div>
              {order.shipping_address.country && order.shipping_address.country !== 'BR' && (
                <div className={s['info-card-item']}>
                  <label>País:</label>
                  <span>{order.shipping_address.country}</span>
                </div>
              )}
            </div>
          ) : (
            <div className={`${s['info-card']} ${s['info-card-empty']}`}>
              <p className={s['info-card-empty-text']}>Endereço não registrado para este pedido.</p>
            </div>
          )}
        </div>

        {/* Pagamento */}
        <div className={s['detail-section']}>
          <h3 className={s['section-heading']}>
            <FiCreditCard size={18} />
            Pagamento
          </h3>
          <div className={s['info-card']}>
            <div className={s['info-card-item']}>
              <label>Método:</label>
              <span>{getPaymentMethodLabel(order.payment_method)}</span>
            </div>
            <div className={s['info-card-item']}>
              <label>Status:</label>
              <span className={`${s['payment-status']} ${s[order.payment_status.toLowerCase()]}`}>
                {getPaymentStatusLabel(order.payment_status)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Seller Info */}
      {order.seller && (
        <div className={s['detail-section']}>
          <h3 className={s['section-heading']}>
            <FiPackage size={18} />
            Vendedor
          </h3>
          <div className={s['seller-card']}>
            <div className={s['seller-info']}>
              {order.seller.profile_image && (
                <img
                  src={order.seller.profile_image}
                  alt={order.seller.brand_name || 'Vendedor'}
                  className={s['seller-image']}
                />
              )}
              <div>
                <h4>{order.seller.brand_name || 'Modify Upcycle Studio'}</h4>
                {order.seller.slug && (
                  <button
                    type="button"
                    className={s['seller-link']}
                    onClick={() => navigate(`/loja/${order.seller!.slug}`)}
                  >
                    Ver loja <FiExternalLink size={13} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Avaliar itens - apenas para pedidos entregues/finalizados */}
      {canReview && uniqueItemsByProduct.length > 0 && (
        <div className={`${s['detail-section']} ${s['detail-section-review']}`}>
          <h3 className={s['section-heading']}>
            <FiStar size={18} />
            Avaliar Produtos
          </h3>
          <div className={s['review-items-list']}>
            {uniqueItemsByProduct.map((item) => {
              const productImage = item.product?.images?.find((img: any) => img.is_primary)?.image
                || item.product?.images?.[0]?.image;
              const productName = item.product?.name || 'Produto';
              const reviewed = isReviewed(item.product_id);
              return (
                <div key={item.product_id} className={s['review-item-row']}>
                  {productImage && (
                    <img src={productImage} alt={productName} className={s['review-item-thumb']} />
                  )}
                  <span className={s['review-item-name']}>{productName}</span>
                  {reviewed ? (
                    <span className={s['review-item-badge']}>Você já avaliou</span>
                  ) : (
                    <button
                      type="button"
                      className={s['review-item-btn']}
                      onClick={() => setItemToReview(item)}
                    >
                      <FiStar size={14} /> Avaliar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Notes */}
      {(order.customer_notes || order.seller_notes) && (
        <div className={s['detail-section']}>
          <h3 className={s['section-heading']}>Observações</h3>
          {order.customer_notes && (
            <div className={s['notes-card']}>
              <h4>Suas Observações:</h4>
              <p>{order.customer_notes}</p>
            </div>
          )}
          {order.seller_notes && (
            <div className={s['notes-card']}>
              <h4>Observações do Vendedor:</h4>
              <p>{order.seller_notes}</p>
            </div>
          )}
        </div>
      )}

      {/* Ajuda */}
      <div className={s['help-footer']}>
        <button
          type="button"
          className={s['btn-help']}
          onClick={() => navigate(`/minha-conta/suporte/novo?orderId=${order.id}`)}
        >
          <FiHelpCircle size={16} />
          Preciso de ajuda com este pedido
        </button>
      </div>

      {itemToReview && order && (
        <ReviewFormModal
          isOpen={!!itemToReview}
          onClose={() => setItemToReview(null)}
          onSuccess={() => setItemToReview(null)}
          orderId={order.id}
          productId={itemToReview.product_id}
          sellerId={order.seller_id}
          productName={itemToReview.product?.name || 'Produto'}
        />
      )}
    </div>
  );
};
