import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { ProductFilters, ProductSort, type ProductFiltersData, type SortOrder } from '@components/product';
import { useProductsExplore } from '@hooks/product/use-products-explore';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet } from '@components/seo';
import { KEYWORDS_BY_PAGE } from '@config/seo';
import bannerVitrine from '@assets/Logos/Banner primeira compra VF (1).png';
import s from './ExploreProductsPage.module.css';

export const ExploreProductsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  // SEO Meta Tags
  const seoData = usePageSEO({
    title: 'Explorar Roupas e Moda Independente | Marketplace Modify',
    description: 'Explore roupas de marcas independentes brasileiras. Filtros por categoria, estilo, preço e qualidade. Compre moda autoral com transparência total.',
    keywords: KEYWORDS_BY_PAGE.explore,
    canonical: '/explore/products',
  });
  
  // Ler query params da URL
  const getFiltersFromURL = (search: string): ProductFiltersData => {
    const searchParams = new URLSearchParams(search);
    const filters: ProductFiltersData = {};
    
    // Ordenação da query string
    const sortParam = searchParams.get('sort');
    if (sortParam && ['trending', 'newest', 'discount_desc', 'price_asc', 'price_desc', 'rating_desc', 'sales_desc'].includes(sortParam)) {
      filters.sortOrder = sortParam as SortOrder;
    }
    
    // Categoria da query string
    const categoryId = searchParams.get('category');
    if (categoryId) {
      filters.categoryIds = [categoryId];
    }
    
    // Subcategoria da query string
    const subcategoryId = searchParams.get('subcategory');
    if (subcategoryId) {
      filters.subcategoryIds = [subcategoryId];
    }
    
    // Marca(s) da query string
    const brandIdsParam = searchParams.get('brandIds');
    if (brandIdsParam) {
      filters.brandIds = brandIdsParam.split(',').filter(Boolean);
    }
    
    // Gênero da query string
    const genderParam = searchParams.get('gender');
    if (genderParam && ['FEMININO', 'MASCULINO', 'UNISEX'].includes(genderParam)) {
      filters.gender = genderParam as 'FEMININO' | 'MASCULINO' | 'UNISEX';
    }
    
    return filters;
  };
  const isManualChange = useRef(false);
  
  // Inicializar filtros com a URL e query params
  const [filters, setFilters] = useState<ProductFiltersData>(() => {
    const urlFilters = getFiltersFromURL(location.search);
    // Se não houver sortOrder, usar padrão
    if (!urlFilters.sortOrder) {
      urlFilters.sortOrder = 'trending';
    }
    return urlFilters;
  });
  
  const { products, isLoading } = useProductsExplore({ filters });

  const [isFiltersSheetOpen, setIsFiltersSheetOpen] = useState(false);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.gender) count++;
    if (filters.brandIds && filters.brandIds.length > 0) count++;
    if (filters.minPrice !== undefined) count++;
    if (filters.maxPrice !== undefined) count++;
    if (filters.priceRanges && filters.priceRanges.length > 0) count++;
    if (filters.categoryIds && filters.categoryIds.length > 0) count++;
    if (filters.subcategoryIds && filters.subcategoryIds.length > 0) count++;
    if (filters.sizes && filters.sizes.length > 0) count++;
    if (filters.colors && filters.colors.length > 0) count++;
    if (filters.qualityLevels && filters.qualityLevels.length > 0) count++;
    if (filters.fabricIds && filters.fabricIds.length > 0) count++;
    return count;
  }, [filters]);

  const clearAllFilters = () => {
    handleFiltersChange({ sortOrder: filters.sortOrder });
  };

  // Atualizar filtros quando a URL mudar (pathname ou search), preservando outros filtros
  // Mas apenas se a mudança não veio do usuário (via filtros)
  useEffect(() => {
    if (!isManualChange.current) {
      const urlFilters = getFiltersFromURL(location.search);
      setFilters(prevFilters => {
        // Mesclar filtros da URL com filtros existentes
        // Priorizar filtros da URL para categoryIds e subcategoryIds
        return {
          ...prevFilters,
          ...urlFilters,
        };
      });
    }
    // Resetar a flag após processar
    isManualChange.current = false;
  }, [location.pathname, location.search]);

  const handleProductClick = (productId: string, slug?: string) => {
    if (slug) {
      navigate(`/product/${slug}`);
    } else {
      navigate(`/product/${productId}`);
    }
  };

  const handleFiltersChange = (newFilters: ProductFiltersData) => {
    isManualChange.current = true; // Marcar como mudança manual
    
    // Construir URL com base nos filtros
    const searchParams = new URLSearchParams();
    
    // Adicionar ordenação se houver
    if (newFilters.sortOrder) {
      searchParams.set('sort', newFilters.sortOrder);
    }
    
    // Adicionar categoria se houver
    if (newFilters.categoryIds && newFilters.categoryIds.length > 0) {
      searchParams.set('category', newFilters.categoryIds[0]);
    }
    
    // Adicionar subcategoria se houver
    if (newFilters.subcategoryIds && newFilters.subcategoryIds.length > 0) {
      searchParams.set('subcategory', newFilters.subcategoryIds[0]);
    }
    
    // Adicionar marca(s) se houver
    if (newFilters.brandIds && newFilters.brandIds.length > 0) {
      searchParams.set('brandIds', newFilters.brandIds.join(','));
    }
    
    // Adicionar gênero se houver
    if (newFilters.gender) {
      searchParams.set('gender', newFilters.gender);
    }
    
    // Navegar com query params
    const queryString = searchParams.toString();
    navigate(`/explore/products${queryString ? `?${queryString}` : ''}`, { replace: true });
    
    // Atualizar os filtros
    setFilters(newFilters);
  };

  return (
    <>
      <PageHelmet seoData={seoData} />
      <div className={s['explore-products-page']}>
        <main className={s['explore-products-main']}>
          {/* H1 visualmente oculto para SEO */}
          <h1 style={{ position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }}>
            Explorar Roupas e Moda Independente Brasileira
          </h1>

          <div className={s['explore-products-banner']}>
          <img
            src={bannerVitrine}
            alt=""
            className={s['explore-products-banner-img']}
          />
        </div>

        <div className={`${s['explore-products-container']} ${s['explore-products-container--below-banner']}`}>
          <div className={s['explore-products-layout']}>
            {/* Sidebar de Filtros */}
            <aside className={s['filters-sidebar']}>
              <ProductFilters filters={filters} onFiltersChange={handleFiltersChange} />
            </aside>

            {/* Área de Produtos */}
            <div className={s['products-content']}>
              {/* Barra de controles: botão de filtros (mobile) + ordenação */}
              <div className={s['products-controls-bar']}>
                <button
                  type="button"
                  className={activeFiltersCount > 0 ? `${s['filters-trigger-btn']} ${s['has-active']}` : s['filters-trigger-btn']}
                  onClick={() => setIsFiltersSheetOpen(true)}
                  aria-label="Abrir filtros"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <line x1="4" y1="6" x2="20" y2="6" />
                    <line x1="8" y1="12" x2="20" y2="12" />
                    <line x1="12" y1="18" x2="20" y2="18" />
                  </svg>
                  Filtros
                  {activeFiltersCount > 0 && (
                    <span className={s['filters-trigger-badge']}>{activeFiltersCount}</span>
                  )}
                </button>
                <ProductSort
                  sortOrder={filters.sortOrder}
                  onSortChange={(sortOrder) => {
                    handleFiltersChange({ ...filters, sortOrder });
                  }}
                />
              </div>

              {isLoading ? (
                <div className={s['explore-products-loading']}>
                  <div className={s.loader}></div>
                  <p>Carregando produtos...</p>
                </div>
              ) : products.length === 0 ? (
                <div className={s['explore-products-empty']}>
                  <div className={s['empty-icon']}>📦</div>
                  <h2>Nenhum produto encontrado</h2>
                  <p>Não há produtos disponíveis com os filtros selecionados.</p>
                </div>
              ) : (
                <div className={s['explore-products-grid']}>
                  {products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onClick={() => handleProductClick(product.id, product.slug)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Sheet de Filtros — mobile only */}
        {isFiltersSheetOpen && (
          <>
            <div
              className={s['explore-filters-overlay']}
              onClick={() => setIsFiltersSheetOpen(false)}
              aria-hidden="true"
            />
            <div
              className={s['explore-filters-sheet']}
              role="dialog"
              aria-modal="true"
              aria-label="Filtros de produtos"
            >
              <div className={s['explore-filters-sheet-handle']} aria-hidden="true" />
              <div className={s['explore-filters-sheet-header']}>
                <div className={s['explore-filters-sheet-title']}>
                  Filtros
                  {activeFiltersCount > 0 && (
                    <span className={s['explore-filters-sheet-badge']}>{activeFiltersCount}</span>
                  )}
                </div>
                <div className={s['explore-filters-sheet-actions']}>
                  {activeFiltersCount > 0 && (
                    <button
                      type="button"
                      className={s['explore-filters-sheet-clear']}
                      onClick={clearAllFilters}
                    >
                      Limpar
                    </button>
                  )}
                  <button
                    type="button"
                    className={s['explore-filters-sheet-close']}
                    onClick={() => setIsFiltersSheetOpen(false)}
                    aria-label="Fechar filtros"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              </div>
              <div className={s['explore-filters-sheet-body']}>
                <ProductFilters
                  filters={filters}
                  onFiltersChange={handleFiltersChange}
                  variant="sheet"
                />
              </div>
            </div>
          </>
        )}
      </main>
    </div>
    </>
  );
};

