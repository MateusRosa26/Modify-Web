// =====================================================
// HOOK PARA CARREGAR CATEGORIAS DO BANCO
// =====================================================

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface ProductCategory {
  id: string;
  name: string;
  slug: string;
  gender: 'FEMININO' | 'MASCULINO' | 'UNISEX';
  is_active: boolean;
  sort_order: number;
  icon?: string;
  created_at: string;
  updated_at: string;
}

export interface UseProductCategoriesOptions {
  /** Se true, retorna apenas categorias que têm pelo menos 1 produto ativo cadastrado */
  onlyWithProducts?: boolean;
}

export function useProductCategories(
  gender?: string | null,
  options: UseProductCategoriesOptions = {}
) {
  const { onlyWithProducts = false } = options;

  return useQuery({
    queryKey: ['product-categories', gender, onlyWithProducts],
    queryFn: async () => {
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

      const { data: categories, error } = await query;

      if (error) {
        console.error('Erro ao carregar categorias:', error);
        throw error;
      }

      if (!onlyWithProducts || !categories || categories.length === 0) {
        return (categories || []) as ProductCategory[];
      }

      // Buscar IDs de categorias que têm pelo menos 1 produto ativo
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('category_id')
        .eq('status', 'ACTIVE')
        .not('category_id', 'is', null);

      if (productsError) {
        console.error('Erro ao buscar categorias com produtos:', productsError);
        return (categories || []) as ProductCategory[];
      }

      const categoryIdsWithProducts = new Set(
        (productsData || []).map((row: { category_id: string }) => row.category_id).filter(Boolean)
      );

      return (categories.filter((c) => categoryIdsWithProducts.has(c.id)) || []) as ProductCategory[];
    },
    enabled: !!gender,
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
