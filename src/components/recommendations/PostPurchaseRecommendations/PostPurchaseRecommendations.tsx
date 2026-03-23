import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useRecommendedProducts } from '@hooks/product/recommended-products';
import { ProductRecommendationStrip } from '../ProductRecommendationStrip/ProductRecommendationStrip';
import s from './PostPurchaseRecommendations.module.css';

interface PostPurchaseRecommendationsProps {
  orderId: string;
}

export const PostPurchaseRecommendations: React.FC<PostPurchaseRecommendationsProps> = ({ orderId }) => {
  // Busca itens do pedido → IDs de produtos → categorias
  const { data: orderMeta } = useQuery({
    queryKey: ['post-purchase-meta', orderId],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data: order } = await supabase
        .from('orders')
        .select('items:order_items(product_id)')
        .eq('id', orderId)
        .single();

      interface OrderItem { product_id: string }
      interface OrderRow { items?: OrderItem[] }
      const productIds: string[] = ((order as OrderRow)?.items?.map((i) => i.product_id)) || [];
      if (!productIds.length) return { categoryIds: [], productIds: [] };

      const { data: products } = await supabase
        .from('products')
        .select('category_id')
        .in('id', productIds);

      const categoryIds = [...new Set(
        (products as Array<{ category_id: string | null }>)
          ?.map((p) => p.category_id)
          .filter((id): id is string => !!id) || []
      )];

      return { categoryIds, productIds };
    },
  });

  const categoryIds = orderMeta?.categoryIds || [];
  const excludeIds = orderMeta?.productIds || [];
  const hasCategories = categoryIds.length > 0;

  const { data: products = [], isLoading } = useRecommendedProducts({
    algorithm: 'post-purchase',
    categoryIds,
    productIds: excludeIds,
    limit: 6,
    enabled: hasCategories,
  });

  if (!isLoading && products.length === 0) return null;

  return (
    <div className={s['post-purchase-recommendations']}>
      <ProductRecommendationStrip
        title="Descubra Mais"
        products={products}
        isLoading={isLoading || !hasCategories}
        skeletonCount={6}
      />
    </div>
  );
};
