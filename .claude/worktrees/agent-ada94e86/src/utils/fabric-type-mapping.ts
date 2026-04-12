/**
 * Mapeamento de tipos de tecido conforme guia do produto
 * 4 tipos: Sintético, Celulose Regenerada, Natural - Vegetal, Natural - Animal
 */

export type FabricTypeCategory =
  | 'Sintéticos'
  | 'Celulose Regenerada'
  | 'Natural - Vegetal'
  | 'Natural - Animal';

export const FABRIC_TYPE_ORDER: FabricTypeCategory[] = [
  'Sintéticos',
  'Celulose Regenerada',
  'Natural - Vegetal',
  'Natural - Animal',
];

// Ordem dos materiais dentro de cada seção (conforme guia)
export const MATERIAL_ORDER_BY_SECTION: Record<FabricTypeCategory, string[]> = {
  Sintéticos: [
    'Poliéster',
    'Couro sintético',
    'Acrílico',
    'Polipropileno',
    'Poliamida',
    'Poliamida 6.6',
  ],
  'Celulose Regenerada': ['Acetato', 'Viscose', 'Lyocell', 'Modal'],
  'Natural - Vegetal': [
    'Algodão Comum',
    'Algodão Penteado',
    'Cânhamo',
    'Algodão Egípcio',
    'Algodão Pima',
    'Linho',
  ],
  'Natural - Animal': [
    'Lã Comum',
    'Lã Merino',
    'Couro Legítimo',
    'Cashmere',
    'Vicuña',
    'Seda',
  ],
};

// Palavras-chave para celulose regenerada
const CELLULOSE_KEYWORDS = [
  'viscose', 'rayon', 'modal', 'lyocell', 'tencel', 'lyocel',
  'acetato', 'acetate', 'bambu', 'bamboo', 'celulose', 'cellulose',
  'regenerated cellulose',
];

// Palavras-chave para sintéticos
const SYNTHETIC_KEYWORDS = [
  'poliéster', 'poliester', 'polyester', 'poliamida', 'polyamide',
  'nylon', 'acrílico', 'acrilico', 'acrylic', 'polipropileno',
  'polypropylene', 'couro sintético', 'couro sintetico',
  'synthetic leather', 'faux leather', 'elastano', 'spandex', 'lycra',
];

// Palavras-chave para vegetais
const VEGETAL_KEYWORDS = [
  'algodão', 'algodao', 'cotton', 'linho', 'linen', 'cânhamo',
  'canhamo', 'hemp', 'pima', 'egípcio', 'egipcio', 'egipto',
  'egyptian', 'penteado', 'combed',
];

// Palavras-chave para animais
const ANIMAL_KEYWORDS = [
  'lã', 'la', 'wool', 'merino', 'couro', 'leather', 'cashmere',
  'caxemira', 'seda', 'silk', 'vicuña', 'vicuna', 'vicunha',
  'camel', 'camelo', 'mohair', 'angora',
];

