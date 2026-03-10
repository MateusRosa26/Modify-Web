import React from 'react';
import { useWishlist } from '@contexts/WishlistContext';
import { FiHeart } from 'react-icons/fi';
import { AiOutlineStar } from 'react-icons/ai';
import { getStyleTagDisplayLabel } from '@/data/style-tooltips';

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
          <img src={cardImage} alt={`${displayName} — loja de moda independente`} className="store-cover" loading="lazy" decoding="async" />
        ) : (
          <div className="store-cover-placeholder">🏪</div>
        )}
        
        <button 
          className={`favorite-button ${favorited ? 'active' : ''}`}
          onClick={handleFavoriteClick}
          aria-label={favorited ? "Remover dos favoritos" : "Adicionar aos favoritos"}
        >
          <FiHeart size={20} fill={favorited ? "currentColor" : "none"} />
        </button>
      </div>

      <div className="store-info">
        {profileImage && (
          <img src={profileImage} alt={`Logo ${displayName}`} className="store-avatar" loading="lazy" decoding="async" />
        )}
        
        {/* Rating e tags na mesma linha: rating à esquerda, tags à direita */}
        <div className="store-info-top">
          <div className="store-rating-top">
            <span className="rating-stars">
              <AiOutlineStar size={16} />
              {rating.toFixed(1)}
            </span>
            <span className="rating-reviews">({reviews})</span>
          </div>
          {store.style_tags && store.style_tags.length > 0 && (
            <div className="store-tags">
              {store.style_tags.slice(0, 3).map((tag, index) => (
                <span key={index} className="store-tag">{getStyleTagDisplayLabel(tag)}</span>
              ))}
            </div>
          )}
        </div>
        
        <h3 className="store-name">{displayName}</h3>
        {store.bio && <p className="store-bio">{store.bio}</p>}
      </div>
    </div>
  );
};

export const StoreCard = React.memo(StoreCardComponent);
