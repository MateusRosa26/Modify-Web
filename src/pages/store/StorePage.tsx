import React, { useState, useMemo, useEffect, useRef, useCallback, memo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { StoreReviewsModal } from '@components/store/StoreReviewsModal';
import { ProductFilters, ProductSort, type ProductFiltersData, type SortOrder } from '@components/product';
import { PRICE_RANGE_CONFIG, LOCAL_STORAGE_EXPANDED_KEY } from '@components/product/ProductFilters.constants';
import { usePublicStore } from '@hooks/store/use-public-store';
import { usePublicStoreSections } from '@hooks/store/use-public-store-sections';
import { usePublicCoupons } from '@hooks/coupons/use-public-coupons';
import { StoreCouponsModal } from '@components/coupons/StoreCouponsModal';
import { usePublicSectionProducts } from '@hooks/store/use-public-section-products';
import { useAnalyticsUnified } from '@hooks/analytics/use-analytics-unified';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet, StructuredData, createLocalBusinessSchema, createBreadcrumbSchema } from '@components/seo';
import { KEYWORDS_BY_PAGE, BASE_URL } from '@config/seo';
import { buildProductUrl, buildStoreUrl } from '@utils/url';
import { FiSearch, FiStar, FiShoppingBag, FiChevronDown, FiChevronUp, FiTag, FiUsers, FiDollarSign, FiMaximize2, FiLayers, FiAward, FiChevronLeft, FiChevronRight, FiLink, FiShare2, FiHeart } from 'react-icons/fi';
import { FaWhatsapp, FaFacebook, FaXTwitter } from 'react-icons/fa6';
import { Tooltip } from '@components/common/Tooltip';
import { getStyleTooltip, getStyleTagDisplayLabel } from '@/data/style-tooltips';
import s from './StorePage.module.css';

// Mostrar todos os produtos por seção (sem paginação)
const INITIAL_PRODUCT_LIMIT = 9999;

const SIDEBAR_COLLAPSED_KEY = 'store-sidebar-collapsed';


// Ler filtros da URL (mesma lógica do Explorar Produtos)
function getStoreFiltersFromURL(search: string): ProductFiltersData {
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
  const fabricIdsParam = searchParams.get('fabricIds');
  if (fabricIdsParam) filters.fabricIds = fabricIdsParam.split(',').map(s => s.trim()).filter(Boolean);
  const qualityLevelsParam = searchParams.get('qualityLevels');
  if (qualityLevelsParam) filters.qualityLevels = qualityLevelsParam.split(',').map(s => s.trim()).filter(Boolean);
  return filters;
}

// ==========================================
// SIDEBAR ICON STRIP
// ==========================================

function isFilterActive(key: string, filters: ProductFiltersData): boolean {
  switch (key) {
    case 'gender':   return !!filters.gender;
    case 'price':    return (filters.priceRanges?.length ?? 0) > 0
                       || filters.minPrice !== undefined
                       || filters.maxPrice !== undefined;
    case 'category': return (filters.categoryIds?.length ?? 0) > 0
                       || (filters.subcategoryIds?.length ?? 0) > 0;
    case 'size':     return (filters.sizes?.length ?? 0) > 0;
    case 'material': return (filters.fabricIds?.length ?? 0) > 0;
    case 'quality':  return (filters.qualityLevels?.length ?? 0) > 0;
    default:         return false;
  }
}

const SIDEBAR_ICONS: Array<{ key: string; icon: React.ComponentType<{ size?: number }>; label: string }> = [
  { key: 'gender',   icon: FiUsers,      label: 'Gênero' },
  { key: 'price',    icon: FiDollarSign, label: 'Preço' },
  { key: 'category', icon: FiTag,        label: 'Categoria' },
  { key: 'size',     icon: FiMaximize2,  label: 'Tamanho' },
  // 'color' omitido — não existe em ProductFiltersData
  // 'subcategory' omitido — coberto pela lógica do key 'category'
  { key: 'material', icon: FiLayers,     label: 'Material' },
  { key: 'quality',  icon: FiAward,      label: 'Qualidade' },
];

interface SidebarIconStripProps {
  filters: ProductFiltersData;
  onExpand: () => void;
}

const SidebarIconStrip: React.FC<SidebarIconStripProps> = ({ filters, onExpand }) => (
  <div className={s['store-sidebar-icon-strip']}>
    {SIDEBAR_ICONS.map(({ key, icon: Icon, label }) => (
      <button
        key={key}
        className={`${s['sidebar-icon-btn']}${isFilterActive(key, filters) ? ` ${s['is-active']}` : ''}`}
        onClick={onExpand}
        aria-label={`${label}${isFilterActive(key, filters) ? ' (filtro ativo)' : ''}`}
        title={label}
      >
        <Icon size={18} />
      </button>
    ))}
  </div>
);

SidebarIconStrip.displayName = 'SidebarIconStrip';

