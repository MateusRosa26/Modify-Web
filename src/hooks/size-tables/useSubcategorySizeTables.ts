// hooks/size-tables/useSubcategorySizeTables.ts
import { useState, useEffect, useCallback } from 'react';
import {
  getSubcategorySizeTables,
  createSubcategorySizeTable,
  updateSubcategorySizeTable,
  deleteSubcategorySizeTable
} from '../../lib/size-tables';
import type {
  SubcategorySizeTable,
  SizeData
} from '../../lib/size-tables';

interface UseSubcategorySizeTablesReturn {
  // Dados
  subcategorySizeTables: SubcategorySizeTable[];
  isLoading: boolean;
  error: string | null;
  
  // Ações CRUD
  createTable: (data: {
    subcategoryId: string;
    name: string;
    description?: string;
    sizes: SizeData[];
    gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
    is_default?: boolean;
    created_by?: string;
  }) => Promise<SubcategorySizeTable>;
  updateTable: (id: string, updates: Partial<{
    name: string;
    description: string;
    sizes: SizeData[];
    gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
    is_active: boolean;
    is_default: boolean;
    sort_order: number;
  }>) => Promise<SubcategorySizeTable>;
  deleteTable: (id: string) => Promise<void>;
  
  // Utilitários
  refreshTables: () => Promise<void>;
  getTablesByGender: (gender: 'MASCULINO' | 'FEMININO' | 'UNISEX') => SubcategorySizeTable[];
  getActiveTables: () => SubcategorySizeTable[];
  getDefaultTable: () => SubcategorySizeTable | undefined;
  searchTables: (query: string) => SubcategorySizeTable[];
  
  // Filtros
  filterBySubcategory: (subcategoryId: string) => void;
  filterByGender: (gender: 'MASCULINO' | 'FEMININO' | 'UNISEX') => void;
  filterByActive: (activeOnly: boolean) => void;
}

export function useSubcategorySizeTables(
  subcategoryId?: string,
  gender?: string,
  activeOnly: boolean = true
): UseSubcategorySizeTablesReturn {
  const [subcategorySizeTables, setSubcategorySizeTables] = useState<SubcategorySizeTable[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    subcategoryId,
    gender,
    activeOnly
  });

  // Buscar tabelas
  const fetchTables = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const tables = await getSubcategorySizeTables(
        filters.subcategoryId,
        filters.gender,
        filters.activeOnly
      );
      
      setSubcategorySizeTables(tables);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao buscar tabelas de subcategoria');
    } finally {
      setIsLoading(false);
    }
  }, [filters.subcategoryId, filters.gender, filters.activeOnly]);

  // Criar nova tabela
  const createTable = useCallback(async (data: {
    subcategoryId: string;
    name: string;
    description?: string;
    sizes: SizeData[];
    gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
    is_default?: boolean;
    created_by?: string;
  }) => {
    try {
      const newTable = await createSubcategorySizeTable(data.subcategoryId, data);
      
      // Atualizar lista local
      setSubcategorySizeTables(prev => [newTable, ...prev]);
      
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
      const updatedTable = await updateSubcategorySizeTable(id, updates);
      
      // Atualizar lista local
      setSubcategorySizeTables(prev =>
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
      await deleteSubcategorySizeTable(id);
      
      // Remover da lista local
      setSubcategorySizeTables(prev => prev.filter(table => table.id !== id));
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : 'Erro ao deletar tabela');
    }
  }, []);

  // Refresh das tabelas
  const refreshTables = useCallback(async () => {
    await fetchTables();
  }, [fetchTables]);

  // Filtrar por subcategoria
  const filterBySubcategory = useCallback((newSubcategoryId: string) => {
    setFilters(prev => ({ ...prev, subcategoryId: newSubcategoryId }));
  }, []);

  // Filtrar por gênero
  const filterByGender = useCallback((newGender: 'MASCULINO' | 'FEMININO' | 'UNISEX') => {
    setFilters(prev => ({ ...prev, gender: newGender }));
  }, []);

  // Filtrar por ativo
  const filterByActive = useCallback((activeOnly: boolean) => {
    setFilters(prev => ({ ...prev, activeOnly }));
  }, []);

  // Utilitários
  const getTablesByGender = useCallback((gender: 'MASCULINO' | 'FEMININO' | 'UNISEX') => {
    return subcategorySizeTables.filter(table => table.gender === gender);
  }, [subcategorySizeTables]);

  const getActiveTables = useCallback(() => {
    return subcategorySizeTables.filter(table => table.is_active);
  }, [subcategorySizeTables]);

  const getDefaultTable = useCallback(() => {
    return subcategorySizeTables.find(table => table.is_default);
  }, [subcategorySizeTables]);

  const searchTables = useCallback((query: string) => {
    if (!query.trim()) return subcategorySizeTables;
    
    const searchTerm = query.toLowerCase();
    return subcategorySizeTables.filter(table =>
      table.name.toLowerCase().includes(searchTerm) ||
      table.description?.toLowerCase().includes(searchTerm)
    );
  }, [subcategorySizeTables]);

  // Effect para buscar tabelas quando filtros mudarem
  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  return {
    subcategorySizeTables,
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
    filterBySubcategory,
    filterByGender,
    filterByActive
  };
}
