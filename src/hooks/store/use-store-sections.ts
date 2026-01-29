import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { ensureAutoSectionsFromProductCategories } from './ensure-auto-sections';

export interface StoreSection {
  id: string;
  seller_id: string;
  name: string;
  slug: string;
  section_type: 'AUTO' | 'MANUAL' | 'FILTER';
  is_active: boolean;
  sort_order: number;
  display_limit: number | null;
  filter_criteria: any | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  product_count?: number;
}

export interface CreateSectionData {
  name: string;
  section_type?: 'AUTO' | 'MANUAL' | 'FILTER';
  is_active?: boolean;
  sort_order?: number;
  display_limit?: number;
  filter_criteria?: any;
}

export interface UpdateSectionData {
  name?: string;
  is_active?: boolean;
  sort_order?: number;
  display_limit?: number;
  filter_criteria?: any;
}

export function useStoreSections() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Buscar seller_id do usuário
  const getSellerId = async (): Promise<string> => {
    if (!user) throw new Error('Usuário não autenticado');

    const { data: sellerProfile, error } = await supabase
      .from('seller_profiles')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (error || !sellerProfile) {
      throw new Error('Perfil de vendedor não encontrado');
    }

    return sellerProfile.id;
  };

  // Listar todas as seções do vendedor
  const { data: sections = [], isLoading, error, refetch } = useQuery({
    queryKey: ['store-sections', user?.id],
    queryFn: async (): Promise<StoreSection[]> => {
      if (!user) throw new Error('Usuário não autenticado');

      const sellerId = await getSellerId();

      // Buscar seções
      const { data: sectionsData, error: sectionsError } = await supabase
        .from('seller_store_sections')
        .select('*')
        .eq('seller_id', sellerId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (sectionsError) {
        throw new Error(`Erro ao buscar seções: ${sectionsError.message}`);
      }

      // Se não há seções, criar automaticamente a partir das categorias dos produtos
      let dataToUse = sectionsData;
      if (!dataToUse || dataToUse.length === 0) {
        await ensureAutoSectionsFromProductCategories(sellerId, user.id);
        const retry = await supabase
          .from('seller_store_sections')
          .select('*')
          .eq('seller_id', sellerId)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: false });
        if (!retry.error && retry.data?.length) {
          dataToUse = retry.data;
        }
      }

      // Processar contagem de produtos
      const sectionsWithCount = await Promise.all(
        (dataToUse || []).map(async (section) => {
          let productCount = 0;

          if (section.section_type === 'AUTO') {
            // Para seções automáticas, contar produtos pela categoria
            // O nome da seção corresponde ao nome da categoria
            const { data: categories } = await supabase
              .from('product_categories')
              .select('id')
              .eq('name', section.name);

            if (categories && categories.length > 0) {
              const category = categories[0];
              const { count } = await supabase
                .from('products')
                .select('*', { count: 'exact', head: true })
                .eq('seller_id', sellerId)
                .eq('category_id', category.id)
                .eq('status', 'ACTIVE');

              productCount = count || 0;
            }
          } else {
            // Para seções manuais, contar produtos na tabela de relacionamento
            const { count } = await supabase
              .from('seller_store_section_products')
              .select('*', { count: 'exact', head: true })
              .eq('section_id', section.id);

            productCount = count || 0;
          }

          return {
            ...section,
            product_count: productCount,
          };
        })
      );

      return sectionsWithCount as StoreSection[];
    },
    enabled: !!user,
  });

  // Criar nova seção
  const createSection = useMutation({
    mutationFn: async (data: CreateSectionData): Promise<StoreSection> => {
      if (!user) throw new Error('Usuário não autenticado');

      const sellerId = await getSellerId();

      // Gerar slug a partir do nome
      const slug = data.name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

      const { data: newSection, error } = await supabase
        .from('seller_store_sections')
        .insert({
          seller_id: sellerId,
          name: data.name,
          slug: slug,
          section_type: data.section_type || 'MANUAL',
          is_active: data.is_active !== undefined ? data.is_active : true,
          sort_order: data.sort_order || 0,
          display_limit: data.display_limit || null,
          filter_criteria: data.filter_criteria || null,
          created_by: user.id,
        })
        .select()
        .single();

      if (error) {
        throw new Error(`Erro ao criar seção: ${error.message}`);
      }

      return { ...newSection, product_count: 0 } as StoreSection;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-sections'] });
    },
  });

  // Atualizar seção
  const updateSection = useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: UpdateSectionData;
    }): Promise<StoreSection> => {
      const sellerId = await getSellerId();
      
      const { data: updatedSection, error } = await supabase
        .from('seller_store_sections')
        .update({
          ...data,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        throw new Error(`Erro ao atualizar seção: ${error.message}`);
      }

      // Buscar contagem de produtos baseado no tipo da seção
      let productCount = 0;
      const sectionType = updatedSection.section_type;

      if (sectionType === 'AUTO') {
        // Para seções automáticas, primeiro verificar se há ordenação manual
        // (produtos já foram adicionados/reordenados manualmente)
        const { count: manualCount } = await supabase
          .from('seller_store_section_products')
          .select('*', { count: 'exact', head: true })
          .eq('section_id', id);

        if (manualCount && manualCount > 0) {
          // Se houver produtos com ordenação manual, usar essa contagem
          productCount = manualCount;
        } else {
          // Se não houver ordenação manual, contar produtos pela categoria
          const sectionName = data.name || updatedSection.name;
          const { data: categories, error: categoryError } = await supabase
            .from('product_categories')
            .select('id')
            .eq('name', sectionName);

          if (!categoryError && categories && categories.length > 0) {
            const category = categories[0];
            const { count } = await supabase
              .from('products')
              .select('*', { count: 'exact', head: true })
              .eq('seller_id', sellerId)
              .eq('category_id', category.id)
              .eq('status', 'ACTIVE');

            productCount = count || 0;
          }
        }
      } else {
        // Para seções manuais, contar produtos na tabela de relacionamento
        const { count } = await supabase
          .from('seller_store_section_products')
          .select('*', { count: 'exact', head: true })
          .eq('section_id', id);

        productCount = count || 0;
      }

      return { ...updatedSection, product_count: productCount } as StoreSection;
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ['store-sections'] });
      // Invalidar também a query de produtos da seção para garantir que os produtos sejam recarregados
      await queryClient.invalidateQueries({ queryKey: ['section-products', data.id] });
      // Se is_active foi alterado, forçar refetch imediato da loja pública usando o seller_id específico
      if (data.is_active !== undefined) {
        await queryClient.refetchQueries({ 
          queryKey: ['public-store-sections', data.seller_id],
          exact: false 
        });
      }
    },
  });

  // Deletar seção
  const deleteSection = useMutation({
    mutationFn: async (id: string): Promise<void> => {
      if (!user) throw new Error('Usuário não autenticado');

      const sellerId = await getSellerId();

      // Buscar informações da seção
      const { data: section, error: sectionError } = await supabase
        .from('seller_store_sections')
        .select('id, section_type, name, seller_id')
        .eq('id', id)
        .single();

      if (sectionError || !section) {
        throw new Error(`Erro ao buscar seção: ${sectionError?.message}`);
      }

      // Verificar se a seção pertence ao vendedor
      if (section.seller_id !== sellerId) {
        throw new Error('Esta seção não pertence a este vendedor');
      }

      // Verificar se a seção está vazia
      let productCount = 0;

      if (section.section_type === 'AUTO') {
        // Para seções automáticas, verificar se há registros na tabela de relacionamento
        // (se foi reordenada manualmente) ou contar produtos da categoria
        const { count: manualCount } = await supabase
          .from('seller_store_section_products')
          .select('*', { count: 'exact', head: true })
          .eq('section_id', id);

        if (manualCount && manualCount > 0) {
          productCount = manualCount;
        } else {
          // Se não houver ordenação manual, contar produtos da categoria
          const { data: category } = await supabase
            .from('product_categories')
            .select('id')
            .eq('name', section.name)
            .single();

          if (category) {
            const { count: categoryCount } = await supabase
              .from('products')
              .select('*', { count: 'exact', head: true })
              .eq('seller_id', sellerId)
              .eq('category_id', category.id)
              .eq('status', 'ACTIVE');

            productCount = categoryCount || 0;
          }
        }
      } else {
        // Para seções manuais, contar produtos na tabela de relacionamento
        const { count } = await supabase
          .from('seller_store_section_products')
          .select('*', { count: 'exact', head: true })
          .eq('section_id', id);

        productCount = count || 0;
      }

      // Se houver produtos, bloquear exclusão
      if (productCount > 0) {
        throw new Error(
          `Não é possível excluir esta seção pois ela contém ${productCount} ${productCount === 1 ? 'produto' : 'produtos'}. Remova todos os produtos antes de excluir a seção.`
        );
      }

      // Se estiver vazia, deletar produtos da seção (se houver registros) e depois a seção
      const { error: productsError } = await supabase
        .from('seller_store_section_products')
        .delete()
        .eq('section_id', id);

      if (productsError) {
        throw new Error(`Erro ao remover produtos da seção: ${productsError.message}`);
      }

      // Deletar a seção
      const { error } = await supabase
        .from('seller_store_sections')
        .delete()
        .eq('id', id);

      if (error) {
        throw new Error(`Erro ao deletar seção: ${error.message}`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-sections'] });
    },
  });

  // Toggle visibilidade (is_active)
  const toggleSectionVisibility = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }): Promise<StoreSection> => {
      const result = await updateSection.mutateAsync({
        id,
        data: { is_active: isActive },
      });
      return result;
    },
    onSuccess: async (data) => {
      // Invalidar e forçar refetch das queries do painel do vendedor
      await queryClient.invalidateQueries({ queryKey: ['store-sections'] });
      // Remover o cache e forçar refetch imediato das queries da loja pública
      // usando o seller_id da seção para garantir que invalidamos a query correta
      queryClient.removeQueries({ 
        queryKey: ['public-store-sections', data.seller_id],
        exact: false 
      });
      // Forçar refetch imediato (ignora staleTime)
      await queryClient.refetchQueries({ 
        queryKey: ['public-store-sections', data.seller_id],
        exact: false 
      });
    },
  });

  // Atualizar ordem das seções
  const updateSectionsOrder = useMutation({
    mutationFn: async (sectionIds: string[]): Promise<void> => {
      if (!user) throw new Error('Usuário não autenticado');

      const sellerId = await getSellerId();

      // Validar que todas as seções pertencem ao mesmo vendedor
      const { data: sectionsData, error: validationError } = await supabase
        .from('seller_store_sections')
        .select('id, seller_id')
        .in('id', sectionIds);

      if (validationError) {
        throw new Error(`Erro ao validar seções: ${validationError.message}`);
      }

      // Verificar se todas as seções pertencem ao vendedor
      const invalidSections = sectionsData?.filter((s) => s.seller_id !== sellerId);
      if (invalidSections && invalidSections.length > 0) {
        throw new Error('Algumas seções não pertencem a este vendedor');
      }

      // Verificar se todos os IDs foram encontrados
      if (!sectionsData || sectionsData.length !== sectionIds.length) {
        throw new Error('Algumas seções não foram encontradas');
      }

      // Atualizar sort_order de cada seção baseado na posição no array
      const updates = sectionIds.map((id, index) => ({
        id,
        sort_order: index,
      }));

      // Atualizar em lote usando Promise.all para garantir atomicidade
      const updatePromises = updates.map((update) =>
        supabase
          .from('seller_store_sections')
          .update({
            sort_order: update.sort_order,
            updated_at: new Date().toISOString(),
          })
          .eq('id', update.id)
      );

      const results = await Promise.all(updatePromises);

      // Verificar se alguma atualização falhou
      const errors = results.filter((result) => result.error);
      if (errors.length > 0) {
        throw new Error(`Erro ao atualizar ordem das seções: ${errors[0].error?.message}`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-sections'] });
    },
  });

  return {
    sections,
    isLoading,
    error,
    refetch,
    createSection: createSection.mutateAsync,
    updateSection: updateSection.mutateAsync,
    deleteSection: deleteSection.mutateAsync,
    toggleSectionVisibility: toggleSectionVisibility.mutateAsync,
    updateSectionsOrder: updateSectionsOrder.mutateAsync,
    isCreating: createSection.isPending,
    isUpdating: updateSection.isPending,
    isDeleting: deleteSection.isPending,
    isReordering: updateSectionsOrder.isPending,
  };
}

