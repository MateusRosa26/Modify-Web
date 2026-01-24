import { 
  FiGrid, 
  FiUsers, 
  FiDollarSign, 
  FiTag, 
  FiBriefcase, 
  FiMaximize2, 
  FiDroplet,
  FiAward,
  FiLayers,
  FiX,
  FiChevronDown,
  FiSearch
} from 'react-icons/fi';

/**
 * Chaves das seções de filtros
 * Usar essas constantes ao invés de magic strings
 */
export const FILTER_SECTION_KEYS = {
  SECTION: 'section',
  GENDER: 'gender',
  PRICE: 'price',
  CATEGORY: 'category',
  SUBCATEGORY: 'subcategory',
  BRAND: 'brand',
  SIZE: 'size',
  COLOR: 'color',
  QUALITY: 'quality',
  MATERIAL: 'material',
} as const;

/**
 * Mapeamento de ícones para cada seção de filtro
 */
export const FILTER_SECTION_ICONS = {
  [FILTER_SECTION_KEYS.SECTION]: FiGrid,
  [FILTER_SECTION_KEYS.GENDER]: FiUsers,
  [FILTER_SECTION_KEYS.PRICE]: FiDollarSign,
  [FILTER_SECTION_KEYS.CATEGORY]: FiTag,
  [FILTER_SECTION_KEYS.SUBCATEGORY]: FiTag,
  [FILTER_SECTION_KEYS.BRAND]: FiBriefcase,
  [FILTER_SECTION_KEYS.SIZE]: FiMaximize2,
  [FILTER_SECTION_KEYS.COLOR]: FiDroplet,
  [FILTER_SECTION_KEYS.QUALITY]: FiAward,
  [FILTER_SECTION_KEYS.MATERIAL]: FiLayers,
} as const;

/**
 * Seções que devem estar expandidas por padrão
 */
export const DEFAULT_EXPANDED_SECTIONS = new Set([
  FILTER_SECTION_KEYS.SECTION,
  FILTER_SECTION_KEYS.GENDER,
  FILTER_SECTION_KEYS.PRICE,
  FILTER_SECTION_KEYS.CATEGORY,
  FILTER_SECTION_KEYS.BRAND,
  FILTER_SECTION_KEYS.SIZE,
  FILTER_SECTION_KEYS.COLOR,
  FILTER_SECTION_KEYS.QUALITY,
  FILTER_SECTION_KEYS.MATERIAL,
]);

/**
 * Ícones auxiliares
 */
export const FILTER_ICONS = {
  CLEAR: FiX,
  CHEVRON_DOWN: FiChevronDown,
  SEARCH: FiSearch,
} as const;

/**
 * Chave do localStorage para salvar estado de seções expandidas
 */
export const LOCAL_STORAGE_EXPANDED_KEY = 'filter-expanded-sections';

/**
 * Faixas de preço disponíveis para filtro
 */
export const PRICE_RANGES = {
  UP_TO_99: 'up-to-99',
  RANGE_100_199: '100-199',
  RANGE_200_349: '200-349',
  RANGE_350_599: '350-599',
  ABOVE_600: 'above-600',
} as const;

/**
 * Configuração das faixas de preço
 */
export const PRICE_RANGE_CONFIG = [
  {
    id: PRICE_RANGES.UP_TO_99,
    label: 'Até R$ 99',
    min: 0,
    max: 99,
  },
  {
    id: PRICE_RANGES.RANGE_100_199,
    label: 'R$ 100 - R$ 199',
    min: 100,
    max: 199,
  },
  {
    id: PRICE_RANGES.RANGE_200_349,
    label: 'R$ 200 - R$ 349',
    min: 200,
    max: 349,
  },
  {
    id: PRICE_RANGES.RANGE_350_599,
    label: 'R$ 350 - R$ 599',
    min: 350,
    max: 599,
  },
  {
    id: PRICE_RANGES.ABOVE_600,
    label: 'Acima de R$ 600',
    min: 600,
    max: Infinity,
  },
] as const;
