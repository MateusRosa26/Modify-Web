import React, { useState } from 'react';
import { FiSearch } from 'react-icons/fi';
import { UserGuideSection } from '@components/guide/UserGuideSection';
import s from './UserGuide.module.css';

export const UserGuide: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <div className={s['user-guide']}>
      <div className={s['user-guide-container']}>
        <h1>Guia do Consumidor</h1>

        {/* Barra de busca */}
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

        {/* Conteúdo do guia */}
        <div className={s['guide-content']}>
          <UserGuideSection searchQuery={searchQuery} />
        </div>

        {/* Rodapé informativo (diferente do Footer global) */}
        <div className={s['guide-footer-note']}>
          <div className={s['guide-footer-content']}>
            <div className={s['guide-footer-icon']}></div>
            <p>
              Este guia é prático. Para detalhes completos, consulte os Termos do Consumidor no app.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
