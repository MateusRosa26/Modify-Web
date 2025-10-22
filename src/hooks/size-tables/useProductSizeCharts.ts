// hooks/size-tables/useProductSizeCharts.ts
import { useState, useEffect, useCallback } from 'react';
import {
  getProductSizeChart,
  getAvailableSizeTablesForCategory
} from '../../lib/size-tables';
import type {
  CategorySizeTable,
  SubcategorySizeTable
} from '../../lib/size-tables';

interface UseProductSizeChartsReturn {
  // Dados
  categoryTable?: CategorySizeTable;
  subcategoryTable?: SubcategorySizeTable;
  availableTables: {
    categoryTables: CategorySizeTable[];
    subcategoryTables: SubcategorySizeTable[];
  };
  isLoading: boolean;
  error: string | null;
  
  // Ações
  loadProductCharts: (productId: string) => Promise<void>;
  loadAvailableTables: (categoryId: string, gender?: string) => Promise<void>;
  refreshCharts: () => Promise<void>;
  
  // Utilitários
  hasSizeChart: boolean;
  getPrimaryTable: () => CategorySizeTable | SubcategorySizeTable | undefined;
  getTableByType: (type: 'category' | 'subcategory') => CategorySizeTable | SubcategorySizeTable | undefined;
}

export function useProductSizeCharts(productId?: string): UseProductSizeChartsReturn {
  const [categoryTable, setCategoryTable] = useState<CategorySizeTable | undefined>();
  const [subcategoryTable, setSubcategoryTable] = useState<SubcategorySizeTable | undefined>();
  const [availableTables, setAvailableTables] = useState<{
    categoryTables: CategorySizeTable[];
    subcategoryTables: SubcategorySizeTable[];
  }>({
    categoryTables: [],
    subcategoryTables: []
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Carregar tabelas de um produto
  const loadProductCharts = useCallback(async (productId: string) => {
    try {
      setIsLoading(true);
      setError(null);
      
      const charts = await getProductSizeChart(productId);
      
      setCategoryTable(charts.categoryTable);
      setSubcategoryTable(charts.subcategoryTable);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar tabelas do produto');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Carregar tabelas disponíveis para uma categoria
  const loadAvailableTables = useCallback(async (categoryId: string, gender?: string) => {
    try {
      setIsLoading(true);
      setError(null);
      
      const tables = await getAvailableSizeTablesForCategory(categoryId, gender);
      
      setAvailableTables(tables);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar tabelas disponíveis');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Refresh das tabelas
  const refreshCharts = useCallback(async () => {
    if (productId) {
      await loadProductCharts(productId);
    }
  }, [productId, loadProductCharts]);

  // Utilitários
  const hasSizeChart = useCallback(() => {
    return !!(categoryTable || subcategoryTable);
  }, [categoryTable, subcategoryTable]);

  const getPrimaryTable = useCallback(() => {
    // Prioridade: subcategoria > categoria
    return subcategoryTable || categoryTable;
  }, [subcategoryTable, categoryTable]);

  const getTableByType = useCallback((type: 'category' | 'subcategory') => {
    return type === 'category' ? categoryTable : subcategoryTable;
  }, [categoryTable, subcategoryTable]);

  // Effect para carregar tabelas quando productId mudar
  useEffect(() => {
    if (productId) {
      loadProductCharts(productId);
    }
  }, [productId, loadProductCharts]);

  return {
    categoryTable,
    subcategoryTable,
    availableTables,
    isLoading,
    error,
    loadProductCharts,
    loadAvailableTables,
    refreshCharts,
    hasSizeChart: hasSizeChart(),
    getPrimaryTable,
    getTableByType
  };
}
