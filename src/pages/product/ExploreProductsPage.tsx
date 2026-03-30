import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  FiUsers, FiDollarSign, FiTag, FiMaximize2, FiDroplet,
  FiLayers, FiAward, FiStar, FiChevronLeft, FiChevronRight,
  FiSearch, FiX
} from 'react-icons/fi';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { slugToGender, isGenderSlug, ALL_GENDERS_SLUG } from '@utils/url';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { ProductFilters, ProductSort, type ProductFiltersData, type SortOrder } from '@components/product';
import { PRICE_RANGE_CONFIG, LOCAL_STORAGE_EXPANDED_KEY } from '@components/product/ProductFilters.constants';
import { useProductsExplore } from '@hooks/product/use-products-explore';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet, StructuredData, createCollectionPageSchema } from '@components/seo';
import { KEYWORDS_BY_PAGE, BASE_URL } from '@config/seo';
import bannerVitrine from '@assets/Logos/Banner primeira compra VF (1).png';
import { useStoreBanners } from '@hooks/store/use-store-banners';
import { SellerBannerCarousel } from '@components/marketplace/SellerBannerCarousel';
import s from './ExploreProductsPage.module.css';

const EXPLORE_SIDEBAR_COLLAPSED_KEY = 'explore-sidebar-collapsed';

function isExploreFilterActive(key: string, filters: ProductFiltersData): boolean {
  switch (key) {
    case 'gender':   return !!filters.gender;
    case 'price':    return (filters.priceRanges?.length ?? 0) > 0
                       || filters.minPrice !== undefined
                       || filters.maxPrice !== undefined;
    case 'category': return (filters.categoryIds?.length ?? 0) > 0
                       || (filters.subcategoryIds?.length ?? 0) > 0;
    case 'size':     return (filters.sizes?.length ?? 0) > 0;
    case 'color':    return (filters.colors?.length ?? 0) > 0;
    case 'material': return (filters.fabricIds?.length ?? 0) > 0;
    case 'quality':  return (filters.qualityLevels?.length ?? 0) > 0;
    case 'brand':    return (filters.brandIds?.length ?? 0) > 0;
    default:         return false;
  }
}

const EXPLORE_SIDEBAR_ICONS: Array<{ key: string; icon: React.ComponentType<{ size?: number }>; label: string }> = [
  { key: 'gender',   icon: FiUsers,      label: 'Gênero' },
  { key: 'price',    icon: FiDollarSign, label: 'Preço' },
  { key: 'category', icon: FiTag,        label: 'Categ.' },
  { key: 'size',     icon: FiMaximize2,  label: 'Tam.' },
  { key: 'color',    icon: FiDroplet,    label: 'Cor' },
  { key: 'material', icon: FiLayers,     label: 'Mat.' },
  { key: 'quality',  icon: FiAward,      label: 'Qual.' },
  { key: 'brand',    icon: FiStar,       label: 'Marca' },
];

interface ExploreIconStripProps {
  filters: ProductFiltersData;
  onExpand: () => void;
}

const ExploreIconStrip: React.FC<ExploreIconStripProps> = ({ filters, onExpand }) => (
  <div className="explore-sidebar-icon-strip">
    {EXPLORE_SIDEBAR_ICONS.map(({ key, icon: Icon, label }) => (
      <button
        key={key}
        type="button"
        className={`explore-sidebar-icon-btn${isExploreFilterActive(key, filters) ? ' is-active' : ''}`}
        onClick={onExpand}
        aria-label={`${label}${isExploreFilterActive(key, filters) ? ' (filtro ativo)' : ''}`}
        title={label}
      >
        <Icon size={16} />
        <span className="explore-sidebar-icon-label">{label}</span>
      </button>
    ))}
  </div>
);

ExploreIconStrip.displayName = 'ExploreIconStrip';

