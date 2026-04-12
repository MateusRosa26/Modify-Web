import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useWishlist } from '@contexts/WishlistContext';

/**
 * Retorna a quantidade de itens da wishlist que são "ativos":
 * - Produtos: status ACTIVE e is_in_stock (alinhado ao que a WishlistPage exibe).
 * - Lojas: seller_profiles existentes.
 * Evita contador inflado por produtos deletados/desativados.
 */
export function useWishlistActiveCount(): number {
  const { wishlist } = useWishlist();

  const productIds = useMemo(
    () => wishlist.filter((i) => i.item_type === 'product').map((i) => i.item_id),
    [wishlist]
  );
  const storeIds = useMemo(
    () => wishlist.filter((i) => i.item_type === 'store').map((i) => i.item_id),
    [wishlist]
  );

  const { data: activeCount = 0 } = useQuery({
    queryKey: ['wishlist-active-count', productIds, storeIds],
    queryFn: async () => {
      let count = 0;

      if (productIds.length > 0) {
        const { count: productCount, error: productError } = await supabase
          .from('products')
          .select('id', { count: 'exact', head: true })
          .in('id', productIds)
          .eq('status', 'ACTIVE')
          .eq('is_in_stock', true);

        if (!productError) count += productCount ?? 0;
      }

      if (storeIds.length > 0) {
        const { count: storeCount, error: storeError } = await supabase
          .from('seller_profiles')
          .select('id', { count: 'exact', head: true })
          .in('id', storeIds);

        if (!storeError) count += storeCount ?? 0;
      }

      return count;
    },
    enabled: productIds.length > 0 || storeIds.length > 0,
  });

  return activeCount;
}
