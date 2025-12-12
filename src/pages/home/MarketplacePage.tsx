import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useHomepageProducts, useHomepageStores, useProductSearch } from '@hooks/homepage';
import { formatCurrency } from '@utils/formatters';
import './MarketplacePage.css';
import './marketplace/Header.css';
import './marketplace/Banners.css';
import './marketplace/Sections.css';
import './marketplace/Products.css';
import './marketplace/Stores.css';
import './marketplace/Explore.css';
import './marketplace/SearchResults.css';

export const MarketplacePage = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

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

  const showSearchResults = searchQuery.trim().length > 0;
  const displayProducts = showSearchResults ? searchResults : [];

  return (
    <div className="marketplace-page">
      {/* Header com busca */}
      <header className="marketplace-header">
        <div className="container">
          <div className="marketplace-header-content">
            <h1 className="marketplace-logo">
              <a href="/" className="marketplace-logo-link" onClick={handleLogoClick}>MODIFY</a>
            </h1>
            
            <form onSubmit={handleSearchSubmit} className="marketplace-search">
              <input
                type="text"
                placeholder="Pesquisar produtos, vendedores..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input"
              />
              <button type="submit" className="search-button">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8"></circle>
                  <path d="m21 21-4.35-4.35"></path>
                </svg>
              </button>
            </form>
          </div>
        </div>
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
            {/* Banners - Placeholder por enquanto */}
            <section className="marketplace-banners">
              <div className="container">
                <div className="banner-carousel">
                  <div className="banner-item">
                    <div className="banner-content">
                      <h2>Moda Sustentável</h2>
                      <p>Consciência e Estilo</p>
                      <button className="banner-cta">Descobrir &gt;</button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Em Alta */}
            <section className="marketplace-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Em Alta</h2>
                  <button className="section-link">Ver todos</button>
                </div>
                {isLoadingTrending ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <div className="products-scroll">
                    {trendingProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onClick={() => handleProductClick(product.id, product.slug)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Novidades */}
            <section className="marketplace-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Novidades</h2>
                  <button className="section-link">Ver todos</button>
                </div>
                {isLoadingNew ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <div className="products-scroll">
                    {newProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onClick={() => handleProductClick(product.id, product.slug)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Promoções */}
            <section className="marketplace-section">
              <div className="container">
                <div className="section-header">
                  <h2 className="section-title">Promoções</h2>
                  <button className="section-link">Ver todos</button>
                </div>
                {isLoadingPromotions ? (
                  <div className="loading-state">Carregando...</div>
                ) : (
                  <div className="products-scroll">
                    {promotionProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onClick={() => handleProductClick(product.id, product.slug)}
                      />
                    ))}
                  </div>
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

