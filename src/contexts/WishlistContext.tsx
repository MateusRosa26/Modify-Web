import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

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
      // In a real app, maybe show login modal
      alert('Por favor, faça login para favoritar itens.');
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
          .single();

        if (error) throw error;
        if (data) setWishlist(prev => [...prev, data]);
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