function getFiltersFromURL(search: string): ProductFiltersData {
  const searchParams = new URLSearchParams(search);
  const filters: ProductFiltersData = {};

  const sortParam = searchParams.get('sort');
  if (sortParam && ['trending', 'newest', 'discount_desc', 'price_asc', 'price_desc', 'rating_desc', 'sales_desc'].includes(sortParam)) {
    filters.sortOrder = sortParam as SortOrder;
  }
  const categoryId = searchParams.get('category');
  if (categoryId) filters.categoryIds = [categoryId];
  const subcategoryId = searchParams.get('subcategory');
  if (subcategoryId) filters.subcategoryIds = [subcategoryId];
  const brandIdsParam = searchParams.get('brandIds');
  if (brandIdsParam) filters.brandIds = brandIdsParam.split(',').filter(Boolean);
  const genderParam = searchParams.get('gender');
  if (genderParam && ['FEMININO', 'MASCULINO', 'UNISEX'].includes(genderParam)) {
    filters.gender = genderParam as 'FEMININO' | 'MASCULINO' | 'UNISEX';
  }
  const priceRangeParam = searchParams.get('priceRange');
  if (priceRangeParam && PRICE_RANGE_CONFIG.some(r => r.id === priceRangeParam)) {
    filters.priceRanges = [priceRangeParam];
  }
  const minPriceParam = searchParams.get('minPrice');
  if (minPriceParam) {
    const n = Number(minPriceParam);
    if (!Number.isNaN(n) && n >= 0) filters.minPrice = n;
  }
  const maxPriceParam = searchParams.get('maxPrice');
  if (maxPriceParam) {
    const n = Number(maxPriceParam);
    if (!Number.isNaN(n) && n >= 0) filters.maxPrice = n;
  }
  const sizesParam = searchParams.get('sizes');
  if (sizesParam) filters.sizes = sizesParam.split(',').map(s => s.trim()).filter(Boolean);
  const colorsParam = searchParams.get('colors');
  if (colorsParam) filters.colors = colorsParam.split(',').map(s => s.trim()).filter(Boolean);
  const fabricIdsParam = searchParams.get('fabricIds');
  if (fabricIdsParam) filters.fabricIds = fabricIdsParam.split(',').map(s => s.trim()).filter(Boolean);
  const qualityLevelsParam = searchParams.get('qualityLevels');
  if (qualityLevelsParam) filters.qualityLevels = qualityLevelsParam.split(',').map(s => s.trim()).filter(Boolean);

  return filters;
}

