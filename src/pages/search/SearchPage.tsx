import { useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FiChevronRight } from 'react-icons/fi';
import { useProductSearch } from '@hooks/homepage/use-product-search';
import { useExploreStores } from '@hooks/homepage/use-explore-stores';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { ROUTES } from '@constants/routes';
import { buildStoreUrl } from '@utils/url';
import s from './SearchPage.module.css';

type SearchTab = 'produtos' | 'lojas';

const SKELETON_COUNT = 12;

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const q = searchParams.get('q')?.trim() ?? '';
  const tabParam = searchParams.get('tab');
  const activeTab: SearchTab = tabParam === 'lojas' ? 'lojas' : 'produtos';

  // Hooks always called unconditionally — rules of hooks
  const { products, isLoading: productsLoading } = useProductSearch({
    searchQuery: q,
    enabled: q.length > 0,
  });
  const { stores, isLoading: storesLoading } = useExploreStores({ search: q });

  // Redirect home if query is empty (via effect, not early return before hooks)
  useEffect(() => {
    if (!q) navigate(ROUTES.HOME, { replace: true });
  }, [q, navigate]);

  if (!q) return null;

  function handleTabChange(tab: SearchTab) {
    setSearchParams({ q, tab }, { replace: false });
  }

  function handleStoreClick(storeId: string, storeSlug?: string | null) {
    navigate(buildStoreUrl(storeSlug ?? storeId));
  }

  const pageTitle = `Resultados para "${q}" | Modify`;

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <div className={s['search-page']}>
        <div className={s['search-page__header']}>
          <h1 className={s['search-page__title']}>
            Resultados para <em>"{q}"</em>
          </h1>
        </div>

        {/* Tabs */}
        <div className={s['search-page__tabs']} role="tablist">
          <button
            role="tab"
            aria-selected={activeTab === 'produtos'}
            className={`${s['search-page__tab']}${activeTab === 'produtos' ? ` ${s['search-page__tab--active']}` : ''}`}
            onClick={() => handleTabChange('produtos')}
          >
            Produtos
            {!productsLoading && products.length > 0 && ` (${products.length})`}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'lojas'}
            className={`${s['search-page__tab']}${activeTab === 'lojas' ? ` ${s['search-page__tab--active']}` : ''}`}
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
              <div className={s['search-page__skeleton-grid']} aria-busy="true" aria-label="Carregando produtos">
                {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
                  <div key={i} className={s['search-page__skeleton-card']} />
                ))}
              </div>
            ) : products.length > 0 ? (
              <div className={s['search-page__product-grid']}>
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className={s['search-page__empty']}>
                <p className={s['search-page__empty-title']}>Nenhum produto encontrado para "{q}"</p>
                <p className={s['search-page__empty-hint']}>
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
              <div className={s['search-page__store-list']} aria-busy="true" aria-label="Carregando lojas">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className={s['search-page__skeleton-row']} />
                ))}
              </div>
            ) : stores.length > 0 ? (
              <div className={s['search-page__store-list']}>
                {stores.map((store) => {
                  const initial = (store.brand_name ?? 'L').charAt(0).toUpperCase();
                  const subtitle = store.style_tags && store.style_tags.length > 0
                    ? store.style_tags.slice(0, 2).join(' · ')
                    : null;

                  return (
                    <div
                      key={store.id}
                      className={s['search-page__store-row']}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleStoreClick(store.id, (store as any).slug)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleStoreClick(store.id, (store as any).slug);
                        }
                      }}
                      aria-label={`Ver loja ${store.brand_name ?? 'Loja'}`}
                    >
                      <div className={`${s['search-page__store-avatar']}${store.profile_image ? ` ${s['search-page__store-avatar--has-logo']}` : ''}`}>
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
                      <div className={s['search-page__store-info']}>
                        <div className={s['search-page__store-name']}>
                          {store.brand_name ?? 'Loja sem nome'}
                        </div>
                        {subtitle && (
                          <div className={s['search-page__store-sub']}>{subtitle}</div>
                        )}
                      </div>
                      <FiChevronRight size={18} className={s['search-page__store-arrow']} />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className={s['search-page__empty']}>
                <p className={s['search-page__empty-title']}>Nenhuma loja encontrada para "{q}"</p>
                <p className={s['search-page__empty-hint']}>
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
