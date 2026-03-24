import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiSearch } from 'react-icons/fi';
import { SellerGuideSection } from '@components/guide/SellerGuideSection';
import s from './SellerGuide.module.css';

export const SellerGuide: React.FC = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <div className={s['seller-guide']}>
      <div className={s['seller-guide-container']}>
        <div className={s['guide-header']}>
          <button className={s['btn-back']} onClick={() => navigate('/area-do-vendedor')}>
            <FiArrowLeft /> Voltar
          </button>
          <div className={s['header-content']}>
            <div className={s['header-title-group']}>
              <h1>Guia do Vendedor</h1>
            </div>
          </div>
          <div className={s['header-actions']}>
            {/* Ações futuras podem ser adicionadas aqui */}
          </div>
        </div>

        <div className={s['guide-search']}>
          <div className={s['search-input-wrapper']}>
            <FiSearch className={s['search-icon']} />
            <input
              type="text"
              placeholder="Buscar no guia..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={s['search-input']}
            />
          </div>
        </div>

        <div className={s['guide-content']}>
          <SellerGuideSection searchQuery={searchQuery} />
        </div>

        <div className={s['guide-footer-note']}>
          <div className={s['guide-footer-content']}>
            <div className={s['guide-footer-icon']}></div>
            <p>
              Este guia cobre o essencial para operar na Modify. Para mais detalhes, consulte os Termos do Vendedor. Qualquer dúvida, estamos aqui para ajudar!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
