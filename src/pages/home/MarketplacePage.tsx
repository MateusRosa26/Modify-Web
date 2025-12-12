import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useHomepageProducts, useHomepageStores, useProductSearch } from '@hooks/homepage';
import { useProductCategories, useProductSubcategories } from '@hooks/product/use-product-categories';
import { formatCurrency } from '@utils/formatters';
import { ROUTES } from '@constants/routes';
import { LoginForm } from '@components/auth/LoginForm/LoginForm';
import { supabase } from '@lib/supabase';
import './MarketplacePage.css';
import './marketplace/Header.css';
import './marketplace/Banners.css';
import './marketplace/Sections.css';
import './marketplace/Products.css';
import './marketplace/Stores.css';
import './marketplace/Explore.css';
import './marketplace/SearchResults.css';
import './marketplace/Navigation.css';

export const MarketplacePage = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  // Banners com imagens do Picsum
  const banners = [
    {
      id: 1,
      image: 'https://picsum.photos/1920/600?random=1',
      title: 'Moda Sustentável',
      subtitle: 'Consciência e Estilo',
      cta: 'Descobrir >'
    },
    {
      id: 2,
      image: 'https://picsum.photos/1920/600?random=2',
      title: 'Peças Únicas',
      subtitle: 'Feitas com propósito',
      cta: 'Explorar >'
    },
    {
      id: 3,
      image: 'https://picsum.photos/1920/600?random=3',
      title: 'Marcas Brasileiras',
      subtitle: 'Autenticidade e qualidade',
      cta: 'Conhecer >'
    }
  ];

  // Buscar produtos por seção
  const { products: trendingProducts, isLoading: isLoadingTrending } = useHomepageProducts({
    section: 'trending',
    limit: 10,
  });

  const { products: newProducts, isLoading: isLoadingNew } = useHomepageProducts({
    section: 'new',
    limit: 10,
  });

  const { products: promotionProducts, isLoading: isLoadingPromotions } = useHomepageProducts({
    section: 'promotions',
    limit: 10,
  });

  // Buscar lojas
  const { stores, isLoading: isLoadingStores } = useHomepageStores({
    limit: 10,
    featured: true,
  });

  // Busca de produtos
  const { products: searchResults, isLoading: isLoadingSearch } = useProductSearch({
    searchQuery,
    limit: 20,
    enabled: searchQuery.trim().length > 0,
  });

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

  const handleLogoClick = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate('/');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // A busca já é feita automaticamente pelo hook
  };

  const handleLoginSuccess = async () => {
    // Aguardar um pouco para garantir que a sessão foi estabelecida
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Verificar se usuário está autenticado
    const { data: { user } } = await supabase.auth.getUser();
    
    if (user) {
      // Fechar o modal após login bem-sucedido
      setIsLoginModalOpen(false);
      // Recarregar a página para atualizar o estado de autenticação
      window.location.reload();
    }
  };

  // Buscar categorias
  const { data: categories = [] } = useProductCategories();
  const [hoveredCategoryId, setHoveredCategoryId] = useState<string | null>(null);
  
  // Timeout global compartilhado para todas as categorias
  const leaveTimeoutRef = React.useRef<number | null>(null);

  const handleCategoryEnter = React.useCallback((categoryId: string) => {
    // Cancelar qualquer timeout pendente quando entrar em uma nova categoria
    if (leaveTimeoutRef.current) {
      clearTimeout(leaveTimeoutRef.current);
      leaveTimeoutRef.current = null;
    }
    // Atualizar imediatamente para mostrar o novo dropdown
    setHoveredCategoryId(categoryId);
  }, []);

  const handleCategoryLeave = React.useCallback(() => {
    // Adicionar delay apenas quando sair completamente do menu
    leaveTimeoutRef.current = setTimeout(() => {
      setHoveredCategoryId(null);
    }, 150);
  }, []);

  // Limpar timeout quando o componente desmontar
  React.useEffect(() => {
    return () => {
      if (leaveTimeoutRef.current) {
        clearTimeout(leaveTimeoutRef.current);
      }
    };
  }, []);

  // Auto-rotate banners
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentBannerIndex((prev) => (prev + 1) % banners.length);
    }, 5000); // Troca a cada 5 segundos

    return () => clearInterval(interval);
  }, [banners.length]);

  const showSearchResults = searchQuery.trim().length > 0;
  const displayProducts = showSearchResults ? searchResults : [];

  return (
    <div className="marketplace-page">
      {/* Header estilo Grailed */}
      <header className="marketplace-header">
        {/* Top Bar */}
        <div className="marketplace-top-bar">
          <h1 className="marketplace-logo">
            <a href="/" className="marketplace-logo-link" onClick={handleLogoClick}>MODIFY</a>
          </h1>
          
          <form onSubmit={handleSearchSubmit} className="marketplace-search">
            <input
              type="text"
              placeholder="Search for anything"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
            <button type="submit" className="search-button">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8"></circle>
                <path d="m21 21-4.35-4.35"></path>
              </svg>
              SEARCH
            </button>
          </form>

          <div className="marketplace-auth">
            <button 
              className="auth-button"
              onClick={() => navigate(ROUTES.SELLER_SIGNUP)}
            >
              SELL
            </button>
            <button 
              className="auth-button"
              onClick={() => navigate(ROUTES.USER_SIGNUP)}
            >
              SIGN UP
            </button>
            <button 
              className="auth-button primary"
              onClick={() => setIsLoginModalOpen(true)}
            >
              LOG IN
            </button>
          </div>
        </div>

        {/* Navigation Bar */}
        <nav className="marketplace-nav">
          {categories.slice(0, 7).map((category) => (
            <CategoryNavItem
              key={category.id}
              category={category}
              isHovered={hoveredCategoryId === category.id}
              onMouseEnter={() => handleCategoryEnter(category.id)}
              onMouseLeave={handleCategoryLeave}
            />
          ))}
        </nav>
      </header>

      <main className="marketplace-main">
        {/* Resultados da busca */}
        {showSearchResults && (
          <section className="marketplace-section search-results-section">
            <div className="container">
              <div className="search-results-header">
                <h2 className="search-results-title">
                  Resultados da busca: <span className="search-query">"{searchQuery}"</span>
                </h2>
              </div>
              {isLoadingSearch ? (
                <div className="loading-state">Carregando...</div>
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
                <div className="empty-state">
                  <p>Nenhum produto encontrado para "{searchQuery}"</p>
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
              <div className="banner-carousel">
                {banners.map((banner, index) => (
                  <div 
                    key={banner.id}
                    className={`banner-item ${index === currentBannerIndex ? 'active' : ''}`}
                    style={{ backgroundImage: `url(${banner.image})` }}
                  >
                    <div className="banner-overlay"></div>
                    <div className="banner-content">
                      <h2>{banner.title}</h2>
                      <p>{banner.subtitle}</p>
                      <button className="banner-cta">{banner.cta}</button>
                    </div>
                  </div>
                ))}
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

            {/* Em Alta */}
            <section className="marketplace-section products-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Em Alta</h2>
                  <button className="section-link">Ver todos</button>
                </div>
                {isLoadingTrending ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <ProductsCarousel products={trendingProducts} onProductClick={handleProductClick} />
                )}
              </div>
            </section>

            {/* Novidades */}
            <section className="marketplace-section products-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Novidades</h2>
                  <button className="section-link">Ver todos</button>
                </div>
                {isLoadingNew ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <ProductsCarousel products={newProducts} onProductClick={handleProductClick} />
                )}
              </div>
            </section>

            {/* Promoções */}
            <section className="marketplace-section products-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Promoções</h2>
                  <button className="section-link">Ver todos</button>
                </div>
                {isLoadingPromotions ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <ProductsCarousel products={promotionProducts} onProductClick={handleProductClick} />
                )}
              </div>
            </section>

            {/* Explorar Lojas */}
            <section className="marketplace-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Explorar Lojas</h2>
                  <button className="section-link">Ver todos</button>
                </div>
                {isLoadingStores ? (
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

            {/* Explorar Produtos */}
            <section className="marketplace-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Explorar Produtos</h2>
                  <button className="section-link">Ver todos</button>
                </div>
                <div className="explore-card">
                  <div className="explore-content">
                    <h3>Descubra produtos que combinam com você</h3>
                    <p>Feito por quem ama o que faz</p>
                    <button className="explore-button">Explorar</button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Login Modal */}
      {isLoginModalOpen && (
        <div 
          className="login-modal-overlay"
          onClick={() => setIsLoginModalOpen(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}
        >
          <div 
            className="login-modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#fff',
              borderRadius: '12px',
              maxWidth: '450px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
              overflow: 'hidden'
            }}
          >
            <div className="login-modal-header" style={{
              padding: '1.5rem',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexShrink: 0
            }}>
              <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, color: '#1a1a1a' }}>
                Login
              </h2>
              <button 
                onClick={() => setIsLoginModalOpen(false)}
                aria-label="Fechar modal"
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.5rem',
                  color: '#6b7280',
                  cursor: 'pointer',
                  padding: '0.25rem 0.5rem',
                  borderRadius: '6px',
                  transition: 'all 0.2s ease',
                  lineHeight: 1
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f3f4f6';
                  e.currentTarget.style.color = '#374151';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = '#6b7280';
                }}
              >
                ×
              </button>
            </div>
            <div className="login-modal-body" style={{ 
              padding: '1.5rem',
              overflowY: 'auto',
              flex: 1
            }}>
              <LoginForm onSuccess={handleLoginSuccess} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Componente de Carrossel de Produtos com Setas
