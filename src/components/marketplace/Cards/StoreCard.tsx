import React from 'react';
import { useWishlist } from '@contexts/WishlistContext';

export interface StoreCardProps {
  store: {
    id: string;
    brand_name: string | null;
    bio: string | null;
    profile_image: string | null;
    cover_image: string | null;
    average_rating: number;
    total_reviews: number;
    is_verified: boolean;
    // Fallbacks para dados salvos na wishlist (item_data)
    name?: string;
    avatar?: string;
    cover?: string;
    rating?: number;
    reviewCount?: number;
  };
  onClick?: () => void;
}

export const StoreCard: React.FC<StoreCardProps> = ({ store, onClick }) => {
  const { toggleFavorite, isFavorited } = useWishlist();
  const favorited = isFavorited(store.id);

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(store.id, 'store', store);
  };

  // Lógica robusta para nomes e imagens (suporta estrutura do DB e estrutura simplificada da wishlist)
  const displayName = store.brand_name || store.name || 'Loja';
  const coverImage = store.cover_image || store.cover || null;
  const profileImage = store.profile_image || store.avatar || null;
  const rating = typeof store.average_rating === 'number' ? store.average_rating : (store.rating || 0);
  const reviews = typeof store.total_reviews === 'number' ? store.total_reviews : (store.reviewCount || 0);

  return (
    <div className="store-card-marketplace" onClick={onClick}>
      <div className="store-image-wrapper">
        {coverImage ? (
          <img src={coverImage} alt={displayName} className="store-cover" />
        ) : (
          <div className="store-cover-placeholder">🏪</div>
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
      </div>

      <div className="store-info">
        {profileImage && (
          <img src={profileImage} alt={displayName} className="store-avatar" />
        )}
        <h3 className="store-name">{displayName}</h3>
        {store.bio && <p className="store-bio">{store.bio}</p>}
        <div className="store-rating">
          <span>⭐ {rating.toFixed(1)}</span>
          <span>({reviews} avaliações)</span>
        </div>
        {store.is_verified && <span className="verified-badge">✓ Verificado</span>}
      </div>
    </div>
  );
};
