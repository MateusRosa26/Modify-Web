import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useExploreStores } from '@hooks/homepage/use-explore-stores';
import { StoreTagFilters, type StoreTagFiltersData } from '@components/store/StoreTagFilters';
import { useWishlist } from '@contexts/WishlistContext';
import { formatCurrency } from '@utils/formatters';
import { AiOutlineStar } from 'react-icons/ai';
import { FiHeart } from 'react-icons/fi';
import { HiOutlineBuildingStorefront } from 'react-icons/hi2';
import bannerVitrine from '@assets/Logos/Banner Institucional V2.png';
import './ExploreStoresPage.css';

function getInitialTagFiltersFromUrl(): StoreTagFiltersData {
  if (typeof window === 'undefined') return {};
  const tagsParam = new URLSearchParams(window.location.search).get('tags');
  const tags = tagsParam ? tagsParam.split(',').map((t) => t.trim()).filter(Boolean) : [];
  return tags.length > 0 ? { tags } : {};
}

export const ExploreStoresPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [tagFilters, setTagFilters] = useState<StoreTagFiltersData>(getInitialTagFiltersFromUrl);
  const { toggleFavorite, isFavorited } = useWishlist();

  // Sincronizar filtros com a URL quando ?tags= mudar (ex.: clique em Praia/Academia/Streetwear na nav)
  useEffect(() => {
    const tagsParam = searchParams.get('tags');
    const tags = tagsParam ? tagsParam.split(',').map((t) => t.trim()).filter(Boolean) : [];
    const nextTags = tags.length > 0 ? tags : undefined;
    setTagFilters((prev) =>
      JSON.stringify(prev.tags ?? []) === JSON.stringify(nextTags ?? []) ? prev : { ...prev, tags: nextTags }
    );
  }, [searchParams]);
  const { stores, isLoading } = useExploreStores({ 
    limit: 50,
    tagFilters: tagFilters.tags,
    search: tagFilters.search,
    sort: tagFilters.sort ?? 'recommended',
  });

  const handleStoreClick = (storeId: string) => {
    navigate(`/store/${storeId}`);
  };

  const handleProductClick = (productId: string, slug?: string | null) => {
    if (slug) {
      navigate(`/product/${slug}`);
    } else {
      navigate(`/product/${productId}`);
    }
  };

  const handleFavoriteStore = (e: React.MouseEvent, storeId: string, store: (typeof stores)[0]) => {
    e.stopPropagation();
    toggleFavorite(storeId, 'store', store);
  };

  return (
    <div className="explore-stores-page">
      <div className="explore-stores-banner">
        <img
          src={bannerVitrine}
          alt=""
          className="explore-stores-banner-img"
        />
      </div>

      <main className="explore-stores-main">
        <div className="explore-stores-container">
          <header className="explore-stores-header">
            <h1>Explorar Lojas</h1>
            {!isLoading && stores.length > 0 && (
              <p className="stores-count">
                {stores.length} loja{stores.length !== 1 ? 's' : ''} encontrada{stores.length !== 1 ? 's' : ''}
              </p>
            )}
          </header>

          <StoreTagFilters
            filters={tagFilters}
            onFiltersChange={setTagFilters}
          />

          {isLoading ? (
            <div className="explore-stores-loading">
              <div className="loader"></div>
              <p>Carregando lojas...</p>
            </div>
          ) : stores.length === 0 ? (
            <div className="explore-stores-empty">
              <div className="empty-icon">
                <HiOutlineBuildingStorefront size={48} aria-hidden="true" />
              </div>
              <h2>Nenhuma loja encontrada</h2>
              <p>Não há lojas disponíveis no momento.</p>
            </div>
          ) : (
            <div className="stores-list">
              {stores.map((store) => (
                <div 
                  key={store.id} 
                  className="store-card-horizontal"
                  onClick={() => handleStoreClick(store.id)}
                >
                  {/* Store Image - Left Side */}
                  <div className="store-image-section">
                    {store.vertical_banner ? (
                      <img 
                        src={store.vertical_banner} 
                        alt={store.brand_name || 'Loja'} 
                        className="store-vertical-banner"
                      />
                    ) : store.cover_image ? (
                      <img 
                        src={store.cover_image} 
                        alt={store.brand_name || 'Loja'} 
                        className="store-main-image"
                      />
                    ) : (
                      <div className="store-image-placeholder">
                        <HiOutlineBuildingStorefront size={56} aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  {/* Store Content - Right Side */}
                  <div className="store-content-section">
                    <div className="store-header-info">
                      <div className="store-title-row">
                        {store.profile_image && (
                          <img 
                            src={store.profile_image} 
                            alt={store.brand_name || 'Loja'} 
                            className="store-avatar-small"
                          />
                        )}
                        <div className="store-title-group">
                          <div className="store-name-row">
                            <h3 className="store-name">{store.brand_name || 'Loja'}</h3>
                            {store.style_tags && store.style_tags.length > 0 && (
                              <div className="store-style-tags">
                                {store.style_tags.slice(0, 3).map((tag, index) => (
                                  <span key={index} className="store-style-tag">{tag}</span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="store-rating-row">
                            <span className="rating-icon">
                              <AiOutlineStar size={16} />
                            </span>
                            <span className="rating-value">{store.average_rating.toFixed(1)}</span>
                            <span className="rating-count">({store.total_reviews})</span>
                            {store.category && (
                              <span className="store-category-dot">•</span>
                            )}
                            {store.category && (
                              <span className="store-category-text">{store.category.label}</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`store-favorite-button ${isFavorited(store.id) ? 'active' : ''}`}
                        onClick={(e) => handleFavoriteStore(e, store.id, store)}
                        aria-label={isFavorited(store.id) ? 'Remover dos favoritos' : 'Favoritar loja'}
                      >
                        <FiHeart size={20} fill={isFavorited(store.id) ? 'currentColor' : 'none'} />
                      </button>
                    </div>

                    {store.bio && (
                      <p className="store-bio">{store.bio}</p>
                    )}

                    {/* Products Preview - Horizontal */}
                    {store.products && store.products.length > 0 && (
                      <div className="store-products-row">
                        {store.products.map((product) => {
                          const primaryImage = product.images.find(img => img.is_primary) || product.images[0];
                          const displayPrice = product.sale_price || product.price;
                          const hasDiscount = product.sale_price && product.sale_price < product.price;

                          return (
                            <div
                              key={product.id}
                              className="product-preview-item"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleProductClick(product.id, product.slug);
                              }}
                            >
                              {primaryImage ? (
                                <div className="product-preview-img">
                                  <img src={primaryImage.image} alt={product.name} />
                                  {hasDiscount && (
                                    <span className="product-discount-tag">
                                      -{Math.round(((product.price - product.sale_price!) / product.price) * 100)}%
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="product-preview-placeholder">
                                  <span>📦</span>
                                </div>
                              )}
                              <div className="product-preview-details">
                                <p className="product-preview-title" title={product.name}>
                                  {product.name}
                                </p>
                                <div className="product-preview-pricing">
                                  {hasDiscount && (
                                    <span className="product-old-price">
                                      {formatCurrency(product.price)}
                                    </span>
                                  )}
                                  <span className="product-new-price">
                                    {formatCurrency(displayPrice)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

