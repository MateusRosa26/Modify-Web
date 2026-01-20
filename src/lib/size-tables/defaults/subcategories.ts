// =====================================================
// CONFIGURAÇÃO DE DEFAULTS POR SUBCATEGORIA
// Subcategorias que têm tamanhos/medidas diferentes da categoria pai
// =====================================================

import type { SubcategoryDefaultConfig, MeasurementValue } from '../types';

type ValuesMap = Record<string, Record<string, MeasurementValue>>;

// ============================================
// VALORES DE SUBCATEGORIAS
// ============================================

// Camisas (Blusas e Camisas - Masculino/Unissex)
const CAMISAS_VALORES: ValuesMap = {
  'N1': { 'Comprimento': { min: 74, max: 76 }, 'Pescoço (Gola)': { min: 37, max: 38 }, 'Torax': { min: 90, max: 96 }, 'Cintura': { min: 78, max: 84 } },
  'N2': { 'Comprimento': { min: 76, max: 78 }, 'Pescoço (Gola)': { min: 39, max: 40 }, 'Torax': { min: 96, max: 102 }, 'Cintura': { min: 84, max: 90 } },
  'N3': { 'Comprimento': { min: 78, max: 80 }, 'Pescoço (Gola)': { min: 41, max: 42 }, 'Torax': { min: 102, max: 108 }, 'Cintura': { min: 90, max: 96 } },
  'N4': { 'Comprimento': { min: 80, max: 82 }, 'Pescoço (Gola)': { min: 43, max: 44 }, 'Torax': { min: 108, max: 114 }, 'Cintura': { min: 96, max: 102 } },
  'N5': { 'Comprimento': { min: 82, max: 84 }, 'Pescoço (Gola)': { min: 45, max: 46 }, 'Torax': { min: 114, max: 120 }, 'Cintura': { min: 102, max: 108 } },
  'N6': { 'Comprimento': { min: 84, max: 86 }, 'Pescoço (Gola)': { min: 47, max: 48 }, 'Torax': { min: 120, max: 126 }, 'Cintura': { min: 108, max: 114 } },
};

// Blusas (Blusas e Camisas - Feminino)
const BLUSAS_VALORES: ValuesMap = {
  'PP': { 'Comprimento': { min: 58, max: 60 }, 'Busto': { min: 78, max: 82 }, 'Cintura': { min: 60, max: 64 }, 'Quadril': { min: 88, max: 92 } },
  'P': { 'Comprimento': { min: 60, max: 62 }, 'Busto': { min: 84, max: 88 }, 'Cintura': { min: 66, max: 70 }, 'Quadril': { min: 94, max: 98 } },
  'M': { 'Comprimento': { min: 62, max: 64 }, 'Busto': { min: 92, max: 96 }, 'Cintura': { min: 74, max: 78 }, 'Quadril': { min: 102, max: 106 } },
  'G': { 'Comprimento': { min: 64, max: 66 }, 'Busto': { min: 100, max: 104 }, 'Cintura': { min: 82, max: 86 }, 'Quadril': { min: 110, max: 114 } },
  'GG': { 'Comprimento': { min: 66, max: 68 }, 'Busto': { min: 107, max: 111 }, 'Cintura': { min: 90, max: 94 }, 'Quadril': { min: 117, max: 121 } },
};

// Camisa de Time (Masculino/Unissex) - Mesmo layout de camisetas
const CAMISA_TIME_MASC_VALORES: ValuesMap = {
  'PP': { 'Torax': { min: 80, max: 84 }, 'Comprimento': { min: 70, max: 72 }, 'Ombro a Ombro': { min: 42, max: 44 } },
  'P': { 'Torax': { min: 88, max: 92 }, 'Comprimento': { min: 74, max: 74 }, 'Ombro a Ombro': { min: 44, max: 46 } },
  'M': { 'Torax': { min: 96, max: 100 }, 'Comprimento': { min: 74, max: 76 }, 'Ombro a Ombro': { min: 46, max: 48 } },
  'G': { 'Torax': { min: 104, max: 108 }, 'Comprimento': { min: 76, max: 78 }, 'Ombro a Ombro': { min: 48, max: 50 } },
  'GG': { 'Torax': { min: 112, max: 116 }, 'Comprimento': { min: 78, max: 80 }, 'Ombro a Ombro': { min: 50, max: 52 } },
  'XG': { 'Torax': { min: 120, max: 124 }, 'Comprimento': { min: 80, max: 82 }, 'Ombro a Ombro': { min: 52, max: 54 } },
};

