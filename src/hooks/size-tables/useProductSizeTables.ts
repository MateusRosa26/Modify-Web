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
      // categoryId e gender são obrigatórios; subcategoryId é opcional
      if (!categoryId || !gender) {
        return {
          subcategoryTables: [],
          categoryTables: [],
          hasTables: false
        };
      }

      console.log('🔍 Buscando tabelas de tamanho:', { subcategoryId, categoryId, gender, sellerId });

      // Tabelas UNISEX servem para produtos de qualquer gênero — sempre incluir junto
      // com as do gênero específico, ordenando o match exato primeiro.
      const genderFilter = gender === 'UNISEX' ? ['UNISEX'] : [gender, 'UNISEX'];

      // 1. Buscar tabelas da subcategoria (prioridade) — só se subcategoryId existir
      let subcategoryData: any[] | null = null;
      if (subcategoryId) {
        let subcategoryQuery = supabase
          .from('subcategory_size_tables')
          .select('*')
          .eq('subcategory_id', subcategoryId)
          .in('gender', genderFilter)
          .eq('is_active', true);

        // Filtrar no SQL: apenas tabelas padrão (created_by is null) OU tabelas do vendedor
        if (sellerId) {
          subcategoryQuery = subcategoryQuery.or(`created_by.is.null,created_by.eq.${sellerId}`);
        } else {
          subcategoryQuery = subcategoryQuery.is('created_by', null);
        }

        const { data, error: subcategoryError } = await subcategoryQuery
          .order('created_at', { ascending: false });

        if (subcategoryError) {
          console.error('Erro ao buscar tabelas da subcategoria:', subcategoryError);
        }
        subcategoryData = data;
      }

      // 2. Buscar tabelas da categoria (fallback)
      let categoryQuery = supabase
        .from('category_size_tables')
        .select('*')
        .eq('category_id', categoryId)
        .in('gender', genderFilter)
        .eq('is_active', true);

      // Filtrar no SQL: apenas tabelas padrão (created_by is null) OU tabelas do vendedor
      if (sellerId) {
        categoryQuery = categoryQuery.or(`created_by.is.null,created_by.eq.${sellerId}`);
      } else {
        categoryQuery = categoryQuery.is('created_by', null);
      }

      const { data: categoryData, error: categoryError } = await categoryQuery
        .order('created_at', { ascending: false });

      if (categoryError) {
        console.error('Erro ao buscar tabelas da categoria:', categoryError);
      }

      // Gênero exato primeiro, UNISEX depois — preserva o auto-select do SizeStep
      // apontando para o match mais específico quando existir.
      const byGenderPriority = (a: { gender: string }, b: { gender: string }) => {
        if (a.gender === b.gender) return 0;
        if (a.gender === gender) return -1;
        if (b.gender === gender) return 1;
        return 0;
      };

      // 3. Processar tabelas da subcategoria (já filtradas no SQL)
      const subcategoryTables: SizeTable[] = (subcategoryData || []).slice().sort(byGenderPriority).map(table => ({
        id: table.id,
        name: table.name,
        description: table.description,
        gender: table.gender,
        sizes: table.sizes || [],
        is_custom: !!table.created_by,
        created_by: table.created_by
      }));

      // 4. Processar tabelas da categoria (já filtradas no SQL)
      const categoryTables: SizeTable[] = (categoryData || []).slice().sort(byGenderPriority).map(table => ({
        id: table.id,
        name: table.name,
        description: table.description,
        gender: table.gender,
        sizes: table.sizes || [],
        is_custom: !!table.created_by,
        created_by: table.created_by
      }));

      // Filtro já aplicado no SQL, não precisa filtrar novamente
      const hasTables = subcategoryTables.length > 0 || categoryTables.length > 0;

      console.log('🔍 Resultado da busca:', {
        subcategoryTables: subcategoryTables.length,
        categoryTables: categoryTables.length,
        hasTables
      });

      return {
        subcategoryTables,
        categoryTables,
        hasTables
      };
    },
    // Habilitar a query quando categoryId e gender estiverem disponíveis
    // subcategoryId é opcional (algumas categorias não possuem subcategorias)
    enabled: !!(categoryId && gender),
    staleTime: 5 * 60 * 1000, // 5 minutos
  });
}

