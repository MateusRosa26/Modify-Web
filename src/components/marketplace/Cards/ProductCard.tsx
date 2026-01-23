import React from 'react';
import { formatCurrency } from '@utils/formatters';
import { useWishlist } from '@contexts/WishlistContext';
import { FiHeart } from 'react-icons/fi';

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
  const productUrl = product.slug ? `/product/${product.slug}` : `/product/${product.id}`;

  return (
    <a 
      href={productUrl}
      className="product-card-marketplace"
      onClick={handleLinkClick}
      onMouseDown={(e) => {
        // Permitir que o botão do meio funcione
        if (e.button === 1) {
          e.preventDefault();
          window.open(productUrl, '_blank');
        }
      }}
    >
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
          <FiHeart size={20} fill={favorited ? "currentColor" : "none"} />
        </button>

        {hasDiscount && (
          <span className="discount-badge">-{discountPercentage}%</span>
        )}
      </div>
      <div className="product-info">
        {product.seller?.brand_name && (
          <p className="product-seller">{product.seller.brand_name}</p>
        )}
        <h3 className="product-name">{product.name}</h3>
        <div className="product-price">
          {hasDiscount ? (
            <>
              <span className="price-current price-discounted">{formatCurrency(currentPrice)}</span>
              <span className="price-original">{formatCurrency(product.price)}</span>
            </>
          ) : (
            <span className="price-current">{formatCurrency(product.price)}</span>
          )}
        </div>
      </div>
    </a>
  );
};