// Camisa de Time (Feminino)
const CAMISA_TIME_FEM_VALORES: ValuesMap = {
  'PP': { 'Busto': { min: 78, max: 82 }, 'Comprimento': { min: 58, max: 60 }, 'Ombro a Ombro': { min: 35, max: 37 } },
  'P': { 'Busto': { min: 84, max: 88 }, 'Comprimento': { min: 60, max: 62 }, 'Ombro a Ombro': { min: 36, max: 38 } },
  'M': { 'Busto': { min: 92, max: 96 }, 'Comprimento': { min: 62, max: 64 }, 'Ombro a Ombro': { min: 37, max: 39 } },
  'G': { 'Busto': { min: 100, max: 104 }, 'Comprimento': { min: 64, max: 66 }, 'Ombro a Ombro': { min: 38, max: 40 } },
  'GG': { 'Busto': { min: 107, max: 111 }, 'Comprimento': { min: 66, max: 68 }, 'Ombro a Ombro': { min: 39, max: 41 } },
};

// Sunga (Praia - Masculino)
const SUNGA_VALORES: ValuesMap = {
  'P': { 'Cintura': { min: 76, max: 80 } },
  'M': { 'Cintura': { min: 84, max: 88 } },
  'G': { 'Cintura': { min: 92, max: 96 } },
  'GG': { 'Cintura': { min: 100, max: 104 } },
};

// Cueca (Íntima e Homewear - Masculino)
const CUECA_VALORES: ValuesMap = {
  'PP': { 'Cintura': { min: 66, max: 71 } },
  'P': { 'Cintura': { min: 72, max: 78 } },
  'M': { 'Cintura': { min: 79, max: 86 } },
  'G': { 'Cintura': { min: 87, max: 94 } },
  'GG': { 'Cintura': { min: 95, max: 104 } },
};

// Calcinha (Íntima e Homewear - Feminino)
const CALCINHA_VALORES: ValuesMap = {
  'PP': { 'Cintura': { min: 56, max: 61 }, 'Quadril': { min: 82, max: 87 } },
  'P': { 'Cintura': { min: 62, max: 68 }, 'Quadril': { min: 88, max: 93 } },
  'M': { 'Cintura': { min: 69, max: 76 }, 'Quadril': { min: 94, max: 101 } },
  'G': { 'Cintura': { min: 87, max: 94 }, 'Quadril': { min: 102, max: 109 } },
  'GG': { 'Cintura': { min: 95, max: 104 }, 'Quadril': { min: 110, max: 120 } },
};

// Sutiã (Íntima e Homewear - Feminino)
const SUTIA_VALORES: ValuesMap = {
  '36': { 'Torax': { min: 68, max: 71 }, 'Busto': { min: 80, max: 83 } },
  '38': { 'Torax': { min: 72, max: 75 }, 'Busto': { min: 84, max: 87 } },
  '40': { 'Torax': { min: 76, max: 79 }, 'Busto': { min: 88, max: 91 } },
  '42': { 'Torax': { min: 80, max: 83 }, 'Busto': { min: 92, max: 95 } },
  '44': { 'Torax': { min: 84, max: 87 }, 'Busto': { min: 96, max: 99 } },
  '46': { 'Torax': { min: 88, max: 91 }, 'Busto': { min: 100, max: 105 } },
  '48': { 'Torax': { min: 92, max: 95 }, 'Busto': { min: 106, max: 111 } },
  '50': { 'Torax': { min: 96, max: 100 }, 'Busto': { min: 112, max: 118 } },
};

// Meia (Calçados - Unissex)
const MEIA_VALORES: ValuesMap = {
  'BR 33-36': { 'Comprimento do pé': { min: 20.8, max: 23.5 } },
  'BR 37-39': { 'Comprimento do pé': { min: 23.6, max: 25.7 } },
  'BR 40-42': { 'Comprimento do pé': { min: 25.8, max: 28.2 } },
  'BR 43-46': { 'Comprimento do pé': { min: 28.3, max: 31.7 } },
};