interface ProductsCarouselProps {
  products: Array<{
    id: string;
    name: string;
    price: number;
    sale_price?: number | null;
    images?: Array<{
      image: string;
      alt_text?: string;
    }>;
    seller?: {
      brand_name: string | null;
    };
    discount_value?: number | null;
    slug?: string;
  }>;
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
    // Aguardar um pouco para garantir que o DOM foi renderizado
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
    
    const scrollAmount = scrollRef.current.clientWidth * 0.8;
    const newScrollLeft = scrollRef.current.scrollLeft + (direction === 'right' ? scrollAmount : -scrollAmount);
    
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

// Componente de Item de Navegação com Dropdown
interface CategoryNavItemProps {
  category: {
    id: string;
    name: string;
    slug: string;
    gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX';
  };
  isHovered: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

const CategoryNavItem: React.FC<CategoryNavItemProps> = ({ 
  category, 
  isHovered, 
  onMouseEnter, 
  onMouseLeave 
}) => {
  const { data: subcategories = [] } = useProductSubcategories(isHovered ? category.id : undefined);
  const navItemRef = React.useRef<HTMLDivElement>(null);
  const [dropdownPosition, setDropdownPosition] = React.useState({ top: 0, left: 0 });
  
  // Separar subcategorias por gênero
  // Se a subcategoria não tiver gênero próprio, usa o gênero da categoria pai
  const subcategoriesByGender = {
    FEMININO: subcategories.filter((sub: any) => {
      const subGender = sub.gender || category.gender;
      return subGender === 'FEMININO' || subGender === 'UNISEX';
    }),
    MASCULINO: subcategories.filter((sub: any) => {
      const subGender = sub.gender || category.gender;
      return subGender === 'MASCULINO' || subGender === 'UNISEX';
    }),
  };

  const hasSubcategories = subcategories.length > 0;

  const updateDropdownPosition = React.useCallback(() => {
    if (isHovered && navItemRef.current) {
      // Pegar o bottom do marketplace-nav (onde as categorias estão)
      const navContainer = navItemRef.current.closest('.marketplace-nav');
      const rect = navContainer?.getBoundingClientRect() 
        || navItemRef.current.closest('.marketplace-header')?.getBoundingClientRect() 
        || navItemRef.current.getBoundingClientRect();
      
      // O CSS já tem margin-top: -1px para compensar o border
      setDropdownPosition({
        top: rect.bottom + window.scrollY,
        left: 50,
      });
    }
  }, [isHovered]);

  React.useEffect(() => {
    updateDropdownPosition();
    
    // Atualizar posição quando a janela for redimensionada
    const handleResize = () => {
      updateDropdownPosition();
    };
    
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', updateDropdownPosition);
    
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', updateDropdownPosition);
    };
  }, [updateDropdownPosition]);

