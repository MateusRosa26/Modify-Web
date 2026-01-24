import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Header } from '@components/layout/Header/Header';
import { Footer } from '@components/layout/Footer';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { StoreReviewsModal } from '@components/store/StoreReviewsModal';
import { usePublicStore } from '@hooks/store/use-public-store';
import { usePublicStoreSections } from '@hooks/store/use-public-store-sections';
import { usePublicSectionProducts } from '@hooks/store/use-public-section-products';
import { useAnalyticsUnified } from '@hooks/analytics/use-analytics-unified';
import { supabase } from '@lib/supabase';
import { FiSearch, FiStar, FiShoppingBag } from 'react-icons/fi';
import './StorePage.css';

export const StorePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [isReviewsModalOpen, setIsReviewsModalOpen] = useState(false);
  const { trackStoreView } = useAnalyticsUnified();
  const hasTrackedView = useRef(false);

  const { store, isLoading: isLoadingStore } = usePublicStore(id || null);
  const { sections, isLoading: isLoadingSections } = usePublicStoreSections(store?.id || null);

  // Filtrar seções por busca
  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return sections;
    return sections.filter(section => 
      section.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      false
    );
  }, [sections, searchQuery]);

  const handleProductClick = (product: { id: string; slug: string | null }) => {
    if (product.slug) {
      navigate(`/product/${product.slug}`);
    } else {
      navigate(`/product/${product.id}`);
    }
  };

  // Trackear store_view quando loja carrega
  useEffect(() => {
    if (store && store.id && !hasTrackedView.current) {
      const trackView = async () => {
        try {
          // Buscar user_id do seller_profile
          const { data: sellerProfile, error } = await supabase
            .from('seller_profiles')
            .select('user_id')
            .eq('id', store.id)
            .single();

          if (error || !sellerProfile) {
            console.warn('⚠️ Erro ao buscar seller_profile para store_view:', error);
            return;
          }

          await trackStoreView(sellerProfile.user_id, {
            store_name: store.brand_name || 'Loja',
            store_id: store.id,
            is_verified: store.is_verified || false,
            total_products: ('total_products' in store ? store.total_products : 0) || 0
          });

          hasTrackedView.current = true;
          console.log('✅ [StorePage] store_view trackeado');
        } catch (error) {
          console.error('❌ Erro ao trackear store_view:', error);
        }
      };

      trackView();
    }
  }, [store, trackStoreView]);

  if (isLoadingStore) {
    return (
      <div className="store-page">
        <Header />
        <div className="store-loading">
          <div className="loading-spinner"></div>
          <p>Carregando loja...</p>
        </div>
      </div>
    );
  }

  if (!store || !store.is_active || !store.is_accepting_orders) {
    return (
      <div className="store-page">
        <Header />
        <div className="store-error">
          <h2>Loja não encontrada</h2>
          <p>Esta loja não está disponível no momento.</p>
          <button onClick={() => navigate('/marketplace')} className="btn-primary">
            Voltar ao Marketplace
          </button>
        </div>
      </div>
    );
  }

  const displayName = store.brand_name || 'Loja';
  const rating = store.average_rating || 0;
  const reviews = store.total_reviews || 0;

  return (
    <div className="store-page">
      <Header />
      
      {/* Store Header Banner */}
      <div className="store-header">
        {store.cover_image ? (
          <div className="store-banner" style={{ backgroundImage: `url(${store.cover_image})` }}>
            <div className="store-banner-overlay"></div>
          </div>
        ) : (
          <div className="store-banner store-banner-placeholder">
            <div className="store-banner-overlay"></div>
          </div>
        )}
        
        <div className="store-header-content">
          <div className="container">
            <div className="store-header-info">
              {/* Store Logo */}
              <div className="store-logo-wrapper">
                {store.profile_image ? (
                  <img 
                    src={store.profile_image} 
                    alt={displayName} 
                    className="store-logo"
                  />
                ) : (
                  <div className="store-logo store-logo-placeholder">
                    <span>{displayName.charAt(0).toUpperCase()}</span>
                  </div>
                )}
              </div>

              {/* Store Info */}
              <div className="store-info-header">
                <h1 className="store-name-header">{displayName}</h1>
                {store.bio && (
                  <p className="store-bio-header">{store.bio}</p>
                )}
                <div className="store-meta">
                  <div 
                    className="store-rating-header store-rating-clickable"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      console.log('Avaliações clicadas, abrindo modal...');
                      setIsReviewsModalOpen(true);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsReviewsModalOpen(true);
                      }
                    }}
                    aria-label="Ver todas as avaliações"
                    title="Clique para ver todas as avaliações"
                  >
                    <FiStar className="star-icon" />
                    <span className="rating-value">{rating.toFixed(1)}</span>
                    <span className="rating-count">({reviews} avaliações)</span>
                  </div>
                  {store.total_orders > 0 && (
                    <div className="store-orders">
                      <FiShoppingBag />
                      <span>{store.completed_orders || 0} pedidos concluídos</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="store-search-section">
        <div className="container">
          <div className="store-search-wrapper">
            <FiSearch className="search-icon" />
            <input
              type="text"
              className="store-search-input"
              placeholder="Buscar produtos na loja..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button 
                className="search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
              >
                ×
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Store Sections */}
      <main className="store-main">
        <div className="container">
          {isLoadingSections ? (
            <div className="sections-loading">
              <div className="loading-spinner"></div>
              <p>Carregando seções...</p>
            </div>
          ) : filteredSections.length === 0 ? (
            <div className="store-empty">
              <p>Nenhuma seção disponível no momento.</p>
            </div>
          ) : (
            <div className="store-sections">
              {filteredSections.map((section) => (
                <StoreSection
                  key={section.id}
                  section={section}
                  sellerId={store.id}
                  onProductClick={handleProductClick}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />

      {/* Reviews Modal */}
      <StoreReviewsModal
        isOpen={isReviewsModalOpen}
        onClose={() => setIsReviewsModalOpen(false)}
        sellerId={store?.id || null}
      />
    </div>
  );
};

interface StoreSectionProps {
  section: {
    id: string;
    name: string;
    display_limit: number | null;
  };
  sellerId: string;
  onProductClick: (product: { id: string; slug: string | null }) => void;
}

const StoreSection: React.FC<StoreSectionProps> = ({ section, sellerId, onProductClick }) => {
  const { products, isLoading } = usePublicSectionProducts(section.id, sellerId);

  if (isLoading) {
    return (
      <section className="store-section">
        <div className="section-header">
          <h2 className="section-title">{section.name}</h2>
        </div>
        <div className="section-loading">
          <div className="loading-spinner-small"></div>
        </div>
      </section>
    );
  }

  if (products.length === 0) {
    return null;
  }

  return (
    <section className="store-section">
      <div className="section-header">
        <h2 className="section-title">{section.name}</h2>
      </div>
      
      <div className="section-products">
        {products.map((product) => {
          return (
            <ProductCard
              key={product.id}
              product={{
                id: product.id,
                name: product.name,
                price: product.price,
                sale_price: product.sale_price,
                slug: product.slug || undefined,
                discount_value: product.discount_value,
                images: product.images.map(img => ({
                  image: img.image,
                  alt_text: img.alt_text || product.name,
                })),
                seller: {
                  brand_name: null,
                },
              }}
              onClick={() => onProductClick({ id: product.id, slug: product.slug })}
            />
          );
        })}
      </div>
    </section>
  );
};

