import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useProductDetails, useProductReviews, useStickyCTA } from '@hooks/product';
import { useProductSizeCharts } from '@hooks/size-tables';
import { formatCurrency } from '@utils/formatters';
import { Header } from '@components/layout/Header/Header';
import { ProductReviews, ImageGallery, StickyCTABar, DescriptionHighlights, StockIndicator } from '@components/product';
import { useCart } from '@contexts/CartContext';
import { useWishlist } from '@contexts/WishlistContext';
import { useAnalyticsUnified } from '@hooks/analytics/use-analytics-unified';
import { supabase } from '@lib/supabase';
import { convertSellerIdForAnalytics } from '@utils/analytics/seller-id-converter';
import './ProductDetailsPage.css';

export const ProductDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { toggleFavorite, isFavorited } = useWishlist();
  const { trackProductView } = useAnalyticsUnified();
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const { data: product, isLoading: isLoadingProduct, error } = useProductDetails(id || '');
  const { data: reviewsData } = useProductReviews(id || '');
  const { shouldShow: shouldShowStickyCTA } = useStickyCTA(200);
  const hasTrackedView = useRef(false);
  
  const favorited = product ? isFavorited(product.id) : false;

  const handleFavoriteClick = () => {
    if (product) {
      toggleFavorite(product.id, 'product', product);
    }
  };
  const { 
    getPrimaryTable
  } = useProductSizeCharts(product?.id);
  
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [isSizeModalOpen, setIsSizeModalOpen] = useState(false);

  useEffect(() => {
    if (product?.inventory && product.inventory.length > 0) {
      // Set initial color and size if available
      const firstAvailable = product.inventory[0];
      if (firstAvailable.color_name) setSelectedColor(firstAvailable.color_name);
    }
  }, [product]);

  // Trackear product_view quando produto carrega
  useEffect(() => {
    if (product && product.seller_id && !hasTrackedView.current) {
      const trackView = async () => {
        try {
          // Buscar user_id do seller_profile usando utilitário que trata erros de RLS
          const userId = await convertSellerIdForAnalytics(product.seller_id);

          if (!userId) {
            // Se não conseguir converter, não bloqueia o carregamento da página
            // O tracking falhou mas não é crítico - não logar para evitar spam
            return;
          }

          await trackProductView(product.id, userId, {
            product_name: product.name,
            product_price: product.sale_price || product.price,
            category_id: product.category_id,
            subcategory_id: product.subcategory_id
          });

          hasTrackedView.current = true;
          console.log('✅ [ProductDetailsPage] product_view trackeado');
        } catch (error) {
          console.error('❌ Erro ao trackear product_view:', error);
        }
      };

      trackView();
    }
  }, [product, trackProductView]);

  if (isLoadingProduct) {
    return (
      <div className="product-details-loading">
        <div className="loader"></div>
        <p>Carregando detalhes do produto...</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="product-details-error">
        <h2>Produto não encontrado</h2>
        <p>O produto que você está procurando não existe ou foi removido.</p>
        <button onClick={() => navigate('/marketplace')} className="btn-primary">
          Voltar para o Marketplace
        </button>
      </div>
    );
  }

  const hasDiscount = product.sale_price && product.sale_price < product.price;
  const currentPrice = product.sale_price || product.price;
  const discountPercentage = hasDiscount 
    ? Math.round(((product.price - product.sale_price!) / product.price) * 100) 
    : 0;

  // Group inventory by color to show swatches
  const colors = product.inventory?.reduce((acc: any[], item: any) => {
    if (item.standard_colors && !acc.find(c => c.name === item.color_name)) {
      acc.push({
        name: item.color_name,
        hex: item.standard_colors.hex_code
      });
    }
    return acc;
  }, []) || [];

  // Get primary size table first
  const primarySizeTable = getPrimaryTable();

  // Filter sizes based on selected color (only sizes with available stock)
  const availableSizes = product.inventory?.filter((item: any) => 
    (!selectedColor || item.color_name === selectedColor) && 
    item.available_quantity > 0
  ).map((item: any) => item.size_name).filter(Boolean) || [];

  // Get all sizes from the size table (if available)
  const sizeTableSizes = primarySizeTable?.sizes?.map((s: any) => 
    s.size || s.size_name || s.tamanho
  ).filter(Boolean) || [];

  // Get all unique sizes from inventory (regardless of color or stock)
  const allInventorySizes = Array.from(new Set(
    product.inventory?.map((item: any) => item.size_name).filter(Boolean) || []
  ));

  // Determine which sizes to show:
  // 1. If size table exists, show all sizes from table
  // 2. Otherwise, show all sizes that exist in inventory
  const sizesToShow = sizeTableSizes.length > 0 ? sizeTableSizes : allInventorySizes;

  // Get sizes that exist in inventory but are out of stock (for the selected color or all if no color selected)
  const outOfStockSizes = sizesToShow.filter((size: string) => 
    allInventorySizes.includes(size) && !availableSizes.includes(size)
  );

  const handleAddToCart = async () => {
    if (!selectedSize) {
      alert('Por favor, selecione um tamanho.');
      return;
    }

    const selectedColorData = colors.find(c => c.name === selectedColor);
    const primaryImage = product.images?.find(img => img.is_primary) || product.images?.[0];

    addToCart({
      productId: product.id,
      name: product.name,
      price: currentPrice,
      image: primaryImage?.image || '',
      color: {
        name: selectedColor,
        hex: selectedColorData?.hex || '#000'
      },
      size: selectedSize,
      sellerName: product.seller?.brand_name || 'Loja Parceira'
    });
    // Tracking de cart_add agora é feito automaticamente pelo CartContext
  };

  const handleBuy = () => {
    handleAddToCart();
    // In a real app, you might want to wait for addToCart or just navigate
    // navigate('/checkout'); 
  };

  return (
    <div className="product-details-page">
      <Header />
      <div className="container">
        {/* Breadcrumbs */}
        <nav className="breadcrumbs">
          <a href="/">Início</a>
          <span className="separator">›</span>
          <a href="/marketplace">Marketplace</a>
          <span className="separator">›</span>
          {product.categories && (
            <>
              <a href={`/category/${product.categories.slug || product.categories.id}`}>{product.categories.name}</a>
              <span className="separator">›</span>
            </>
          )}
          <span className="current">{product.name}</span>
        </nav>

        <div className="product-main">
          {/* Image Gallery */}
          {product.images && product.images.length > 0 ? (
            <ImageGallery
              images={product.images}
              productName={product.name}
              discountPercentage={hasDiscount ? discountPercentage : undefined}
              initialImageIndex={
                product.images.findIndex(img => img.is_primary) >= 0
                  ? product.images.findIndex(img => img.is_primary)
                  : 0
              }
            />
          ) : (
            <div className="product-gallery">
              <div className="no-image-placeholder">Sem imagem disponível</div>
            </div>
          )}

          {/* Product Info */}
          <div className="product-info-section">
            <div className="brand-header">
              {product.seller?.brand_name && product.seller_id ? (
                <a 
                  href={`/store/${product.seller_id}`}
                  className="brand-name brand-name-link"
                  title={`Visitar loja ${product.seller.brand_name}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/store/${product.seller_id}`);
                  }}
                >
                  {product.seller.brand_name}
                </a>
              ) : product.seller?.brand_name ? (
                <span className="brand-name">{product.seller.brand_name}</span>
              ) : null}
            </div>

            <div className="product-title-row">
              <h1 className="product-title">{product.name}</h1>
              <div className="pricing-block">
                {hasDiscount ? (
                  <div className="pricing-row">
                    <span className="original-price">{formatCurrency(product.price)}</span>
                    <span className="current-price">{formatCurrency(currentPrice)}</span>
                  </div>
                ) : (
                  <span className="current-price">{formatCurrency(product.price)}</span>
                )}
              </div>
            </div>
            
            <div className="product-meta">
              {reviewsData?.summary && reviewsData.summary.totalReviews > 0 ? (
                <div className="rating">
                  <span className="stars">⭐ {reviewsData.summary.averageRating.toFixed(1)}</span>
                  <span className="reviews-count">({reviewsData.summary.totalReviews} {reviewsData.summary.totalReviews === 1 ? 'avaliação' : 'avaliações'})</span>
                </div>
              ) : product.seller?.average_rating ? (
                <div className="rating">
                  <span className="stars">⭐ {product.seller.average_rating.toFixed(1)}</span>
                  {/* total_reviews not available in seller type */}
                </div>
              ) : null}
            </div>

            {/* Quality Badge */}
            {product.quality?.quality_levels && (
              <div className="badges-row">
                <span className="badge quality-badge" title={product.quality.quality_levels.description || undefined}>
                  ✨ {product.quality.quality_levels.display_name}
                </span>
              </div>
            )}

            {/* Colors */}
            {colors.length > 0 && (
              <div className="selection-group">
                <label>Cor: <strong>{selectedColor}</strong></label>
                <div className="swatches">
                  {colors.map((color) => (
                    <button
                      key={color.name}
                      className={`swatch ${selectedColor === color.name ? 'active' : ''}`}
                      style={{ backgroundColor: color.hex }}
                      onClick={() => setSelectedColor(color.name)}
                      title={color.name}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Sizes */}
            <div className="selection-group">
              <div className="selection-header">
                <label>Tamanho</label>
                {primarySizeTable && (
                  <button className="btn-link" onClick={() => setIsSizeModalOpen(true)}>
                    📏 Tabela de Medidas
                  </button>
                )}
              </div>
              <div className="size-buttons">
                {sizesToShow.map((size: string) => {
                  const isAvailable = availableSizes.includes(size);
                  const isOutOfStock = outOfStockSizes.includes(size);
                  return (
                    <button
                      key={size}
                      className={`size-btn ${selectedSize === size ? 'active' : ''} ${!isAvailable ? 'disabled' : ''} ${isOutOfStock ? 'out-of-stock' : ''}`}
                      disabled={!isAvailable}
                      onClick={() => setSelectedSize(size)}
                      title={isOutOfStock ? 'Tamanho esgotado' : isAvailable ? 'Disponível' : 'Indisponível'}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="actions-group">
              <button className="btn-buy" onClick={handleBuy}>
                COMPRAR AGORA
              </button>
              <button className="btn-add-cart" onClick={handleAddToCart}>
                ADICIONAR AO CARRINHO
              </button>
              <button 
                className={`btn-wishlist ${favorited ? 'active' : ''}`}
                onClick={handleFavoriteClick}
                aria-label={favorited ? "Remover dos favoritos" : "Adicionar aos favoritos"}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill={favorited ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l8.84-8.84 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              </button>
            </div>

            {/* Product Details Accordion */}
            <div className="product-details-accordion">
              <div className="accordion-section" onClick={() => setExpandedSection(expandedSection === 'descricao' ? null : 'descricao')}>
                <div className="accordion-header">
                  <h3>Descrição</h3>
                  <span className="accordion-icon">{expandedSection === 'descricao' ? '−' : '+'}</span>
                </div>
                {expandedSection === 'descricao' && (
                  <div className="accordion-content">
                    <div className="description">
                      {product.description || 'Nenhuma descrição disponível.'}
                    </div>
                  </div>
                )}
              </div>

              <div className="accordion-section" onClick={() => setExpandedSection(expandedSection === 'especificacoes' ? null : 'especificacoes')}>
                <div className="accordion-header">
                  <h3>Especificações</h3>
                  <span className="accordion-icon">{expandedSection === 'especificacoes' ? '−' : '+'}</span>
                </div>
                {expandedSection === 'especificacoes' && (
                  <div className="accordion-content">
                    {product.quality && (
                      <div className="quality-explanatory-grid">
                        <div className="quality-card">
                          <div className="quality-card-header">
                            <span className="icon">✨</span>
                            <h4>Acabamento</h4>
                          </div>
                          <p className="quality-card-content">
                            {product.quality.finishing?.map(f => f.params.display_name).join(', ') || 'Processo de acabamento padrão de alta qualidade.'}
                          </p>
                        </div>

                        <div className="quality-card">
                          <div className="quality-card-header">
                            <span className="icon">🚀</span>
                            <h4>Desempenho</h4>
                          </div>
                          <p className="quality-card-content">
                            {product.quality.performance?.map(p => p.params.display_name).join(', ') || 'Desenvolvido para durabilidade e conforto no uso diário.'}
                          </p>
                        </div>

                        <div className="quality-card">
                          <div className="quality-card-header">
                            <span className="icon">🛠️</span>
                            <h4>Construção</h4>
                          </div>
                          <p className="quality-card-content">
                            {product.quality.construction?.map(c => c.params.display_name).join(', ') || 'Técnicas de costura e montagem avançadas.'}
                          </p>
                        </div>

                        <div className="quality-card">
                          <div className="quality-card-header">
                            <span className="icon">🧶</span>
                            <h4>Tecido e Matéria-prima</h4>
                          </div>
                          <p className="quality-card-content">
                            {product.quality.fabric_matrix?.display_name || 'Material selecionado'} com gramatura de nível {product.quality.grammage_points || 0}/10.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="accordion-section" onClick={() => setExpandedSection(expandedSection === 'cuidados' ? null : 'cuidados')}>
                <div className="accordion-header">
                  <h3>Cuidados</h3>
                  <span className="accordion-icon">{expandedSection === 'cuidados' ? '−' : '+'}</span>
                </div>
                {expandedSection === 'cuidados' && (
                  <div className="accordion-content">
                    {product.cuidados_conservacao ? (
                      <div className="cuidados-box">
                        <p>{product.cuidados_conservacao}</p>
                      </div>
                    ) : (
                      <p>Informações de cuidados não disponíveis.</p>
                    )}
                  </div>
                )}
              </div>

              <div className="accordion-section" onClick={() => setExpandedSection(expandedSection === 'avaliacoes' ? null : 'avaliacoes')}>
                <div className="accordion-header">
                  <h3>Avaliações</h3>
                  <span className="accordion-icon">{expandedSection === 'avaliacoes' ? '−' : '+'}</span>
                </div>
                {expandedSection === 'avaliacoes' && (
                  <div className="accordion-content">
                    {id && <ProductReviews productId={id} initialDisplayCount={10} />}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Sections */}
        <div className="product-details-content">
          {/* Description Highlights (Bullets) */}
          <DescriptionHighlights product={product} />

          <section className="details-section">
            <h2>Sobre o produto</h2>
            <div className="description">
              {product.description || 'Nenhuma descrição disponível.'}
            </div>
          </section>

          {/* Product Reviews Section */}
          {id && <ProductReviews productId={id} initialDisplayCount={3} />}

          {product.quality && (
            <section className="details-section quality-details">
              <h2>Especificações de Qualidade</h2>
              <div className="quality-explanatory-grid">
                <div className="quality-card">
                  <div className="quality-card-header">
                    <span className="icon">✨</span>
                    <h3>Acabamento</h3>
                  </div>
                  <p className="quality-card-content">
                    {product.quality.finishing?.map(f => f.params.display_name).join(', ') || 'Processo de acabamento padrão de alta qualidade.'}
                  </p>
                </div>

                <div className="quality-card">
                  <div className="quality-card-header">
                    <span className="icon">🚀</span>
                    <h3>Desempenho</h3>
                  </div>
                  <p className="quality-card-content">
                    {product.quality.performance?.map(p => p.params.display_name).join(', ') || 'Desenvolvido para durabilidade e conforto no uso diário.'}
                  </p>
                </div>

                <div className="quality-card">
                  <div className="quality-card-header">
                    <span className="icon">🛠️</span>
                    <h3>Construção</h3>
                  </div>
                  <p className="quality-card-content">
                    {product.quality.construction?.map(c => c.params.display_name).join(', ') || 'Técnicas de costura e montagem avançadas.'}
                  </p>
                </div>

                <div className="quality-card">
                  <div className="quality-card-header">
                    <span className="icon">🧶</span>
                    <h3>Tecido e Matéria-prima</h3>
                  </div>
                  <p className="quality-card-content">
                    {product.quality.fabric_matrix?.display_name || 'Material selecionado'} com gramatura de nível {product.quality.grammage_points || 0}/10.
                  </p>
                </div>
              </div>
              
              {product.cuidados_conservacao && (
                <div className="cuidados-box">
                  <div className="cuidados-header">
                    <span className="icon">🧼</span>
                    <h3>Cuidados e Conservação</h3>
                  </div>
                  <p>{product.cuidados_conservacao}</p>
                </div>
              )}
            </section>
          )}

          {product.exclusivity && (
            <section className="details-section exclusivity-details">
              <h2>Exclusividade</h2>
              <p>Este produto faz parte da nossa linha <strong>{product.exclusivity.display_tag}</strong>.</p>
              <ul className="exclusivity-features">
                {product.exclusivity.allow_restock === false && <li>🚫 Edição limitada - Sem reposição</li>}
                {product.exclusivity.max_quantity && <li>📦 Apenas {product.exclusivity.max_quantity} unidades produzidas</li>}
                {product.exclusivity.delivery_days && <li>🚚 Prazo de entrega especial: {product.exclusivity.delivery_days} dias</li>}
              </ul>
            </section>
          )}
        </div>
      </div>

      {/* Size Table Modal */}
      {isSizeModalOpen && primarySizeTable && (
        <div className="modal-overlay" onClick={() => setIsSizeModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <h2>Tabela de Medidas</h2>
                <span className="table-name">{primarySizeTable.name}</span>
              </div>
              <button className="close-btn" onClick={() => setIsSizeModalOpen(false)}>×</button>
            </div>
            <div className="modal-body">
              {primarySizeTable.sizes && primarySizeTable.sizes.length > 0 ? (
                <div className="table-responsive">
                  <table className="size-table">
                    <thead>
                      <tr>
                        <th></th>
                        {/* Headers Dinâmicos: Só aparecem se houver pelo menos um valor preenchido na coluna */}
                        {(() => {
                          const keyMap: Record<string, string[]> = {
                            'TÓRAX': ['bust', 'torax', 'busto', 'chest'],
                            'CINTURA': ['waist', 'cintura'],
                            'QUADRIL': ['hips', 'quadril', 'hip'],
                            'COMPRIMENTO': ['length', 'comprimento', 'height'],
                            'OMBRO/MANGA': ['shoulder', 'sleeve', 'ombro', 'manga']
                          };

                          const checkHasData = (type: string) => {
                            const keys = keyMap[type];
                            return primarySizeTable.sizes.some((s: any) => {
                              const hasStructured = keys.some(key => 
                                (s[`${key}_min`] !== undefined && s[`${key}_min`] !== null && s[`${key}_min`] !== '') ||
                                (s[key] !== undefined && s[key] !== null && s[key] !== '' && typeof s[key] !== 'object')
                              );
                              if (hasStructured) return true;

                              if (typeof s.measurements === 'string' && s.measurements) {
                                const patterns: Record<string, RegExp> = {
                                  'TÓRAX': /(?:torax|busto|peito|bust|chest)/i,
                                  'CINTURA': /(?:cintura|waist)/i,
                                  'QUADRIL': /(?:quadril|hips|hip)/i,
                                  'COMPRIMENTO': /(?:comprimento|length|altura|height)/i,
                                  'OMBRO/MANGA': /(?:ombro|shoulder|manga|sleeve)/i
                                };
                                if (patterns[type].test(s.measurements)) return true;
                              }
                              return false;
                            });
                          };

                          const activeHeaders = Object.keys(keyMap).filter(checkHasData);
                          (window as any).activeHeaders = activeHeaders;
                          return activeHeaders.map(header => <th key={header}>{header}</th>);
                        })()}
                      </tr>
                    </thead>
                    <tbody>
                      {primarySizeTable.sizes.map((s: any, idx: number) => {
                        const getMeasure = (header: string) => {
                          const keyMap: Record<string, string[]> = {
                            'TÓRAX': ['bust', 'torax', 'busto', 'chest'],
                            'CINTURA': ['waist', 'cintura'],
                            'QUADRIL': ['hips', 'quadril', 'hip'],
                            'COMPRIMENTO': ['length', 'comprimento', 'height'],
                            'OMBRO/MANGA': ['shoulder', 'sleeve', 'ombro', 'manga']
                          };

                          const keys = keyMap[header] || [];
                          for (const key of keys) {
                            const min = s[`${key}_min`];
                            const max = s[`${key}_max`];
                            if (min !== undefined && min !== null && min !== '') {
                              return max ? `${min}-${max}` : `${min}`;
                            }
                            if (s[key] !== undefined && s[key] !== null && s[key] !== '' && typeof s[key] !== 'object') {
                              return s[key];
                            }
                          }

                          if (typeof s.measurements === 'string' && s.measurements) {
                            const patterns: Record<string, RegExp> = {
                              'TÓRAX': /(?:torax|busto|peito|bust|chest)\s*:?\s*(\d+(?:-\d+)?)/i,
                              'CINTURA': /(?:cintura|waist)\s*:?\s*(\d+(?:-\d+)?)/i,
                              'QUADRIL': /(?:quadril|hips|hip)\s*:?\s*(\d+(?:-\d+)?)/i,
                              'COMPRIMENTO': /(?:comprimento|length|altura|height)\s*:?\s*(\d+(?:-\d+)?)/i,
                              'OMBRO/MANGA': /(?:ombro|shoulder|manga|sleeve)\s*:?\s*(\d+(?:-\d+)?)/i
                            };

                            const match = s.measurements.match(patterns[header]);
                            if (match) return match[1].replace('cm', '').trim();
                          }
                          return '-';
                        };

                        return (
                          <tr key={idx}>
                            <td className="font-bold">{s.size || s.size_name || s.tamanho || '-'}</td>
                            {((window as any).activeHeaders as string[]).map(header => (
                              <td key={header}>{getMeasure(header)}</td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="size-guide-placeholder">
                  <p>A tabela de medidas para este produto ainda não foi cadastrada detalhadamente.</p>
                </div>
              )}
              {primarySizeTable.description && (
                <div className="table-description">
                  <p>{primarySizeTable.description}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sticky CTA Bar (Mobile Only) */}
      {shouldShowStickyCTA && product && (
        <StickyCTABar
          price={currentPrice}
          originalPrice={hasDiscount ? product.price : undefined}
          onAddToCart={handleAddToCart}
          disabled={!selectedSize}
          disabledMessage={!selectedSize ? 'Selecione um tamanho' : undefined}
        />
      )}
    </div>
  );
};