  return (
    <div 
      ref={navItemRef}
      className="nav-item-wrapper"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <a
        href={`/category/${category.slug}`}
        className="nav-item"
      >
        {category.name.toUpperCase()}
        {hasSubcategories && (
          <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 4.5L6 7.5L9 4.5" />
          </svg>
        )}
      </a>
      
      {isHovered && hasSubcategories && (
        <div 
          className="nav-dropdown"
          style={{
            '--dropdown-top': `${dropdownPosition.top}px`,
            '--dropdown-left': `${dropdownPosition.left}%`,
          } as React.CSSProperties}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
        >
          <div className="nav-dropdown-content">
            {subcategoriesByGender.FEMININO.length > 0 && (
              <div className="nav-dropdown-section">
                <h4 className="nav-dropdown-title">Feminino</h4>
                <ul className="nav-dropdown-list">
                  {subcategoriesByGender.FEMININO.map((sub: any) => (
                    <li key={sub.id}>
                      <a href={`/category/${category.slug}/${sub.slug}`} className="nav-dropdown-link">
                        {sub.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            
            {subcategoriesByGender.MASCULINO.length > 0 && (
              <div className="nav-dropdown-section">
                <h4 className="nav-dropdown-title">Masculino</h4>
                <ul className="nav-dropdown-list">
                  {subcategoriesByGender.MASCULINO.map((sub: any) => (
                    <li key={sub.id}>
                      <a href={`/category/${category.slug}/${sub.slug}`} className="nav-dropdown-link">
                        {sub.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// Componente de Card de Produto simplificado
interface ProductCardProps {
  product: {
    id: string;
    name: string;
    price: number;
    sale_price?: number | null;
    images?: Array<{
      image: string;
      alt_text?: string;
    }>;
    seller?: {
      brand_name: string | null;
    };
    discount_value?: number | null;
  };
  onClick: () => void;
}

const ProductCard: React.FC<ProductCardProps> = ({ product, onClick }) => {
  const hasDiscount = product.sale_price && product.sale_price < product.price;
  const currentPrice = product.sale_price || product.price;
  const discountPercentage = hasDiscount && product.discount_value
    ? product.discount_value
    : hasDiscount
    ? Math.round(((product.price - (product.sale_price || 0)) / product.price) * 100)
    : 0;

  return (
    <div className="product-card-marketplace" onClick={onClick}>
      <div className="product-image-wrapper">
        {product.images && product.images.length > 0 ? (
          <img
            src={product.images[0].image}
            alt={product.images[0].alt_text || product.name}
            className="product-image"
          />
        ) : (
          <div className="product-image-placeholder">📦</div>
        )}
        {hasDiscount && (
          <span className="discount-badge">-{discountPercentage}%</span>
        )}
      </div>
      <div className="product-info">
        <h3 className="product-name">{product.name}</h3>
        {product.seller?.brand_name && (
          <p className="product-seller">{product.seller.brand_name}</p>
        )}
        <div className="product-price">
          {hasDiscount ? (
            <>
              <span className="price-original">{formatCurrency(product.price)}</span>
              <span className="price-current">{formatCurrency(currentPrice)}</span>
            </>
          ) : (
            <span className="price-current">{formatCurrency(product.price)}</span>
          )}
        </div>
      </div>
    </div>
  );
};

// Componente de Card de Loja
interface StoreCardProps {
  store: {
    id: string;
    brand_name: string | null;
    bio: string | null;
    profile_image: string | null;
    cover_image: string | null;
    average_rating: number;
    total_reviews: number;
    is_verified: boolean;
  };
  onClick: () => void;
}

const StoreCard: React.FC<StoreCardProps> = ({ store, onClick }) => {
  return (
    <div className="store-card-marketplace" onClick={onClick}>
      {store.cover_image ? (
        <img src={store.cover_image} alt={store.brand_name || 'Loja'} className="store-cover" />
      ) : (
        <div className="store-cover-placeholder">🏪</div>
      )}
      <div className="store-info">
        {store.profile_image && (
          <img src={store.profile_image} alt={store.brand_name || 'Loja'} className="store-avatar" />
        )}
        <h3 className="store-name">{store.brand_name || 'Loja'}</h3>
        {store.bio && <p className="store-bio">{store.bio}</p>}
        <div className="store-rating">
          <span>⭐ {store.average_rating.toFixed(1)}</span>
          <span>({store.total_reviews} avaliações)</span>
        </div>
        {store.is_verified && <span className="verified-badge">✓ Verificado</span>}
      </div>
    </div>
  );
};

