// =====================================================
// HOOK: useSizeTableDefaults
// Hook para carregar defaults de tabelas de tamanho
// =====================================================

import { useMemo, useCallback, useState } from 'react';
import type { Gender, SizeTableEditorState, GenderDefaults } from '../../lib/size-tables/types';
import { 
  getDefaults, 
  checkGenderConflict, 
  getBestDefaultForMultipleGenders,
  hasSubcategoryDefaults,
  type GetDefaultsResult
} from '../../lib/size-tables/defaults';

// ============================================
// TIPOS
// ============================================

export interface UseSizeTableDefaultsOptions {
  categoryName?: string;
  subcategoryName?: string;
  genders?: Gender[];
}

export interface GenderConflictInfo {
  hasConflict: boolean;
  conflictingGenders: Gender[];
  defaultsPerGender: Partial<Record<Gender, GenderDefaults>>;
}

// ============================================
// HOOK
// ============================================

export function useSizeTableDefaults(options: UseSizeTableDefaultsOptions = {}) {
  const { categoryName, subcategoryName, genders = [] } = options;
  
  // Estado para armazenar a escolha do usuário em caso de conflito
  const [selectedGenderForDefaults, setSelectedGenderForDefaults] = useState<Gender | null>(null);

  // ============================================
  // VERIFICAR SE SUBCATEGORIA TEM DEFAULTS
  // ============================================

  const subcategoryHasSpecificDefaults = useMemo(() => {
    if (!subcategoryName) return false;
    return hasSubcategoryDefaults(subcategoryName);
  }, [subcategoryName]);

  // ============================================
  // VERIFICAR CONFLITO DE GÊNERO
  // ============================================

  const genderConflict = useMemo((): GenderConflictInfo => {
    if (!categoryName || genders.length <= 1) {
      return {
        hasConflict: false,
        conflictingGenders: [],
        defaultsPerGender: {},
      };
    }

    return checkGenderConflict(categoryName, genders);
  }, [categoryName, genders]);

  // ============================================
  // OBTER DEFAULTS
  // ============================================

  const defaultsResult = useMemo((): GetDefaultsResult | null => {
    if (!categoryName) {
      return null;
    }

    // Se o usuário já escolheu um gênero (após conflito)
    if (selectedGenderForDefaults) {
      return getDefaults({
        categoryName,
        subcategoryName,
        gender: selectedGenderForDefaults,
      });
    }

    // Se só tem um gênero, usa ele
    if (genders.length === 1) {
      return getDefaults({
        categoryName,
        subcategoryName,
        gender: genders[0],
      });
    }

    // Se tem múltiplos gêneros, tenta obter o melhor default
    if (genders.length > 1) {
      return getBestDefaultForMultipleGenders(categoryName, subcategoryName, genders);
    }

    // Fallback para UNISSEX se nenhum gênero especificado
    return getDefaults({
      categoryName,
      subcategoryName,
      gender: 'UNISSEX',
    });
  }, [categoryName, subcategoryName, genders, selectedGenderForDefaults]);

  // ============================================
  // ESTADO DO EDITOR COM DEFAULTS
  // ============================================

  const defaultEditorState = useMemo((): SizeTableEditorState => {
    if (!defaultsResult) {
      return { columns: [], rows: [] };
    }
    return defaultsResult.editorState;
  }, [defaultsResult]);

  // ============================================
  // CALLBACKS
  // ============================================

  /**
   * Seleciona um gênero para usar como base dos defaults
   * (chamado após usuário escolher em caso de conflito)
   */
  const selectGenderForDefaults = useCallback((gender: Gender) => {
    setSelectedGenderForDefaults(gender);
  }, []);

  /**
   * Reseta a seleção de gênero
   */
  const resetGenderSelection = useCallback(() => {
    setSelectedGenderForDefaults(null);
  }, []);

  /**
   * Obtém defaults para um gênero específico
   */
  const getDefaultsForGender = useCallback((gender: Gender): GetDefaultsResult | null => {
    if (!categoryName) return null;
    
    return getDefaults({
      categoryName,
      subcategoryName,
      gender,
    });
  }, [categoryName, subcategoryName]);

  // ============================================
  // FLAGS
  // ============================================

  const needsGenderSelection = useMemo(() => {
    return genderConflict.hasConflict && !selectedGenderForDefaults;
  }, [genderConflict.hasConflict, selectedGenderForDefaults]);

  const hasDefaults = useMemo(() => {
    return defaultsResult?.found ?? false;
  }, [defaultsResult]);

  const defaultsSource = useMemo(() => {
    return defaultsResult?.source ?? 'none';
  }, [defaultsResult]);

  // ============================================
  // RETURN
  // ============================================

  return {
    // Estado
    defaultEditorState,
    defaultsResult,
    
    // Informações sobre conflito
    genderConflict,
    needsGenderSelection,
    selectedGenderForDefaults,
    
    // Informações sobre defaults
    hasDefaults,
    defaultsSource,
    subcategoryHasSpecificDefaults,
    
    // Ações
    selectGenderForDefaults,
    resetGenderSelection,
    getDefaultsForGender,
  };
}

export type UseSizeTableDefaultsReturn = ReturnType<typeof useSizeTableDefaults>;
