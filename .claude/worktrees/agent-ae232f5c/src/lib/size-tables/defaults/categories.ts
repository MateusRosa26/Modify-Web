// =====================================================
// CONFIGURAÇÃO DE DEFAULTS POR CATEGORIA
// =====================================================

import type { CategoryDefaultConfig, Gender } from '../types';
import { SIZE_PRESETS, MEASUREMENT_PRESETS } from '../constants';

// Helper to convert readonly arrays to mutable arrays
const toMutable = <T>(arr: readonly T[]): T[] => [...arr];
import { 
  CAMISETAS_TOPS_MASC,
  CAMISETAS_TOPS_FEM,
  CASACOS_JAQUETAS_MASC,
  CASACOS_JAQUETAS_FEM,
  CALCAS_MASC,
  CALCAS_FEM,
  SHORTS_BERMUDAS_MASC,
  SHORTS_BERMUDAS_FEM,
  SAIAS_FEM,
  SAIAS_UNISSEX,
  VESTIDOS_FEM,
  VESTIDOS_UNISSEX,
  MACACOES_MASC,
  MACACOES_FEM,
  CALCADOS_UNISSEX,
  PRAIA_FEM,
  INTIMA_HOMEWEAR_MASC,
  INTIMA_HOMEWEAR_FEM,
} from './values';

// ============================================
// DEFAULTS POR CATEGORIA
// ============================================

export const CATEGORY_DEFAULTS: CategoryDefaultConfig[] = [
  // Camisetas e Tops
  {
    categoryName: 'Camisetas e Tops',
    genders: {
      MASCULINO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITH_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.UPPER_BODY),
        values: CAMISETAS_TOPS_MASC,
      },
      UNISEX: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITH_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.UPPER_BODY),
        values: CAMISETAS_TOPS_MASC,
      },
      FEMININO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(['Busto', 'Comprimento', 'Ombro a Ombro'] as const),
        values: CAMISETAS_TOPS_FEM,
      },
    },
  },

  // Casacos & Jaquetas (também aceita "Casacos e Jaquetas")
  {
    categoryName: 'Casacos & Jaquetas',
    genders: {
      MASCULINO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITH_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.UPPER_BODY),
        values: CASACOS_JAQUETAS_MASC,
      },
      UNISEX: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITH_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.UPPER_BODY),
        values: CASACOS_JAQUETAS_MASC,
      },
      FEMININO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITH_XG),
        measurements: toMutable(['Busto', 'Comprimento', 'Ombro a Ombro'] as const),
        values: CASACOS_JAQUETAS_FEM,
      },
    },
  },

  // Calças
  {
    categoryName: 'Calças',
    genders: {
      MASCULINO: {
        sizes: toMutable(SIZE_PRESETS.BR_PANTS_MALE),
        measurements: toMutable(MEASUREMENT_PRESETS.LOWER_BODY),
        values: CALCAS_MASC,
      },
      UNISEX: {
        sizes: toMutable(SIZE_PRESETS.BR_PANTS_MALE),
        measurements: toMutable(MEASUREMENT_PRESETS.LOWER_BODY),
        values: CALCAS_MASC,
      },
      FEMININO: {
        sizes: toMutable(SIZE_PRESETS.BR_PANTS_FEMALE),
        measurements: toMutable(MEASUREMENT_PRESETS.LOWER_BODY),
        values: CALCAS_FEM,
      },
    },
  },

  // Shorts e Bermudas
  {
    categoryName: 'Shorts e Bermudas',
    genders: {
      MASCULINO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITH_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.LOWER_BODY),
        values: SHORTS_BERMUDAS_MASC,
      },
      UNISEX: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITH_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.LOWER_BODY),
        values: SHORTS_BERMUDAS_MASC,
      },
      FEMININO: {
        sizes: toMutable(SIZE_PRESETS.BR_PANTS_FEMALE),
        measurements: toMutable(MEASUREMENT_PRESETS.LOWER_BODY),
        values: SHORTS_BERMUDAS_FEM,
      },
    },
  },

  // Saias
  {
    categoryName: 'Saias',
    genders: {
      FEMININO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.SKIRTS),
        values: SAIAS_FEM,
      },
      UNISEX: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.SKIRTS),
        values: SAIAS_UNISSEX,
      },
    },
  },

  // Vestidos
  {
    categoryName: 'Vestidos',
    genders: {
      FEMININO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.FULL_BODY),
        values: VESTIDOS_FEM,
      },
      UNISEX: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.FULL_BODY_UNISEX),
        values: VESTIDOS_UNISSEX,
      },
    },
  },

  // Macacões
  {
    categoryName: 'Macacões',
    genders: {
      MASCULINO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.FULL_BODY),
        values: MACACOES_MASC,
      },
      UNISEX: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.FULL_BODY),
        values: MACACOES_MASC, // Usa valores masculinos como padrão para unissex
      },
      FEMININO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.FULL_BODY),
        values: MACACOES_FEM,
      },
    },
  },

  // Calçados
  {
    categoryName: 'Calçados',
    genders: {
      MASCULINO: {
        sizes: toMutable(SIZE_PRESETS.BR_SHOES),
        measurements: toMutable(MEASUREMENT_PRESETS.FOOTWEAR),
        values: CALCADOS_UNISSEX,
      },
      FEMININO: {
        sizes: toMutable(SIZE_PRESETS.BR_SHOES),
        measurements: toMutable(MEASUREMENT_PRESETS.FOOTWEAR),
        values: CALCADOS_UNISSEX,
      },
      UNISEX: {
        sizes: toMutable(SIZE_PRESETS.BR_SHOES),
        measurements: toMutable(MEASUREMENT_PRESETS.FOOTWEAR),
        values: CALCADOS_UNISSEX,
      },
    },
  },

  // Praia
  {
    categoryName: 'Praia',
    genders: {
      FEMININO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.FULL_BODY),
        values: PRAIA_FEM,
      },
      UNISEX: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.FULL_BODY),
        values: PRAIA_FEM, // Usa valores femininos como padrão para unissex
      },
    },
  },

  // Íntima e Homewear
  {
    categoryName: 'Íntima e Homewear',
    genders: {
      MASCULINO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.UNDERWEAR_MALE),
        values: INTIMA_HOMEWEAR_MASC,
      },
      UNISEX: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.UNDERWEAR_MALE),
        values: INTIMA_HOMEWEAR_MASC,
      },
      FEMININO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.UNDERWEAR_FEMALE),
        values: INTIMA_HOMEWEAR_FEM,
      },
    },
  },

  // Bolsas e Acessórios
  {
    categoryName: 'Bolsas e Acessórios',
    genders: {
      UNISEX: {
        sizes: toMutable(SIZE_PRESETS.SINGLE),
        measurements: toMutable(MEASUREMENT_PRESETS.BAGS),
        values: {},
      },
    },
  },

  // Blusas e Camisas (categoria pai - defaults genéricos)
  {
    categoryName: 'Blusas e Camisas',
    genders: {
      MASCULINO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITH_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.UPPER_BODY_WITH_SLEEVE),
        values: CAMISETAS_TOPS_MASC, // Usa valores de camisetas como fallback
      },
      UNISEX: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITH_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.UPPER_BODY_WITH_SLEEVE),
        values: CAMISETAS_TOPS_MASC,
      },
      FEMININO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITHOUT_XG),
        measurements: ['Busto', 'Comprimento', 'Ombro a Ombro', 'Manga'],
        values: CAMISETAS_TOPS_FEM,
      },
    },
  },
];

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