export const ExploreProductsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { gender: genderSlug, category: categorySlug, subcategory: subcategorySlug } = useParams<{
    gender?: string;
    category?: string;
    subcategory?: string;
  }>();
  const { banners: productPageBanners } = useStoreBanners();

  // Resolver gender slug → enum (ex: "moda-feminina" → "FEMININO", "moda" → null = todos)
  const isNeutralGender = genderSlug === ALL_GENDERS_SLUG;
  const genderFromPath = genderSlug ? slugToGender(genderSlug) : null;

  // Validar gender: se tem slug mas nao e valido (e nao e "moda") → 404
  const isInvalidGender = !!genderSlug && !genderFromPath && !isNeutralGender;

  // Resolver category slug → UUID
  const { data: categoryFromPath, isFetched: categoryFetched } = useQuery({
    queryKey: ['category-by-slug', categorySlug, genderFromPath],
    queryFn: async () => {
      let query = supabase
        .from('product_categories')
        .select('id, name')
        .eq('slug', categorySlug!);
      // Categorias UNISEX se aplicam a todos os gêneros
      if (genderFromPath) query = query.or(`gender.eq.${genderFromPath},gender.eq.UNISEX`);
      const { data } = await query.limit(1).maybeSingle();
      return data;
    },
    enabled: !!categorySlug,
    staleTime: Infinity,
  });

  // Resolver subcategory slug → UUID
  const { data: subcategoryFromPath, isFetched: subcategoryFetched } = useQuery({
    queryKey: ['subcategory-by-slug', subcategorySlug, categoryFromPath?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('product_subcategories')
        .select('id, name')
        .eq('slug', subcategorySlug!)
        .eq('category_id', categoryFromPath!.id)
        .limit(1)
        .maybeSingle();
      return data;
    },
    enabled: !!subcategorySlug && !!categoryFromPath?.id,
    staleTime: Infinity,
  });

  // SEO Meta Tags — dinâmico baseado no path
  const genderLabel = genderSlug === 'moda-feminina' ? 'Feminina'
    : genderSlug === 'moda-masculina' ? 'Masculina'
    : genderSlug === 'moda-unisex' ? 'Unisex' : '';
  const modaPrefix = genderLabel ? `Moda ${genderLabel}` : 'Moda';
  const seoTitle = subcategoryFromPath?.name
    ? `${subcategoryFromPath.name} - ${categoryFromPath?.name || ''} | ${modaPrefix} | Modify`
    : categoryFromPath?.name
      ? `${categoryFromPath.name} | ${modaPrefix} | Modify`
      : genderSlug
        ? `${modaPrefix} | Modify`
        : 'Explorar Roupas e Moda Independente | Marketplace Modify';
  const seoDescription = subcategoryFromPath?.name && categoryFromPath?.name
    ? `${subcategoryFromPath.name} de ${categoryFromPath.name} - ${modaPrefix}. Encontre as melhores pecas na Modify. Marcas independentes brasileiras com transparencia total.`
    : categoryFromPath?.name
      ? `${categoryFromPath.name} de ${modaPrefix}. Explore pecas de marcas independentes na Modify. Filtros por estilo, preco e qualidade.`
      : genderSlug
        ? `${modaPrefix} na Modify. Roupas de marcas independentes brasileiras com transparencia em materiais e qualidade.`
        : 'Explore roupas de marcas independentes brasileiras. Filtros por categoria, estilo, preco e qualidade. Compre moda autoral com transparencia total.';
  const seoData = usePageSEO({
    title: seoTitle,
    description: seoDescription,
    keywords: KEYWORDS_BY_PAGE.explore,
    canonical: location.pathname,
  });



  const isManualChange = useRef(false);
  const pathFiltersApplied = useRef(false);
  const prevPathnameRef = useRef(location.pathname);

  // Mapear rotas especiais para sortOrder
  const sortFromPath = location.pathname === '/promocoes' ? 'discount_desc'
    : location.pathname === '/novidades' ? 'newest'
    : location.pathname === '/tendencias' ? 'trending'
    : null;

  // Inicializar filtros com a URL e query params
  const [filters, setFilters] = useState<ProductFiltersData>(() => {
    const urlFilters = getFiltersFromURL(location.search);
    // Rotas especiais definem o sort; senão usa query param ou default 'trending'
    urlFilters.sortOrder = sortFromPath || urlFilters.sortOrder || 'trending';
    // Aplicar gender do path imediatamente (não precisa de query)
    if (genderFromPath && !urlFilters.gender) {
      urlFilters.gender = genderFromPath;
    }
    return urlFilters;
  });

  // Aplicar filtros dos path params quando as queries resolverem
  useEffect(() => {
    if (pathFiltersApplied.current) return;
    const pathFilters: Partial<ProductFiltersData> = {};
    let hasNew = false;

    if (genderFromPath && filters.gender !== genderFromPath) {
      pathFilters.gender = genderFromPath;
      hasNew = true;
    }
    if (categoryFromPath?.id && !filters.categoryIds?.includes(categoryFromPath.id)) {
      pathFilters.categoryIds = [categoryFromPath.id];
      hasNew = true;
    }
    if (subcategoryFromPath?.id && !filters.subcategoryIds?.includes(subcategoryFromPath.id)) {
      pathFilters.subcategoryIds = [subcategoryFromPath.id];
      hasNew = true;
    }

    if (hasNew) {
      pathFiltersApplied.current = true;
      setFilters(prev => ({ ...prev, ...pathFilters }));
    }
  }, [genderFromPath, categoryFromPath?.id, subcategoryFromPath?.id]);

  const { products, isLoading } = useProductsExplore({ filters });

  const [searchQuery, setSearchQuery] = useState('');

  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return products;
    const q = searchQuery.toLowerCase().trim();
    return products.filter(p => p.name.toLowerCase().includes(q));
  }, [products, searchQuery]);

  const [isFiltersSheetOpen, setIsFiltersSheetOpen] = useState(false);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    // Garantir que na primeira visita as seções Gênero e Preço estejam abertas
    if (!localStorage.getItem(LOCAL_STORAGE_EXPANDED_KEY)) {
      localStorage.setItem(LOCAL_STORAGE_EXPANDED_KEY, JSON.stringify(['gender', 'price']));
    }
    return localStorage.getItem(EXPLORE_SIDEBAR_COLLAPSED_KEY) === 'true';
  });

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem(EXPLORE_SIDEBAR_COLLAPSED_KEY, String(next));
      return next;
    });
  }, []);

  const expandSidebar = useCallback(() => {
    setIsSidebarCollapsed(false);
    localStorage.setItem(EXPLORE_SIDEBAR_COLLAPSED_KEY, 'false');
  }, []);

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

  // Atualizar filtros quando a URL mudar
  useEffect(() => {
    const pathnameChanged = prevPathnameRef.current !== location.pathname;
    prevPathnameRef.current = location.pathname;

    if (isManualChange.current) {
      // Mudança veio do usuário (filtros na sidebar) — não sobrescrever
      isManualChange.current = false;
      return;
    }

    if (pathnameChanged) {
      // Pathname mudou (navegação da navbar) — resetar filtros completamente
      pathFiltersApplied.current = false;
      const urlFilters = getFiltersFromURL(location.search);
      urlFilters.sortOrder = sortFromPath || urlFilters.sortOrder || 'trending';
      if (genderFromPath) {
        urlFilters.gender = genderFromPath;
      }
      setFilters(urlFilters);
    } else {
      // Só search params mudaram — merge com filtros existentes
      const urlFilters = getFiltersFromURL(location.search);
      if (sortFromPath) {
        urlFilters.sortOrder = sortFromPath as any;
      }
      setFilters(prev => ({ ...prev, ...urlFilters }));
    }
  }, [location.pathname, location.search, sortFromPath, genderFromPath]);

  // Sem handleProductClick — o ProductCard gera a URL canônica via <a href>

  const handleFiltersChange = (newFilters: ProductFiltersData) => {
    isManualChange.current = true;
    const searchParams = new URLSearchParams();

    if (newFilters.sortOrder) searchParams.set('sort', newFilters.sortOrder);
    if (newFilters.categoryIds?.length) searchParams.set('category', newFilters.categoryIds[0]);
    if (newFilters.subcategoryIds?.length) searchParams.set('subcategory', newFilters.subcategoryIds[0]);
    if (newFilters.brandIds?.length) searchParams.set('brandIds', newFilters.brandIds.join(','));
    if (newFilters.gender) searchParams.set('gender', newFilters.gender);
    if (newFilters.priceRanges?.length) searchParams.set('priceRange', newFilters.priceRanges[0]);
    if (newFilters.minPrice !== undefined) searchParams.set('minPrice', String(newFilters.minPrice));
    if (newFilters.maxPrice !== undefined) searchParams.set('maxPrice', String(newFilters.maxPrice));
    if (newFilters.sizes?.length) searchParams.set('sizes', newFilters.sizes.join(','));
    if (newFilters.colors?.length) searchParams.set('colors', newFilters.colors.join(','));
    if (newFilters.fabricIds?.length) searchParams.set('fabricIds', newFilters.fabricIds.join(','));
    if (newFilters.qualityLevels?.length) searchParams.set('qualityLevels', newFilters.qualityLevels.join(','));

    const queryString = searchParams.toString();
    navigate(`${location.pathname}${queryString ? `?${queryString}` : ''}`, { replace: true });
    setFilters(newFilters);
  };

  // 404: gender invalido ou categoria/subcategoria inexistente no DB
  const isNotFound =
    isInvalidGender ||
    (categorySlug && categoryFetched && !categoryFromPath) ||
    (subcategorySlug && subcategoryFetched && !subcategoryFromPath);

  if (isNotFound) {
    return (
      <>
        <PageHelmet seoData={{ ...seoData, noIndex: true } as any} />
        <div className="container" style={{ textAlign: 'center', padding: '4rem 1rem' }}>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Pagina nao encontrada</h1>
          <p style={{ color: '#666', marginBottom: '2rem' }}>
            A categoria ou pagina que voce esta procurando nao existe.
          </p>
          <button onClick={() => navigate('/')} className="btn-primary">
            Voltar para o inicio
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHelmet seoData={seoData} />
      {(categoryFromPath || genderLabel) && (
        <StructuredData data={createCollectionPageSchema(
          seoTitle,
          seoDescription,
          `${BASE_URL}${location.pathname}`
        )} />
      )}
      <div className={s['explore-products-page']}>
        <main className={s['explore-products-main']}>
          {/* H1 visualmente oculto para SEO */}
          <h1 style={{ position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }}>
            Explorar Roupas e Moda Independente Brasileira
          </h1>

          <div className={s['explore-products-banner']}>
            {productPageBanners.length > 0 ? (
              <SellerBannerCarousel banners={productPageBanners} />
            ) : (
              <img
                src={bannerVitrine}
                alt=""
                aria-hidden="true"
                className={s['explore-products-banner-img']}
              />
            )}
          </div>

        <div className={`${s['explore-products-container']} ${s['explore-products-container--below-banner']}`}>
          <div className={s['explore-products-layout']}>
            {/* Sidebar de Filtros — recolhível */}
            <aside className={`${s['explore-filters-sidebar']}${isSidebarCollapsed ? ' explore-filters-sidebar--collapsed' : ''}`}>
              {isSidebarCollapsed ? (
                <>
                  <button
                    type="button"
                    className="explore-sidebar-toggle"
                    onClick={toggleSidebar}
                    aria-label="Expandir filtros"
                    title="Expandir filtros"
                  >
                    <FiChevronRight size={18} />
                  </button>
                  <ExploreIconStrip filters={filters} onExpand={expandSidebar} />
                </>
              ) : (
                <div className="explore-sidebar-expanded-wrapper">
                  <div className="explore-sidebar-filters-header">
                    <button
                      type="button"
                      className="explore-sidebar-toggle"
                      onClick={toggleSidebar}
                      aria-label="Recolher filtros"
                      title="Recolher filtros"
                    >
                      <FiChevronLeft size={18} />
                    </button>
                    <span className="explore-sidebar-filters-title">
                      Filtros
                      {activeFiltersCount > 0 && (
                        <span className="explore-sidebar-filters-badge">{activeFiltersCount}</span>
                      )}
                    </span>
                    {activeFiltersCount > 0 ? (
                      <button
                        type="button"
                        className="explore-sidebar-clear-btn"
                        onClick={clearAllFilters}
                        aria-label="Limpar filtros"
                        title="Limpar filtros"
                      >
                        Limpar
                      </button>
                    ) : (
                      <span aria-hidden="true" />
                    )}
                  </div>
                  <ProductFilters
                    filters={filters}
                    onFiltersChange={handleFiltersChange}
                    variant="sheet"
                  />
                </div>
              )}
            </aside>

            {/* Área de Produtos */}
            <div className={s['products-content']}>
              {/* Barra de controles: busca + ordenação */}
              <div className={s['products-controls-bar']}>
                <button
                  type="button"
                  className={`${s['filters-trigger-btn']}${activeFiltersCount > 0 ? ` ${s['has-active']}` : ''}`}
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
                <div className="explore-search-wrapper">
                  <FiSearch className="explore-search-icon" size={15} aria-hidden="true" />
                  <input
                    type="text"
                    className="explore-search-input"
                    placeholder="Buscar produtos..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Buscar produtos"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="explore-search-clear"
                      onClick={() => setSearchQuery('')}
                      aria-label="Limpar busca"
                    >
                      <FiX size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <ProductSort
                  sortOrder={filters.sortOrder ?? 'trending'}
                  onSortChange={(sortOrder) => {
                    handleFiltersChange({ ...filters, sortOrder });
                  }}
                />
              </div>

              {isLoading ? (
                <div className={s['explore-products-loading']}>
                  <div className={s['loader']}></div>
                  <p>Carregando produtos...</p>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className={s['explore-products-empty']}>
                  <div className={s['empty-icon']}>📦</div>
                  <h2>Nenhum produto encontrado</h2>
                  <p>Não há produtos disponíveis com os filtros selecionados.</p>
                </div>
              ) : (
                <div className={s['explore-products-grid']}>
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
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
