// =====================================================
// DEFAULTS PARA TABELAS DE TAMANHO - EXPORTAÇÕES
// =====================================================

import type { Gender, SizeTableEditorState, GenderDefaults } from '../types';
import { createEditorStateFromDefaults } from '../utils/converters';
import { getCategoryDefaults, getCategoryDefaultsForGender } from './categories';
import { getSubcategoryDefaults, hasSubcategoryDefaults } from './subcategories';

// Re-exports
export { 
  CATEGORY_DEFAULTS,
  getCategoryDefaults,
  getCategoryDefaultsForGender,
  getAvailableCategories,
  categoryHasGenderDefaults,
} from './categories';

export {
  SUBCATEGORY_DEFAULTS,
  getSubcategoryDefaults,
  hasSubcategoryDefaults,
  getSubcategoriesWithDefaults,
  getAllSubcategoryDefaults,
} from './subcategories';

export * from './values';

// ============================================
// FUNÇÕES PRINCIPAIS PARA OBTER DEFAULTS
// ============================================

export interface GetDefaultsOptions {
  categoryName: string;
  subcategoryName?: string;
  gender: Gender;
}

export interface GetDefaultsResult {
  found: boolean;
  source: 'subcategory' | 'category' | 'none';
  sizes: string[];
  measurements: string[];
  values: Record<string, Record<string, { min?: number; max?: number }>>;
  editorState: SizeTableEditorState;
}

/**
 * Obtém os defaults para uma combinação de categoria/subcategoria/gênero
 * Prioridade: Subcategoria > Categoria > Vazio
 */
export function getDefaults(options: GetDefaultsOptions): GetDefaultsResult {
  const { categoryName, subcategoryName, gender } = options;

  // 1. Tentar subcategoria específica primeiro
  if (subcategoryName && hasSubcategoryDefaults(subcategoryName)) {
    const subcatDefaults = getSubcategoryDefaults(subcategoryName, gender);
    if (subcatDefaults) {
      return {
        found: true,
        source: 'subcategory',
        sizes: subcatDefaults.sizes,
        measurements: subcatDefaults.measurements,
        values: subcatDefaults.values,
        editorState: createEditorStateFromDefaults(
          subcatDefaults.sizes,
          subcatDefaults.measurements,
          subcatDefaults.values
        ),
      };
    }
  }

  // 2. Tentar categoria
  let categoryDefaults = getCategoryDefaultsForGender(categoryName, gender);
  
  // 2.1. Se não encontrou e é UNISEX, tentar fallback para FEMININO ou MASCULINO
  if (!categoryDefaults && gender === 'UNISEX') {
    // Tentar FEMININO primeiro (mais comum)
    categoryDefaults = getCategoryDefaultsForGender(categoryName, 'FEMININO');
    if (!categoryDefaults) {
      // Se não encontrou FEMININO, tentar MASCULINO
      categoryDefaults = getCategoryDefaultsForGender(categoryName, 'MASCULINO');
    }
  }
  
  // 2.2. Se não encontrou e é MASCULINO, tentar fallback para UNISEX
  if (!categoryDefaults && gender === 'MASCULINO') {
    categoryDefaults = getCategoryDefaultsForGender(categoryName, 'UNISEX');
  }
  
  // 2.3. Se não encontrou e é FEMININO, tentar fallback para UNISEX
  if (!categoryDefaults && gender === 'FEMININO') {
    categoryDefaults = getCategoryDefaultsForGender(categoryName, 'UNISEX');
  }
  
  if (categoryDefaults) {
    return {
      found: true,
      source: 'category',
      sizes: categoryDefaults.sizes,
      measurements: categoryDefaults.measurements,
      values: categoryDefaults.values,
      editorState: createEditorStateFromDefaults(
        categoryDefaults.sizes,
        categoryDefaults.measurements,
        categoryDefaults.values
      ),
    };
  }

  // 3. Não encontrou - retorna vazio
  return {
    found: false,
    source: 'none',
    sizes: [],
    measurements: [],
    values: {},
    editorState: { columns: [], rows: [] },
  };
}

/**
 * Verifica se há conflito de gênero para uma categoria
 * (quando os defaults são diferentes para cada gênero)
 */
export function checkGenderConflict(categoryName: string, genders: Gender[]): {
  hasConflict: boolean;
  conflictingGenders: Gender[];
  defaultsPerGender: Partial<Record<Gender, GenderDefaults>>;
} {
  const category = getCategoryDefaults(categoryName);
  
  if (!category) {
    return {
      hasConflict: false,
      conflictingGenders: [],
      defaultsPerGender: {},
    };
  }

  const defaultsPerGender: Partial<Record<Gender, GenderDefaults>> = {};
  const conflictingGenders: Gender[] = [];

  genders.forEach(gender => {
    const defaults = category.genders[gender];
    if (defaults) {
      defaultsPerGender[gender] = defaults;
    }
  });

  // Verificar se há diferenças significativas entre os gêneros
  const gendersWithDefaults = genders.filter(g => defaultsPerGender[g]);
  
  if (gendersWithDefaults.length <= 1) {
    return {
      hasConflict: false,
      conflictingGenders: [],
      defaultsPerGender,
    };
  }

  // Comparar tamanhos entre os gêneros
  const firstGender = gendersWithDefaults[0];
  const firstSizes = defaultsPerGender[firstGender]?.sizes || [];
  
  for (let i = 1; i < gendersWithDefaults.length; i++) {
    const currentGender = gendersWithDefaults[i];
    const currentSizes = defaultsPerGender[currentGender]?.sizes || [];
    
    // Se os tamanhos são diferentes, há conflito
    if (firstSizes.length !== currentSizes.length ||
        !firstSizes.every((s, idx) => s === currentSizes[idx])) {
      conflictingGenders.push(firstGender, currentGender);
    }
  }

  return {
    hasConflict: conflictingGenders.length > 0,
    conflictingGenders: [...new Set(conflictingGenders)],
    defaultsPerGender,
  };
}

/**
 * Obtém o melhor default quando há múltiplos gêneros
 * Se há conflito, retorna null (usuário deve escolher)
 */
export function getBestDefaultForMultipleGenders(
  categoryName: string,
  subcategoryName: string | undefined,
  genders: Gender[]
): GetDefaultsResult | null {
  // Se só tem um gênero, usa o default dele
  if (genders.length === 1) {
    return getDefaults({
      categoryName,
      subcategoryName,
      gender: genders[0],
    });
  }

  // Verificar conflito
  const conflict = checkGenderConflict(categoryName, genders);
  
  if (conflict.hasConflict) {
    return null; // Usuário precisa escolher
  }

  // Sem conflito - usar o primeiro gênero que tiver defaults
  for (const gender of genders) {
    const result = getDefaults({
      categoryName,
      subcategoryName,
      gender,
    });
    if (result.found) {
      return result;
    }
  }

  return {
    found: false,
    source: 'none',
    sizes: [],
    measurements: [],
    values: {},
    editorState: { columns: [], rows: [] },
  };
}
