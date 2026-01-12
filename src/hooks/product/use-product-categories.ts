// =====================================================
// HOOK PARA CARREGAR CATEGORIAS DO BANCO
// =====================================================

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface ProductCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  gender: 'FEMININO' | 'MASCULINO' | 'UNISEX';
  is_active: boolean;
  sort_order: number;
  icon?: string;
  created_at: string;
  updated_at: string;
}

export function useProductCategories(gender?: string | null) {
  return useQuery({
    queryKey: ['product-categories', gender],
    queryFn: async () => {
      console.log('🔍 Carregando categorias para gênero:', gender);
      
      if (!gender) {
        console.warn('⚠️ useProductCategories - gender não está definido');
        return [];
      }
      
      let query = supabase
        .from('product_categories')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      // Filtrar por gênero:
      // - FEMININO: categorias FEMININO + UNISEX
      // - MASCULINO: apenas UNISEX (não existem categorias específicas masculinas)
      // - UNISEX: apenas UNISEX
      if (gender === 'FEMININO') {
        query = query.or(`gender.eq.FEMININO,gender.eq.UNISEX`);
      } else if (gender === 'MASCULINO') {
        query = query.eq('gender', 'UNISEX');
      } else if (gender === 'UNISEX') {
        query = query.eq('gender', 'UNISEX');
      }

      const { data, error } = await query;

      console.log('🔍 Resultado da query:', { data, error, gender });

      if (error) {
        console.error('Erro ao carregar categorias:', error);
        throw error;
      }

      return data as ProductCategory[];
    },
    enabled: !!gender, // Só executar a query se o gender estiver definido
    staleTime: 5 * 60 * 1000, // 5 minutos
  });
}

export function useProductSubcategories(categoryId?: string) {
  return useQuery({
    queryKey: ['product-subcategories', categoryId],
    queryFn: async () => {
      if (!categoryId) return [];

      const { data, error } = await supabase
        .from('product_subcategories')
        .select('*')
        .eq('category_id', categoryId)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error) {
        console.error('Erro ao carregar subcategorias:', error);
        throw error;
      }

      return data || [];
    },
    enabled: !!categoryId,
    staleTime: 5 * 60 * 1000, // 5 minutos
  });
}
