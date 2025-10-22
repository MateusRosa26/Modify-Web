// hooks/size-tables/useCategorySizeTables.ts
import { useState, useCallback } from 'react';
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
  getTableById: (id: string) => CategorySizeTable | undefined;
  getTablesByCategory: (categoryId: string) => CategorySizeTable[];
  getInactiveTables: () => CategorySizeTable[];
  toggleTableStatus: (id: string) => Promise<void>;
  duplicateTable: (id: string) => Promise<CategorySizeTable>;
  exportTable: (id: string) => string;
  importTable: (file: File) => Promise<CategorySizeTable>;
  validateTable: (table: CategorySizeTable) => { isValid: boolean; errors: string[] };
  getTableStats: () => { total: number; active: number; inactive: number; byGender: Record<string, number> };
  sortTables: (field: keyof CategorySizeTable, direction?: 'asc' | 'desc') => void;
  paginateTables: (page: number, limit: number) => void;
  getTableHistory: (id: string) => CategorySizeTable[];
  restoreTable: (id: string) => Promise<void>;
  archiveTable: (id: string) => Promise<void>;
  getArchivedTables: () => CategorySizeTable[];
  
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

  // Funções auxiliares que estavam faltando
  const getTableById = useCallback((id: string) => {
    return categorySizeTables.find(table => table.id === id);
  }, [categorySizeTables]);

  const getTablesByCategory = useCallback((categoryId: string) => {
    return categorySizeTables.filter(table => table.category_id === categoryId);
  }, [categorySizeTables]);

  const getInactiveTables = useCallback(() => {
    return categorySizeTables.filter(table => !table.is_active);
  }, [categorySizeTables]);

  const toggleTableStatus = useCallback(async (id: string) => {
    const table = getTableById(id);
    if (table) {
      await updateTable(id, { is_active: !table.is_active });
    }
  }, [getTableById, updateTable]);

  const duplicateTable = useCallback(async (id: string) => {
    const table = getTableById(id);
    if (table) {
      await createTable({
        categoryId: table.category_id,
        name: `${table.name} (Cópia)`,
        description: table.description,
        sizes: table.sizes,
        gender: table.gender,
        is_default: false
      });
    }
  }, [getTableById, createTable]);

  const exportTable = useCallback((id: string) => {
    const table = getTableById(id);
    if (table) {
      const dataStr = JSON.stringify(table, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `tabela-${table.name}.json`;
      link.click();
      URL.revokeObjectURL(url);
    }
  }, [getTableById]);

  const importTable = useCallback(async (file: File) => {
    const text = await file.text();
    const data = JSON.parse(text);
    await createTable(data);
  }, [createTable]);

  const validateTable = useCallback((table: CategorySizeTable) => {
    const errors: string[] = [];
    if (!table.name) errors.push('Nome é obrigatório');
    if (!table.category_id) errors.push('Categoria é obrigatória');
    if (!table.sizes || table.sizes.length === 0) errors.push('Pelo menos um tamanho é obrigatório');
    return { isValid: errors.length === 0, errors };
  }, []);

  const getTableStats = useCallback(() => {
    return {
      total: categorySizeTables.length,
      active: categorySizeTables.filter(t => t.is_active).length,
      inactive: categorySizeTables.filter(t => !t.is_active).length,
      byGender: {
        MASCULINO: categorySizeTables.filter(t => t.gender === 'MASCULINO').length,
        FEMININO: categorySizeTables.filter(t => t.gender === 'FEMININO').length,
        UNISEX: categorySizeTables.filter(t => t.gender === 'UNISEX').length
      }
    };
  }, [categorySizeTables]);

  const sortTables = useCallback((field: keyof CategorySizeTable, direction: 'asc' | 'desc' = 'asc') => {
    return [...categorySizeTables].sort((a, b) => {
      const aVal = a[field];
      const bVal = b[field];
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return direction === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return direction === 'asc' ? aVal - bVal : bVal - aVal;
      }
      return 0;
    });
  }, [categorySizeTables]);

  const paginateTables = useCallback((page: number, limit: number) => {
    const start = (page - 1) * limit;
    const end = start + limit;
    return categorySizeTables.slice(start, end);
  }, [categorySizeTables]);

  const getTableHistory = useCallback((_id: string) => {
    // Implementação básica - em produção seria uma consulta ao banco
    return [];
  }, []);

  const restoreTable = useCallback(async (id: string) => {
    await updateTable(id, { is_active: true });
  }, [updateTable]);

  const archiveTable = useCallback(async (id: string) => {
    await updateTable(id, { is_active: false });
  }, [updateTable]);

  const getArchivedTables = useCallback(() => {
    return getInactiveTables();
  }, [getInactiveTables]);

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
    filterByActive,
    getTableById,
    getTablesByCategory,
    getInactiveTables,
    toggleTableStatus,
    duplicateTable,
    exportTable,
    importTable,
    validateTable,
    getTableStats,
    sortTables,
    paginateTables,
    getTableHistory,
    restoreTable,
    archiveTable,
    getArchivedTables
  };
}