// Cintos (Bolsas e Acessórios - Unissex)
const CINTOS_VALORES: ValuesMap = {
  'P': { 'Cintura': { min: 76, max: 84 } },
  'M': { 'Cintura': { min: 85, max: 94 } },
  'G': { 'Cintura': { min: 95, max: 104 } },
  'GG': { 'Cintura': { min: 105, max: 114 } },
};

// Anéis (Bolsas e Acessórios - Unissex)
const ANEIS_VALORES: ValuesMap = {
  '8': { 'Circunferência do dedo': { min: 4.8, max: 5.0 } },
  '10': { 'Circunferência do dedo': { min: 5.0, max: 5.2 } },
  '12': { 'Circunferência do dedo': { min: 5.2, max: 5.2 } },
  '14': { 'Circunferência do dedo': { min: 5.4, max: 5.6 } },
  '16': { 'Circunferência do dedo': { min: 5.6, max: 5.8 } },
  '18': { 'Circunferência do dedo': { min: 5.8, max: 6.0 } },
  '20': { 'Circunferência do dedo': { min: 6.0, max: 6.2 } },
  '22': { 'Circunferência do dedo': { min: 6.2, max: 6.4 } },
  '24': { 'Circunferência do dedo': { min: 6.4, max: 6.6 } },
  '26': { 'Circunferência do dedo': { min: 6.6, max: 6.8 } },
  '28': { 'Circunferência do dedo': { min: 6.8, max: 7.0 } },
};

// ============================================
// CONFIGURAÇÕES DE SUBCATEGORIAS
// ============================================