// Mapeamento de aliases para nomes de categorias
// (nomes do banco → nomes nos defaults)
// IMPORTANTE: O nome no banco pode ser diferente do nome nos defaults
const CATEGORY_ALIASES: Record<string, string> = {
  // Casacos - aceita tanto "e" quanto "&"
  'casacos e jaquetas': 'casacos & jaquetas',
  'casacos & jaquetas': 'casacos & jaquetas',
  // Calças
  'calcas': 'calças',
  'calças': 'calças',
  // Macacões
  'macacoes': 'macacões',
  'macacões': 'macacões',
  // Calçados
  'calcados': 'calçados',
  'calçados': 'calçados',
  // Bolsas
  'bolsas e acessorios': 'bolsas e acessórios',
  'bolsas e acessórios': 'bolsas e acessórios',
  // Íntima
  'intima e homewear': 'íntima e homewear',
  'íntima e homewear': 'íntima e homewear',
  // Outras
  'camisetas e tops': 'camisetas e tops',
  'blusas e camisas': 'blusas e camisas',
  'shorts e bermudas': 'shorts e bermudas',
  'saias': 'saias',
  'vestidos': 'vestidos',
  'praia': 'praia',
};

/**
 * Normaliza o nome da categoria para comparação
 * Remove acentos, normaliza espaços, converte para minúsculas e trata caracteres especiais
 */
function normalizeCategoryNameForComparison(name: string): string {
  if (!name) return '';
  
  return name
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove diacríticos (acentos)
    .replace(/\s+/g, ' ') // Normaliza espaços múltiplos
    .replace(/\s*&\s*/g, ' e ') // Normaliza & para " e " com espaços
    .replace(/&/g, 'e') // Normaliza & restantes para e
    .trim();
}

