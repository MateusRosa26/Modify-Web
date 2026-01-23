import { 
  FiGrid, 
  FiUsers, 
  FiDollarSign, 
  FiTag, 
  FiBriefcase, 
  FiMaximize2, 
  FiDroplet,
  FiAward,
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
