import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { resolveProductsColorSwatches } from '@lib/colors';
import type { HomepageProduct } from './use-homepage-products';

interface UseProductSearchOptions {
  searchQuery: string;
  limit?: number;
  enabled?: boolean;
}

export function useProductSearch(options: UseProductSearchOptions) {
  const { searchQuery, limit = 20, enabled = true } = options;

  const { data: products = [], isLoading, error, refetch } = useQuery({
    queryKey: ['product-search', searchQuery, limit],
    queryFn: async (): Promise<HomepageProduct[]> => {
      if (!searchQuery.trim()) {
        return [];
      }

      // Buscar produtos que correspondem à busca
      // Busca em nome, descrição e nome do vendedor
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select(`
          id,
          name,
          description,
          price,
          sale_price,
          status,
          is_featured,
          sales_count,
          views_count,
          favorites_count,
          total_favorites_count,
          slug,
          seller_id,
          category_id,
          subcategory_id,
          color_data,
          gender,
          discount_type,
          discount_value,
          discount_valid_until,
          images:product_images(
            id,
            image,
            alt_text,
            is_primary,
            order
          ),
          seller:seller_profiles(
            id,
            slug,
            brand_name,
            profile_image
          ),
          product_categories!category_id(
            id,
            name,
            slug
          )
        `)
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true)
        .or(`name.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%`)
        .order('sales_count', { ascending: false })
        .order('views_count', { ascending: false })
        .limit(limit);

      if (productsError) {
        throw new Error(`Erro ao buscar produtos: ${productsError.message}`);
      }

      // Também buscar por nome do vendedor
      const { data: sellersData, error: sellersError } = await supabase
        .from('seller_profiles')
        .select('id')
        .ilike('brand_name', `%${searchQuery}%`)
        .eq('is_active', true);

      if (sellersError) {
        console.error('Erro ao buscar vendedores:', sellersError);
      }

      let allProducts: any[] = productsData || [];

      // Se encontrou vendedores, buscar produtos deles
      if (sellersData && sellersData.length > 0) {
        const sellerIds = sellersData.map(s => s.id);
        const { data: sellerProductsData, error: sellerProductsError } = await supabase
          .from('products')
          .select(`
            id,
            name,
            description,
            price,
            sale_price,
            status,
            is_featured,
            sales_count,
            views_count,
            favorites_count,
            slug,
            seller_id,
            category_id,
            subcategory_id,
            color_data,
            gender,
            discount_type,
            discount_value,
            discount_valid_until,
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
            ),
            product_categories!category_id(
              id,
              name,
              slug
            )
          `)
          .eq('status', 'ACTIVE')
          .eq('is_in_stock', true)
          .in('seller_id', sellerIds)
          .order('sales_count', { ascending: false })
          .limit(limit);

        if (!sellerProductsError && sellerProductsData) {
          // Combinar resultados, removendo duplicatas
          const existingIds = new Set(allProducts.map(p => p.id));
          const newProducts = sellerProductsData.filter(p => !existingIds.has(p.id));
          allProducts = [...allProducts, ...newProducts];
        }
      }

      // Buscar por nome de categoria
      const { data: categoriesData } = await supabase
        .from('product_categories')
        .select('id')
        .ilike('name', `%${searchQuery}%`)
        .eq('is_active', true);

      if (categoriesData && categoriesData.length > 0) {
        const catIds = categoriesData.map((c: any) => c.id);
        const { data: catProductsData } = await supabase
          .from('products')
          .select(`
            id, name, description, price, sale_price, status, is_featured,
            sales_count, views_count, favorites_count, total_favorites_count,
            slug, seller_id, category_id, subcategory_id, color_data, gender,
            discount_type, discount_value, discount_valid_until,
            images:product_images(id, image, alt_text, is_primary, order),
            seller:seller_profiles(id, slug, brand_name, profile_image),
            product_categories!category_id(id, name, slug)
          `)
          .eq('status', 'ACTIVE')
          .eq('is_in_stock', true)
          .in('category_id', catIds)
          .order('sales_count', { ascending: false })
          .limit(limit);

        if (catProductsData) {
          const existingIds = new Set(allProducts.map((p: any) => p.id));
          allProducts = [...allProducts, ...catProductsData.filter((p: any) => !existingIds.has(p.id))];
        }
      }

      // Buscar por nome de subcategoria
      const { data: subcategoriesData } = await supabase
        .from('product_subcategories')
        .select('id')
        .ilike('name', `%${searchQuery}%`)
        .eq('is_active', true);

      if (subcategoriesData && subcategoriesData.length > 0) {
        const subIds = subcategoriesData.map((s: any) => s.id);
        const { data: subProductsData } = await supabase
          .from('products')
          .select(`
            id, name, description, price, sale_price, status, is_featured,
            sales_count, views_count, favorites_count, total_favorites_count,
            slug, seller_id, category_id, subcategory_id, color_data, gender,
            discount_type, discount_value, discount_valid_until,
            images:product_images(id, image, alt_text, is_primary, order),
            seller:seller_profiles(id, slug, brand_name, profile_image),
            product_categories!category_id(id, name, slug)
          `)
          .eq('status', 'ACTIVE')
          .eq('is_in_stock', true)
          .in('subcategory_id', subIds)
          .order('sales_count', { ascending: false })
          .limit(limit);

        if (subProductsData) {
          const existingIds = new Set(allProducts.map((p: any) => p.id));
          allProducts = [...allProducts, ...subProductsData.filter((p: any) => !existingIds.has(p.id))];
        }
      }

      // Processar e formatar os dados - normalizar todos os produtos
      const processed = allProducts.map((product: any) => {
        // Normalizar category para product_categories
        let product_categories = product.product_categories;
        if (!product_categories && product.category) {
          product_categories = Array.isArray(product.category) ? product.category : [product.category];
        }
        if (!product_categories) {
          product_categories = [];
        }
        
        // Remover category se existir para evitar confusão
        const { category, ...productWithoutCategory } = product;
        
        return {
          ...productWithoutCategory,
          images: product.images?.sort((a: any, b: any) => {
            if (a.is_primary && !b.is_primary) return -1;
            if (!a.is_primary && b.is_primary) return 1;
            return (a.order || 0) - (b.order || 0);
          }) || [],
          product_categories,
        };
      }) as HomepageProduct[];

      // Resolver color_data (IDs) para color_swatches (nome + hex)
      const swatches = await resolveProductsColorSwatches(processed);
      processed.forEach((product: any, i: number) => {
        product.color_swatches = swatches[i]?.length ? swatches[i] : undefined;
      });

      return processed;
    },
    enabled: enabled && searchQuery.trim().length > 0,
    staleTime: 2 * 60 * 1000, // 2 minutos
    gcTime: 5 * 60 * 1000, // 5 minutos
    refetchOnWindowFocus: false,
  });

  return {
    products,
    isLoading,
    error,
    refetch,
  };
}

