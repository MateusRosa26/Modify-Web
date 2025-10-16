import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

export interface SizeTable {
  id: string;
  name: string;
  description?: string;
  gender: string;
  sizes: any[];
  is_custom: boolean;
  created_by?: string;
}

export interface SizeTablesResponse {
  subcategoryTables: SizeTable[];
  categoryTables: SizeTable[];
  hasTables: boolean;
}

export function useProductSizeTables(
  subcategoryId: string | null,
  categoryId: string | null,
  gender: string | null,
  sellerId?: string
) {
  return useQuery({
    queryKey: ['product-size-tables', subcategoryId, categoryId, gender, sellerId],
    queryFn: async (): Promise<SizeTablesResponse> => {
      if (!subcategoryId || !categoryId || !gender) {
        return {
          subcategoryTables: [],
          categoryTables: [],
          hasTables: false
        };
      }

      console.log('🔍 Buscando tabelas de tamanho:', { subcategoryId, categoryId, gender, sellerId });

      // 1. Buscar tabelas da subcategoria (prioridade)
      const { data: subcategoryData, error: subcategoryError } = await supabase
        .from('subcategory_size_tables')
        .select('*')
        .eq('subcategory_id', subcategoryId)
        .eq('gender', gender)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (subcategoryError) {
        console.error('Erro ao buscar tabelas da subcategoria:', subcategoryError);
      }

      // 2. Buscar tabelas da categoria (fallback)
      const { data: categoryData, error: categoryError } = await supabase
        .from('category_size_tables')
        .select('*')
        .eq('category_id', categoryId)
        .eq('gender', gender)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (categoryError) {
        console.error('Erro ao buscar tabelas da categoria:', categoryError);
      }

      // 3. Processar tabelas da subcategoria
      const subcategoryTables: SizeTable[] = (subcategoryData || []).map(table => ({
        id: table.id,
        name: table.name,
        description: table.description,
        gender: table.gender,
        sizes: table.sizes || [],
        is_custom: !!table.created_by,
        created_by: table.created_by
      }));

      // 4. Processar tabelas da categoria
      const categoryTables: SizeTable[] = (categoryData || []).map(table => ({
        id: table.id,
        name: table.name,
        description: table.description,
        gender: table.gender,
        sizes: table.sizes || [],
        is_custom: !!table.created_by,
        created_by: table.created_by
      }));

      // 5. Filtrar tabelas customizadas do vendedor (se fornecido)
      const filteredSubcategoryTables = sellerId 
        ? subcategoryTables.filter(table => !table.created_by || table.created_by === sellerId)
        : subcategoryTables.filter(table => !table.created_by);

      const filteredCategoryTables = sellerId
        ? categoryTables.filter(table => !table.created_by || table.created_by === sellerId)
        : categoryTables.filter(table => !table.created_by);

      const hasTables = filteredSubcategoryTables.length > 0 || filteredCategoryTables.length > 0;

      console.log('🔍 Resultado da busca:', {
        subcategoryTables: filteredSubcategoryTables.length,
        categoryTables: filteredCategoryTables.length,
        hasTables
      });

      return {
        subcategoryTables: filteredSubcategoryTables,
        categoryTables: filteredCategoryTables,
        hasTables
      };
    },
    enabled: !!(subcategoryId && categoryId && gender),
    staleTime: 5 * 60 * 1000, // 5 minutos
  });
}

