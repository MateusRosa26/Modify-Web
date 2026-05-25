import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useExploreStores } from '@hooks/homepage/use-explore-stores';
import { StoreTagFilters, type StoreTagFiltersData } from '@components/store/StoreTagFilters';
import { useWishlist } from '@contexts/WishlistContext';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet } from '@components/seo';
import { KEYWORDS_BY_PAGE } from '@config/seo';
import { formatCurrency } from '@utils/formatters';
import { buildProductUrl, buildStoreUrl, genderToSlug } from '@utils/url';
import { AiOutlineStar } from 'react-icons/ai';
import { FiHeart, FiPackage, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { HiOutlineBuildingStorefront } from 'react-icons/hi2';
import { SellerBannerCarousel } from '@components/marketplace/SellerBannerCarousel';
import type { StoreBannerItem } from '@hooks/store/use-store-banners';
import { Tooltip } from '@components/common/Tooltip';
import { getStyleTooltip, getStyleTagDisplayLabel } from '@/data/style-tooltips';
import { getOptimizedImageUrl, IMAGE_SIZES } from '@utils/image-transform';
import s from './ExploreStoresPage.module.css';

function getInitialTagFiltersFromUrl(): StoreTagFiltersData {
  if (typeof window === 'undefined') return {};
  const tagsParam = new URLSearchParams(window.location.search).get('tags');
  const tags = tagsParam ? tagsParam.split(',').map((t) => t.trim()).filter(Boolean) : [];
  return tags.length > 0 ? { tags } : {};
}

const ProductsCarousel: React.FC<{
  products: any[];
  onProductClick: (id: string, slug?: string | null, product?: any) => void;
}> = ({ products, onProductClick }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // Checar imediatamente + após imagens carregarem (scrollWidth muda)
    checkScroll();
    const rafId = requestAnimationFrame(checkScroll);
    const timer = setTimeout(checkScroll, 200);
    el.addEventListener('scroll', checkScroll, { passive: true });
    const ro = new ResizeObserver(checkScroll);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', checkScroll);
      ro.disconnect();
      cancelAnimationFrame(rafId);
      clearTimeout(timer);
    };
  }, [checkScroll, products.length]);

  const scroll = (dir: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    // Scroll por grupo de cards (item width + gap)
    const itemWidth = 160 + 12;
    const visibleItems = Math.floor(el.clientWidth / itemWidth);
    const amount = itemWidth * Math.max(visibleItems - 1, 1);
    el.scrollBy({ left: dir === 'left' ? -amount : amount, behavior: 'smooth' });
  };

  return (
    <div className={s['products-carousel-wrapper']}>
      {canScrollLeft && (
        <button
          type="button"
          className={`${s['carousel-arrow']} ${s['carousel-arrow-left']}`}
          onClick={(e) => { e.stopPropagation(); scroll('left'); }}
          aria-label="Produtos anteriores"
        >
          <FiChevronLeft size={18} />
        </button>
      )}
      <div ref={scrollRef} className={s['store-products-row']}>
        {products.map((product) => {
          const primaryImage = product.images.find((img: any) => img.is_primary) || product.images[0];
          const displayPrice = product.sale_price || product.price;
          const hasDiscount = product.sale_price && product.sale_price < product.price;

          return (
            <div
              key={product.id}
              className={s['product-preview-item']}
              onClick={(e) => {
                e.stopPropagation();
                onProductClick(product.id, product.slug, product);
              }}
            >
              {primaryImage ? (
                <div className={s['product-preview-img']}>
                  <img src={getOptimizedImageUrl(primaryImage.image, IMAGE_SIZES.productThumb)} alt={product.name} width={100} height={100} loading="lazy" decoding="async" />
                  {hasDiscount && (
                    <span className={s['product-discount-tag']}>
                      -{Math.round(((product.price - product.sale_price!) / product.price) * 100)}%
                    </span>
                  )}
                </div>
              ) : (
                <div className={s['product-preview-placeholder']}>
                  <FiPackage size={24} />
                </div>
              )}
              <div className={s['product-preview-details']}>
                <p className={s['product-preview-title']} title={product.name}>
                  {product.name}
                </p>
                <div className={s['product-preview-pricing']}>
                  <span className={s['product-new-price']}>
                    {formatCurrency(displayPrice)}
                  </span>
                  {hasDiscount && (
                    <span className={s['product-old-price']}>
                      {formatCurrency(product.price)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {canScrollRight && (
        <button
          type="button"
          className={`${s['carousel-arrow']} ${s['carousel-arrow-right']}`}
          onClick={(e) => { e.stopPropagation(); scroll('right'); }}
          aria-label="Próximos produtos"
        >
          <FiChevronRight size={18} />
        </button>
      )}
    </div>
  );
};

export const ExploreStoresPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [tagFilters, setTagFilters] = useState<StoreTagFiltersData>(getInitialTagFiltersFromUrl);
  const { toggleFavorite, isFavorited } = useWishlist();

  // SEO Meta Tags
  const seoData = usePageSEO({
    title: 'Lojas e Marcas de Roupa Independentes | Modify',
    description: 'Descubra marcas de moda autoral brasileira. Lojas verificadas com transparência em materiais e processos. Encontre seu próximo estilo favorito.',
    keywords: KEYWORDS_BY_PAGE.explore,
    canonical: '/lojas',
  });

  // Sincronizar filtros com a URL quando ?tags= mudar (ex.: clique em Fitness/Praia/Streetwear na nav)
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

  const storeBanners = useMemo((): StoreBannerItem[] => {
    const items = stores
      .filter((s) => s.cover_image)
      .map((s) => ({
        imageUrl: s.cover_image!,
        storeId: s.id,
        storeSlug: s.slug ?? null,
        brandName: s.brand_name ?? 'Loja',
        profileImage: s.profile_image ?? null,
      }));
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }, [stores]);

  const handleStoreClick = (storeId: string, storeSlug?: string | null) => {
    navigate(buildStoreUrl(storeSlug ?? storeId));
  };

  const handleProductClick = (productId: string, slug?: string | null, product?: any) => {
    const url = buildProductUrl(
      (product as any)?.primary_gender ? genderToSlug((product as any).primary_gender) : 'moda-feminina',
      (product as any)?.categories?.slug || 'categoria',
      (product as any)?.subcategories?.slug || 'subcategoria',
      slug ?? productId,
      (product as any)?.short_id ?? ''
    );
    navigate(url);
  };

  const handleFavoriteStore = (e: React.MouseEvent, storeId: string, store: (typeof stores)[0]) => {
    e.stopPropagation();
    toggleFavorite(storeId, 'store', store);
  };

  return (
    <>
      <PageHelmet seoData={seoData} />
      <div className={s['explore-stores-page']}>
        {storeBanners.length > 0 && (
          <div className={s['explore-stores-banner']}>
            <SellerBannerCarousel banners={storeBanners} />
          </div>
        )}

      <main className={s['explore-stores-main']}>
        {/* H1 visualmente oculto para SEO */}
        <h1 style={{ position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }}>
          Lojas e Marcas de Roupa Independentes Brasileiras
        </h1>

        <div className={s['explore-stores-container']}>
          <StoreTagFilters
            filters={tagFilters}
            onFiltersChange={setTagFilters}
          />

          {isLoading ? (
            <div className={s['explore-stores-loading']}>
              <div className={s['loader']}></div>
              <p>Carregando lojas...</p>
            </div>
          ) : stores.length === 0 ? (
            <div className={s['explore-stores-empty']}>
              <div className={s['empty-icon']}>
                <HiOutlineBuildingStorefront size={48} aria-hidden="true" />
              </div>
              <h2>Nenhuma loja encontrada</h2>
              <p>Não há lojas disponíveis no momento.</p>
            </div>
          ) : (
            <div className={s['stores-list']}>
              {stores.map((store) => (
                <div
                  key={store.id}
                  className={s['store-card-horizontal']}
                  onClick={() => handleStoreClick(store.id, store.slug)}
                >
                  {/* Store Image - Left Side */}
                  <div className={s['store-image-section']}>
                    {store.vertical_banner ? (
                      <img
                        src={getOptimizedImageUrl(store.vertical_banner, IMAGE_SIZES.storeCover)}
                        alt={`${store.brand_name || 'Loja'} — moda independente brasileira`}
                        className={s['store-vertical-banner']}
                        width={240}
                        height={200}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : store.cover_image ? (
                      <img
                        src={getOptimizedImageUrl(store.cover_image, IMAGE_SIZES.storeCover)}
                        alt={`${store.brand_name || 'Loja'} — moda independente brasileira`}
                        className={s['store-main-image']}
                        width={240}
                        height={200}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className={s['store-image-placeholder']}>
                        <HiOutlineBuildingStorefront size={56} aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  {/* Store Content - Right Side */}
                  <div className={s['store-content-section']}>
                    <div className={s['store-header-info']}>
                      <div className={s['store-title-row']}>
                        {store.profile_image && (
                          <img
                            src={getOptimizedImageUrl(store.profile_image, IMAGE_SIZES.storeAvatar)}
                            alt={`Logo ${store.brand_name || 'Loja'}`}
                            className={s['store-avatar-small']}
                            width={48}
                            height={48}
                            loading="lazy"
                            decoding="async"
                          />
                        )}
                        <div className={s['store-title-group']}>
                          <div className={s['store-name-row']}>
                            <h3 className={s['store-name']}>{store.brand_name || 'Loja'}</h3>
                            <div className={s['store-rating-row']}>
                              <span className={s['rating-icon']}>
                                <AiOutlineStar size={16} />
                              </span>
                              <span className={s['rating-value']}>{store.average_rating.toFixed(1)}</span>
                              <span className={s['rating-count']}>({store.total_reviews})</span>
                              {store.category && (
                                <span className={s['store-category-dot']}>•</span>
                              )}
                              {store.category && (
                                <span className={s['store-category-text']}>{store.category.label}</span>
                              )}
                            </div>
                            {store.style_tags && store.style_tags.length > 0 && (
                              <div className={s['store-style-tags']}>
                                {store.style_tags.slice(0, 3).map((tag, index) => {
                                  const displayLabel = getStyleTagDisplayLabel(tag);
                                  const tooltipText = getStyleTooltip(displayLabel);
                                  const tagEl = <span className={s['store-style-tag']}>{displayLabel}</span>;
                                  return tooltipText ? (
                                    <Tooltip key={index} content={tooltipText} placement="top">
                                      {tagEl}
                                    </Tooltip>
                                  ) : (
                                    <span key={index}>{tagEl}</span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`${s['store-favorite-button']}${isFavorited(store.id) ? ` ${s['active']}` : ''}`}
                        onClick={(e) => handleFavoriteStore(e, store.id, store)}
                        aria-label={isFavorited(store.id) ? 'Remover dos favoritos' : 'Favoritar loja'}
                      >
                        <FiHeart size={20} fill={isFavorited(store.id) ? 'currentColor' : 'none'} />
                      </button>
                    </div>

                    {store.bio && (
                      <p className={s['store-bio']}>{store.bio}</p>
                    )}

                    {/* Products Preview - Carousel */}
                    {store.products && store.products.length > 0 && (
                      <ProductsCarousel
                        products={store.products}
                        onProductClick={handleProductClick}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
    </>
  );
};
