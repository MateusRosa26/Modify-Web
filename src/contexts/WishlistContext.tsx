import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { useAnalyticsUnified } from '../hooks/analytics/use-analytics-unified';
import { LoginModal } from '@components/auth/LoginModal';

export interface WishlistItem {
  id: string;
  item_id: string;
  item_type: 'product' | 'store';
  item_data: any;
}

interface WishlistContextType {
  wishlist: WishlistItem[];
  isLoading: boolean;
  toggleFavorite: (itemId: string, itemType: 'product' | 'store', itemData?: any) => Promise<void>;
  isFavorited: (itemId: string) => boolean;
  refetch: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

export const WishlistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated } = useAuthSupabase();
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  
  // Hook de analytics unificado
  const { trackEvent } = useAnalyticsUnified();

  // Função helper para buscar seller_id (não bloqueia o fluxo)
  const getSellerId = useCallback(async (itemId: string, itemType: 'product' | 'store'): Promise<string | null> => {
    try {
      if (itemType === 'product') {
        // Buscar seller_id do produto
        const { data: product, error } = await supabase
          .from('products')
          .select('seller_id')
          .eq('id', itemId)
          .maybeSingle();

        if (error || !product || !product.seller_id) {
          console.warn('⚠️ Produto não encontrado para analytics:', itemId);
          return null;
        }

        // Buscar user_id do seller_profile
        const { data: sellerProfile, error: sellerError } = await supabase
          .from('seller_profiles')
          .select('user_id')
          .eq('id', product.seller_id)
          .maybeSingle();

        if (sellerError || !sellerProfile) {
          console.warn('⚠️ Seller profile não encontrado para analytics:', product.seller_id);
          return null;
        }

        return sellerProfile.user_id;
      } else {
        // Para stores, o itemId já é o seller_profile.id
        const { data: sellerProfile, error } = await supabase
          .from('seller_profiles')
          .select('user_id')
          .eq('id', itemId)
          .maybeSingle();

        if (error || !sellerProfile) {
          console.warn('⚠️ Seller profile não encontrado para analytics (store):', itemId);
          return null;
        }

        return sellerProfile.user_id;
      }
    } catch (error) {
      console.warn('⚠️ Erro ao buscar seller_id para analytics:', error);
      return null;
    }
  }, []);

  // Função helper para trackear wishlist_add (não bloqueia o fluxo)
  const trackWishlistAdd = useCallback(async (itemId: string, itemType: 'product' | 'store') => {
    try {
      const sellerId = await getSellerId(itemId, itemType);
      
      trackEvent({
        event_type: 'wishlist_add',
        product_id: itemType === 'product' ? itemId : undefined,
        seller_id: sellerId || undefined,
        event_data: {
          item_id: itemId,
          item_type: itemType
        }
      });
    } catch (error) {
      // Não quebra o fluxo se analytics falhar
      console.error('❌ Erro ao trackear wishlist_add:', error);
    }
  }, [trackEvent, getSellerId]);

  // Função helper para trackear wishlist_remove (não bloqueia o fluxo)
  const trackWishlistRemove = useCallback(async (itemId: string, itemType: 'product' | 'store') => {
    try {
      const sellerId = await getSellerId(itemId, itemType);
      
      trackEvent({
        event_type: 'wishlist_remove',
        product_id: itemType === 'product' ? itemId : undefined,
        seller_id: sellerId || undefined,
        event_data: {
          item_id: itemId,
          item_type: itemType
        }
      });
    } catch (error) {
      // Não quebra o fluxo se analytics falhar
      console.error('❌ Erro ao trackear wishlist_remove:', error);
    }
  }, [trackEvent, getSellerId]);

  const fetchWishlist = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setWishlist([]);
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('wishlist_items')
        .select('*')
        .eq('user_id', user.id);

      if (error) throw error;
      setWishlist(data || []);
    } catch (error) {
      console.error('Error fetching wishlist:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user, isAuthenticated]);

  useEffect(() => {
    fetchWishlist();
  }, [fetchWishlist]);

  const isFavorited = useCallback((itemId: string) => {
    return wishlist.some(item => item.item_id === itemId);
  }, [wishlist]);

  const toggleFavorite = async (itemId: string, itemType: 'product' | 'store', itemData?: any) => {
    if (!isAuthenticated || !user) {
      setLoginModalOpen(true);
      return;
    }

    const existingItem = wishlist.find(item => item.item_id === itemId);

    try {
      if (existingItem) {
        // Remove
        const { error } = await supabase
          .from('wishlist_items')
          .delete()
          .eq('id', existingItem.id);

        if (error) throw error;
        setWishlist(prev => prev.filter(item => item.id !== existingItem.id));
        
        // Trackear remoção (não bloqueia o fluxo)
        trackWishlistRemove(itemId, itemType);
      } else {
        // Add
        const newItem = {
          user_id: user.id,
          item_id: itemId,
          item_type: itemType,
          item_data: itemData || {}
        };

        const { data, error } = await supabase
          .from('wishlist_items')
          .insert(newItem)
          .select()
          .maybeSingle();

        if (error) throw error;
        if (data) setWishlist(prev => [...prev, data]);
        
        // Trackear adição (não bloqueia o fluxo)
        trackWishlistAdd(itemId, itemType);
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
    }
  };

  return (
    <WishlistContext.Provider value={{
      wishlist,
      isLoading,
      toggleFavorite,
      isFavorited,
      refetch: fetchWishlist
    }}>
      {children}
      <LoginModal
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
      />
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (context === undefined) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
};


