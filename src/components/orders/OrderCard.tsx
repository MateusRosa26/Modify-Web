import React from 'react';
import { type SellerOrder } from '@hooks/seller/use-seller-orders';
import { formatCurrency } from '@utils/formatters';

interface OrderCardProps {
  order: SellerOrder;
  onViewDetails: (order: SellerOrder) => void;
  statusLabels: Record<string, string>;
}

const getContextualAction = (status: string) => {
  if (['PAYMENT_CONFIRMED', 'LABEL_GENERATED', 'LABEL_EXPIRED'].includes(status)) {
    return { label: 'Gerar Etiqueta', isPlaceholder: true };
  }
  return null;
};

export const OrderCard: React.FC<OrderCardProps> = ({ order, onViewDetails, statusLabels }) => {
  const contextualAction = getContextualAction(order.status);

  const handlePlaceholder = (actionName: string) => {
    alert(`Funcionalidade "${actionName}" em breve`);
  };

  return (
    <div className="order-card">
      <div className="order-info">
        <div className="order-header">
          <span className="order-number">#{order.order_number}</span>
          <span className="order-date">
            {new Date(order.created_at).toLocaleDateString('pt-BR')}
          </span>
        </div>
        
        <div className="order-details">
          <span className="order-items-count">
            {order.items?.length || 0} {order.items?.length === 1 ? 'item' : 'itens'}
          </span>
          <span className="order-value">{formatCurrency(order.total_amount)}</span>
          <span className={`order-status status-${order.status?.toLowerCase()}`}>
            {statusLabels[order.status] || order.status}
          </span>
        </div>
      </div>

      <div className="order-actions">
        {contextualAction && (
          <button 
            className="btn-contextual btn-placeholder"
            onClick={() => handlePlaceholder(contextualAction.label)}
          >
            {contextualAction.label}
          </button>
        )}
        <button
          onClick={() => onViewDetails(order)}
          className="btn-view"
        >
          Ver Detalhes
        </button>
      </div>
    </div>
  );
};
