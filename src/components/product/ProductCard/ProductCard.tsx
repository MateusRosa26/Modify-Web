import React from 'react';
import { formatCurrency, formatPercentage } from '@utils/formatters';

interface ProductCardProps {
  product: {
    id: string;
    name: string;
    description: string;
    price: number;
    sale_price?: number;
    status: string;
    stock_quantity?: number;
    is_in_stock?: boolean;
    sales_count?: number;
    views_count?: number;
    images?: Array<{
      id: string;
      image: string;
      alt_text?: string;
      is_primary: boolean;
    }>;
    hasDiscount?: boolean;
    discountPercentage?: number;
    originalPrice?: number;
    currentPrice?: number;
    stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock';
  };
  isSelected?: boolean;
  onSelect?: () => void;
  onToggleStatus?: () => void;
  onDelete?: () => void;
  onRemoveDiscount?: () => void;
  onEdit?: () => void;
  isToggling?: boolean;
  isDeleting?: boolean;
  showActions?: boolean;
  variant?: 'grid' | 'list' | 'compact';
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isSelected = false,
  onSelect,
  onToggleStatus,
  onDelete,
  onRemoveDiscount,
  onEdit,
  isToggling = false,
  isDeleting = false,
  showActions = true,
  variant = 'grid'
}) => {
  const hasDiscount = product.hasDiscount || (product.sale_price && product.sale_price < product.price);
  const originalPrice = product.originalPrice || product.price;
  const currentPrice = product.currentPrice || product.sale_price || product.price;
  const discountPercentage = product.discountPercentage || 
    (hasDiscount ? ((originalPrice - currentPrice) / originalPrice) * 100 : 0);

  const getStockStatus = () => {
    if (product.stockStatus) return product.stockStatus;
    if (product.stock_quantity === 0 || !product.is_in_stock) return 'out_of_stock';
    if (product.stock_quantity && product.stock_quantity < 5) return 'low_stock';
    return 'in_stock';
  };

  const getStatusText = () => {
    switch (product.status) {
      case 'ACTIVE': return 'Ativo';
      case 'DISCONTINUED': return 'Inativo';
      case 'SOLD_OUT': return 'Esgotado';
      case 'DRAFT': return 'Rascunho';
      case 'ARCHIVED': return 'Arquivado';
      default: return product.status;
    }
  };

  const getStockText = () => {
    const status = getStockStatus();
    switch (status) {
      case 'out_of_stock': return 'Sem estoque';
      case 'low_stock': return 'Estoque baixo';
      default: return 'Em estoque';
    }
    };
    
    const getStatusColor = () => {
      switch (product.status) {
        case 'ACTIVE': return '#10b981';
        case 'DISCONTINUED': return '#6b7280';
        case 'SOLD_OUT': return '#ef4444';
        case 'DRAFT': return '#f59e0b';
        case 'ARCHIVED': return '#ef4444';
        default: return '#6b7280';
      }
    };

  const getStockColor = () => {
    const status = getStockStatus();
    switch (status) {
      case 'in_stock': return '#10b981';
      case 'low_stock': return '#f59e0b';
      case 'out_of_stock': return '#ef4444';
      default: return '#6b7280';
    }
  };

  if (variant === 'compact') {
    return (
      <div className={`product-card compact ${isSelected ? 'selected' : ''}`}>
        {onSelect && (
          <div className="product-checkbox">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={onSelect}
            />
          </div>
        )}

        <div className="product-image">
          {product.images && product.images.length > 0 ? (
            <img
              src={product.images.find((img: any) => img.is_primary)?.image || product.images[0].image}
              alt={product.images.find((img: any) => img.is_primary)?.alt_text || product.images[0].alt_text || product.name}
            />
          ) : (
            <div className="no-image">📦</div>
          )}
        </div>

        <div className="product-info">
          <h4 className="product-name">{product.name}</h4>
          <div className="product-pricing">
            {hasDiscount ? (
              <div className="discount-pricing">
                <span className="original-price">{formatCurrency(originalPrice)}</span>
                <span className="sale-price">{formatCurrency(currentPrice)}</span>
                <span className="discount-badge">
                  -{formatPercentage(discountPercentage)}
                </span>
              </div>
            ) : (
              <span className="regular-price">{formatCurrency(product.price)}</span>
            )}
          </div>
        </div>

        {showActions && (
          <div className="product-actions">
            {onToggleStatus && (
              <button
                className="btn-sm btn-outline"
                onClick={onToggleStatus}
                disabled={isToggling}
              >
                {product.status === 'ACTIVE' ? 'Desativar' : 'Ativar'}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  if (variant === 'list') {
    return (
      <div className={`product-card list ${isSelected ? 'selected' : ''}`}>
        {onSelect && (
          <div className="product-checkbox">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={onSelect}
            />
          </div>
        )}

        <div className="product-image">
          {product.images && product.images.length > 0 ? (
            <img
              src={product.images.find((img: any) => img.is_primary)?.image || product.images[0].image}
              alt={product.images.find((img: any) => img.is_primary)?.alt_text || product.images[0].alt_text || product.name}
            />
          ) : (
            <div className="no-image">📦</div>
          )}
        </div>

        <div className="product-info">
          <div className="product-header">
            <h4 className="product-name">{product.name}</h4>
            <div className="product-status">
              <span 
                className="status-badge"
                style={{ backgroundColor: getStatusColor() }}
              >
                {getStatusText()}
              </span>
            </div>
          </div>

          <p className="product-description">{product.description}</p>

          <div className="product-details">
            <div className="product-pricing">
              {hasDiscount ? (
                <div className="discount-pricing">
                  <span className="original-price">{formatCurrency(originalPrice)}</span>
                  <span className="sale-price">{formatCurrency(currentPrice)}</span>
                  <span className="discount-badge">
                    -{formatPercentage(discountPercentage)}
                  </span>
                </div>
              ) : (
                <span className="regular-price">{formatCurrency(product.price)}</span>
              )}
            </div>

            <div className="product-stats">
              <span 
                className="stock-status"
                style={{ color: getStockColor() }}
              >
                {getStockText()}
              </span>
              <span className="sales-count">{product.sales_count || 0} vendas</span>
              <span className="views-count">{product.views_count || 0} visualizações</span>
            </div>
          </div>
        </div>

        {showActions && (
          <div className="product-actions">
            {onEdit && (
              <button
                className="btn-sm btn-outline"
                onClick={onEdit}
              >
                Editar
              </button>
            )}

            {onToggleStatus && (
              <button
                className="btn-sm btn-outline"
                onClick={onToggleStatus}
                disabled={isToggling}
              >
                {product.status === 'ACTIVE' ? 'Desativar' : 'Ativar'}
              </button>
            )}

            {hasDiscount && onRemoveDiscount && (
              <button
                className="btn-sm btn-danger"
                onClick={onRemoveDiscount}
                disabled={isDeleting}
              >
                Remover Desconto
              </button>
            )}

            {onDelete && (
              <button
                className="btn-sm btn-danger"
                onClick={onDelete}
                disabled={isDeleting}
              >
                Deletar
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // Default grid variant
  return (
    <div className={`product-card grid ${isSelected ? 'selected' : ''}`}>
      {onSelect && (
        <div className="product-checkbox">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={onSelect}
          />
        </div>
      )}

      <div className="product-image">
        {product.images && product.images.length > 0 ? (
          <img
            src={product.images.find((img: any) => img.is_primary)?.image || product.images[0].image}
            alt={product.images.find((img: any) => img.is_primary)?.alt_text || product.images[0].alt_text || product.name}
          />
        ) : (
          <div className="no-image">📦</div>
        )}
      </div>

      <div className="product-info">
        <div className="product-header">
          <h4 className="product-name">{product.name}</h4>
          <div className="product-status">
            <span 
              className="status-badge"
              style={{ backgroundColor: getStatusColor() }}
            >
              {getStatusText()}
            </span>
          </div>
        </div>

        <p className="product-description">{product.description}</p>

        <div className="product-pricing">
          {hasDiscount ? (
            <div className="discount-pricing">
              <span className="original-price">{formatCurrency(originalPrice)}</span>
              <span className="sale-price">{formatCurrency(currentPrice)}</span>
              <span className="discount-badge">
                -{formatPercentage(discountPercentage)}
              </span>
            </div>
          ) : (
            <span className="regular-price">{formatCurrency(product.price)}</span>
          )}
        </div>

        <div className="product-stats">
          <span 
            className="stock-status"
            style={{ color: getStockColor() }}
          >
            {getStockText()}
          </span>
          <span className="sales-count">{product.sales_count || 0} vendas</span>
          <span className="views-count">{product.views_count || 0} visualizações</span>
        </div>
      </div>

      {showActions && (
        <div className="product-actions">
          {onEdit && (
            <button
              className="btn-sm btn-outline"
              onClick={onEdit}
            >
              Editar
            </button>
          )}

          {onToggleStatus && (
            <button
              className="btn-sm btn-outline"
              onClick={onToggleStatus}
              disabled={isToggling}
            >
              {product.status === 'ACTIVE' ? 'Desativar' : 'Ativar'}
            </button>
          )}

          {hasDiscount && onRemoveDiscount && (
            <button
              className="btn-sm btn-danger"
              onClick={onRemoveDiscount}
              disabled={isDeleting}
            >
              Remover Desconto
            </button>
          )}

          {onDelete && (
            <button
              className="btn-sm btn-danger"
              onClick={onDelete}
              disabled={isDeleting}
            >
              Deletar
            </button>
          )}
        </div>
      )}
    </div>
  );
};