export const SUBCATEGORY_DEFAULTS: SubcategoryDefaultConfig[] = [
  // Camisas
  {
    subcategoryName: 'Camisas',
    parentCategoryName: 'Blusas e Camisas',
    gender: 'MASCULINO',
    sizes: ['N1', 'N2', 'N3', 'N4', 'N5', 'N6'],
    measurements: ['Comprimento', 'Pescoço (Gola)', 'Torax', 'Cintura'],
    values: CAMISAS_VALORES,
  },
  {
    subcategoryName: 'Camisas',
    parentCategoryName: 'Blusas e Camisas',
    gender: 'UNISSEX',
    sizes: ['N1', 'N2', 'N3', 'N4', 'N5', 'N6'],
    measurements: ['Comprimento', 'Pescoço (Gola)', 'Torax', 'Cintura'],
    values: CAMISAS_VALORES,
  },

  // Blusas
  {
    subcategoryName: 'Blusas',
    parentCategoryName: 'Blusas e Camisas',
    gender: 'FEMININO',
    sizes: ['PP', 'P', 'M', 'G', 'GG'],
    measurements: ['Comprimento', 'Busto', 'Cintura', 'Quadril'],
    values: BLUSAS_VALORES,
  },

  // Camisa de Time
  {
    subcategoryName: 'Camisa de Time',
    parentCategoryName: 'Blusas e Camisas',
    gender: 'MASCULINO',
    sizes: ['PP', 'P', 'M', 'G', 'GG', 'XG'],
    measurements: ['Torax', 'Comprimento', 'Ombro a Ombro'],
    values: CAMISA_TIME_MASC_VALORES,
  },
  {
    subcategoryName: 'Camisa de Time',
    parentCategoryName: 'Blusas e Camisas',
    gender: 'UNISSEX',
    sizes: ['PP', 'P', 'M', 'G', 'GG', 'XG'],
    measurements: ['Torax', 'Comprimento', 'Ombro a Ombro'],
    values: CAMISA_TIME_MASC_VALORES,
  },
  {
    subcategoryName: 'Camisa de Time',
    parentCategoryName: 'Blusas e Camisas',
    gender: 'FEMININO',
    sizes: ['PP', 'P', 'M', 'G', 'GG'],
    measurements: ['Busto', 'Comprimento', 'Ombro a Ombro'],
    values: CAMISA_TIME_FEM_VALORES,
  },

  // Sunga
  {
    subcategoryName: 'Sunga',
    parentCategoryName: 'Praia',
    gender: 'MASCULINO',
    sizes: ['P', 'M', 'G', 'GG'],
    measurements: ['Cintura'],
    values: SUNGA_VALORES,
  },

  // Cueca
  {
    subcategoryName: 'Cueca',
    parentCategoryName: 'Íntima e Homewear',
    gender: 'MASCULINO',
    sizes: ['PP', 'P', 'M', 'G', 'GG'],
    measurements: ['Cintura'],
    values: CUECA_VALORES,
  },

  // Calcinha
  {
    subcategoryName: 'Calcinha',
    parentCategoryName: 'Íntima e Homewear',
    gender: 'FEMININO',
    sizes: ['PP', 'P', 'M', 'G', 'GG'],
    measurements: ['Cintura', 'Quadril'],
    values: CALCINHA_VALORES,
  },

  // Sutiã
  {
    subcategoryName: 'Sutiã',
    parentCategoryName: 'Íntima e Homewear',
    gender: 'FEMININO',
    sizes: ['36', '38', '40', '42', '44', '46', '48', '50'],
    measurements: ['Torax', 'Busto'],
    values: SUTIA_VALORES,
  },

  // Meia
  {
    subcategoryName: 'Meia',
    parentCategoryName: 'Calçados',
    gender: 'UNISSEX',
    sizes: ['BR 33-36', 'BR 37-39', 'BR 40-42', 'BR 43-46'],
    measurements: ['Comprimento do pé'],
    values: MEIA_VALORES,
  },
  {
    subcategoryName: 'Meia',
    parentCategoryName: 'Calçados',
    gender: 'MASCULINO',
    sizes: ['BR 33-36', 'BR 37-39', 'BR 40-42', 'BR 43-46'],
    measurements: ['Comprimento do pé'],
    values: MEIA_VALORES,
  },
  {
    subcategoryName: 'Meia',
    parentCategoryName: 'Calçados',
    gender: 'FEMININO',
    sizes: ['BR 33-36', 'BR 37-39', 'BR 40-42', 'BR 43-46'],
    measurements: ['Comprimento do pé'],
    values: MEIA_VALORES,
  },

  // Cintos
  {
    subcategoryName: 'Cintos',
    parentCategoryName: 'Bolsas e Acessórios',
    gender: 'UNISSEX',
    sizes: ['P', 'M', 'G', 'GG'],
    measurements: ['Cintura'],
    values: CINTOS_VALORES,
  },

  // Anéis
  {
    subcategoryName: 'Anéis',
    parentCategoryName: 'Bolsas e Acessórios',
    gender: 'UNISSEX',
    sizes: ['8', '10', '12', '14', '16', '18', '20', '22', '24', '26', '28'],
    measurements: ['Circunferência do dedo'],
    values: ANEIS_VALORES,
  },
];

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

/**
 * Obtém os defaults de uma subcategoria por nome e gênero
 */
export function getSubcategoryDefaults(
  subcategoryName: string,
  gender: string
): SubcategoryDefaultConfig | undefined {
  return SUBCATEGORY_DEFAULTS.find(
    s => s.subcategoryName.toLowerCase() === subcategoryName.toLowerCase() &&
         s.gender === gender
  );
}

/**
 * Verifica se uma subcategoria tem defaults específicos
 */
export function hasSubcategoryDefaults(subcategoryName: string): boolean {
  return SUBCATEGORY_DEFAULTS.some(
    s => s.subcategoryName.toLowerCase() === subcategoryName.toLowerCase()
  );
}

/**
 * Lista todas as subcategorias com defaults específicos
 */
export function getSubcategoriesWithDefaults(): string[] {
  const unique = new Set(SUBCATEGORY_DEFAULTS.map(s => s.subcategoryName));
  return Array.from(unique);
}

/**
 * Obtém todos os defaults de uma subcategoria (todos os gêneros)
 */
export function getAllSubcategoryDefaults(subcategoryName: string): SubcategoryDefaultConfig[] {
  return SUBCATEGORY_DEFAULTS.filter(
    s => s.subcategoryName.toLowerCase() === subcategoryName.toLowerCase()
  );
}
