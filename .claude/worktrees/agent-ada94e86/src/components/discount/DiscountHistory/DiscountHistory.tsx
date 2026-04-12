import React from 'react';
import { formatCurrency, formatPercentage } from '../../../utils/formatters';

interface DiscountHistoryItem {
  id: string;
  product_name: string;
  original_price: number;
  sale_price: number;
  discount_type: 'percentage' | 'fixed_amount';
  discount_value: number;
  discount_valid_until?: string;
  created_at: string;
  removed_at?: string;
  status: 'active' | 'expired' | 'removed';
}

interface DiscountHistoryProps {
  history: DiscountHistoryItem[];
  isLoading?: boolean;
  onLoadMore?: () => void;
  hasMore?: boolean;
}

export const DiscountHistory: React.FC<DiscountHistoryProps> = ({
  history,
  isLoading = false,
  onLoadMore,
  hasMore = false
}) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return '#10b981';
      case 'expired': return '#f59e0b';
      case 'removed': return '#ef4444';
      default: return '#6b7280';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'active': return 'Ativo';
      case 'expired': return 'Expirado';
      case 'removed': return 'Removido';
      default: return 'Desconhecido';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading && history.length === 0) {
    return (
      <div className="discount-history">
        <div className="history-header">
          <h3>Histórico de Descontos</h3>
        </div>
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Carregando histórico...</p>
        </div>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="discount-history">
        <div className="history-header">
          <h3>Histórico de Descontos</h3>
        </div>
        <div className="empty-history">
          <div className="empty-icon">📊</div>
          <h4>Nenhum desconto encontrado</h4>
          <p>O histórico de descontos aparecerá aqui quando você aplicar descontos aos seus produtos.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="discount-history">
      <div className="history-header">
        <h3>Histórico de Descontos</h3>
        <span className="history-count">{history.length} registro(s)</span>
      </div>

      <div className="history-list">
        {history.map((item) => {
          const discountPercentage = ((item.original_price - item.sale_price) / item.original_price) * 100;
          
          return (
            <div key={item.id} className="history-item">
              <div className="item-header">
                <div className="product-info">
                  <h4 className="product-name">{item.product_name}</h4>
                  <div className="pricing">
                    <span className="original-price">{formatCurrency(item.original_price)}</span>
                    <span className="sale-price">{formatCurrency(item.sale_price)}</span>
                    <span className="discount-percentage">
                      -{formatPercentage(discountPercentage)}
                    </span>
                  </div>
                </div>
                
                <div className="status-info">
                  <span 
                    className="status-badge"
                    style={{ backgroundColor: getStatusColor(item.status) }}
                  >
                    {getStatusText(item.status)}
                  </span>
                  <span className="created-date">
                    {formatDate(item.created_at)}
                  </span>
                </div>
              </div>

              <div className="item-details">
                <div className="discount-info">
                  <div className="info-item">
                    <span className="label">Tipo:</span>
                    <span className="value">
                      {item.discount_type === 'percentage' ? 'Porcentagem' : 'Valor Fixo'}
                    </span>
                  </div>
                  
                  <div className="info-item">
                    <span className="label">Valor:</span>
                    <span className="value">
                      {item.discount_type === 'percentage' 
                        ? `${item.discount_value}%`
                        : formatCurrency(item.discount_value)
                      }
                    </span>
                  </div>

                  {item.discount_valid_until && (
                    <div className="info-item">
                      <span className="label">Válido até:</span>
                      <span className="value">
                        {new Date(item.discount_valid_until).toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                  )}

                  {item.removed_at && (
                    <div className="info-item">
                      <span className="label">Removido em:</span>
                      <span className="value">
                        {formatDate(item.removed_at)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="savings-info">
                  <div className="savings-amount">
                    <span className="label">Economia por unidade:</span>
                    <span className="value">
                      {formatCurrency(item.original_price - item.sale_price)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {hasMore && (
        <div className="load-more">
          <button
            className="btn-outline"
            onClick={onLoadMore}
            disabled={isLoading}
          >
            {isLoading ? 'Carregando...' : 'Carregar Mais'}
          </button>
        </div>
      )}
    </div>
  );
};
