import React from 'react';

interface RecentlyViewedEmptyProps {
  onClose: () => void;
}

export const RecentlyViewedEmpty: React.FC<RecentlyViewedEmptyProps> = ({ onClose }) => (
  <div className="empty-cart">
    <p>Seu carrinho está vazio.</p>
    <button className="btn-continue" onClick={onClose}>
      Continuar Comprando
    </button>
  </div>
);
