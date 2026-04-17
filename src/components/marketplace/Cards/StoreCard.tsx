import React from 'react';
import { useWishlist } from '@contexts/WishlistContext';
import { FiHeart, FiShoppingBag } from 'react-icons/fi';
import { AiOutlineStar } from 'react-icons/ai';
import { getStyleTagDisplayLabel } from '@/data/style-tooltips';
import { getOptimizedImageUrl, IMAGE_SIZES } from '@utils/image-transform';

export interface StoreCardProps {
  store: {
    id: string;
    brand_name: string | null;
    bio: string | null;
    profile_image: string | null;
    cover_image: string | null;
    vertical_banner?: string | null;
    average_rating: number;
    total_reviews: number;
    is_verified: boolean;
    style_tags?: string[] | null;
    // Fallbacks para dados salvos na wishlist (item_data)
    name?: string;
    avatar?: string;
    cover?: string;
    rating?: number;
    reviewCount?: number;
  };
  onClick?: () => void;
}

const StoreCardComponent: React.FC<StoreCardProps> = ({ store, onClick }) => {
  const { toggleFavorite, isFavorited } = useWishlist();
  const favorited = isFavorited(store.id);

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(store.id, 'store', store);
  };

  // Lógica robusta para nomes e imagens (suporta estrutura do DB e estrutura simplificada da wishlist)
  // No grid do marketplace: priorizar banner horizontal (cover); vertical só como fallback
  const displayName = store.brand_name || store.name || 'Loja';
  const coverImage = store.cover_image || store.cover || null;
  const verticalBanner = store.vertical_banner || null;
  const profileImage = store.profile_image || store.avatar || null;
  const rating = typeof store.average_rating === 'number' ? store.average_rating : (store.rating || 0);
  const reviews = typeof store.total_reviews === 'number' ? store.total_reviews : (store.reviewCount || 0);

  const cardImage = coverImage || verticalBanner;

  return (
    <div className="store-card-marketplace" onClick={onClick}>
      <div className="store-image-wrapper">
        {cardImage ? (
          <img
            src={getOptimizedImageUrl(cardImage, IMAGE_SIZES.storeCover)}
            alt={`${displayName} — loja de moda independente`}
            className="store-cover"
            width={360}
            height={180}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="store-cover-placeholder"><FiShoppingBag size={32} /></div>
        )}
        {profileImage && (
          <img
            src={getOptimizedImageUrl(profileImage, IMAGE_SIZES.storeAvatar)}
            alt={`Logo ${displayName}`}
            className="store-avatar"
            width={80}
            height={80}
            loading="lazy"
            decoding="async"
          />
        )}
        <button
          className={`favorite-button store-favorite-left ${favorited ? 'active' : ''}`}
          onClick={handleFavoriteClick}
          aria-label={favorited ? "Remover dos favoritos" : "Adicionar aos favoritos"}
        >
          <FiHeart size={20} fill={favorited ? "currentColor" : "none"} />
        </button>
      </div>

      {/* Nome à esquerda; rating + tags empilhados à direita */}
      <div className="store-cover-meta">
        <h3 className="store-name">{displayName}</h3>
        <div className="store-meta-right">
          <div className="store-rating-badge">
            <AiOutlineStar size={13} />
            <span>{rating.toFixed(1)}</span>
            <span className="store-rating-badge-reviews">({reviews})</span>
          </div>
          {store.style_tags && store.style_tags.length > 0 && (
            <div className="store-tags">
              {store.style_tags.slice(0, 3).map((tag, index) => (
                <span key={index} className="store-tag">{getStyleTagDisplayLabel(tag)}</span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const StoreCard = React.memo(StoreCardComponent);
