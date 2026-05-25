import React from 'react';
import { useNavigate } from 'react-router-dom';
import { formatCurrency } from '@utils/formatters';
import { buildProductUrl, buildStoreUrl, genderToSlug, slugify } from '@utils/url';
import { useWishlist } from '@contexts/WishlistContext';
import { useProductImpression } from '@hooks/analytics/use-product-impression';
import { FiHeart, FiImage } from 'react-icons/fi';
import { getColorHexByName, getColorDisplayName } from '@lib/colors';
import { getOptimizedImageUrl, IMAGE_SIZES } from '@utils/image-transform';
import s from './ProductCard.module.css';

export interface ProductCardProps {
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
      id?: string;
      brand_name: string | null;
    };
    seller_id?: string;
    discount_value?: number | null;
    slug?: string;
    /** Cores do produto: array de IDs ou objeto { colors: string[] } */
    color_data?: string[] | { colors?: string[] } | null;
    /** Cores já resolvidas com hex (prioridade sobre color_data). */
    color_swatches?: Array<{ name: string; hexCode: string }>;
    // Fallbacks para dados salvos na wishlist (item_data)
    image?: string;
  };
  onClick?: () => void;
  /** Esconde o link do vendedor (ex.: na página da loja do próprio vendedor) */
  hideSellerLink?: boolean;
}

const ProductCardComponent: React.FC<ProductCardProps> = ({ product, onClick, hideSellerLink = false }) => {
  const navigate = useNavigate();
  const { toggleFavorite, isFavorited } = useWishlist();
  const favorited = isFavorited(product.id);

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    toggleFavorite(product.id, 'product', product);
  };

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Se for clique com botão do meio ou Ctrl/Cmd, deixar o comportamento padrão (abrir em nova aba)
    if (e.button === 1 || e.ctrlKey || e.metaKey) {
      return;
    }
    // Para cliques normais, usar o onClick se fornecido
    if (onClick) {
      e.preventDefault();
      onClick();
    }
  };

  const handleSellerClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (sellerId) {
      navigate(buildStoreUrl((product as any).seller?.slug || (product as any).seller_profiles?.slug || sellerId));
    }
  };

  const hasDiscount = (product.sale_price && product.sale_price < product.price);
  const currentPrice = product.sale_price || product.price;
  const discountPercentage = hasDiscount
    ? Math.round(((product.price - (product.sale_price || 0)) / product.price) * 100)
    : 0;

  // Lógica robusta para encontrar a imagem principal (suporta estrutura do DB e estrutura simplificada da wishlist)
  const productThumbnail = (product.images && product.images.length > 0)
    ? (product.images.find((img: any) => img.is_primary)?.image || product.images[0].image)
    : (product.image || null);

  // Construir URL do produto
  // DEBUG: verificar dados disponíveis para URL
  if (!(product as any).categories?.slug || !(product as any).short_id) {
    console.warn('[ProductCard] Dados faltando para URL:', product.name, {
      gender: (product as any).primary_gender,
      categories: (product as any).categories,
      subcategories: (product as any).subcategories,
      short_id: (product as any).short_id,
    });
  }
  const productGender = (product as any).primary_gender || (product as any).categories?.gender || 'FEMININO';
  const productUrl = buildProductUrl(
    genderToSlug(productGender),
    (product as any).categories?.slug || 'categoria',
    (product as any).subcategories?.slug || 'subcategoria',
    product.slug || slugify(product.name),
    (product as any).short_id || product.id.slice(0, 8)
  );

  // ID do vendedor para link da loja (seller.id ou seller_id)
  const sellerId = product.seller?.id ?? product.seller_id;

  // Impression tracking — dispara quando o card fica visível na viewport
  const impressionRef = useProductImpression(product.id, sellerId);

  // Cores para exibir: preferir color_swatches (já com hex); senão color_data + getColorHexByName
  const colorSwatches: Array<{ name: string; hexCode: string }> = (() => {
    if (product.color_swatches?.length) return product.color_swatches;
    const cd = product.color_data;
    const names: string[] = !cd ? [] : Array.isArray(cd) ? cd : (cd?.colors && Array.isArray(cd.colors) ? cd.colors : []);
    return names.map((name) => ({ name: String(name), hexCode: getColorHexByName(String(name)) }));
  })();

  return (
    <a
      ref={impressionRef as React.Ref<HTMLAnchorElement>}
      href={productUrl}
      className={s['product-card-marketplace']}
      onClick={handleLinkClick}
      onMouseDown={(e) => {
        // Permitir que o botão do meio funcione
        if (e.button === 1) {
          e.preventDefault();
          window.open(productUrl, '_blank');
        }
      }}
    >
      <div className={s['product-image-wrapper']}>
        {productThumbnail ? (
          <img
            src={getOptimizedImageUrl(productThumbnail, IMAGE_SIZES.productCard)}
            alt={product.name}
            className={s['product-image']}
            width={300}
            height={390}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className={s['product-image-placeholder']}><FiImage size={48} /></div>
        )}

        <button
          className={`${s['favorite-button']} ${favorited ? s['active'] : ''}`}
          onClick={handleFavoriteClick}
          aria-label={favorited ? "Remover dos favoritos" : "Adicionar aos favoritos"}
        >
          <FiHeart size={22} fill={favorited ? "currentColor" : "none"} />
        </button>

        {hasDiscount && (
          <span className={s['discount-badge']}>-{discountPercentage}%</span>
        )}
      </div>
      <div className={s['product-info']}>
        {!hideSellerLink && product.seller?.brand_name && (
          sellerId ? (
            <span
              className={`${s['product-seller']} ${s['product-seller-link']}`}
              onClick={handleSellerClick}
              onMouseDown={(e) => e.stopPropagation()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSellerClick(e as any);
                }
              }}
            >
              {product.seller.brand_name}
            </span>
          ) : (
            <p className={s['product-seller']}>{product.seller.brand_name}</p>
          )
        )}
        <h3 className={s['product-name']}>{product.name}</h3>
        <div className={s['product-price']}>
          {hasDiscount ? (
            <>
              <span className={`${s['price-current']} ${s['price-discounted']}`}>{formatCurrency(currentPrice)}</span>
              <span className={s['price-original']}>{formatCurrency(product.price)}</span>
            </>
          ) : (
            <span className={s['price-current']}>{formatCurrency(product.price)}</span>
          )}
        </div>
        {colorSwatches.length > 0 && (
          <div className={s['product-color-options']} aria-label="Opções de cor">
            {colorSwatches.slice(0, 4).map((swatch, index) => {
              const productUrlWithColor = `${productUrl}?color=${encodeURIComponent(swatch.name)}`;
              return (
                <button
                  key={`${swatch.hexCode}-${index}`}
                  type="button"
                  className={`${s['product-color-swatch']} ${index === 0 ? s['selected'] : ''}`}
                  style={{ backgroundColor: swatch.hexCode }}
                  title={`Cor ${getColorDisplayName(swatch.name)} - ver produto`}
                  aria-label={`Selecionar cor ${getColorDisplayName(swatch.name)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate(productUrlWithColor);
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                />
              );
            })}
            {colorSwatches.length > 4 && (
              <span className={s['product-color-more']}>+{colorSwatches.length - 4}</span>
            )}
          </div>
        )}
      </div>
    </a>
  );
};

export const ProductCard = React.memo(ProductCardComponent);
