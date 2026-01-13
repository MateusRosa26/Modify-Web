import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiSearch } from 'react-icons/fi';
import { SellerGuideSection } from '@components/guide/SellerGuideSection';
import './SellerGuide.css';

export const SellerGuide: React.FC = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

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

        <div className="guide-search">
          <div className="search-input-wrapper">
            <FiSearch className="search-icon" />
            <input
              type="text"
              placeholder="Buscar no guia..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </div>
        </div>

        <div className="guide-content">
          <SellerGuideSection searchQuery={searchQuery} />
        </div>

        <div className="guide-footer-note">
          <div className="guide-footer-content">
            <div className="guide-footer-icon"></div>
            <p>
              Este guia cobre o essencial para operar na Modify. Para mais detalhes, consulte os Termos do Vendedor. Qualquer dúvida, estamos aqui para ajudar!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
