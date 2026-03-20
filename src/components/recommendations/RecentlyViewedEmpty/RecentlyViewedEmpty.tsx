import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@constants/routes';

interface RecentlyViewedEmptyProps {
  onClose: () => void;
}

export const RecentlyViewedEmpty: React.FC<RecentlyViewedEmptyProps> = ({ onClose }) => {
  const navigate = useNavigate();

  const handleExplore = () => {
    onClose();
    navigate(ROUTES.EXPLORE_PRODUCTS);
  };

  return (
    <div className="empty-cart">
      <div className="empty-cart__icon" aria-hidden="true">
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
          <line x1="3" y1="6" x2="21" y2="6"/>
          <path d="M16 10a4 4 0 0 1-8 0"/>
        </svg>
      </div>
      <h3 className="empty-cart__title">Seu carrinho está vazio</h3>
      <p className="empty-cart__subtitle">Explore nossa seleção e encontre algo que você vai amar.</p>
      <button className="btn-continue" onClick={handleExplore}>
        Explorar produtos
      </button>
    </div>
  );
};
