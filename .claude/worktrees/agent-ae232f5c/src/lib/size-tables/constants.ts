// =====================================================
// CONSTANTES PARA O SISTEMA DE TABELAS DE TAMANHO
// =====================================================

import type { MeasurementKey } from './types';

// ============================================
// MAPEAMENTO DE MEDIDAS CONHECIDAS
// ============================================

export interface KnownMeasurement {
  key: MeasurementKey;
  displayName: string;
  aliases: string[];
}

/**
 * Mapeamento de nomes de medidas para suas chaves internas
 * Usado para converter entre o formato do editor e o formato do banco
 */
export const KNOWN_MEASUREMENTS: Record<string, KnownMeasurement> = {
  // Torax/Busto
  'Torax': { key: 'bust', displayName: 'Torax', aliases: ['Tórax', 'Busto', 'Peito'] },
  'Busto': { key: 'bust', displayName: 'Busto', aliases: ['Torax', 'Tórax', 'Peito'] },
  
  // Cintura
  'Cintura': { key: 'waist', displayName: 'Cintura', aliases: [] },
  
  // Quadril
  'Quadril': { key: 'hips', displayName: 'Quadril', aliases: [] },
  
  // Comprimento
  'Comprimento': { key: 'length', displayName: 'Comprimento', aliases: ['Altura'] },
  
  // Manga
  'Manga': { key: 'sleeve', displayName: 'Manga', aliases: [] },
  
  // Ombro
  'Ombro a Ombro': { key: 'shoulder', displayName: 'Ombro a Ombro', aliases: ['Ombro', 'Ombros'] },
  
  // Coxa
  'Coxa': { key: 'thigh', displayName: 'Coxa', aliases: [] },
  
  // Pescoço/Gola
  'Pescoço (Gola)': { key: 'neck', displayName: 'Pescoço (Gola)', aliases: ['Pescoço', 'Gola', 'Colarinho'] },
  'Pescoço': { key: 'neck', displayName: 'Pescoço', aliases: ['Gola', 'Pescoço (Gola)'] },
  
  // Dedo (anéis)
  'Circunferência do dedo': { key: 'finger', displayName: 'Circunferência do dedo', aliases: ['Dedo'] },
  
  // Pé (calçados)
  'Comprimento do pé': { key: 'foot', displayName: 'Comprimento do pé', aliases: ['Pé'] },
};

/**
 * Obtém a chave de uma medida a partir do nome
 */
export function getMeasurementKey(name: string): MeasurementKey | undefined {
  const measurement = KNOWN_MEASUREMENTS[name];
  if (measurement) {
    return measurement.key;
  }
  
  // Buscar em aliases
  for (const [, value] of Object.entries(KNOWN_MEASUREMENTS)) {
    if (value.aliases.includes(name)) {
      return value.key;
    }
  }
  
  return undefined;
}

/**
 * Obtém o nome de exibição de uma medida a partir da chave
 */
export function getMeasurementDisplayName(key: MeasurementKey): string {
  const keyToName: Record<MeasurementKey, string> = {
    bust: 'Torax',
    waist: 'Cintura',
    hips: 'Quadril',
    length: 'Comprimento',
    sleeve: 'Manga',
    shoulder: 'Ombro a Ombro',
    thigh: 'Coxa',
    neck: 'Pescoço (Gola)',
    finger: 'Circunferência do dedo',
    foot: 'Comprimento do pé',
  };
  
  return keyToName[key] || key;
}

// ============================================
// CONSTANTES DE VALIDAÇÃO
// ============================================

export const VALIDATION = {
  MIN_VALUE: 0,
  MAX_VALUE: 300,
  MIN_SIZES: 1,
  MAX_SIZES: 50,
  MAX_MEASUREMENTS: 20,
  SIZE_NAME_MAX_LENGTH: 20,
  MEASUREMENT_NAME_MAX_LENGTH: 30,
} as const;

// ============================================
// TAMANHOS PADRÃO
// ============================================

