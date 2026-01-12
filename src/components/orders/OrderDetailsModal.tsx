import React from 'react';
import { useNavigate } from 'react-router-dom';
import { type SellerOrder } from '@hooks/seller/use-seller-orders';
import { useSellerSubscription } from '@hooks/seller/use-seller-subscription';
import { formatCurrency } from '@utils/formatters';

interface OrderDetailsModalProps {
  order: SellerOrder;
  isOpen: boolean;
  onClose: () => void;
  statusLabels: Record<string, string>;
}

const getCommissionRate = (plan: 'FREE' | 'PLUS' | 'PRO' | 'PREMIUM' | null): number => {
  switch (plan) {
    case 'PLUS': return 0.12;
    case 'PRO':
    case 'PREMIUM': return 0.10; // PREMIUM e PRO são a mesma coisa
    case 'FREE':
    default: return 0.15;
  }
};

type OrderAction = 'generateLabel' | 'attachInvoice' | 'cancel' | 'support';

const getAvailableActions = (status: string): OrderAction[] => {
  const actions: OrderAction[] = ['attachInvoice', 'support'];
  
  if (['PAYMENT_CONFIRMED', 'LABEL_GENERATED', 'LABEL_EXPIRED'].includes(status)) {
    actions.push('generateLabel', 'cancel');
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
  const { subscriptionPlan } = useSellerSubscription();
  const commissionRate = getCommissionRate(subscriptionPlan);
  const subtotalAfterDiscount = order.subtotal - (order.discount_amount || 0);
  const commission = subtotalAfterDiscount * commissionRate;

  const handleSupport = () => {
    navigate('/seller/support', { state: { orderId: order.id } });
    onClose();
  };

  const handlePlaceholder = (actionName: string) => {
    alert(`Funcionalidade "${actionName}" em breve`);
  };

  const availableActions = getAvailableActions(order.status);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Detalhes do Pedido #{order.order_number}</h2>
          <button
            className="modal-close"
            onClick={onClose}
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

          <div className="order-detail-section">
            <h3>Itens do Pedido</h3>
            <div className="order-items-list">
              {order.items && order.items.length > 0 ? (
                order.items.map(item => (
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
                    <div className="item-price">{formatCurrency(item.unit_price)}</div>
                    <div className="item-subtotal">{formatCurrency(item.total_price)}</div>
                  </div>
                ))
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
              {order.discount_amount > 0 && (
                <div className="summary-row">
                  <span>Desconto</span>
                  <span>-{formatCurrency(order.discount_amount)}</span>
                </div>
              )}
              <div className="summary-row">
                <span>Taxa Modify ({(commissionRate * 100).toFixed(0)}%)</span>
                <span>{formatCurrency(commission)}</span>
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
                  onClick={() => handlePlaceholder('Gerar Etiqueta')}
                >
                  Gerar Etiqueta de Envio
                </button>
              )}
              {availableActions.includes('attachInvoice') && (
                <button 
                  className="btn-action btn-placeholder"
                  onClick={() => handlePlaceholder('Anexar Nota Fiscal')}
                >
                  Anexar Nota Fiscal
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
                  Solicitar Suporte
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
