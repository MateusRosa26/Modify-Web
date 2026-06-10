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
    // gender NÃO entra na queryKey: a lista de tabelas é independente do sexo marcado
    // no produto. Assim, alternar gênero não refaz a query nem faz a tabela/tamanhos
    // selecionados sumirem da tela. O filtro por gênero é feito na exibição (SizeStep).
    queryKey: ['product-size-tables', subcategoryId, categoryId, sellerId],
    queryFn: async (): Promise<SizeTablesResponse> => {
      // categoryId é obrigatório; subcategoryId é opcional
      if (!categoryId) {
        return {
          subcategoryTables: [],
          categoryTables: [],
          hasTables: false
        };
      }

      console.log('🔍 Buscando tabelas de tamanho:', { subcategoryId, categoryId, gender, sellerId });

      // 1. Buscar tabelas da subcategoria (prioridade) — só se subcategoryId existir
      // Buscamos todos os gêneros; o filtro de exibição fica a cargo do SizeStep.
      let subcategoryData: any[] | null = null;
      if (subcategoryId) {
        let subcategoryQuery = supabase
          .from('subcategory_size_tables')
          .select('*')
          .eq('subcategory_id', subcategoryId)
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

      // Gênero principal primeiro — preserva o auto-select do SizeStep apontando para
      // o match mais específico quando existir. Sem gender informado, mantém a ordem.
      const byGenderPriority = (a: { gender: string }, b: { gender: string }) => {
        if (!gender || a.gender === b.gender) return 0;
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
    // Habilitar a query quando categoryId estiver disponível
    // subcategoryId e gender são opcionais (o gênero só afeta ordenação/exibição)
    enabled: !!categoryId,
    staleTime: 5 * 60 * 1000, // 5 minutos
  });
}