function normalizeString(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_\s-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function determineSyntheticSubtype(
  fabricName: string,
  fabricDisplayName: string
): 'Sintéticos' | 'Celulose Regenerada' | null {
  const name = (fabricDisplayName || fabricName || '').toLowerCase().trim();
  const normalizedName = normalizeString(name);

  // Celulose regenerada primeiro (mais específico)
  for (const keyword of CELLULOSE_KEYWORDS) {
    const normalizedKeyword = normalizeString(keyword);
    if (
      normalizedName.includes(normalizedKeyword) ||
      name.includes(keyword.toLowerCase())
    ) {
      return 'Celulose Regenerada';
    }
  }

  // Sintéticos
  for (const keyword of SYNTHETIC_KEYWORDS) {
    const normalizedKeyword = normalizeString(keyword);
    if (
      normalizedName.includes(normalizedKeyword) ||
      name.includes(keyword.toLowerCase())
    ) {
      return 'Sintéticos';
    }
  }

  return null;
}

function determineNaturalSubtype(
  fabricName: string,
  fabricDisplayName: string
): 'Natural - Vegetal' | 'Natural - Animal' | null {
  const name = (fabricDisplayName || fabricName || '').toLowerCase();
  const normalizedName = normalizeString(name);

  // Animais (prioridade)
  for (const keyword of ANIMAL_KEYWORDS) {
    const normalizedKeyword = normalizeString(keyword);
    if (
      normalizedName.includes(normalizedKeyword) ||
      name.includes(keyword.toLowerCase())
    ) {
      return 'Natural - Animal';
    }
  }

  // Vegetais
  for (const keyword of VEGETAL_KEYWORDS) {
    const normalizedKeyword = normalizeString(keyword);
    if (
      normalizedName.includes(normalizedKeyword) ||
      name.includes(keyword.toLowerCase())
    ) {
      return 'Natural - Vegetal';
    }
  }

  return null;
}

export interface FabricForGrouping {
  id: string;
  name: string;
  display_name: string;
  fabric_type?: string | null;
}

export function getFabricTypeCategory(
  fabric: FabricForGrouping
): FabricTypeCategory {
  const fabricType = (fabric.fabric_type || '').trim().toLowerCase();

  // Prioridade: verificar pelo nome (celulose/sintéticos podem ter fabric_type natural)
  const syntheticSubtype = determineSyntheticSubtype(
    fabric.name,
    fabric.display_name
  );
  if (syntheticSubtype) {
    return syntheticSubtype;
  }

  // Natural
  if (
    fabricType === 'natural' ||
    fabricType === 'natural_vegetal' ||
    fabricType === 'natural_animal' ||
    fabricType.includes('natural')
  ) {
    const naturalSubtype = determineNaturalSubtype(
      fabric.name,
      fabric.display_name
    );
    if (naturalSubtype) return naturalSubtype;
    return 'Natural - Vegetal'; // padrão
  }

  // Synthetic genérico
  if (
    fabricType === 'synthetic' ||
    fabricType === 'sintetico' ||
    fabricType.includes('synthetic') ||
    fabricType.includes('sintetico')
  ) {
    return 'Sintéticos';
  }

  return 'Natural - Vegetal'; // fallback
}

export function groupFabricsByType<T extends FabricForGrouping>(
  fabrics: T[]
): Record<FabricTypeCategory, T[]> {
  const grouped: Record<string, T[]> = {};

  fabrics.forEach((fabric) => {
    const type = getFabricTypeCategory(fabric);
    if (!grouped[type]) grouped[type] = [];
    grouped[type].push(fabric);
  });

  // Ordenar dentro de cada grupo
  FABRIC_TYPE_ORDER.forEach((type) => {
    if (grouped[type]) {
      grouped[type] = sortFabricsInSection(grouped[type], type);
    }
  });

  return grouped as Record<FabricTypeCategory, T[]>;
}

function sortFabricsInSection<T extends FabricForGrouping>(
  fabrics: T[],
  sectionName: FabricTypeCategory
): T[] {
  const order = MATERIAL_ORDER_BY_SECTION[sectionName];
  if (!order || order.length === 0) {
    return [...fabrics].sort((a, b) => {
      const nameA = (a.display_name || a.name || '').toLowerCase();
      const nameB = (b.display_name || b.name || '').toLowerCase();
      return nameA.localeCompare(nameB);
    });
  }

  const orderMap = new Map<string, number>();
  order.forEach((materialName, index) => {
    orderMap.set(normalizeString(materialName), index);
  });

  return [...fabrics].sort((a, b) => {
    const nameA = a.display_name || a.name || '';
    const nameB = b.display_name || b.name || '';
    const normalizedA = normalizeString(nameA);
    const normalizedB = normalizeString(nameB);

    let indexA = orderMap.get(normalizedA);
    let indexB = orderMap.get(normalizedB);

    if (indexA === undefined) {
      for (const [orderName, index] of orderMap.entries()) {
        if (normalizedA.includes(orderName) || orderName.includes(normalizedA)) {
          indexA = index;
          break;
        }
      }
    }
    if (indexB === undefined) {
      for (const [orderName, index] of orderMap.entries()) {
        if (normalizedB.includes(orderName) || orderName.includes(normalizedB)) {
          indexB = index;
          break;
        }
      }
    }

    if (indexA !== undefined && indexB !== undefined) return indexA - indexB;
    if (indexA !== undefined) return -1;
    if (indexB !== undefined) return 1;
    return normalizedA.localeCompare(normalizedB);
  });
}