export const StorePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const isManualFilterChange = useRef(false);
  const [filters, setFilters] = useState<ProductFiltersData>(() => {
    const urlFilters = getStoreFiltersFromURL(location.search);
    if (!urlFilters.sortOrder) urlFilters.sortOrder = 'trending';
    return urlFilters;
  });
  const [isReviewsModalOpen, setIsReviewsModalOpen] = useState(false);
  const [isFiltersSheetOpen, setIsFiltersSheetOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [bioExpanded, setBioExpanded] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (!localStorage.getItem(LOCAL_STORAGE_EXPANDED_KEY)) {
      localStorage.setItem(LOCAL_STORAGE_EXPANDED_KEY, JSON.stringify(['gender', 'price']));
    }
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  });

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      return next;
    });
  }, []);

  const expandSidebar = useCallback(() => {
    setIsSidebarCollapsed(false);
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, 'false');
  }, []);

  const [isFollowing, setIsFollowing] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [isCouponsModalOpen, setIsCouponsModalOpen] = useState(false);
  const shareMenuRef = useRef<HTMLDivElement>(null);
  const [sectionFilteredCounts, setSectionFilteredCounts] = useState<Record<string, number>>({});
  const { trackStoreView } = useAnalyticsUnified();
  const hasTrackedView = useRef(false);

  const { store, isLoading: isLoadingStore } = usePublicStore(id || null);
  const { sections, isLoading: isLoadingSections } = usePublicStoreSections(store?.id || null);
  const { sellerCoupons: storeSellerCoupons, platformCoupons: storePlatformCoupons, count: couponsCount } = usePublicCoupons(store?.id ?? null);

  // Fecha o menu ao clicar fora ou pressionar ESC
  useEffect(() => {
    if (!shareMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (shareMenuRef.current && !shareMenuRef.current.contains(e.target as Node)) {
        setShareMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShareMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [shareMenuOpen]);

  const handleShareClick = useCallback(async () => {
    const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    if (isTouchDevice && navigator.share) {
      const url = window.location.href;
      const title = store?.brand_name || 'Loja';
      const text = `Confira a loja ${store?.brand_name || ''} na Modify!`;
      try {
        await navigator.share({ title, text, url });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error('Erro ao compartilhar:', err);
      }
      return;
    }
    setShareMenuOpen(prev => !prev);
  }, [store?.brand_name]);

  const handleCopyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // fallback silencioso
    }
    setShareMenuOpen(false);
  }, []);



  // SEO Meta Tags (dinâmico baseado na loja)
  const brandName = store?.brand_name || 'Loja';
  const storeDescription = store?.bio
    ? `${store.bio.substring(0, 150)}...`
    : `Conheça ${brandName} no marketplace Modify. Moda independente brasileira com transparência em materiais e qualidade.`;
  // Só usar cover_image como og:image — profile_image (logo) pode ser PNG transparente
  // e fica invisível no dark mode do WhatsApp/redes sociais
  const storeImage = store?.cover_image || undefined;

  const showStoreNotFound = !isLoadingStore && (!store || !store.is_active || !store.is_accepting_orders);
  const seoData = usePageSEO({
    title: `${brandName} | Comprar Roupas na Modify`,
    description: storeDescription,
    keywords: KEYWORDS_BY_PAGE.store,
    canonical: `/store/${id}`,
    image: storeImage,
    noIndex: showStoreNotFound,
  });

  // JSON-LD Schema para Rich Results (LocalBusiness/Store)
  const storeSchema = store ? createLocalBusinessSchema(
    store.brand_name ?? 'Loja',
    `${BASE_URL}/store/${id}`,
    storeImage,
    store.bio || storeDescription,
    (store.average_rating && store.total_reviews) ? { value: store.average_rating, count: store.total_reviews } : undefined
  ) : null;

  // JSON-LD BreadcrumbList (apenas schema; sem breadcrumb visual na tela)
  const storeBreadcrumbItems = store
    ? [
        { name: 'Início', url: `${BASE_URL}/` },
        { name: 'Explorar Lojas', url: `${BASE_URL}/explore/stores` },
        { name: store.brand_name ?? 'Loja' },
      ]
    : [];
  const storeBreadcrumbSchema = storeBreadcrumbItems.length > 0 ? createBreadcrumbSchema(storeBreadcrumbItems) : null;

  // Sincronizar filtros com a URL quando a rota/search mudar (ex: voltar do navegador)
  useEffect(() => {
    if (!isManualFilterChange.current) {
      const urlFilters = getStoreFiltersFromURL(location.search);
      setFilters(prev => ({ ...prev, ...urlFilters, sortOrder: urlFilters.sortOrder ?? prev.sortOrder ?? 'trending' }));
    }
    isManualFilterChange.current = false;
  }, [location.pathname, location.search]);

  const handleFiltersChange = useCallback((newFilters: ProductFiltersData) => {
    isManualFilterChange.current = true;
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
    if (newFilters.fabricIds?.length) searchParams.set('fabricIds', newFilters.fabricIds.join(','));
    if (newFilters.qualityLevels?.length) searchParams.set('qualityLevels', newFilters.qualityLevels.join(','));
    const queryString = searchParams.toString();
    navigate(`${location.pathname}${queryString ? `?${queryString}` : ''}`, { replace: true });
    setFilters(newFilters);
  }, [id, navigate]);

  const activeStoreFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.gender) count++;
    if (filters.minPrice !== undefined) count++;
    if (filters.maxPrice !== undefined) count++;
    if (filters.priceRanges && filters.priceRanges.length > 0) count++;
    if (filters.categoryIds && filters.categoryIds.length > 0) count++;
    if (filters.subcategoryIds && filters.subcategoryIds.length > 0) count++;
    if (filters.sizes && filters.sizes.length > 0) count++;
    if (filters.qualityLevels && filters.qualityLevels.length > 0) count++;
    if (filters.fabricIds && filters.fabricIds.length > 0) count++;
    return count;
  }, [filters]);

  const clearStoreFilters = useCallback(() => {
    handleFiltersChange({ sortOrder: filters.sortOrder });
  }, [filters.sortOrder, handleFiltersChange]);

  // Toggle expansão de seção (memoizado)
  const toggleSectionExpand = useCallback((sectionId: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  }, []);

  const handleSectionFilteredCount = useCallback((sectionId: string, count: number) => {
    setSectionFilteredCounts(prev => ({ ...prev, [sectionId]: count }));
  }, []);

  // Handler de clique no produto (memoizado)
  const handleProductClick = useCallback((product: { id: string; slug: string | null; [key: string]: any }) => {
    const url = buildProductUrl(
      (product as any)?.gender ?? '',
      (product as any)?.categories?.slug ?? '',
      (product as any)?.subcategories?.slug ?? '',
      product.slug ?? product.id,
      (product as any)?.short_id ?? ''
    );
    navigate(url);
  }, [navigate]);

  // Reset contagem por seção quando a lista de seções mudar
  const sectionIdsKey = sections.map(s => s.id).join(',');
  useEffect(() => {
    setSectionFilteredCounts({});
  }, [sectionIdsKey]);

  // Trackear store_view quando loja carrega
  useEffect(() => {
    if (store && store.id && !hasTrackedView.current) {
      const trackView = async () => {
        try {
          const sellerId = store.user_id || store.id;

          await trackStoreView(sellerId, {
            store_name: store.brand_name || 'Loja',
            store_id: store.id,
            is_verified: store.is_verified || false,
            total_products: ('total_products' in store ? store.total_products : 0) || 0
          });

          hasTrackedView.current = true;
        } catch (error) {
          console.error('❌ Erro ao trackear store_view:', error);
        }
      };

      trackView();
    }
  }, [store, trackStoreView]);

  if (isLoadingStore) {
    return (
      <div className={s['store-page']}>
        <div className={s['store-loading']}>
          <div className="loading-spinner"></div>
          <p>Carregando loja...</p>
        </div>
      </div>
    );
  }

  if (!store || !store.is_active || !store.is_accepting_orders) {
    return (
      <>
        <PageHelmet seoData={seoData} />
        <div className={s['store-page']}>
          <div className={s['store-error']}>
            <h2>Loja não encontrada</h2>
            <p>Esta loja não está disponível no momento.</p>
            <button onClick={() => navigate('/marketplace')} className="btn-primary">
              Voltar ao Marketplace
            </button>
          </div>
        </div>
      </>
    );
  }

  const displayName = store.brand_name || 'Loja';
  const rating = store.average_rating || 0;
  const reviews = store.total_reviews || 0;
  const banners = [store.cover_image, store.banner_2, store.banner_3].filter(Boolean) as string[];
  const styleTags = store.style_tags;

  return (
    <>
      <PageHelmet seoData={seoData} />
      {(storeSchema || storeBreadcrumbSchema) && (
        <StructuredData data={[storeSchema, storeBreadcrumbSchema].filter(Boolean)} />
      )}
      <div className={s['store-page']}>
        {/* Hero Banner - Carrossel rotativo com até 3 banners */}
        {banners.length > 0 && (
          <BannerCarousel banners={banners} displayName={displayName} />
        )}

      {/* Store Info (inclui barra de busca e ordenação) */}
      <section className={`${s['store-info-section']} ${banners.length > 0 ? s['with-banner'] : s['no-banner']}`}>
        <div className="container">
          <div className={s['store-info-content']}>
            {/* Logo */}
            <div className={s['store-logo-wrapper']}>
              {store.profile_image ? (
                <img
                  src={store.profile_image}
                  alt={displayName}
                  className={s['store-logo']}
                />
              ) : (
                <div className={`${s['store-logo']} ${s['store-logo-placeholder']}`}>
                  <span>{displayName.charAt(0).toUpperCase()}</span>
                </div>
              )}
            </div>

            {/* Details */}
            <div className={s['store-details']}>
              <div className={s['store-details-header']}>
                <h1 className={s['store-name']}>{displayName}</h1>
                <div className={s['store-stats']}>
                  <button
                    className={s['store-rating']}
                    onClick={() => setIsReviewsModalOpen(true)}
                    aria-label="Ver todas as avaliações"
                    title="Clique para ver todas as avaliações"
                  >
                    <FiStar className={s['star-icon']} />
                    <span className={s['rating-value']}>{rating.toFixed(1)}</span>
                    <span className={s['rating-count']}>({reviews})</span>
                  </button>
                </div>
                {/* Style Badges - à direita do rating (com tooltip explicativo) */}
                {styleTags && styleTags.length > 0 && (
                  <div className={s['store-style-badges']}>
                    {styleTags.map((tag, index) => {
                      const displayLabel = getStyleTagDisplayLabel(tag);
                      const tooltipText = getStyleTooltip(displayLabel);
                      const badge = <span className={s['store-style-badge']}>{displayLabel}</span>;
                      return tooltipText ? (
                        <Tooltip key={index} content={tooltipText} placement="top">
                          {badge}
                        </Tooltip>
                      ) : (
                        <span key={index}>{badge}</span>
                      );
                    })}
                  </div>
                )}

              </div>

              {/* Bio */}
              {store.bio && (
                <div className={s['store-bio-wrapper']}>
                  <p className={`${s['store-bio']} ${bioExpanded ? s['store-bio--expanded'] : s['store-bio--collapsed']}`}>
                    {store.bio}
                  </p>
                  <button
                    type="button"
                    className={s['store-bio-expand-btn']}
                    onClick={() => setBioExpanded((prev) => !prev)}
                    aria-expanded={bioExpanded}
                  >
                    {bioExpanded ? 'Ver menos' : 'Ver mais'}
                  </button>
                </div>
              )}
            </div>

            {/* CTAs + Busca — coluna à direita, dentro do card de info */}
            <div className={s['store-info-actions']}>
              <div className={s['store-info-actions-btns']}>
              {couponsCount > 0 && (
                <button
                  className={`${s['store-action-btn']} ${s['store-action-btn--coupons']}`}
                  onClick={() => setIsCouponsModalOpen(true)}
                  aria-label={`Ver ${couponsCount} cupons disponíveis`}
                >
                  Cupons
                </button>
              )}
              <button
                className={`${s['store-action-btn']} ${s['store-action-btn--follow']}${isFollowing ? ` ${s['is-following']}` : ''}`}
                onClick={() => setIsFollowing(prev => !prev)}
                aria-label={isFollowing ? 'Deixar de seguir' : 'Seguir loja'}
                aria-pressed={isFollowing}
              >
                <FiHeart size={14} className={s['btn-icon-mobile']} fill={isFollowing ? 'currentColor' : 'none'} />
                <span className={s['btn-text-desktop']}>{isFollowing ? 'Seguindo' : 'Seguir'}</span>
              </button>
              <div className={s['store-share-container']} ref={shareMenuRef}>
                <button
                  className={`${s['store-action-btn']} ${s['store-action-btn--share']}`}
                  onClick={handleShareClick}
                  aria-label="Compartilhar loja"
                  aria-expanded={shareMenuOpen}
                >
                  <FiShare2 size={14} />
                  {shareCopied ? 'Copiado!' : <span className={s['share-btn-text']}>Compartilhar</span>}
                </button>
                {shareMenuOpen && (
                  <div className={s['store-share-menu']} role="menu">
                    {(() => {
                      const url = encodeURIComponent(window.location.href);
                      const text = encodeURIComponent(`Confira a loja ${store?.brand_name || ''} na Modify!`);
                      return (
                        <>
                          <a
                            className={`${s['store-share-option']} ${s['store-share-option--whatsapp']}`}
                            href={`https://wa.me/?text=${text}%20${url}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            role="menuitem"
                            onClick={() => setShareMenuOpen(false)}
                          >
                            <FaWhatsapp size={16} /> WhatsApp
                          </a>
                          <a
                            className={`${s['store-share-option']} ${s['store-share-option--facebook']}`}
                            href={`https://www.facebook.com/sharer/sharer.php?u=${url}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            role="menuitem"
                            onClick={() => setShareMenuOpen(false)}
                          >
                            <FaFacebook size={16} /> Facebook
                          </a>
                          <a
                            className={`${s['store-share-option']} ${s['store-share-option--twitter']}`}
                            href={`https://twitter.com/intent/tweet?text=${text}&url=${url}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            role="menuitem"
                            onClick={() => setShareMenuOpen(false)}
                          >
                            <FaXTwitter size={16} /> X (Twitter)
                          </a>
                          <button
                            className={`${s['store-share-option']} ${s['store-share-option--copy']}`}
                            onClick={handleCopyLink}
                            role="menuitem"
                          >
                            <FiLink size={16} /> {shareCopied ? 'Copiado!' : 'Copiar link'}
                          </button>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
              </div>
              {/* Busca + ordenação — abaixo dos botões, alinhado à direita */}
              <div className={s['store-info-search']}>
                <div className={s['store-search-wrapper']}>
                  <FiSearch className={s['search-icon']} />
                  <input
                    type="text"
                    className={s['store-search-input']}
                    placeholder="Buscar produtos..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className={s['search-clear']}
                      onClick={() => setSearchQuery('')}
                      aria-label="Limpar busca"
                    >×</button>
                  )}
                </div>
                <div className={s['store-sort-wrapper']}>
                  <ProductSort
                    sortOrder={filters.sortOrder ?? 'trending'}
                    onSortChange={(sortOrder) => handleFiltersChange({ ...filters, sortOrder })}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Layout: Sidebar de Filtros + Conteúdo (seções de produtos) */}
      <main className={s['store-main']}>
        <div className={s['store-products-layout']}>
          <aside className={`${s['store-filters-sidebar']}${isSidebarCollapsed ? ` ${s['store-filters-sidebar--collapsed']}` : ''}`}>
            {isSidebarCollapsed ? (
              <>
                <button
                  className={s['store-sidebar-toggle']}
                  onClick={toggleSidebar}
                  aria-label="Expandir filtros"
                  title="Expandir filtros"
                >
                  <FiChevronRight size={18} />
                </button>
                <SidebarIconStrip filters={filters} onExpand={expandSidebar} />
              </>
            ) : (
              <div className={s['store-sidebar-expanded-wrapper']}>
                <div className={s['store-sidebar-filters-header']}>
                  <button
                    className={s['store-sidebar-toggle']}
                    onClick={toggleSidebar}
                    aria-label="Recolher filtros"
                    title="Recolher filtros"
                  >
                    <FiChevronLeft size={18} />
                  </button>
                  <span className={s['store-sidebar-filters-title']}>
                    Filtros
                    {activeStoreFiltersCount > 0 && (
                      <span className={s['store-sidebar-filters-badge']}>{activeStoreFiltersCount}</span>
                    )}
                  </span>
                  {activeStoreFiltersCount > 0 ? (
                    <button
                      className={s['store-sidebar-clear-btn']}
                      onClick={clearStoreFilters}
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
                  hideBrandFilter
                  sellerId={store?.id}
                  variant="sheet"
                />
              </div>
            )}
          </aside>

          <div className={s['store-products-content']}>
            {/* Barra de filtros/busca/sort — visível em tablet e mobile */}
            <div className={s['store-products-bar']}>
              {/* Botão filtros */}
              <button
                type="button"
                className={`${s['store-filters-trigger']}${activeStoreFiltersCount > 0 ? ` ${s['has-active']}` : ''}`}
                onClick={() => setIsFiltersSheetOpen(true)}
                aria-label="Abrir filtros"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="8" y1="12" x2="20" y2="12" />
                  <line x1="12" y1="18" x2="20" y2="18" />
                </svg>
                Filtros
                {activeStoreFiltersCount > 0 && (
                  <span className={s['store-filters-trigger-badge']}>{activeStoreFiltersCount}</span>
                )}
              </button>

              {/* Busca — oculta em desktop via CSS (≥1025px) */}
              <div className={`${s['store-search-wrapper']} ${s['store-bar-search']}`}>
                <FiSearch className={s['search-icon']} />
                <input
                  type="text"
                  className={s['store-search-input']}
                  placeholder="Buscar produtos..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button type="button" className={s['search-clear']} onClick={() => setSearchQuery('')} aria-label="Limpar busca">
                    ×
                  </button>
                )}
              </div>

              {/* Sort — oculto em desktop via CSS (≥1025px) */}
              <div className={s['store-bar-sort']}>
                <ProductSort
                  sortOrder={filters.sortOrder ?? 'trending'}
                  onSortChange={(sortOrder) => handleFiltersChange({ ...filters, sortOrder })}
                />
              </div>
            </div>

            {/* Seções de produtos */}
            {isLoadingSections ? (
              <div className={s['sections-loading']}>
                <div className="loading-spinner"></div>
                <p>Carregando seções...</p>
              </div>
            ) : sections.length === 0 ? (
              <div className={s['store-empty']}>
                <div className={s['store-empty-icon']} aria-hidden><FiShoppingBag size={48} /></div>
                <h2 className={s['store-empty-title']}>Esta loja ainda está sendo preparada</h2>
                <p className={s['store-empty-description']}>
                  O vendedor ainda não adicionou produtos. Volte em breve ou explore outras lojas da Modify.
                </p>
                <a href="/explore/stores" className={s['store-empty-link']}>
                  Explorar outras lojas →
                </a>
              </div>
            ) : (
              <div className={s['store-sections']}>
                {(() => {
                  const totalFiltered = Object.values(sectionFilteredCounts).reduce((a, b) => a + b, 0);
                  const hasAllReports = sections.length > 0 && Object.keys(sectionFilteredCounts).length === sections.length;
                  if (hasAllReports && totalFiltered === 0) {
                    return (
                      <div className={s['store-no-results']} role="status">
                        <h2 className={s['store-no-results-title']}>Nenhum produto encontrado</h2>
                        <p className={s['store-no-results-message']}>Troque os filtros para ver outros produtos</p>
                      </div>
                    );
                  }
                  return null;
                })()}
                {sections.map((section) => (
                  <div
                    key={section.id}
                  >
                    <StoreSection
                      section={section}
                      sellerId={store.id}
                      brandName={store.brand_name}
                      searchQuery={searchQuery}
                      filters={filters}
                      isExpanded={expandedSections.has(section.id)}
                      onToggleExpand={() => toggleSectionExpand(section.id)}
                      onProductClick={handleProductClick}
                      onFilteredCount={handleSectionFilteredCount}
                      initialLimit={INITIAL_PRODUCT_LIMIT}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Sheet de Filtros — mobile only */}
      {isFiltersSheetOpen && (
        <>
          <div
            className={s['store-filters-overlay']}
            onClick={() => setIsFiltersSheetOpen(false)}
            aria-hidden="true"
          />
          <div
            className={s['store-filters-sheet']}
            role="dialog"
            aria-modal="true"
            aria-label="Filtros da loja"
          >
            <div className={s['store-filters-sheet-handle']} aria-hidden="true" />
            <div className={s['store-filters-sheet-header']}>
              <div className={s['store-filters-sheet-title']}>
                Filtros
                {activeStoreFiltersCount > 0 && (
                  <span className={s['store-filters-sheet-badge']}>{activeStoreFiltersCount}</span>
                )}
              </div>
              <div className={s['store-filters-sheet-actions']}>
                {activeStoreFiltersCount > 0 && (
                  <button
                    type="button"
                    className={s['store-filters-sheet-clear']}
                    onClick={clearStoreFilters}
                  >
                    Limpar
                  </button>
                )}
                <button
                  type="button"
                  className={s['store-filters-sheet-close']}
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
            <div className={s['store-filters-sheet-body']}>
              <ProductFilters
                filters={filters}
                onFiltersChange={handleFiltersChange}
                hideBrandFilter
                variant="sheet"
              />
            </div>
          </div>
        </>
      )}

      {/* Reviews Modal */}
      <StoreReviewsModal
        isOpen={isReviewsModalOpen}
        onClose={() => setIsReviewsModalOpen(false)}
        sellerId={store?.id || null}
      />
      <StoreCouponsModal
        isOpen={isCouponsModalOpen}
        onClose={() => setIsCouponsModalOpen(false)}
        sellerCoupons={storeSellerCoupons}
        platformCoupons={storePlatformCoupons}
        storeName={displayName}
      />
    </div>
    </>
  );
};

interface StoreSectionProps {
  section: {
    id: string;
    name: string;
    display_limit: number | null;
  };
  sellerId: string;
  brandName?: string | null;
  searchQuery: string;
  filters: ProductFiltersData;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onProductClick: (product: { id: string; slug: string | null }) => void;
  onFilteredCount: (sectionId: string, count: number) => void;
  initialLimit: number;
  headerControls?: React.ReactNode;
}

// Função para ordenar produtos
const sortProducts = (products: any[], sortOrder: SortOrder) => {
  const sorted = [...products];

  switch (sortOrder) {
    case 'price_asc':
      return sorted.sort((a, b) => {
        const priceA = a.sale_price || a.price;
        const priceB = b.sale_price || b.price;
        return priceA - priceB;
      });

    case 'price_desc':
      return sorted.sort((a, b) => {
        const priceA = a.sale_price || a.price;
        const priceB = b.sale_price || b.price;
        return priceB - priceA;
      });

    case 'newest':
      return sorted.sort((a, b) => {
        const dateA = new Date(a.created_at || 0).getTime();
        const dateB = new Date(b.created_at || 0).getTime();
        return dateB - dateA;
      });

    case 'discount_desc':
      return sorted.sort((a, b) => {
        const discountA = a.discount_value || 0;
        const discountB = b.discount_value || 0;
        return discountB - discountA;
      });

    case 'rating_desc':
      return sorted.sort((a, b) => {
        const ratingA = a.rating || 0;
        const ratingB = b.rating || 0;
        return ratingB - ratingA;
      });

    case 'sales_desc':
      return sorted.sort((a, b) => {
        const salesA = a.sales_count || 0;
        const salesB = b.sales_count || 0;
        return salesB - salesA;
      });

    case 'trending':
    default:
      // Manter ordem original (ordem do vendedor)
      return sorted;
  }
};

// Componente memoizado para evitar re-renders desnecessários
const StoreSection = memo<StoreSectionProps>(({
  section,
  sellerId,
  brandName,
  searchQuery,
  filters,
  isExpanded,
  onToggleExpand,
  onProductClick,
  onFilteredCount,
  initialLimit,
  headerControls
}) => {
  const { products, isLoading } = usePublicSectionProducts(section.id, sellerId);
  const sortOrder = filters.sortOrder ?? 'trending';
  const [visibleCount, setVisibleCount] = useState(initialLimit);

  // Filtrar e ordenar produtos (memoizado)
  const filteredAndSortedProducts = useMemo(() => {
    let result = products;

    if (filters.brandIds && filters.brandIds.length > 0 && !filters.brandIds.includes(sellerId)) {
      return [];
    }

    if (filters.categoryIds && filters.categoryIds.length > 0) {
      const categoryIdsSet = new Set(filters.categoryIds.map(id => String(id)));
      result = result.filter(p => p.category_id && categoryIdsSet.has(String(p.category_id)));
    }
    if (filters.subcategoryIds && filters.subcategoryIds.length > 0) {
      const subcategoryIdsSet = new Set(filters.subcategoryIds.map(id => String(id)));
      result = result.filter(p => p.subcategory_id && subcategoryIdsSet.has(String(p.subcategory_id)));
    }
    if (filters.gender) {
      if (filters.gender === 'UNISEX') {
        result = result.filter(p => p.gender === 'UNISEX');
      } else {
        result = result.filter(p => p.gender === filters.gender || p.gender === 'UNISEX');
      }
    }

    if (filters.priceRanges && filters.priceRanges.length > 0) {
      const rangeId = filters.priceRanges[0];
      const rangeConfig = PRICE_RANGE_CONFIG.find(r => r.id === rangeId);
      if (rangeConfig) {
        result = result.filter(p => {
          const price = p.sale_price ?? p.price;
          return price >= rangeConfig.min && price <= rangeConfig.max;
        });
      }
    }
    if (filters.minPrice !== undefined) {
      result = result.filter(p => (p.sale_price ?? p.price) >= filters.minPrice!);
    }
    if (filters.maxPrice !== undefined) {
      result = result.filter(p => (p.sale_price ?? p.price) <= filters.maxPrice!);
    }

    if (filters.sizes && filters.sizes.length > 0) {
      result = result.filter(p => {
        const sizes = p.size_data;
        if (!sizes || !Array.isArray(sizes)) return false;
        return filters.sizes!.some(s => sizes.includes(s));
      });
    }

    if (filters.fabricIds && filters.fabricIds.length > 0) {
      const fabricIdsSet = new Set(filters.fabricIds.map(id => String(id)));
      result = result.filter(p =>
        p.quality?.some((q: { fabric_id: string | null }) => q.fabric_id && fabricIdsSet.has(String(q.fabric_id)))
      );
    }

    if (filters.qualityLevels && filters.qualityLevels.length > 0) {
      const qualityLevelsSet = new Set(filters.qualityLevels.map(id => String(id)));
      result = result.filter(p =>
        p.quality?.some((q: { quality_level_id: string | null }) => q.quality_level_id && qualityLevelsSet.has(String(q.quality_level_id)))
      );
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(product =>
        product.name.toLowerCase().includes(query)
      );
    }

    result = sortProducts(result, sortOrder);

    return result;
  }, [products, searchQuery, sortOrder, filters.brandIds, filters.categoryIds, filters.subcategoryIds, filters.gender, filters.priceRanges, filters.minPrice, filters.maxPrice, filters.sizes, filters.fabricIds, filters.qualityLevels, sellerId]);

  const { displayedProducts, hasMore, allShown, nextBatchCount } = useMemo(() => {
    const total = filteredAndSortedProducts.length;
    const displayed = filteredAndSortedProducts.slice(0, visibleCount);
    const remaining = total - visibleCount;
    const nextBatch = Math.min(remaining, initialLimit);
    return {
      displayedProducts: displayed,
      hasMore: total > initialLimit,
      allShown: visibleCount >= total,
      nextBatchCount: nextBatch,
    };
  }, [filteredAndSortedProducts, visibleCount, initialLimit]);

  useEffect(() => {
    if (!isLoading) {
      onFilteredCount(section.id, filteredAndSortedProducts.length);
    }
  }, [isLoading, section.id, filteredAndSortedProducts.length, onFilteredCount]);

  if (isLoading) {
    return (
      <section className={s['store-section']}>
        <div className="section-header">
          <div className={s['section-title-group']}>
            <h2 className={s['section-title-sr-only']}>{section.name}</h2>
            <span className={s['section-title-pill']} aria-hidden="true">{section.name}</span>
            <div className={s['section-title-line']} aria-hidden="true" />
          </div>
          {headerControls && <div className={s['section-header-controls']}>{headerControls}</div>}
        </div>
        <div className={s['section-loading']}>
          <div className={s['loading-spinner-small']}></div>
        </div>
      </section>
    );
  }

  if (filteredAndSortedProducts.length === 0) {
    return null;
  }

  const total = filteredAndSortedProducts.length;
  const progressPercent = Math.round((Math.min(visibleCount, total) / total) * 100);

  return (
    <section className={s['store-section']}>
      <div className="section-header">
        <div className={s['section-title-group']}>
          <h2 className={s['section-title-sr-only']}>{section.name}</h2>
          <span className={s['section-title-pill']} aria-hidden="true">{section.name}</span>
          <div className={s['section-title-line']} aria-hidden="true" />
        </div>
        {headerControls && <div className={s['section-header-controls']}>{headerControls}</div>}
        {hasMore && (
          <span className={s['section-product-count']} aria-live="polite">
            {Math.min(visibleCount, total)} de {total}
          </span>
        )}
      </div>

      <div className={s['section-products']}>
        {displayedProducts.map((product) => (
          <ProductCard
            key={product.id}
            product={{
              id: product.id,
              name: product.name,
              price: product.price,
              sale_price: product.sale_price,
              slug: product.slug || undefined,
              discount_value: product.discount_value,
              color_data: product.color_data ?? undefined,
              color_swatches: product.color_swatches,
              images: product.images.map(img => ({
                image: img.image,
                alt_text: img.alt_text || product.name,
              })),
              seller_id: sellerId,
              seller: {
                id: sellerId,
                brand_name: brandName ?? null,
              },
            }}
            onClick={() => onProductClick({ id: product.id, slug: product.slug })}
            hideSellerLink
          />
        ))}
      </div>

      {hasMore && (
        <div className={s['section-expand-actions']}>
          <div className={s['section-progress-bar']} aria-hidden="true">
            <div
              className={s['section-progress-fill']}
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className={s['section-expand-buttons']}>
            {!allShown && (
              <button
                className={s['section-expand-btn']}
                onClick={() => {
                  setVisibleCount(prev => prev + initialLimit);
                  if (!isExpanded) onToggleExpand();
                }}
                aria-label={`Carregar mais ${nextBatchCount} produtos`}
              >
                <FiChevronDown size={16} />
                Ver mais {nextBatchCount} produto{nextBatchCount !== 1 ? 's' : ''}
              </button>
            )}
            {visibleCount > initialLimit && (
              <button
                className={`${s['section-expand-btn']} ${s['section-collapse-btn']}`}
                onClick={() => {
                  setVisibleCount(initialLimit);
                  if (isExpanded) onToggleExpand();
                }}
                aria-label="Recolher produtos"
              >
                <FiChevronUp size={16} />
                Ver menos
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
});

// DisplayName para React DevTools
StoreSection.displayName = 'StoreSection';

// ==========================================
// BANNER CAROUSEL
// ==========================================

interface BannerCarouselProps {
  banners: string[];
  displayName: string;
}

const BannerCarousel = memo<BannerCarouselProps>(({ banners, displayName }) => {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = banners.length;

  const goTo = useCallback((index: number) => {
    setCurrent((index + count) % count);
  }, [count]);

  // Auto-advance a cada 4 segundos quando há 2+ banners
  useEffect(() => {
    if (count <= 1 || paused) return;
    const id = setInterval(() => {
      setCurrent(prev => (prev + 1) % count);
    }, 4000);
    return () => clearInterval(id);
  }, [count, paused]);

  return (
    <section
      className={s['store-hero-banner']}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {banners.map((src, i) => (
        <img
          key={i}
          src={src}
          alt={`${displayName} — banner ${i + 1}`}
          className={`${s['banner-slide']}${i === current ? ` ${s['banner-slide--active']}` : ''}`}
          aria-hidden={i !== current}
        />
      ))}

      {count > 1 && (
        <>
          <button
            className={`${s['banner-arrow']} ${s['banner-arrow--prev']}`}
            onClick={() => goTo(current - 1)}
            aria-label="Banner anterior"
          >
            ‹
          </button>
          <button
            className={`${s['banner-arrow']} ${s['banner-arrow--next']}`}
            onClick={() => goTo(current + 1)}
            aria-label="Próximo banner"
          >
            ›
          </button>
          <div className={s['banner-dots']} role="tablist" aria-label="Navegação de banners">
            {banners.map((_, i) => (
              <button
                key={i}
                className={`${s['banner-dot']}${i === current ? ` ${s['banner-dot--active']}` : ''}`}
                onClick={() => goTo(i)}
                role="tab"
                aria-selected={i === current}
                aria-label={`Ir para banner ${i + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
});

BannerCarousel.displayName = 'BannerCarousel';
