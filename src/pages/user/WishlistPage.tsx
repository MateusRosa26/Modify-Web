import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useWishlist } from '@contexts/WishlistContext';
import { buildProductUrl, buildStoreUrl, genderToSlug } from '@utils/url';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import { StoreCard } from '@components/marketplace/Cards/StoreCard';
import s from './WishlistPage.module.css';

const WishlistPage: React.FC = () => {
  const { wishlist, isLoading: wishlistLoading } = useWishlist();
  const [activeTab, setActiveTab] = useState<'product' | 'store'>('product');
  const navigate = useNavigate();

  // Filtrar itens por tipo
  const filteredItems = wishlist.filter(item => item.item_type === activeTab);

  // Extrair IDs dos produtos da wishlist
  const productIds = useMemo(() => {
    return filteredItems
      .filter(item => item.item_type === 'product')
      .map(item => item.item_id);
  }, [filteredItems]);

  // Buscar dados atualizados dos produtos
  const { data: updatedProducts = [], isLoading: productsLoading } = useQuery({
    queryKey: ['wishlist-products', productIds],
    queryFn: async () => {
      if (productIds.length === 0) return [];

      const { data, error } = await supabase
        .from('products')
        .select(`
          id,
          name,
          price,
          sale_price,
          status,
          is_in_stock,
          slug,
          short_id,
          gender,
          discount_type,
          discount_value,
          discount_valid_until,
          categories:category_id(slug, gender),
          subcategories:product_subcategories!subcategory_id(slug),
          images:product_images(
            id,
            image,
            alt_text,
            is_primary,
            order
          ),
          seller:seller_profiles(
            id,
            brand_name,
            profile_image
          )
        `)
        .in('id', productIds);

      if (error) {
        console.error('Error fetching wishlist products:', error);
        return [];
      }

      // Filtrar apenas produtos ativos e em estoque e ordenar imagens
      return (data || [])
        .filter((product: any) => product.status === 'ACTIVE' && product.is_in_stock)
        .map((product: any) => {
          // Ordenar imagens: is_primary primeiro, depois por order
          if (product.images && Array.isArray(product.images)) {
            product.images.sort((a: any, b: any) => {
              if (a.is_primary && !b.is_primary) return -1;
              if (!a.is_primary && b.is_primary) return 1;
              return (a.order || 0) - (b.order || 0);
            });
          }
          return product;
        });
    },
    enabled: activeTab === 'product' && productIds.length > 0,
  });

  // Extrair IDs das lojas da wishlist
  const storeIds = useMemo(() => {
    return filteredItems
      .filter(item => item.item_type === 'store')
      .map(item => item.item_id);
  }, [filteredItems]);

  // Buscar dados atualizados das lojas
  const { data: updatedStores = [], isLoading: storesLoading } = useQuery({
    queryKey: ['wishlist-stores', storeIds],
    queryFn: async () => {
      if (storeIds.length === 0) return [];

      const { data, error } = await supabase
        .from('seller_profiles')
        .select('*')
        .in('id', storeIds);

      if (error) {
        console.error('Error fetching wishlist stores:', error);
        return [];
      }

      return data || [];
    },
    enabled: activeTab === 'store' && storeIds.length > 0,
  });

  const isLoading = wishlistLoading || productsLoading || storesLoading;

  const handleProductClick = (product: any) => {
    const url = buildProductUrl(
      (product as any)?.gender ? genderToSlug((product as any).gender) : 'moda-feminina',
      (product as any)?.categories?.slug || 'categoria',
      (product as any)?.subcategories?.slug || 'subcategoria',
      product.slug ?? product.id,
      (product as any)?.short_id ?? ''
    );
    navigate(url);
  };

  const handleStoreClick = (store: any) => {
    navigate(buildStoreUrl((store as any).slug ?? store.id));
  };

  return (
    <div className={s['wishlist-page']}>
      <div className={s['wishlist-container']}>
        <div className={s['wishlist-header']}>
          <h1>Minha Lista de Desejos</h1>

          <div className={s['wishlist-toggle-container']}>
              <div className={s['wishlist-toggle']} role="tablist" aria-label="Ver produtos ou lojas">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'product'}
                  aria-controls="wishlist-products-panel"
                  id="wishlist-tab-product"
                  className={`${s['wishlist-toggle-btn']} ${activeTab === 'product' ? s.active : ''}`}
                  onClick={() => setActiveTab('product')}
                >
                  Produtos
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'store'}
                  aria-controls="wishlist-stores-panel"
                  id="wishlist-tab-store"
                  className={`${s['wishlist-toggle-btn']} ${activeTab === 'store' ? s.active : ''}`}
                  onClick={() => setActiveTab('store')}
                >
                  Lojas
                </button>
              </div>
            </div>
        </div>

        {isLoading ? (
            <div className={s['wishlist-loading']}>Carregando seus favoritos...</div>
          ) : (activeTab === 'product' && updatedProducts.length === 0) || (activeTab === 'store' && updatedStores.length === 0) ? (
            <div className={s['wishlist-empty']}>
              <div className={s['empty-icon']}>❤️</div>
              <h2>
                {filteredItems.length === 0
                  ? 'Sua lista está vazia'
                  : activeTab === 'product'
                    ? 'Nenhum produto ativo na sua lista'
                    : 'Nenhuma loja disponível na sua lista'}
              </h2>
              <p>
                {filteredItems.length === 0
                  ? `Você ainda não favoritou nenhum ${activeTab === 'product' ? 'produto' : 'loja'}. Explore o marketplace e clique no coração para salvar seus itens favoritos!`
                  : activeTab === 'product'
                    ? 'Alguns produtos da sua lista podem ter sido desativados ou estão fora de estoque.'
                    : 'Algumas lojas da sua lista podem não estar mais disponíveis.'}
              </p>
              <a href="/" className={s['explore-btn']}>Explorar Marketplace</a>
            </div>
          ) : (
            <div className={`${s['wishlist-grid']} ${activeTab === 'product' ? s['products-grid'] : s['stores-grid']}`}>
              {activeTab === 'product' ? (
                updatedProducts.map(product => (
                  <div key={product.id} className={s['wishlist-item-wrapper']}>
                    <ProductCard
                      product={product}
                      onClick={() => handleProductClick(product)}
                    />
                  </div>
                ))
              ) : (
                updatedStores.map(store => (
                  <div key={store.id} className={s['wishlist-item-wrapper']}>
                    <StoreCard
                      store={store}
                      onClick={() => handleStoreClick(store)}
                    />
                  </div>
                ))
              )}
            </div>
          )}
      </div>
    </div>
  );
};

export default WishlistPage;
