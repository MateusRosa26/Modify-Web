import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export interface StoreSection {
  id: string;
  seller_id: string;
  name: string;
  slug: string;
  description: string | null;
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
  description?: string;
  section_type?: 'AUTO' | 'MANUAL' | 'FILTER';
  is_active?: boolean;
  sort_order?: number;
  display_limit?: number;
  filter_criteria?: any;
}

export interface UpdateSectionData {
  name?: string;
  description?: string;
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

      // Processar contagem de produtos
      const sectionsWithCount = await Promise.all(
        (sectionsData || []).map(async (section) => {
          let productCount = 0;

          if (section.section_type === 'AUTO') {
            // Para seções automáticas, contar produtos pela categoria
            // O nome da seção corresponde ao nome da categoria
            const { data: category } = await supabase
              .from('product_categories')
              .select('id')
              .eq('name', section.name)
              .single();

            if (category) {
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
          description: data.description || null,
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

      // Buscar contagem de produtos
      const { count } = await supabase
        .from('seller_store_section_products')
        .select('*', { count: 'exact', head: true })
        .eq('section_id', id);

      return { ...updatedSection, product_count: count || 0 } as StoreSection;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-sections'] });
    },
  });

  // Deletar seção
  const deleteSection = useMutation({
    mutationFn: async (id: string): Promise<void> => {
      // Primeiro deletar produtos da seção
      const { error: productsError } = await supabase
        .from('seller_store_section_products')
        .delete()
        .eq('section_id', id);

      if (productsError) {
        throw new Error(`Erro ao remover produtos da seção: ${productsError.message}`);
      }

      // Depois deletar a seção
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
      return updateSection.mutateAsync({
        id,
        data: { is_active: isActive },
      });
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
    isCreating: createSection.isPending,
    isUpdating: updateSection.isPending,
    isDeleting: deleteSection.isPending,
  };
}

