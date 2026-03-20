const LETTER_SIZE_ORDER: Record<string, number> = {
  PP: 1, P: 2, M: 3, G: 4, GG: 5, XG: 6, XXG: 7, XXXG: 8,
  XXS: 1, XS: 2, S: 3, L: 5, XL: 6, XXL: 7, XXXL: 8,
};

/**
 * Compara dois tamanhos para ordenação crescente.
 * Retorna valor negativo se a < b, positivo se a > b, 0 se iguais.
 * Útil para ordenar objetos por propriedade de tamanho: items.sort((a, b) => compareSizes(a.sizeName, b.sizeName))
 */
export function compareSizes(a: string, b: string): number {
  const aUpper = (a || '').toUpperCase().trim();
  const bUpper = (b || '').toUpperCase().trim();

  // 1. Números puros
  const aIsPureNumber = /^\d+$/.test(aUpper);
  const bIsPureNumber = /^\d+$/.test(bUpper);
  if (aIsPureNumber && bIsPureNumber) return parseInt(aUpper, 10) - parseInt(bUpper, 10);
  if (aIsPureNumber) return -1;
  if (bIsPureNumber) return 1;

  // 2. Tamanhos de letras conhecidos
  const aLetterOrder = LETTER_SIZE_ORDER[aUpper];
  const bLetterOrder = LETTER_SIZE_ORDER[bUpper];
  if (aLetterOrder !== undefined && bLetterOrder !== undefined) return aLetterOrder - bLetterOrder;
  if (aLetterOrder !== undefined) return -1;
  if (bLetterOrder !== undefined) return 1;

  // 3. Combinações letra + número (N1, N2, etc.)
  const aMixedMatch = aUpper.match(/^([A-Z]+)(\d+)$/);
  const bMixedMatch = bUpper.match(/^([A-Z]+)(\d+)$/);
  if (aMixedMatch && bMixedMatch) {
    if (aMixedMatch[1] !== bMixedMatch[1]) return aMixedMatch[1].localeCompare(bMixedMatch[1]);
    return parseInt(aMixedMatch[2], 10) - parseInt(bMixedMatch[2], 10);
  }
  if (aMixedMatch) return -1;
  if (bMixedMatch) return 1;

  // 4. Texto com número
  const aNumberMatch = aUpper.match(/(\d+)/);
  const bNumberMatch = bUpper.match(/(\d+)/);
  if (aNumberMatch && bNumberMatch) {
    const diff = parseInt(aNumberMatch[1], 10) - parseInt(bNumberMatch[1], 10);
    return diff !== 0 ? diff : aUpper.localeCompare(bUpper);
  }
  if (aNumberMatch) return -1;
  if (bNumberMatch) return 1;

  // 5. Fallback alfabético
  return aUpper.localeCompare(bUpper);
}

/**
 * Ordena tamanhos em ordem crescente (do menor para o maior).
 * Suporta diversos formatos:
 * - Letras: PP, P, M, G, GG, XG, XXG, XS, S, L, XL, XXL
 * - Números: 38, 40, 42, 44, 46
 * - Letra + número: N1, N2, N3, N4, N5, N6, N7, N8
 */
export function sortSizesAscending(sizes: string[]): string[] {
  return [...sizes].sort(compareSizes);
}

/**
 * Normaliza uma string de tamanho para comparação consistente:
 * uppercase → remove acentos → remove pontuação → colapsa espaços
 */
export function normalizeSize(size: string): string {
  return size
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.\-_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export type SizeGroupKey = 'LETRAS' | 'NUMERICO' | 'CALCADO' | 'SOCIAL' | 'UNICO' | 'OUTROS';

const UNICO_VARIANTS = new Set([
  'TU', 'U', 'OS', 'UNICO', 'TAMANHO UNICO', 'ONE SIZE', 'ONESIZE',
]);

/**
 * Classifica um tamanho em seu grupo visual.
 * @param size - valor original do tamanho
 * @param isFootwear - true se o tamanho pertence a produtos de calçado
 */
export function classifySizeGroup(size: string, isFootwear: boolean): SizeGroupKey {
  const norm = normalizeSize(size);

  if (UNICO_VARIANTS.has(norm)) return 'UNICO';
  if (norm in LETTER_SIZE_ORDER) return 'LETRAS';
  if (/^N[1-8]$/.test(norm)) return 'SOCIAL';
  if (/^\d+$/.test(norm)) return isFootwear ? 'CALCADO' : 'NUMERICO';
  return 'OUTROS';
}

export interface SizeGroup {
  key: SizeGroupKey;
  label: string;
  sizes: string[];
}

const GROUP_LABELS: Record<SizeGroupKey, string> = {
  LETRAS: 'Letras',
  NUMERICO: 'Numérico',
  CALCADO: 'Calçados',
  SOCIAL: 'Social',
  UNICO: 'Único',
  OUTROS: 'Outros',
};

const GROUP_ORDER: SizeGroupKey[] = ['LETRAS', 'NUMERICO', 'CALCADO', 'SOCIAL', 'UNICO', 'OUTROS'];

/**
 * Agrupa tamanhos por tipo para exibição no filtro.
 * Grupos vazios são omitidos.
 */
export function groupSizesByType(sizes: string[], footwearSizes: Set<string>): SizeGroup[] {
  const groups: Record<SizeGroupKey, string[]> = {
    LETRAS: [], NUMERICO: [], CALCADO: [], SOCIAL: [], UNICO: [], OUTROS: [],
  };

  for (const size of sizes) {
    const group = classifySizeGroup(size, footwearSizes.has(size));
    groups[group].push(size);
  }

  return GROUP_ORDER
    .filter(key => groups[key].length > 0)
    .map(key => ({ key, label: GROUP_LABELS[key], sizes: groups[key] }));
}
