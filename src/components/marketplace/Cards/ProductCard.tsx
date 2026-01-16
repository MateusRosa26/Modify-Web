import React from 'react';
import { formatCurrency } from '@utils/formatters';
import { useWishlist } from '@contexts/WishlistContext';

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
      brand_name: string | null;
    };
    discount_value?: number | null;
    slug?: string;
    // Fallbacks para dados salvos na wishlist (item_data)
    image?: string;
  };
  onClick?: () => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onClick }) => {
  const { toggleFavorite, isFavorited } = useWishlist();
  const favorited = isFavorited(product.id);

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(product.id, 'product', product);
  };

  const hasDiscount = (product.sale_price && product.sale_price < product.price);
  const currentPrice = product.sale_price || product.price;
  const discountPercentage = hasDiscount && product.discount_value
    ? product.discount_value
    : hasDiscount
    ? Math.round(((product.price - (product.sale_price || 0)) / product.price) * 100)
    : 0;

  // Lógica robusta para encontrar a imagem principal (suporta estrutura do DB e estrutura simplificada da wishlist)
  const productThumbnail = (product.images && product.images.length > 0)
    ? (product.images.find((img: any) => img.is_primary)?.image || product.images[0].image)
    : (product.image || null);

  return (
    <div className="product-card-marketplace" onClick={onClick}>
      <div className="product-image-wrapper">
        {productThumbnail ? (
          <img
            src={productThumbnail}
            alt={product.name}
            className="product-image"
          />
        ) : (
          <div className="product-image-placeholder">📦</div>
        )}
        
        <button 
          className={`favorite-button ${favorited ? 'active' : ''}`}
          onClick={handleFavoriteClick}
          aria-label={favorited ? "Remover dos favoritos" : "Adicionar aos favoritos"}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill={favorited ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l8.72-8.72 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>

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
