import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiSearch } from 'react-icons/fi';
import { UserGuideSection } from '@components/guide/UserGuideSection';
import './UserGuide.css';

export const UserGuide: React.FC = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <div className="user-guide">
      <div className="user-guide-container">
        {/* Header interno da página (diferente do Header global) */}
        <div className="guide-header">
          <button className="btn-back" onClick={() => navigate('/user/profile')}>
            <FiArrowLeft /> Voltar
          </button>
          <div className="header-content">
            <div className="header-title-group">
              <h1>Guia do Consumidor</h1>
            </div>
          </div>
        </div>

        {/* Barra de busca */}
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

        {/* Conteúdo do guia */}
        <div className="guide-content">
          <UserGuideSection searchQuery={searchQuery} />
        </div>

        {/* Rodapé informativo (diferente do Footer global) */}
        <div className="guide-footer-note">
          <div className="guide-footer-content">
            <div className="guide-footer-icon"></div>
            <p>
              Este guia é prático. Para detalhes completos, consulte os Termos do Consumidor no app.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
