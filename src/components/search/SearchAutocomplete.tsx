import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiSearch } from 'react-icons/fi';
import { formatCurrency } from '@utils/formatters';
import { useSearchAutocomplete } from '@hooks/search/use-search-autocomplete';
import { ROUTES } from '@constants/routes';
import './SearchAutocomplete.css';

interface SearchAutocompleteProps {
  /** Called after any navigation — use to close mobile drawer, etc. */
  onNavigate?: () => void;
}

/** Highlights the matched substring in bold orange. */
function HighlightMatch({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase().trim();
  const idx = lowerText.indexOf(lowerQuery);
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark>{text.slice(idx, idx + lowerQuery.length)}</mark>
      {text.slice(idx + lowerQuery.length)}
    </>
  );
}

export const SearchAutocomplete: React.FC<SearchAutocompleteProps> = ({ onNavigate }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownTop, setDropdownTop] = useState<number | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isMobileRef = useRef(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches
  );

  const { stores, products, isLoading } = useSearchAutocomplete(query);

  const hasResults = stores.length > 0 || products.length > 0;
  const showDropdown = isOpen && query.trim().length >= 2;

  // Track mobile for dropdown positioning
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    isMobileRef.current = mq.matches;
    const handler = (e: MediaQueryListEvent) => {
      isMobileRef.current = e.matches;
      setIsMobile(e.matches);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Update dropdown top position when it opens (for mobile fixed positioning)
  useEffect(() => {
    if (showDropdown && isMobileRef.current && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setDropdownTop(rect.bottom);
    }
  }, [showDropdown]);

  // Close on click outside
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isOpen]);

  const close = useCallback((clearInput = true) => {
    setIsOpen(false);
    if (clearInput) setQuery('');
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      close(true);
      inputRef.current?.blur();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(`${ROUTES.SEARCH}?q=${encodeURIComponent(query.trim())}`);
    close(true);
    onNavigate?.();
  };

  const handleStoreClick = (storeId: string) => {
    navigate(`/store/${storeId}`);
    close(true);
    onNavigate?.();
  };

  const handleProductClick = (slug?: string | null, id?: string) => {
    const path = slug ? `/product/${slug}` : `/product/${id}`;
    navigate(path);
    close(true);
    onNavigate?.();
  };

  const handleSeeAll = () => {
    if (!query.trim()) return;
    navigate(`${ROUTES.SEARCH}?q=${encodeURIComponent(query.trim())}`);
    close(true);
    onNavigate?.();
  };

  return (
    <div className="search-autocomplete" ref={containerRef}>
      <form
        className={`search-pill${showDropdown ? ' search-pill--open' : ''}`}
        onSubmit={handleSubmit}
        onClick={() => inputRef.current?.focus()}
        role="search"
      >
        <input
          ref={inputRef}
          type="text"
          className="search-pill__input"
          placeholder={isMobile ? 'Buscar' : 'Buscar por peça, marca ou estilo...'}
          value={query}
          autoComplete="off"
          aria-label="Campo de busca"
          aria-expanded={showDropdown}
          aria-haspopup="listbox"
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => { if (query.trim().length >= 2) setIsOpen(true); }}
          onKeyDown={handleKeyDown}
        />
        <button type="submit" className="search-pill__btn" aria-label="Buscar">
          <FiSearch size={18} />
        </button>
      </form>

      {showDropdown && (
        <div
          className="search-dropdown"
          style={isMobileRef.current && dropdownTop != null ? { top: dropdownTop } : undefined}
        >
          {isLoading ? (
            <SkeletonRows />
          ) : !hasResults ? (
            <div className="search-dropdown__empty">
              Nenhum resultado para "{query}"
            </div>
          ) : (
            <>
              {stores.length > 0 && (
                <>
                  <div className="search-dropdown__section-label">Lojas</div>
                  {stores.map(store => (
                    <button
                      key={store.id}
                      type="button"
                      className="search-dropdown__item"
                      onClick={() => handleStoreClick(store.id)}
                    >
                      <div className={`search-dropdown__store-avatar${store.profile_image ? ' search-dropdown__store-avatar--has-logo' : ''}`}>
                        {store.profile_image ? (
                          <img
                            src={store.profile_image}
                            alt={store.brand_name}
                            className="search-dropdown__store-avatar-img"
                          />
                        ) : (
                          (store.brand_name?.[0] ?? '?').toUpperCase()
                        )}
                      </div>
                      <div className="search-dropdown__item-info">
                        <div className="search-dropdown__item-name">
                          <HighlightMatch text={store.brand_name} query={query} />
                        </div>
                        <div className="search-dropdown__item-sub">
                          {store.first_style_tag
                            ? `${store.first_style_tag} · ${store.product_count} produtos`
                            : `${store.product_count} produtos`}
                        </div>
                      </div>
                    </button>
                  ))}
                </>
              )}

              {stores.length > 0 && products.length > 0 && (
                <div className="search-dropdown__divider" />
              )}

              {products.length > 0 && (
                <>
                  <div className="search-dropdown__section-label">Produtos</div>
                  {products.map(product => (
                    <button
                      key={product.id}
                      type="button"
                      className="search-dropdown__item"
                      onClick={() => handleProductClick(product.slug, product.id)}
                    >
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="search-dropdown__product-thumb"
                        />
                      ) : (
                        <div className="search-dropdown__product-thumb--placeholder" />
                      )}
                      <div className="search-dropdown__item-info">
                        <div className="search-dropdown__item-name">
                          <HighlightMatch text={product.name} query={query} />
                        </div>
                        <div className="search-dropdown__item-sub">{product.brand_name}</div>
                      </div>
                      <div className="search-dropdown__item-price">
                        {formatCurrency(product.sale_price ?? product.price)}
                      </div>
                    </button>
                  ))}
                </>
              )}

              <button type="button" className="search-dropdown__footer" onClick={handleSeeAll}>
                <FiSearch size={12} />
                Ver todos os resultados para "{query}"
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

function SkeletonRows() {
  return (
    <>
      {[0, 1].map(i => (
        <div key={i} className="search-dropdown__skeleton-row">
          <div className="search-dropdown__skel-circle" />
          <div className="search-dropdown__skel-lines">
            <div className="search-dropdown__skel-line" />
            <div className="search-dropdown__skel-line search-dropdown__skel-line--short" />
          </div>
        </div>
      ))}
      <div className="search-dropdown__divider" style={{ margin: '6px 0' }} />
      {[0, 1, 2].map(i => (
        <div key={i} className="search-dropdown__skeleton-row">
          <div className="search-dropdown__skel-rect" />
          <div className="search-dropdown__skel-lines">
            <div className="search-dropdown__skel-line" />
            <div className="search-dropdown__skel-line search-dropdown__skel-line--short" />
          </div>
        </div>
      ))}
    </>
  );
}
