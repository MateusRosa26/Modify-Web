import React from 'react';
import { useProductStock } from '@hooks/product';
import type { ProductBase } from '@hooks/product/base';
import './StockIndicator.css';

export interface StockIndicatorProps {
  product: ProductBase | null | undefined;
  className?: string;
}

export const StockIndicator: React.FC<StockIndicatorProps> = React.memo(({
  product,
  className = ''
}) => {
  const stockInfo = useProductStock(product);

  if (!stockInfo.showBadge || !product) {
    return null;
  }

  const getBadgeClass = React.useMemo(() => {
    switch (stockInfo.status) {
      case 'critical':
        return 'stock-badge stock-badge-critical';
      case 'low':
        return 'stock-badge stock-badge-low';
      case 'out_of_stock':
        return 'stock-badge stock-badge-out-of-stock';
      default:
        return 'stock-badge';
    }
  }, [stockInfo.status]);

  const getBadgeIcon = React.useMemo(() => {
    switch (stockInfo.status) {
      case 'critical':
        return '⚠️';
      case 'low':
        return '⚡';
      case 'out_of_stock':
        return '🚫';
      default:
        return '';
    }
  }, [stockInfo.status]);

  return (
    <div className={`stock-indicator ${className}`}>
      <span className={getBadgeClass} role="alert" aria-live="polite">
        <span className="stock-icon" aria-hidden="true">{getBadgeIcon}</span>
        <span className="stock-message">{stockInfo.message}</span>
      </span>
    </div>
  );
});

StockIndicator.displayName = 'StockIndicator';
