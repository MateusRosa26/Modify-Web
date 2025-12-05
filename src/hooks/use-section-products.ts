import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

export interface SectionProduct {
  id: string;
  section_id: string;
  product_id: string;
  sort_order: number;
  created_at: string;
  product?: {
    id: string;
    name: string;
    price: number;
    sale_price: number | null;
    status: string;
    product_images?: Array<{
      id: string;
      image: string;
      is_primary: boolean;
    }>;
  };
}

export function useSectionProducts(sectionId: string | null) {
  const queryClient = useQueryClient();

  // Listar produtos de uma seção
  const { data: products = [], isLoading, error, refetch } = useQuery({
    queryKey: ['section-products', sectionId],
    queryFn: async (): Promise<SectionProduct[]> => {
      if (!sectionId) return [];

      // Buscar informações da seção
      const { data: section, error: sectionError } = await supabase
        .from('seller_store_sections')
        .select('section_type, name, seller_id')
        .eq('id', sectionId)
        .single();

      if (sectionError || !section) {
        throw new Error(`Erro ao buscar seção: ${sectionError?.message}`);
      }

      // Se for seção automática, buscar produtos pela categoria
      if (section.section_type === 'AUTO') {
        // Buscar categoria pelo nome da seção
        const { data: category } = await supabase
          .from('product_categories')
          .select('id')
          .eq('name', section.name)
          .single();

        if (!category) {
          return [];
        }

        // Buscar produtos da categoria
        const { data: productsData, error: productsError } = await supabase
          .from('products')
          .select(`
            id,
            name,
            price,
            sale_price,
            status,
            product_images(
              id,
              image,
              is_primary
            )
          `)
          .eq('seller_id', section.seller_id)
          .eq('category_id', category.id)
          .eq('status', 'ACTIVE')
          .order('created_at', { ascending: false });

        if (productsError) {
          throw new Error(`Erro ao buscar produtos: ${productsError.message}`);
        }

        // Transformar em formato SectionProduct
        return (productsData || []).map((product) => ({
          id: `auto-${product.id}`,
          section_id: sectionId,
          product_id: product.id,
          sort_order: 0,
          created_at: new Date().toISOString(),
          product: product as any,
        })) as SectionProduct[];
      } else {
        // Seção manual - buscar da tabela de relacionamento
        const { data, error: productsError } = await supabase
          .from('seller_store_section_products')
          .select(`
            *,
            product:products(
              id,
              name,
              price,
              sale_price,
              status,
              product_images(
                id,
                image,
                is_primary
              )
            )
          `)
          .eq('section_id', sectionId)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: false });

        if (productsError) {
          throw new Error(`Erro ao buscar produtos: ${productsError.message}`);
        }

        return (data || []) as SectionProduct[];
      }
    },
    enabled: !!sectionId,
  });

  // Adicionar produto à seção
  const addProduct = useMutation({
    mutationFn: async ({
      productId,
      sortOrder,
    }: {
      productId: string;
      sortOrder?: number;
    }): Promise<SectionProduct> => {
      if (!sectionId) throw new Error('Seção não especificada');

      // Verificar se produto já está na seção
      const { data: existing } = await supabase
        .from('seller_store_section_products')
        .select('id')
        .eq('section_id', sectionId)
        .eq('product_id', productId)
        .single();

      if (existing) {
        throw new Error('Produto já está nesta seção');
      }

      const { data: newProduct, error } = await supabase
        .from('seller_store_section_products')
        .insert({
          section_id: sectionId,
          product_id: productId,
          sort_order: sortOrder || 0,
        })
        .select(`
          *,
          product:products(
            id,
            name,
            price,
            sale_price,
            status,
            product_images(
              id,
              image,
              is_primary
            )
          )
        `)
        .single();

      if (error) {
        throw new Error(`Erro ao adicionar produto: ${error.message}`);
      }

      return newProduct as SectionProduct;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['section-products', sectionId] });
      queryClient.invalidateQueries({ queryKey: ['store-sections'] });
    },
  });

  // Remover produto da seção
  const removeProduct = useMutation({
    mutationFn: async (productId: string): Promise<void> => {
      if (!sectionId) throw new Error('Seção não especificada');

      const { error } = await supabase
        .from('seller_store_section_products')
        .delete()
        .eq('section_id', sectionId)
        .eq('product_id', productId);

      if (error) {
        throw new Error(`Erro ao remover produto: ${error.message}`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['section-products', sectionId] });
      queryClient.invalidateQueries({ queryKey: ['store-sections'] });
    },
  });

  // Buscar produtos disponíveis para adicionar (produtos do vendedor que não estão na seção)
  const getAvailableProducts = async (sellerId: string) => {
    if (!sectionId) return [];

    // Buscar IDs dos produtos já na seção
    const { data: sectionProducts } = await supabase
      .from('seller_store_section_products')
      .select('product_id')
      .eq('section_id', sectionId);

    const excludedIds = (sectionProducts || []).map((p) => p.product_id);

    // Buscar todos os produtos do vendedor
    const { data: allProducts, error } = await supabase
      .from('products')
      .select(`
        id,
        name,
        price,
        sale_price,
        status,
        product_images(
          id,
          image,
          is_primary
        )
      `)
      .eq('seller_id', sellerId)
      .eq('status', 'ACTIVE')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Erro ao buscar produtos disponíveis: ${error.message}`);
    }

    // Filtrar produtos que não estão na seção
    if (excludedIds.length === 0) {
      return allProducts || [];
    }

    return (allProducts || []).filter((product) => !excludedIds.includes(product.id));
  };

  return {
    products,
    isLoading,
    error,
    refetch,
    addProduct: addProduct.mutateAsync,
    removeProduct: removeProduct.mutateAsync,
    getAvailableProducts,
    isAdding: addProduct.isPending,
    isRemoving: removeProduct.isPending,
  };
}

