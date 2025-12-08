import React from 'react';
import { useDiscounts } from '../../../hooks/discounts/useDiscounts';
import { formatCurrency, formatPercentage } from '../../../utils/formatters';

interface DiscountCardProps {
  product: {
    id: string;
    name: string;
    price: number;
    sale_price?: number;
    discount_type?: string;
    discount_value?: number;
    discount_valid_until?: string;
    discount_created_at?: string;
  };
  onRemove?: (productId: string) => void;
  isRemoving?: boolean;
}

export const DiscountCard: React.FC<DiscountCardProps> = ({
  product,
  onRemove,
  isRemoving = false
}) => {
  const { isDiscountValid, formatValidUntil } = useDiscounts();

  const hasDiscount = !!product.sale_price && product.sale_price < product.price;
  const isExpired = product.discount_valid_until && !isDiscountValid(product.discount_valid_until);
  const discountPercentage = hasDiscount && product.sale_price
    ? ((product.price - product.sale_price) / product.price) * 100 
    : 0;

  const getDiscountStatus = () => {
    if (!hasDiscount) return 'no-discount';
    if (isExpired) return 'expired';
    return 'active';
  };

  const getStatusColor = () => {
    const status = getDiscountStatus();
    switch (status) {
      case 'active': return '#10b981';
      case 'expired': return '#ef4444';
      default: return '#6b7280';
    }
  };

  const getStatusText = () => {
    const status = getDiscountStatus();
    switch (status) {
      case 'active': return 'Desconto Ativo';
      case 'expired': return 'Desconto Expirado';
      default: return 'Sem Desconto';
    }
  };

  return (
    <div className="discount-card">
      <div className="discount-header">
        <div className="product-info">
          <h4 className="product-name">{product.name}</h4>
          <div className="pricing">
            <span className="original-price">{formatCurrency(product.price)}</span>
            {hasDiscount && (
              <>
                <span className="sale-price">{formatCurrency(product.sale_price!)}</span>
                <span className="discount-percentage">
                  -{formatPercentage(discountPercentage)}
                </span>
              </>
            )}
          </div>
        </div>
        
        <div className="discount-status">
          <span 
            className="status-badge"
            style={{ backgroundColor: getStatusColor() }}
          >
            {getStatusText()}
          </span>
        </div>
      </div>

      {hasDiscount && (
        <div className="discount-details">
          <div className="discount-info">
            <div className="info-item">
              <span className="label">Tipo:</span>
              <span className="value">
                {product.discount_type === 'percentage' ? 'Porcentagem' : 'Valor Fixo'}
              </span>
            </div>
            
            <div className="info-item">
              <span className="label">Valor:</span>
              <span className="value">
                {product.discount_type === 'percentage' 
                  ? `${product.discount_value}%`
                  : formatCurrency(product.discount_value || 0)
                }
              </span>
            </div>

            {product.discount_valid_until && (
              <div className="info-item">
                <span className="label">Válido até:</span>
                <span className="value">
                  {formatValidUntil(product.discount_valid_until)}
                </span>
              </div>
            )}

            {product.discount_created_at && (
              <div className="info-item">
                <span className="label">Criado em:</span>
                <span className="value">
                  {new Date(product.discount_created_at).toLocaleDateString('pt-BR')}
                </span>
              </div>
            )}
          </div>

          <div className="discount-actions">
            <button
              className="btn-sm btn-danger"
              onClick={() => onRemove?.(product.id)}
              disabled={isRemoving}
            >
              {isRemoving ? 'Removendo...' : 'Remover Desconto'}
            </button>
          </div>
        </div>
      )}

      {!hasDiscount && (
        <div className="no-discount">
          <p>Este produto não possui desconto ativo.</p>
        </div>
      )}
    </div>
  );
};
