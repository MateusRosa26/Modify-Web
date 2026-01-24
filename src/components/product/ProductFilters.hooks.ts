import { useState, useCallback, useEffect } from 'react';
import { DEFAULT_EXPANDED_SECTIONS, LOCAL_STORAGE_EXPANDED_KEY } from './ProductFilters.constants';

/**
 * Função helper para carregar estado do localStorage
 */
const loadExpandedSectionsFromStorage = (): Set<string> => {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_EXPANDED_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return new Set(parsed);
      }
    }
  } catch (error) {
    console.error('Erro ao carregar seções expandidas do localStorage:', error);
  }
  return DEFAULT_EXPANDED_SECTIONS;
};

/**
 * Hook customizado para gerenciar seções expandidas/colapsadas
 * Inclui persistência no localStorage
 */
export const useExpandedSections = (initialSections: Set<string> = DEFAULT_EXPANDED_SECTIONS) => {
  // Inicializar estado diretamente do localStorage usando função lazy
  const [expandedSections, setExpandedSections] = useState<Set<string>>(() => {
    return loadExpandedSectionsFromStorage();
  });

  // Salvar estado no localStorage quando mudar
  useEffect(() => {
    try {
      localStorage.setItem(
        LOCAL_STORAGE_EXPANDED_KEY,
        JSON.stringify(Array.from(expandedSections))
      );
    } catch (error) {
      console.error('Erro ao salvar seções expandidas no localStorage:', error);
    }
  }, [expandedSections]);

  const toggleSection = useCallback((sectionKey: string) => {
    setExpandedSections(prev => {
      const newSet = new Set(prev);
      if (newSet.has(sectionKey)) {
        newSet.delete(sectionKey);
      } else {
        newSet.add(sectionKey);
      }
      return newSet;
    });
  }, []);

  const isExpanded = useCallback((sectionKey: string) => {
    return expandedSections.has(sectionKey);
  }, [expandedSections]);

  return { expandedSections, toggleSection, isExpanded };
};
