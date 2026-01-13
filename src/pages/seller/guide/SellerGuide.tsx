import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';
import './SellerGuide.css';

export const SellerGuide: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="seller-guide">
      <div className="seller-guide-container">
        <div className="guide-header">
          <button className="btn-back" onClick={() => navigate('/area-do-vendedor')}>
            <FiArrowLeft /> Voltar
          </button>
          <div className="header-content">
            <div className="header-title-group">
              <h1>Guia do Vendedor</h1>
            </div>
          </div>
          <div className="header-actions">
            {/* Ações futuras podem ser adicionadas aqui */}
          </div>
        </div>

        <div className="guide-content">
          <div className="guide-section">
            <p className="guide-placeholder">
              Conteúdo do guia será organizado aqui passo a passo.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
