import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { type SellerOrder } from '@hooks/seller/use-seller-orders';
import { formatCurrency } from '@utils/formatters';
import useMelhorEnvio from '@/hooks/shipment/use-melhor-envio';
import './OrderDetailsModal.css';

interface OrderDetailsModalProps {
  order: SellerOrder;
  isOpen: boolean;
  onClose: () => void;
  statusLabels: Record<string, string>;
}

type OrderAction = 'generateLabel' | 'attachInvoice' | 'cancel' | 'support';

const getAvailableActions = (order: SellerOrder): OrderAction[] => {
  const actions: OrderAction[] = ['attachInvoice', 'support'];
  if (order.has_label_purchased) {
    actions.push('generateLabel');
  }
  if (['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP'].includes(order.status)) {
    actions.push('cancel');
  }
  return actions;
};

// Mapear status para classes CSS equivalentes
const getStatusClass = (status: string): string => {
  const statusMap: Record<string, string> = {
    'DELIVERED': 'completed'
  };
  return statusMap[status] || status.toLowerCase();
};

export const OrderDetailsModal: React.FC<OrderDetailsModalProps> = ({
  order,
  isOpen,
  onClose,
  statusLabels
}) => {
  const navigate = useNavigate();
  const [isLoadingLabel, setIsLoadingLabel] = useState(false);
  const { downloadShippingLabelPDF } = useMelhorEnvio();

  const handleSupport = () => {
    navigate('/seller/support', { state: { orderId: order.id } });
    onClose();
  };

  const handlePlaceholder = (actionName: string) => {
    alert(`Funcionalidade "${actionName}" em breve`);
  };

  const handleGenerateLabel = async () => {
    setIsLoadingLabel(true);
    try {
      await downloadShippingLabelPDF(order.id, `etiqueta-pedido-${order.order_number}.pdf`);
    } catch (error) {
      console.error('Erro ao gerar etiqueta:', error);
      alert('Erro ao gerar etiqueta de envio. Tente novamente.');
    } finally {
      setIsLoadingLabel(false);
    }
  };

  const availableActions = getAvailableActions(order);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay order-details-modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-content order-details-modal-content" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header order-details-modal-header">
          <h2>Detalhes do Pedido #{order.order_number}</h2>
          <button
            className="modal-close"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        
        <div className="modal-body order-details-modal-body">
          <div className="order-detail-section">
            <h3>Informações do Pedido</h3>
            <div className="detail-grid">
              <div className="detail-item">
                <label>Status:</label>
                <span className={`status-badge status-${getStatusClass(order.status || '')}`}>
                  {statusLabels[order.status] || order.status}
                </span>
              </div>
              <div className="detail-item">
                <label>Valor Total:</label>
                <span>{formatCurrency(order.total_amount)}</span>
              </div>
              <div className="detail-item">
                <label>Data do Pedido:</label>
                <span>
                  {new Date(order.order_date || order.created_at).toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
              <div className="detail-item">
                <label>Última Atualização:</label>
                <span>
                  {new Date(order.updated_at).toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* Informações do Cliente */}
          {order.customer && (
            <div className="order-detail-section">
              <h3>Informações do Cliente</h3>
              <div className="detail-grid">
                <div className="detail-item">
                  <label>Nome:</label>
                  <span>{order.customer.first_name} {order.customer.last_name}</span>
                </div>
                <div className="detail-item">
                  <label>Email:</label>
                  <span>{order.customer.email || 'Não informado'}</span>
                </div>
                <div className="detail-item">
                  <label>CPF:</label>
                  <span>{order.customer.cpf || 'Não informado'}</span>
                </div>
                <div className="detail-item">
                  <label>Telefone:</label>
                  <span>{order.customer.phone || 'Não informado'}</span>
                </div>
              </div>
            </div>
          )}

          {/* Endereço de Entrega */}
          {order.shipping_address && (
            <div className="order-detail-section">
              <h3>Endereço de Entrega</h3>
              <div className="address-info">
                {order.shipping_address.recipient_name && (
                  <div className="detail-item">
                    <label>Destinatário:</label>
                    <span>{order.shipping_address.recipient_name}</span>
                  </div>
                )}
                <div className="detail-item">
                  <label>Endereço:</label>
                  <span>
                    {order.shipping_address.street_address}
                    {order.shipping_address.address_line_2 && `, ${order.shipping_address.address_line_2}`}
                  </span>
                </div>
                <div className="detail-item">
                  <label>Cidade/Estado:</label>
                  <span>{order.shipping_address.city} - {order.shipping_address.state}</span>
                </div>
                <div className="detail-item">
                  <label>CEP:</label>
                  <span>{order.shipping_address.postal_code}</span>
                </div>
                {order.shipping_address.country && (
                  <div className="detail-item">
                    <label>País:</label>
                    <span>{order.shipping_address.country}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="order-detail-section">
            <h3>Itens do Pedido</h3>
            <div className="order-items-list">
              {order.items && order.items.length > 0 ? (
                order.items.map(item => {
                  const lineTotalWithoutDiscount = item.unit_price * item.quantity;
                  const hasItemDiscount = lineTotalWithoutDiscount > item.total_price + 0.001;
                  return (
                    <div key={item.id} className="order-item-row">
                      <div className="item-info">
                        <span className="item-name">{item.product?.name || 'Produto não encontrado'}</span>
                        {(item.selected_size || item.selected_color || item.selected_material) && (
                          <span className="item-variations">
                            {[item.selected_size, item.selected_color, item.selected_material]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        )}
                      </div>
                      <div className="item-quantity">{item.quantity}x</div>
                      {hasItemDiscount ? (
                        <>
                          <div className="item-price">{formatCurrency(item.unit_price)}</div>
                          <div className="item-subtotal">{formatCurrency(item.total_price)}</div>
                        </>
                      ) : (
                        <div className="item-price-single">{formatCurrency(item.total_price)}</div>
                      )}
                    </div>
                  );
                })
              ) : (
                <p className="empty-message">Nenhum item encontrado neste pedido.</p>
              )}
            </div>
          </div>

          <div className="order-detail-section">
            <h3>Resumo Financeiro</h3>
            <div className="financial-summary">
              <div className="summary-row">
                <span>Subtotal dos Produtos</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              <div className="summary-row">
                <span>Frete</span>
                <span>{formatCurrency(order.shipping_cost)}</span>
              </div>
              <div className="summary-row">
                <span>Desconto</span>
                <span>{order.discount_amount > 0 ? `-${formatCurrency(order.discount_amount)}` : formatCurrency(0)}</span>
              </div>
              <div className="summary-row summary-total">
                <span>Valor Total do Pedido</span>
                <span>{formatCurrency(order.total_amount)}</span>
              </div>
            </div>
          </div>

          {order.customer_notes && (
            <div className="order-detail-section">
              <h3>Observações do Cliente</h3>
              <p>{order.customer_notes}</p>
            </div>
          )}

          {order.seller_notes && (
            <div className="order-detail-section">
              <h3>Observações do Vendedor</h3>
              <p>{order.seller_notes}</p>
            </div>
          )}

          <div className="modal-actions">
            <h3>Ações Disponíveis</h3>
            <div className="actions-buttons">
              {availableActions.includes('generateLabel') && (
                <button
                  className="btn-action btn-placeholder"
                  onClick={handleGenerateLabel}
                  disabled={isLoadingLabel}
                >
                  {isLoadingLabel ? 'Baixando...' : 'Gerar Etiqueta'}
                </button>
              )}
              {availableActions.includes('attachInvoice') && (
                <button 
                  className="btn-action btn-placeholder"
                  onClick={() => handlePlaceholder('Anexar NF-e')}
                >
                  Anexar NF-e
                </button>
              )}
              {availableActions.includes('cancel') && (
                <button 
                  className="btn-action btn-placeholder"
                  onClick={() => handlePlaceholder('Cancelar Pedido')}
                >
                  Cancelar Pedido
                </button>
              )}
              {availableActions.includes('support') && (
                <button className="btn-action btn-support" onClick={handleSupport}>
                  Suporte
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
