// hooks/size-tables/useSizeTableTemplates.ts
import { useState, useEffect, useCallback } from 'react';
import {
  getSizeTableTemplates
} from '../../lib/size-tables';
import type {
  SizeTableTemplate
} from '../../lib/size-tables';

interface UseSizeTableTemplatesReturn {
  // Dados
  templates: SizeTableTemplate[];
  isLoading: boolean;
  error: string | null;
  
  // Utilitários
  refreshTemplates: () => Promise<void>;
  getTemplatesByType: (type: 'size_color' | 'size_only' | 'color_only' | 'simple') => SizeTableTemplate[];
  getPublicTemplates: () => SizeTableTemplate[];
  searchTemplates: (query: string) => SizeTableTemplate[];
  
  // Filtros
  filterByCategory: (categoryId: string) => void;
  filterBySubcategory: (subcategoryId: string) => void;
  filterByPublic: (publicOnly: boolean) => void;
}

export function useSizeTableTemplates(
  categoryId?: string,
  subcategoryId?: string,
  publicOnly: boolean = true
): UseSizeTableTemplatesReturn {
  const [templates, setTemplates] = useState<SizeTableTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    categoryId,
    subcategoryId,
    publicOnly
  });

  // Buscar templates
  const fetchTemplates = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const templatesData = await getSizeTableTemplates(
        filters.categoryId,
        filters.subcategoryId,
        filters.publicOnly
      );
      
      setTemplates(templatesData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao buscar templates');
    } finally {
      setIsLoading(false);
    }
  }, [filters.categoryId, filters.subcategoryId, filters.publicOnly]);

  // Refresh dos templates
  const refreshTemplates = useCallback(async () => {
    await fetchTemplates();
  }, [fetchTemplates]);

  // Filtrar por categoria
  const filterByCategory = useCallback((newCategoryId: string) => {
    setFilters(prev => ({ ...prev, categoryId: newCategoryId }));
  }, []);

  // Filtrar por subcategoria
  const filterBySubcategory = useCallback((newSubcategoryId: string) => {
    setFilters(prev => ({ ...prev, subcategoryId: newSubcategoryId }));
  }, []);

  // Filtrar por público
  const filterByPublic = useCallback((publicOnly: boolean) => {
    setFilters(prev => ({ ...prev, publicOnly }));
  }, []);

  // Utilitários
  const getTemplatesByType = useCallback((type: 'size_color' | 'size_only' | 'color_only' | 'simple') => {
    return templates.filter(template => template.template_type === type);
  }, [templates]);

  const getPublicTemplates = useCallback(() => {
    return templates.filter(template => template.is_public);
  }, [templates]);

  const searchTemplates = useCallback((query: string) => {
    if (!query.trim()) return templates;
    
    const searchTerm = query.toLowerCase();
    return templates.filter(template =>
      template.name.toLowerCase().includes(searchTerm) ||
      template.description?.toLowerCase().includes(searchTerm)
    );
  }, [templates]);

  // Effect para buscar templates quando filtros mudarem
  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  return {
    templates,
    isLoading,
    error,
    refreshTemplates,
    getTemplatesByType,
    getPublicTemplates,
    searchTemplates,
    filterByCategory,
    filterBySubcategory,
    filterByPublic
  };
}
