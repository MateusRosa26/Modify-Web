import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useHomepageProducts, useHomepageStores, useProductSearch } from '@hooks/homepage';
import { useAuth } from '@hooks/auth';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet } from '@components/seo';
import { KEYWORDS_BY_PAGE } from '@config/seo';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { StoreCard } from '@components/marketplace/Cards/StoreCard';
import { ROUTES } from '@constants/routes';
import bannerVendaModify from '@assets/Logos/Venda na Modify_VF.png';
import logoModifyBranco from '@assets/Logos/LOGO_MODIFAY_FINAL_BRANCO.png';
import './MarketplacePage.css';
import './marketplace/Banners.css';
import './marketplace/Sections.css';
import './marketplace/Products.css';
import './marketplace/Stores.css';
import './marketplace/SearchResults.css';

export const MarketplacePage = () => {
  // SEO Meta Tags
  const seoData = usePageSEO({
    title: 'Modify | Comprar Roupas Online de Marcas Independentes Brasileiras',
    description: 'Marketplace de moda independente com transparência total. Compre roupas de qualidade de marcas autorais brasileiras. Guias de medidas, materiais verificados e frete transparente.',
    keywords: KEYWORDS_BY_PAGE.home,
    canonical: '/',
  });
  
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const searchQuery = searchParams.get('search') || '';
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [shouldLoadBelowFold, setShouldLoadBelowFold] = useState(false);
  const belowFoldSentinelRef = useRef<HTMLDivElement>(null);
  const [banner2Src, setBanner2Src] = useState<string | null>(null);
  const [banner3Src, setBanner3Src] = useState<string | null>(null);

  // Imagens do 2º e 3º banner carregadas sob demanda (reduz bundle inicial e melhora LCP)
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      import('@assets/Logos/Banner Institucional V2.png').then((m) => m.default),
      import('@assets/Logos/Banner Explorar Lojas.png').then((m) => m.default),
    ]).then(([url2, url3]) => {
      if (!cancelled) {
        setBanner2Src(url2);
        setBanner3Src(url3);
      }
    });
    return () => { cancelled = true; };
  }, []);

  const getBannerImage = (bannerId: number): string | null => {
    if (bannerId === 1) return bannerVendaModify;
    if (bannerId === 2) return banner2Src;
    if (bannerId === 3) return banner3Src;
    return null;
  };

  const banners = [
    {
      id: 1,
      title: 'Moda Sustentável',
      subtitle: 'Consciência e Estilo',
      cta: 'Descobrir >',
      hideContent: true,
      customCTAs: true,
    },
    {
      id: 2,
      title: 'Peças Únicas',
      subtitle: 'Feitas com propósito',
      cta: 'Explorar >',
      hideContent: true,
      customContent: true,
    },
    {
      id: 3,
      title: 'Explorar Lojas',
      subtitle: 'Descubra marcas únicas',
      cta: 'Explorar >',
      hideContent: true,
      customCTAs: true,
    },
  ];

  // Buscar produtos por seção
  const { products: trendingProducts, isLoading: isLoadingTrending } = useHomepageProducts({
    section: 'trending',
    limit: 10,
  });

  const { products: newProducts, isLoading: isLoadingNew } = useHomepageProducts({
    section: 'new',
    limit: 10,
    enabled: shouldLoadBelowFold,
  });

  const { products: promotionProducts, isLoading: isLoadingPromotions } = useHomepageProducts({
    section: 'promotions',
    limit: 10,
    enabled: shouldLoadBelowFold,
  });

  // Buscar lojas (carregado sob demanda ao rolar até a seção)
  const { stores, isLoading: isLoadingStores } = useHomepageStores({
    limit: 10,
    featured: true,
    enabled: shouldLoadBelowFold,
  });

  // Busca de produtos
  const { products: searchResults, isLoading: isLoadingSearch } = useProductSearch({
    searchQuery,
    limit: 20,
    enabled: searchQuery.trim().length > 0,
  });

  // Verificar se o usuário está logado como vendedor (mesmo critério do SellerProtectedRoute)
  const { user } = useAuth();
  const { data: userType } = useQuery({
    queryKey: ['user-type', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('users')
        .select('user_type')
        .eq('id', user.id)
        .single();
      if (error) return null;
      return data?.user_type ?? null;
    },
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
  });
  const isSeller = userType === 'SELLER';

  const handleProductClick = (productId: string, slug?: string) => {
    if (slug) {
      navigate(`/product/${slug}`);
    } else {
      navigate(`/product/${productId}`);
    }
  };

  const handleStoreClick = (storeId: string) => {
    navigate(`/store/${storeId}`);
  };

  // Auto-rotate banners
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentBannerIndex((prev) => (prev + 1) % banners.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [banners.length]);

  // Carregar seções below-the-fold quando o usuário rolar até perto delas (Intersection Observer)
  useEffect(() => {
    const sentinel = belowFoldSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry?.isIntersecting) setShouldLoadBelowFold(true);
      },
      { rootMargin: '300px', threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  const showSearchResults = searchQuery.trim().length > 0;
  const displayProducts = showSearchResults ? searchResults : [];

  return (
    <>
      <PageHelmet seoData={seoData} />
      <div className="marketplace-page">
      <main className="marketplace-main">
        {/* H1 visualmente oculto para SEO */}
        <h1 style={{ position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }}>
          Marketplace de Moda Independente - Comprar Roupas Online de Marcas Brasileiras
        </h1>
        
        {/* Resultados da busca */}
        {showSearchResults && (
          <section className="marketplace-section search-results-section">
            <div className="container">
              <div className="search-results-header">
                <div className="search-results-title-row">
                  <h2 className="search-results-title">
                    Resultados para{' '}
                    <span className="search-query">"{searchQuery}"</span>
                  </h2>
                  {!isLoadingSearch && (
                    <span className="search-results-count">
                      {displayProducts.length === 0
                        ? 'Nenhum produto'
                        : displayProducts.length === 1
                          ? '1 produto'
                          : `${displayProducts.length} produtos`}
                    </span>
                  )}
                </div>
              </div>
              {isLoadingSearch ? (
                <div className="search-results-skeleton">
                  {[...Array(8)].map((_, i) => (
                    <div key={i} className="search-skeleton-card" />
                  ))}
                </div>
              ) : displayProducts.length > 0 ? (
                <div className="products-grid">
                  {displayProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onClick={() => handleProductClick(product.id, product.slug)}
                    />
                  ))}
                </div>
              ) : (
                <div className="search-empty-state">
                  <div className="search-empty-icon">🔍</div>
                  <h3 className="search-empty-title">Nenhum produto encontrado</h3>
                  <p className="search-empty-desc">
                    Não encontramos resultados para <strong>"{searchQuery}"</strong>. Tente ajustar os termos da busca.
                  </p>
                  <div className="search-empty-suggestions">
                    <p>Sugestões:</p>
                    <div className="search-suggestion-tags">
                      {['Vestidos', 'Camisetas', 'Jaquetas', 'Calças', 'Blusas'].map((s) => (
                        <button
                          key={s}
                          className="search-suggestion-tag"
                          onClick={() => navigate(`/?search=${encodeURIComponent(s)}`)}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Seções normais quando não há busca */}
        {!showSearchResults && (
          <>
            {/* Banners */}
            <section className="marketplace-banners">
              <div className={`banner-carousel ${banners[currentBannerIndex]?.hideContent ? 'has-image-only' : ''}`}>
                {banners.map((banner, index) => {
                  const imageSrc = getBannerImage(banner.id);
                  return (
                  <div
                    key={banner.id}
                    className={`banner-item ${index === currentBannerIndex ? 'active' : ''} ${banner.hideContent ? 'banner-image-only' : ''} ${banner.id === 3 ? 'banner-explorar-lojas' : ''}`}
                    style={!imageSrc ? { backgroundColor: 'var(--color-neutral-100, #f0eeeb)' } : undefined}
                  >
                    {imageSrc && (
                      <img
                        src={imageSrc}
                        alt=""
                        aria-hidden="true"
                        className="banner-img"
                        loading={banner.id <= 2 ? 'eager' : 'lazy'}
                        fetchPriority={banner.id === 1 ? 'high' : undefined}
                        decoding="async"
                      />
                    )}
                    <div className="banner-overlay"></div>
                    {!banner.hideContent && (
                      <div className="banner-content">
                        <h2>{banner.title}</h2>
                        <p>{banner.subtitle}</p>
                        <button className="banner-cta">{banner.cta}</button>
                      </div>
                    )}
                    {banner.customCTAs && (
                      <div className="banner-custom-ctas">
                        {banner.id === 1 ? (
                          <>
                            <button
                              type="button"
                              className="banner-custom-cta banner-cta-primary"
                              onClick={() =>
                                isSeller
                                  ? navigate('/seller/products/new')
                                  : navigate(ROUTES.SELLER_SIGNUP)
                              }
                            >
                              QUERO VENDER
                            </button>
                            <button
                              type="button"
                              className="banner-custom-cta banner-cta-secondary"
                              onClick={() => navigate(ROUTES.SOBRE)}
                            >
                              SAIBA MAIS
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="banner-custom-cta banner-cta-primary banner-cta-explorar-lojas"
                            onClick={() => navigate(ROUTES.EXPLORE_STORES)}
                          >
                            EXPLORAR LOJAS
                          </button>
                        )}
                      </div>
                    )}
                    {banner.customContent && (
                      <div className="banner-custom-content">
                        <div className="banner-custom-line"></div>
                        <h2 className="banner-custom-title">
                          <span className="title-line-1">Peças únicas, feitas</span>
                          <span className="title-line-2">com propósito</span>
                        </h2>
                        <div className="banner-custom-logo">
                          <img src={logoModifyBranco} alt="Modify" />
                        </div>
                      </div>
                    )}
                  </div>
                  );
                })}
                <button
                  type="button"
                  className="banner-arrow banner-arrow-left"
                  onClick={() => setCurrentBannerIndex((prev) => (prev - 1 + banners.length) % banners.length)}
                  aria-label="Banner anterior"
                >
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
                </button>
                <button
                  type="button"
                  className="banner-arrow banner-arrow-right"
                  onClick={() => setCurrentBannerIndex((prev) => (prev + 1) % banners.length)}
                  aria-label="Próximo banner"
                >
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6"/></svg>
                </button>
                <div className="banner-dots">
                  {banners.map((_, index) => (
                    <button
                      key={index}
                      className={`banner-dot ${index === currentBannerIndex ? 'active' : ''}`}
                      onClick={() => setCurrentBannerIndex(index)}
                      aria-label={`Ir para banner ${index + 1}`}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* Recomendados */}
            <section className="marketplace-section products-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Recomendados</h2>
                  <button 
                    className="section-link"
                    onClick={() => navigate(`${ROUTES.EXPLORE_PRODUCTS}?sort=trending`)}
                  >
                    Ver todos
                  </button>
                </div>
                {isLoadingTrending ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <ProductsCarousel products={trendingProducts} onProductClick={handleProductClick} />
                )}
              </div>
            </section>

            {/* Sentinel: ao entrar na viewport, dispara carregamento de Novidades, Promoções e Lojas */}
            <div ref={belowFoldSentinelRef} aria-hidden="true" style={{ height: 0, overflow: 'hidden' }} />

            {/* Novidades (carregado ao rolar até a seção) */}
            <section className="marketplace-section products-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Novidades</h2>
                  <button 
                    className="section-link"
                    onClick={() => navigate(`${ROUTES.EXPLORE_PRODUCTS}?sort=newest`)}
                  >
                    Ver todos
                  </button>
                </div>
                {!shouldLoadBelowFold ? (
                  <div className="loading-state">Carregando...</div>
                ) : isLoadingNew ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <ProductsCarousel products={newProducts} onProductClick={handleProductClick} />
                )}
              </div>
            </section>

            {/* Promoções (carregado ao rolar até a seção) */}
            <section className="marketplace-section products-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Promoções</h2>
                  <button 
                    className="section-link"
                    onClick={() => navigate(`${ROUTES.EXPLORE_PRODUCTS}?sort=discount_desc`)}
                  >
                    Ver todos
                  </button>
                </div>
                {!shouldLoadBelowFold ? (
                  <div className="loading-state">Carregando...</div>
                ) : isLoadingPromotions ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <ProductsCarousel products={promotionProducts} onProductClick={handleProductClick} />
                )}
              </div>
            </section>

            {/* Explorar Lojas (carregado ao rolar até a seção) */}
            <section className="marketplace-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Explorar Lojas</h2>
                  <button 
                    className="section-link"
                    onClick={() => navigate(ROUTES.EXPLORE_STORES)}
                  >
                    Ver todos
                  </button>
                </div>
                {!shouldLoadBelowFold ? (
                  <div className="loading-state">Carregando...</div>
                ) : isLoadingStores ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <div className="stores-grid">
                    {stores.map((store) => (
                      <StoreCard
                        key={store.id}
                        store={store}
                        onClick={() => handleStoreClick(store.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
    </>
  );
};

// Componente de Carrossel de Produtos com Setas
interface ProductsCarouselProps {
  products: any[];
  onProductClick: (productId: string, slug?: string) => void;
}

const ProductsCarousel: React.FC<ProductsCarouselProps> = ({ products, onProductClick }) => {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = React.useState(false);
  const [showRightArrow, setShowRightArrow] = React.useState(false);

  const checkScrollButtons = React.useCallback(() => {
    if (!scrollRef.current) return;
    
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setShowLeftArrow(scrollLeft > 10);
    setShowRightArrow(scrollLeft < scrollWidth - clientWidth - 10);
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      checkScrollButtons();
    }, 100);
    
    const scrollElement = scrollRef.current;
    if (scrollElement) {
      scrollElement.addEventListener('scroll', checkScrollButtons);
      window.addEventListener('resize', checkScrollButtons);
    }
    return () => {
      clearTimeout(timer);
      if (scrollElement) {
        scrollElement.removeEventListener('scroll', checkScrollButtons);
      }
      window.removeEventListener('resize', checkScrollButtons);
    };
  }, [checkScrollButtons, products]);

  const scroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    
    // Determinar quantos produtos por linha baseado no tamanho da tela
    const getProductsPerRow = () => {
      const width = window.innerWidth;
      if (width <= 768) return 2; // Mobile
      if (width <= 1024) return 3; // Tablet
      return 4; // Desktop
    };
    
    const productsPerRow = getProductsPerRow();
    const containerWidth = scrollRef.current.clientWidth;
    
    // Calcular largura de um card (considerando gaps)
    // Gap é 0.75rem (12px) no desktop, 0.625rem (10px) no tablet, 0.5rem (8px) no mobile
    const gap = window.innerWidth <= 768 ? 8 : window.innerWidth <= 1024 ? 10 : 12;
    const totalGaps = gap * (productsPerRow - 1);
    const cardWidth = (containerWidth - totalGaps) / productsPerRow;
    
    // Calcular scroll amount: largura de um grupo completo (productsPerRow cards + gaps)
    const scrollAmount = (cardWidth * productsPerRow) + totalGaps;
    
    const newScrollLeft = scrollRef.current.scrollLeft + 
      (direction === 'right' ? scrollAmount : -scrollAmount);
    
    scrollRef.current.scrollTo({
      left: newScrollLeft,
      behavior: 'smooth'
    });
  };

  return (
    <div className="products-carousel-wrapper">
      {showLeftArrow && (
        <button
          className="carousel-arrow carousel-arrow-left"
          onClick={() => scroll('left')}
          aria-label="Anterior"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      )}
      <div className="products-scroll" ref={scrollRef}>
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onClick={() => onProductClick(product.id, product.slug)}
          />
        ))}
      </div>
      {showRightArrow && (
        <button
          className="carousel-arrow carousel-arrow-right"
          onClick={() => scroll('right')}
          aria-label="Próximo"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      )}
    </div>
  );
};
