// hooks/size-tables/useCategorySizeTables.ts
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  getCategorySizeTables,
  createCategorySizeTable,
  updateCategorySizeTable,
  deleteCategorySizeTable
} from '../../lib/size-tables';
import type {
  CategorySizeTable,
  SizeData
} from '../../lib/size-tables';

interface UseCategorySizeTablesReturn {
  // Dados
  categorySizeTables: CategorySizeTable[];
  isLoading: boolean;
  error: string | null;
  
  // Ações CRUD
  createTable: (data: {
    categoryId: string;
    name: string;
    description?: string;
    sizes: SizeData[];
    gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
    is_default?: boolean;
    created_by?: string;
  }) => Promise<CategorySizeTable>;
  updateTable: (id: string, updates: Partial<{
    name: string;
    description: string;
    sizes: SizeData[];
    gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
    is_active: boolean;
    is_default: boolean;
    sort_order: number;
  }>) => Promise<CategorySizeTable>;
  deleteTable: (id: string) => Promise<void>;
  
  // Utilitários
  refreshTables: () => Promise<void>;
  getTablesByGender: (gender: 'MASCULINO' | 'FEMININO' | 'UNISEX') => CategorySizeTable[];
  getActiveTables: () => CategorySizeTable[];
  getDefaultTable: () => CategorySizeTable | undefined;
  searchTables: (query: string) => CategorySizeTable[];
  
  // Filtros
  filterByCategory: (categoryId: string) => void;
  filterByGender: (gender: 'MASCULINO' | 'FEMININO' | 'UNISEX') => void;
  filterByActive: (activeOnly: boolean) => void;
}

export function useCategorySizeTables(
  categoryId?: string,
  gender?: string,
  activeOnly: boolean = true
): UseCategorySizeTablesReturn {
  const [categorySizeTables, setCategorySizeTables] = useState<CategorySizeTable[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    categoryId,
    gender,
    activeOnly
  });

  // Buscar tabelas
  const fetchTables = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const tables = await getCategorySizeTables(
        filters.categoryId,
        filters.gender,
        filters.activeOnly
      );
      
      setCategorySizeTables(tables);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao buscar tabelas de categoria');
    } finally {
      setIsLoading(false);
    }
  }, [filters.categoryId, filters.gender, filters.activeOnly]);

  // Criar nova tabela
  const createTable = useCallback(async (data: {
    categoryId: string;
    name: string;
    description?: string;
    sizes: SizeData[];
    gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
    is_default?: boolean;
    created_by?: string;
  }) => {
    try {
      const newTable = await createCategorySizeTable(data.categoryId, data);
      
      // Atualizar lista local
      setCategorySizeTables(prev => [newTable, ...prev]);
      
      return newTable;
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Erro ao criar tabela');
    }
  }, []);

  // Atualizar tabela
  const updateTable = useCallback(async (
    id: string,
    updates: Partial<{
      name: string;
      description: string;
      sizes: SizeData[];
      gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
      is_active: boolean;
      is_default: boolean;
      sort_order: number;
    }>
  ) => {
    try {
      const updatedTable = await updateCategorySizeTable(id, updates);
      
      // Atualizar lista local
      setCategorySizeTables(prev =>
        prev.map(table => table.id === id ? updatedTable : table)
      );
      
      return updatedTable;
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Erro ao atualizar tabela');
    }
  }, []);

  // Deletar tabela
  const deleteTable = useCallback(async (id: string) => {
    try {
      await deleteCategorySizeTable(id);
      
      // Remover da lista local
      setCategorySizeTables(prev => prev.filter(table => table.id !== id));
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Erro ao deletar tabela');
    }
  }, []);

  // Refresh das tabelas
  const refreshTables = useCallback(async () => {
    await fetchTables();
  }, [fetchTables]);

  // Filtrar por categoria
  const filterByCategory = useCallback((newCategoryId: string) => {
    setFilters(prev => ({ ...prev, categoryId: newCategoryId }));
  }, []);

  // Filtrar por gênero
  const filterByGender = useCallback((newGender: 'MASCULINO' | 'FEMININO' | 'UNISEX') => {
    setFilters(prev => ({ ...prev, gender: newGender }));
  }, []);

  // Filtrar por ativo
  const filterByActive = useCallback((activeOnly: boolean) => {
    setFilters(prev => ({ ...prev, activeOnly }));
  }, []);

  // Utilitários - Memoizados para performance
  const getTablesByGender = useCallback((gender: 'MASCULINO' | 'FEMININO' | 'UNISEX') => {
    return categorySizeTables.filter(table => table.gender === gender);
  }, [categorySizeTables]);

  const getActiveTables = useCallback(() => {
    return categorySizeTables.filter(table => table.is_active);
  }, [categorySizeTables]);

  const getDefaultTable = useCallback(() => {
    return categorySizeTables.find(table => table.is_default);
  }, [categorySizeTables]);

  const searchTables = useCallback((query: string) => {
    if (!query.trim()) return categorySizeTables;
    
    const searchTerm = query.toLowerCase();
    return categorySizeTables.filter(table =>
      table.name.toLowerCase().includes(searchTerm) ||
      table.description?.toLowerCase().includes(searchTerm)
    );
  }, [categorySizeTables]);

  return {
    categorySizeTables,
    isLoading,
    error,
    refetch,
    filters,
    setFilters,
    clearFilters,
    getTableById,
    getTablesByCategory,
    getTablesByGender,
    getActiveTables,
    getInactiveTables,
    createTable,
    updateTable,
    deleteTable,
    toggleTableStatus,
    duplicateTable,
    exportTable,
    importTable,
    validateTable,
    getTableStats,
    searchTables,
    sortTables,
    paginateTables,
    getTableHistory,
    restoreTable,
    archiveTable,
    getArchivedTables,
  };

  // Effect para buscar tabelas quando filtros mudarem
  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  return {
    categorySizeTables,
    isLoading,
    error,
    createTable,
    updateTable,
    deleteTable,
    refreshTables,
    getTablesByGender,
    getActiveTables,
    getDefaultTable,
    searchTables,
    filterByCategory,
    filterByGender,
    filterByActive
  };
}
