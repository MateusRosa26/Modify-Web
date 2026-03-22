import React from 'react';
import { useSearchParams, useNavigate, Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FiChevronRight } from 'react-icons/fi';
import { useProductSearch } from '@hooks/homepage/use-product-search';
import { useExploreStores } from '@hooks/homepage/use-explore-stores';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { ROUTES } from '@constants/routes';
import './SearchPage.css';

type SearchTab = 'produtos' | 'lojas';

const SKELETON_COUNT = 12;

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const q = searchParams.get('q')?.trim() ?? '';
  const tabParam = searchParams.get('tab');
  const activeTab: SearchTab = tabParam === 'lojas' ? 'lojas' : 'produtos';

  // Redirect home if query is empty
  if (!q) {
    return <Navigate to={ROUTES.HOME} replace />;
  }

  const { products, isLoading: productsLoading } = useProductSearch({ searchQuery: q });
  const { stores, isLoading: storesLoading } = useExploreStores({ search: q });

  function handleTabChange(tab: SearchTab) {
    setSearchParams({ q, tab }, { replace: false });
  }

  function handleStoreClick(storeId: string) {
    navigate(`/store/${storeId}`);
  }

  const pageTitle = `Resultados para "${q}" | Modify`;

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <div className="search-page">
        <div className="search-page__header">
          <h1 className="search-page__title">
            Resultados para <em>"{q}"</em>
          </h1>
        </div>

        {/* Tabs */}
        <div className="search-page__tabs" role="tablist">
          <button
            role="tab"
            aria-selected={activeTab === 'produtos'}
            className={`search-page__tab${activeTab === 'produtos' ? ' search-page__tab--active' : ''}`}
            onClick={() => handleTabChange('produtos')}
          >
            Produtos
            {!productsLoading && products.length > 0 && ` (${products.length})`}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'lojas'}
            className={`search-page__tab${activeTab === 'lojas' ? ' search-page__tab--active' : ''}`}
            onClick={() => handleTabChange('lojas')}
          >
            Lojas
            {!storesLoading && stores.length > 0 && ` (${stores.length})`}
          </button>
        </div>

        {/* Produtos tab */}
        {activeTab === 'produtos' && (
          <>
            {productsLoading ? (
              <div className="search-page__skeleton-grid" aria-busy="true" aria-label="Carregando produtos">
                {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
                  <div key={i} className="search-page__skeleton-card" />
                ))}
              </div>
            ) : products.length > 0 ? (
              <div className="search-page__product-grid">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="search-page__empty">
                <p className="search-page__empty-title">Nenhum produto encontrado para "{q}"</p>
                <p className="search-page__empty-hint">
                  {stores.length > 0
                    ? `Encontramos ${stores.length} loja${stores.length > 1 ? 's' : ''} — experimente a aba Lojas.`
                    : 'Tente um termo diferente ou explore o marketplace.'}
                </p>
              </div>
            )}
          </>
        )}

        {/* Lojas tab */}
        {activeTab === 'lojas' && (
          <>
            {storesLoading ? (
              <div className="search-page__store-list" aria-busy="true" aria-label="Carregando lojas">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="search-page__store-row"
                    style={{ borderBottom: '1px solid #f4f4f4', padding: '14px 0' }}
                  >
                    <div
                      className="search-page__store-avatar"
                      style={{
                        background: 'linear-gradient(90deg, #f0f0f0 25%, #e8e8e8 50%, #f0f0f0 75%)',
                        backgroundSize: '200% 100%',
                        animation: 'searchSkeletonShimmer 1.2s infinite',
                      }}
                    />
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div
                        style={{
                          height: 14,
                          width: '40%',
                          borderRadius: 6,
                          background: 'linear-gradient(90deg, #f0f0f0 25%, #e8e8e8 50%, #f0f0f0 75%)',
                          backgroundSize: '200% 100%',
                          animation: 'searchSkeletonShimmer 1.2s infinite',
                        }}
                      />
                      <div
                        style={{
                          height: 11,
                          width: '25%',
                          borderRadius: 6,
                          background: 'linear-gradient(90deg, #f0f0f0 25%, #e8e8e8 50%, #f0f0f0 75%)',
                          backgroundSize: '200% 100%',
                          animation: 'searchSkeletonShimmer 1.2s infinite',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : stores.length > 0 ? (
              <div className="search-page__store-list">
                {stores.map((store) => {
                  const initial = (store.brand_name ?? 'L').charAt(0).toUpperCase();
                  const subtitle = store.style_tags && store.style_tags.length > 0
                    ? store.style_tags.slice(0, 2).join(' · ')
                    : null;

                  return (
                    <div
                      key={store.id}
                      className="search-page__store-row"
                      role="button"
                      tabIndex={0}
                      onClick={() => handleStoreClick(store.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleStoreClick(store.id);
                        }
                      }}
                      aria-label={`Ver loja ${store.brand_name ?? 'Loja'}`}
                    >
                      <div className="search-page__store-avatar">
                        {store.profile_image ? (
                          <img
                            src={store.profile_image}
                            alt={store.brand_name ?? 'Loja'}
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          initial
                        )}
                      </div>
                      <div className="search-page__store-info">
                        <div className="search-page__store-name">
                          {store.brand_name ?? 'Loja sem nome'}
                        </div>
                        {subtitle && (
                          <div className="search-page__store-sub">{subtitle}</div>
                        )}
                      </div>
                      <FiChevronRight size={18} className="search-page__store-arrow" />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="search-page__empty">
                <p className="search-page__empty-title">Nenhuma loja encontrada para "{q}"</p>
                <p className="search-page__empty-hint">
                  {products.length > 0
                    ? `Encontramos ${products.length} produto${products.length > 1 ? 's' : ''} — experimente a aba Produtos.`
                    : 'Tente um termo diferente ou explore as lojas do marketplace.'}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
