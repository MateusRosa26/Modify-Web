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
        sizes: SIZE_PRESETS.LETTERS_WITH_XG,
        measurements: MEASUREMENT_PRESETS.UPPER_BODY,
        values: CAMISETAS_TOPS_MASC,
      },
      FEMININO: {
        sizes: SIZE_PRESETS.LETTERS_WITHOUT_XG,
        measurements: toMutable(['Busto', 'Comprimento', 'Ombro a Ombro'] as const),
        values: CAMISETAS_TOPS_FEM,
      },
    },
  },

  // Casacos & Jaquetas
  {
    categoryName: 'Casacos & Jaquetas',
    genders: {
      MASCULINO: {
        sizes: toMutable(SIZE_PRESETS.LETTERS_WITH_XG),
        measurements: toMutable(MEASUREMENT_PRESETS.UPPER_BODY),
        values: CASACOS_JAQUETAS_MASC,
      },
      UNISEX: {
        sizes: SIZE_PRESETS.LETTERS_WITH_XG,
        measurements: MEASUREMENT_PRESETS.UPPER_BODY,
        values: CASACOS_JAQUETAS_MASC,
      },
      FEMININO: {
        sizes: SIZE_PRESETS.LETTERS_WITH_XG,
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
        sizes: SIZE_PRESETS.LETTERS_WITH_XG,
        measurements: MEASUREMENT_PRESETS.LOWER_BODY,
        values: SHORTS_BERMUDAS_MASC,
      },
      UNISEX: {
        sizes: SIZE_PRESETS.LETTERS_WITH_XG,
        measurements: MEASUREMENT_PRESETS.LOWER_BODY,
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
        sizes: SIZE_PRESETS.LETTERS_WITH_XG,
        measurements: MEASUREMENT_PRESETS.UPPER_BODY_WITH_SLEEVE,
        values: CAMISETAS_TOPS_MASC, // Usa valores de camisetas como fallback
      },
      UNISEX: {
        sizes: SIZE_PRESETS.LETTERS_WITH_XG,
        measurements: MEASUREMENT_PRESETS.UPPER_BODY_WITH_SLEEVE,
        values: CAMISETAS_TOPS_MASC,
      },
      FEMININO: {
        sizes: SIZE_PRESETS.LETTERS_WITHOUT_XG,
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
const CATEGORY_ALIASES: Record<string, string> = {
  'casacos e jaquetas': 'casacos & jaquetas',
  'calcas': 'calças',
  'macacoes': 'macacões',
  'calcados': 'calçados',
  'bolsas e acessorios': 'bolsas e acessórios',
  'intima e homewear': 'íntima e homewear',
};

/**
 * Normaliza o nome da categoria para busca
 */
function normalizeCategoryName(name: string): string {
  const lower = name.toLowerCase().trim();
  return CATEGORY_ALIASES[lower] || lower;
}

/**
 * Obtém os defaults de uma categoria por nome
 */
export function getCategoryDefaults(categoryName: string): CategoryDefaultConfig | undefined {
  const normalizedInput = normalizeCategoryName(categoryName);
  return CATEGORY_DEFAULTS.find(
    c => c.categoryName.toLowerCase() === normalizedInput
  );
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