/**
 * Obtém os defaults de uma categoria por nome
 * Tenta múltiplas estratégias de matching para encontrar a categoria correta
 */
export function getCategoryDefaults(categoryName: string): CategoryDefaultConfig | undefined {
  if (!categoryName) {
    console.warn('⚠️ [getCategoryDefaults] categoryName está vazio');
    return undefined;
  }
  
  // Normalizar o input para comparação
  const normalizedInput = normalizeCategoryNameForComparison(categoryName);
  const lowerInput = categoryName.toLowerCase().trim();
  
  console.log('🔍 [getCategoryDefaults] Buscando defaults:', {
    original: categoryName,
    normalized: normalizedInput,
    lower: lowerInput
  });
  
  // Estratégia 1: Busca exata normalizada (sem acentos)
  let found = CATEGORY_DEFAULTS.find(c => {
    const normalizedDefault = normalizeCategoryNameForComparison(c.categoryName);
    return normalizedDefault === normalizedInput;
  });
  
  if (found) {
    console.log('✅ [getCategoryDefaults] Match encontrado (normalizado):', {
      input: categoryName,
      default: found.categoryName
    });
    return found;
  }
  
  // Estratégia 2: Busca com alias
  const aliasMatch = CATEGORY_ALIASES[lowerInput] || CATEGORY_ALIASES[normalizedInput];
  if (aliasMatch) {
    found = CATEGORY_DEFAULTS.find(c => {
      const normalizedDefault = normalizeCategoryNameForComparison(c.categoryName);
      return normalizedDefault === normalizeCategoryNameForComparison(aliasMatch);
    });
    
    if (found) {
      console.log('✅ [getCategoryDefaults] Match encontrado (via alias):', {
        input: categoryName,
        alias: aliasMatch,
        default: found.categoryName
      });
      return found;
    }
  }
  
  // Estratégia 3: Busca parcial (contém)
  found = CATEGORY_DEFAULTS.find(c => {
    const normalizedDefault = normalizeCategoryNameForComparison(c.categoryName);
    
    // Verificar se o input contém palavras-chave do default ou vice-versa
    const inputWords = normalizedInput.split(/\s+/);
    const defaultWords = normalizedDefault.split(/\s+/);
    
    // Se pelo menos 2 palavras coincidem, considera match
    const matchingWords = inputWords.filter(word => 
      defaultWords.some(dWord => dWord.includes(word) || word.includes(dWord))
    );
    
    return matchingWords.length >= Math.min(2, Math.min(inputWords.length, defaultWords.length));
  });
  
  if (found) {
    console.log('✅ [getCategoryDefaults] Match encontrado (parcial):', {
      input: categoryName,
      default: found.categoryName
    });
    return found;
  }
  
  // Estratégia 4: Busca exata case-insensitive (com acentos)
  found = CATEGORY_DEFAULTS.find(c => {
    return c.categoryName.toLowerCase().trim() === lowerInput;
  });
  
  if (found) {
    console.log('✅ [getCategoryDefaults] Match encontrado (case-insensitive):', {
      input: categoryName,
      default: found.categoryName
    });
    return found;
  }
  
  // Não encontrou
  console.warn('⚠️ [getCategoryDefaults] Nenhum default encontrado para:', {
    original: categoryName,
    normalized: normalizedInput,
    lower: lowerInput,
    availableCategories: CATEGORY_DEFAULTS.map(c => ({
      original: c.categoryName,
      normalized: normalizeCategoryNameForComparison(c.categoryName),
      lower: c.categoryName.toLowerCase().trim()
    }))
  });
  
  return undefined;
}

/**
 * Obtém os defaults de uma categoria para um gênero específico
 */
export function getCategoryDefaultsForGender(
  categoryName: string,
  gender: Gender
): CategoryDefaultConfig['genders'][Gender] | undefined {
  const category = getCategoryDefaults(categoryName);
  if (!category) return undefined;
  return category.genders[gender];
}

/**
 * Lista todas as categorias disponíveis
 */
export function getAvailableCategories(): string[] {
  return CATEGORY_DEFAULTS.map(c => c.categoryName);
}

/**
 * Verifica se uma categoria tem defaults para um gênero
 */
export function categoryHasGenderDefaults(categoryName: string, gender: Gender): boolean {
  const category = getCategoryDefaults(categoryName);
  if (!category) return false;
  return category.genders[gender] !== undefined;
}
