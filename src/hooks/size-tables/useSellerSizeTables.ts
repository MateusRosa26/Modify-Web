// hooks/size-tables/useSellerSizeTables.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import {
  createCategorySizeTable,
  createSubcategorySizeTable,
  updateCategorySizeTable,
  updateSubcategorySizeTable,
  deleteCategorySizeTable,
  deleteSubcategorySizeTable,
  type SizeData
} from '@lib/size-tables';

export interface UnifiedSizeTable {
  id: string;
  name: string;
  description?: string;
  table_type: 'category' | 'subcategory';
  category_id: string;
  category_name: string;
  subcategory_id?: string;
  subcategory_name?: string;
  gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
  sizes: SizeData[];
  is_active: boolean;
  is_default: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  created_by?: string;
}

export function useSellerSizeTables() {
  const queryClient = useQueryClient();
  const { user } = useAuthSupabase();

  // Buscar seller_profile.id do usuário autenticado
  const { data: sellerProfile } = useQuery({
    queryKey: ['seller-profile', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();
      
      if (error) {
        console.error('Erro ao buscar seller_profile:', error);
        return null;
      }
      
      return data;
    },
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000
  });

  // Buscar todas as tabelas do vendedor (categoria + subcategoria)
  const {
    data: tables,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['seller-size-tables', sellerProfile?.id],
    queryFn: async (): Promise<UnifiedSizeTable[]> => {
      if (!sellerProfile?.id) {
        return [];
      }

      // Buscar tabelas de categoria
      const { data: categoryTables, error: categoryError } = await supabase
        .from('category_size_tables')
        .select(`
          *,
          product_categories!inner(id, name)
        `)
        .eq('created_by', sellerProfile.id)
        .order('created_at', { ascending: false });

      if (categoryError) {
        console.error('Erro ao buscar tabelas de categoria:', categoryError);
      }

      // Buscar tabelas de subcategoria
      const { data: subcategoryTables, error: subcategoryError } = await supabase
        .from('subcategory_size_tables')
        .select(`
          *,
          product_subcategories!inner(id, name, category_id)
        `)
        .eq('created_by', sellerProfile.id)
        .order('created_at', { ascending: false });

      if (subcategoryError) {
        console.error('Erro ao buscar tabelas de subcategoria:', subcategoryError);
      }

      // Buscar categorias para as subcategorias encontradas
      const categoryIds = subcategoryTables
        ?.map((table: any) => table.product_subcategories?.category_id)
        .filter((id: string | undefined): id is string => !!id) || [];
      
      const uniqueCategoryIds = [...new Set(categoryIds)];
      let categoriesMap: Record<string, { id: string; name: string }> = {};
      
      if (uniqueCategoryIds.length > 0) {
        const { data: categories } = await supabase
          .from('product_categories')
          .select('id, name')
          .in('id', uniqueCategoryIds);
        
        if (categories) {
          categories.forEach((cat: any) => {
            categoriesMap[cat.id] = cat;
          });
        }
      }

      // Unificar tabelas
      const unified: UnifiedSizeTable[] = [];

      // Adicionar tabelas de categoria
      if (categoryTables) {
        categoryTables.forEach((table: any) => {
          unified.push({
            id: table.id,
            name: table.name,
            description: table.description,
            table_type: 'category',
            category_id: table.category_id,
            category_name: table.product_categories?.name || 'N/A',
            subcategory_id: undefined,
            subcategory_name: undefined,
            gender: table.gender,
            sizes: table.sizes || [],
            is_active: table.is_active,
            is_default: table.is_default,
            sort_order: table.sort_order,
            created_at: table.created_at,
            updated_at: table.updated_at,
            created_by: table.created_by
          });
        });
      }

      // Adicionar tabelas de subcategoria
      if (subcategoryTables) {
        subcategoryTables.forEach((table: any) => {
          const categoryId = table.product_subcategories?.category_id || '';
          const category = categoriesMap[categoryId];
          
          unified.push({
            id: table.id,
            name: table.name,
            description: table.description,
            table_type: 'subcategory',
            category_id: categoryId,
            category_name: category?.name || 'N/A',
            subcategory_id: table.subcategory_id,
            subcategory_name: table.product_subcategories?.name || 'N/A',
            gender: table.gender,
            sizes: table.sizes || [],
            is_active: table.is_active,
            is_default: table.is_default,
            sort_order: table.sort_order,
            created_at: table.created_at,
            updated_at: table.updated_at,
            created_by: table.created_by
          });
        });
      }

      return unified;
    },
    enabled: !!sellerProfile?.id,
    staleTime: 0, // Sempre considerar dados como stale para permitir refetch imediato
    gcTime: 5 * 60 * 1000, // Manter no cache por 5 minutos
    refetchOnWindowFocus: true, // Refetch quando a janela ganha foco
    refetchOnMount: true // Sempre refetch ao montar
  });

  // Criar tabela de categoria
  const createCategoryTable = useMutation({
    mutationFn: async (data: {
      categoryId: string;
      name: string;
      description?: string;
      sizes: SizeData[];
      gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
      is_default?: boolean;
    }) => {
      if (!sellerProfile?.id) {
        throw new Error('Seller profile não encontrado');
      }

      return await createCategorySizeTable(data.categoryId, {
        ...data,
        created_by: sellerProfile.id
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller-size-tables'] });
      queryClient.invalidateQueries({ queryKey: ['product-size-tables'] });
    }
  });

  // Criar tabela de subcategoria
  const createSubcategoryTable = useMutation({
    mutationFn: async (data: {
      subcategoryId: string;
      name: string;
      description?: string;
      sizes: SizeData[];
      gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
      is_default?: boolean;
    }) => {
      if (!sellerProfile?.id) {
        throw new Error('Seller profile não encontrado');
      }

      return await createSubcategorySizeTable(data.subcategoryId, {
        ...data,
        created_by: sellerProfile.id
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller-size-tables'] });
      queryClient.invalidateQueries({ queryKey: ['product-size-tables'] });
    }
  });

  // Atualizar tabela
  const updateTable = useMutation({
    mutationFn: async (params: {
      id: string;
      tableType: 'category' | 'subcategory';
      updates: Partial<{
        name: string;
        description: string;
        sizes: SizeData[];
        gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
        is_active: boolean;
        is_default: boolean;
        sort_order: number;
      }>;
    }) => {
      if (params.tableType === 'category') {
        return await updateCategorySizeTable(params.id, params.updates);
      } else {
        return await updateSubcategorySizeTable(params.id, params.updates);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller-size-tables'] });
      queryClient.invalidateQueries({ queryKey: ['product-size-tables'] });
    }
  });

  // Deletar tabela
  const deleteTable = useMutation({
    mutationFn: async (params: {
      id: string;
      tableType: 'category' | 'subcategory';
    }) => {
      console.log('🔄 useSellerSizeTables: Iniciando deleção:', params);
      try {
        if (params.tableType === 'category') {
          await deleteCategorySizeTable(params.id);
        } else {
          await deleteSubcategorySizeTable(params.id);
        }
        console.log('✅ useSellerSizeTables: Deleção concluída com sucesso');
      } catch (error) {
        console.error('❌ useSellerSizeTables: Erro na deleção:', error);
        throw error;
      }
    },
    onSuccess: async () => {
      console.log('✅ useSellerSizeTables: Invalidando queries após deleção');
      // Invalidar todas as queries relacionadas
      await queryClient.invalidateQueries({ 
        queryKey: ['seller-size-tables'],
        refetchType: 'active' // Forçar refetch imediato
      });
      await queryClient.invalidateQueries({ 
        queryKey: ['product-size-tables'],
        refetchType: 'active'
      });
      console.log('✅ useSellerSizeTables: Queries invalidadas e refetch forçado');
    },
    onError: (error) => {
      console.error('❌ useSellerSizeTables: Erro na mutation:', error);
    }
  });

  return {
    tables: tables || [],
    isLoading,
    error,
    refetch,
    createCategoryTable,
    createSubcategoryTable,
    updateTable,
    deleteTable,
    sellerProfileId: sellerProfile?.id
  };
}