export const SIZE_PRESETS = {
  // Letras padrão
  LETTERS_WITH_XG: ['PP', 'P', 'M', 'G', 'GG', 'XG'],
  LETTERS_WITHOUT_XG: ['PP', 'P', 'M', 'G', 'GG'],
  
  // Numeração de camisas
  SHIRT_NUMBERS: ['N1', 'N2', 'N3', 'N4', 'N5', 'N6'],
  
  // Numeração brasileira (calças masculino)
  BR_PANTS_MALE: ['BR 36', 'BR 38', 'BR 40', 'BR 42', 'BR 44', 'BR 46', 'BR 48', 'BR 50', 'BR 52'],
  
  // Numeração brasileira (calças feminino)
  BR_PANTS_FEMALE: ['BR 32', 'BR 34', 'BR 36', 'BR 38', 'BR 40', 'BR 42', 'BR 44', 'BR 46', 'BR 48'],
  
  // Numeração brasileira (calçados)
  BR_SHOES: ['BR 33', 'BR 34', 'BR 35', 'BR 36', 'BR 37', 'BR 38', 'BR 39', 'BR 40', 'BR 41', 'BR 42', 'BR 43', 'BR 44', 'BR 45', 'BR 46'],
  
  // Numeração de meias (faixas)
  SOCKS: ['BR 33-36', 'BR 37-39', 'BR 40-42', 'BR 43-46'],
  
  // Numeração de sutiã
  BRA: ['36', '38', '40', '42', '44', '46', '48', '50'],
  
  // Numeração de anéis
  RINGS: ['8', '10', '12', '14', '16', '18', '20', '22', '24', '26', '28'],
  
  // Sunga (sem PP)
  TRUNKS: ['P', 'M', 'G', 'GG'],
  
  // Cintos (sem PP)
  BELTS: ['P', 'M', 'G', 'GG'],
  
  // Único
  SINGLE: ['Único'],
} as const;

// ============================================
// MEDIDAS PADRÃO POR TIPO DE ROUPA
// ============================================

export const MEASUREMENT_PRESETS = {
  // Parte superior (camisetas, tops)
  UPPER_BODY: ['Torax', 'Comprimento', 'Ombro a Ombro'],
  UPPER_BODY_WITH_SLEEVE: ['Torax', 'Comprimento', 'Ombro a Ombro', 'Manga'],
  
  // Camisas formais
  SHIRTS: ['Comprimento', 'Pescoço (Gola)', 'Torax', 'Cintura'],
  
  // Blusas femininas
  BLOUSES: ['Comprimento', 'Busto', 'Cintura', 'Quadril'],
  
  // Parte inferior (calças, shorts)
  LOWER_BODY: ['Cintura', 'Quadril', 'Coxa'],
  
  // Saias
  SKIRTS: ['Cintura', 'Quadril'],
  
  // Vestidos/Macacões
  FULL_BODY: ['Busto', 'Cintura', 'Quadril'],
  FULL_BODY_UNISEX: ['Torax', 'Cintura', 'Quadril'],
  
  // Calçados
  FOOTWEAR: ['Comprimento do pé'],
  
  // Íntima masculino
  UNDERWEAR_MALE: ['Torax', 'Cintura', 'Quadril'],
  
  // Íntima feminino
  UNDERWEAR_FEMALE: ['Busto', 'Cintura', 'Quadril'],
  
  // Sutiã
  BRA: ['Torax', 'Busto'],
  
  // Calcinha
  PANTIES: ['Cintura', 'Quadril'],
  
  // Cueca/Sunga
  BRIEFS: ['Cintura'],
  
  // Acessórios
  BELTS: ['Cintura'],
  RINGS: ['Circunferência do dedo'],
  BAGS: ['Largura', 'Altura', 'Profundidade'],
} as const;

// ============================================
// CATEGORIAS COM CONFLITO DE GÊNERO
// ============================================

/**
 * Categorias que têm tamanhos/medidas diferentes por gênero
 * Quando múltiplos gêneros são selecionados, deve-se mostrar modal de escolha
 */
export const CATEGORIES_WITH_GENDER_CONFLICT = [
  'Camisetas e Tops',
  'Casacos & Jaquetas',
  'Calças',
  'Shorts e Bermudas',
  'Saias',
  'Vestidos',
  'Macacões',
  'Íntima e Homewear',
  'Praia',
] as const;

/**
 * Verifica se uma categoria tem conflito de gênero
 */
export function hasGenderConflict(categoryName: string): boolean {
  return CATEGORIES_WITH_GENDER_CONFLICT.includes(categoryName as any);
}
