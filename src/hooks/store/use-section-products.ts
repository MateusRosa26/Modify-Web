import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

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

      // SEMPRE verificar primeiro se há produtos na tabela de relacionamento
      // Isso garante que produtos adicionados manualmente sempre apareçam,
      // independente do tipo da seção (AUTO ou MANUAL)
      const { data: manualOrderProducts, error: manualError } = await supabase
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

      // Log para debug
      if (manualError) {
        console.error('Erro ao buscar produtos da tabela de relacionamento:', manualError);
      }

      // Se houver produtos na tabela de relacionamento, SEMPRE usar eles
      // Isso garante que produtos adicionados/reordenados manualmente sempre apareçam
      if (manualOrderProducts && manualOrderProducts.length > 0) {
        // Filtrar produtos que não existem mais ou que estão null
        const validProducts = manualOrderProducts.filter(
          (item: any) => item && item.product !== null && item.product !== undefined
        ) as SectionProduct[];
        
        // Log para diagnóstico
        if (validProducts.length !== manualOrderProducts.length) {
          console.warn(
            `Seção ${sectionId}: ${manualOrderProducts.length - validProducts.length} produtos removidos (produto deletado ou inválido)`
          );
        }
        
        return validProducts;
      }

      // Se não houver produtos na tabela de relacionamento e for seção AUTO,
      // buscar produtos pela categoria (comportamento padrão de seções automáticas)
      if (section.section_type === 'AUTO') {
        const { data: categories, error: categoryError } = await supabase
          .from('product_categories')
          .select('id')
          .eq('name', section.name);

        if (categoryError) {
          console.warn(`Erro ao buscar categoria "${section.name}":`, categoryError);
          return [];
        }

        if (!categories || categories.length === 0) {
          // Não há categoria com esse nome, retornar vazio
          return [];
        }

        const category = categories[0]; // Pegar a primeira categoria encontrada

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
      }

      // Seção MANUAL sem produtos na tabela - retornar vazio
      return [];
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

  // Atualizar ordem dos produtos na seção
  const updateProductOrder = useMutation({
    mutationFn: async (productIds: string[]): Promise<void> => {
      if (!sectionId) throw new Error('Seção não especificada');

      // Buscar informações da seção para verificar se é AUTO ou MANUAL
      const { data: section, error: sectionError } = await supabase
        .from('seller_store_sections')
        .select('section_type, name, seller_id')
        .eq('id', sectionId)
        .single();

      if (sectionError || !section) {
        throw new Error(`Erro ao buscar seção: ${sectionError?.message}`);
      }

      // Se for seção automática, precisamos criar registros na tabela de relacionamento
      if (section.section_type === 'AUTO') {
        // Verificar quais produtos já têm registro na tabela
        const { data: existingProducts } = await supabase
          .from('seller_store_section_products')
          .select('product_id')
          .eq('section_id', sectionId)
          .in('product_id', productIds);

        const existingIds = (existingProducts || []).map((p) => p.product_id);
        const missingIds = productIds.filter((id) => !existingIds.includes(id));

        // Criar registros para produtos que não têm ainda
        if (missingIds.length > 0) {
          const newRecords = missingIds.map((productId, index) => ({
            section_id: sectionId,
            product_id: productId,
            sort_order: existingIds.length + index,
          }));

          const { error: insertError } = await supabase
            .from('seller_store_section_products')
            .insert(newRecords);

          if (insertError) {
            throw new Error(`Erro ao criar registros de ordenação: ${insertError.message}`);
          }
        }
      }

      // Validar que todos os produtos pertencem à seção
      const { data: sectionProducts } = await supabase
        .from('seller_store_section_products')
        .select('id, product_id')
        .eq('section_id', sectionId)
        .in('product_id', productIds);

      if (!sectionProducts || sectionProducts.length !== productIds.length) {
        throw new Error('Alguns produtos não foram encontrados na seção');
      }

      // Criar mapa de product_id para id da tabela de relacionamento
      const productIdToRelationId = new Map(
        sectionProducts.map((sp) => [sp.product_id, sp.id])
      );

      // Atualizar sort_order de cada produto baseado na posição no array
      const updates = productIds.map((productId, index) => {
        const relationId = productIdToRelationId.get(productId);
        if (!relationId) {
          throw new Error(`Produto ${productId} não encontrado na seção`);
        }
        return {
          id: relationId,
          sort_order: index,
        };
      });

      // Atualizar em lote usando Promise.all para garantir atomicidade
      const updatePromises = updates.map((update) =>
        supabase
          .from('seller_store_section_products')
          .update({ sort_order: update.sort_order })
          .eq('id', update.id)
      );

      const results = await Promise.all(updatePromises);

      // Verificar se alguma atualização falhou
      const errors = results.filter((result) => result.error);
      if (errors.length > 0) {
        throw new Error(`Erro ao atualizar ordem dos produtos: ${errors[0].error?.message}`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['section-products', sectionId] });
      queryClient.invalidateQueries({ queryKey: ['store-sections'] });
    },
  });

  // Mover produto de uma seção para outra
  const moveProductToSection = useMutation({
    mutationFn: async ({
      productId,
      fromSectionId,
      toSectionId,
    }: {
      productId: string;
      fromSectionId: string;
      toSectionId: string;
    }): Promise<void> => {
      if (!fromSectionId || !toSectionId) {
        throw new Error('Seções de origem e destino devem ser especificadas');
      }

      if (fromSectionId === toSectionId) {
        throw new Error('A seção de origem e destino não podem ser a mesma');
      }

      // Buscar informações da seção destino
      const { data: toSection, error: toSectionError } = await supabase
        .from('seller_store_sections')
        .select('section_type, seller_id')
        .eq('id', toSectionId)
        .single();

      if (toSectionError || !toSection) {
        throw new Error(`Erro ao buscar seção destino: ${toSectionError?.message}`);
      }

      // Verificar se produto já está na seção destino
      const { data: existingProducts, error: checkError } = await supabase
        .from('seller_store_section_products')
        .select('id')
        .eq('section_id', toSectionId)
        .eq('product_id', productId);

      if (checkError && checkError.code !== 'PGRST116') {
        throw new Error(`Erro ao verificar produto: ${checkError.message}`);
      }

      if (existingProducts && existingProducts.length > 0) {
        throw new Error('Este produto já está na seção de destino');
      }

      // Buscar o maior sort_order da seção destino para adicionar no final
      const { data: lastProduct } = await supabase
        .from('seller_store_section_products')
        .select('sort_order')
        .eq('section_id', toSectionId)
        .order('sort_order', { ascending: false })
        .limit(1)
        .single();

      const newSortOrder = lastProduct ? lastProduct.sort_order + 1 : 0;

      // Se for seção AUTO, criar registro na tabela de relacionamento
      if (toSection.section_type === 'AUTO') {
        // Verificar se já existe registro (caso tenha sido reordenado antes)
        const { data: existingAutoRecord } = await supabase
          .from('seller_store_section_products')
          .select('id')
          .eq('section_id', toSectionId)
          .eq('product_id', productId)
          .single();

        if (!existingAutoRecord) {
          // Criar registro para seção AUTO
          const { error: insertError } = await supabase
            .from('seller_store_section_products')
            .insert({
              section_id: toSectionId,
              product_id: productId,
              sort_order: newSortOrder,
            });

          if (insertError) {
            throw new Error(`Erro ao adicionar produto na seção: ${insertError.message}`);
          }
        } else {
          // Atualizar sort_order se já existir
          const { error: updateError } = await supabase
            .from('seller_store_section_products')
            .update({ sort_order: newSortOrder })
            .eq('id', existingAutoRecord.id);

          if (updateError) {
            throw new Error(`Erro ao atualizar produto na seção: ${updateError.message}`);
          }
        }
      } else {
        // Seção MANUAL - adicionar produto
        const { error: insertError } = await supabase
          .from('seller_store_section_products')
          .insert({
            section_id: toSectionId,
            product_id: productId,
            sort_order: newSortOrder,
          });

        if (insertError) {
          throw new Error(`Erro ao adicionar produto na seção: ${insertError.message}`);
        }
      }

      // Remover produto da seção origem (apenas se for seção MANUAL)
      // Para seções AUTO, não removemos pois os produtos são baseados na categoria
      const { data: fromSection } = await supabase
        .from('seller_store_sections')
        .select('section_type')
        .eq('id', fromSectionId)
        .single();

      if (fromSection?.section_type === 'MANUAL') {
        const { error: deleteError } = await supabase
          .from('seller_store_section_products')
          .delete()
          .eq('section_id', fromSectionId)
          .eq('product_id', productId);

        if (deleteError) {
          // Não falhar se não conseguir remover (pode ser que não exista)
          console.warn('Aviso: Não foi possível remover produto da seção origem:', deleteError);
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['section-products'] });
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
    updateProductOrder: updateProductOrder.mutateAsync,
    moveProductToSection: moveProductToSection.mutateAsync,
    getAvailableProducts,
    isAdding: addProduct.isPending,
    isRemoving: removeProduct.isPending,
    isReordering: updateProductOrder.isPending,
    isMoving: moveProductToSection.isPending,
  };
}

